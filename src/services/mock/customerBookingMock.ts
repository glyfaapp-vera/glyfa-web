// the customer booking flow (C-01 to C-07) on mock data, at /book/ngozi-s-hair-studio/services.
// the code is 123456; 000000 acts as a hold that ran out; anything else is a wrong try.
// 3:00 pm is always taken by someone else while the customer checks, to show C.10.
// a required deposit goes to a pretend payment page that comes straight back as paid, except for a
// phone number ending 0000: its first payment fails, to show C.8b

import { DEFAULT_HOURS, weekdayOf as weekdayOfDate } from '@/flows/profile/profileRules';
import { depositAmount } from '@/flows/services/serviceRules';
import { openTimes } from '@/lib/availability';
import { addDaysToKey, lagosDateKey, lagosIso, lagosMinutes } from '@/lib/lagosTime';
import { AuthApiError } from '../authTypes';
import type { CalendarBooking } from '../availabilityTypes';
import type {
  BookableService,
  BookingAttempt,
  BookingBusiness,
  BookingDay,
  BookingRequest,
  ConfirmedBooking,
  CustomerBookingApi,
  DayTimes,
  NextStep,
  Provider,
} from '../customerBookingTypes';
import { MOCK_PEOPLE, mockAvailabilityOf, mockBusyAsBookings } from './availabilityMock';
import { mockKnownSlug, mockSlug } from './bookingLinkMock';
import { mockPublishedProfile } from './businessMock';
import { mockOfferedServices, mockStaffDoes } from './serviceMock';

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));
const CODE = '123456';
const EXPIRED_CODE = '000000';
const MAX_TRIES = 5;
const HOLD_MS = 15 * 60_000;
const RESEND_MS = 30_000;
/** someone else always books this time while the customer checks */
const TAKEN_MINUTES = 15 * 60;
/** nobody in the samples is booked further out than this */
const SEARCH_DAYS = 21;
const STORE = 'glyfa.mock.customerBooking';

/** what's included, for the samples. a service the owner adds has none */
const INCLUDED: Record<string, string> = {
  Braids: 'Wash and blow-dry\nBraiding, any length\nEdges laid to finish',
  'Wig install': 'Cornrow base\nCustomising and fitting\nStyle to finish',
  'Relaxer and trim': 'Relaxer\nTrim and treatment',
  'Wash and style': 'Wash and condition\nBlow-dry and style',
};

interface StoredAttempt {
  attempt: BookingAttempt;
  slug: string;
  request: BookingRequest;
  memberId: string;
  wrongTries: number;
  verified: boolean;
  /** an email was given for the deposit receipt */
  email: string | null;
  depositPaid: number;
  booking: ConfirmedBooking | null;
  /** a phone ending 0000 has had its failed payment */
  failedOnce?: boolean;
}

function readStore(): Record<string, StoredAttempt> {
  try {
    return JSON.parse(sessionStorage.getItem(STORE) ?? '{}') as Record<string, StoredAttempt>;
  } catch {
    return {};
  }
}

function writeStore(store: Record<string, StoredAttempt>) {
  try {
    sessionStorage.setItem(STORE, JSON.stringify(store));
  } catch {
    // private mode: the flow still works until a reload
  }
}

function known(slug: string) {
  if (!mockKnownSlug(slug)) throw new AuthApiError('not-found', 'Business was not found');
}

function services(): BookableService[] {
  return mockOfferedServices()
    .filter((service) => !service.backOn)
    .map((service) => {
      const amount = depositAmount(service);
      return {
        id: service.id,
        name: service.name,
        // M-10.2b's included lines first, else its description, else the samples' own
        description: service.details?.included.length ? service.details.included.join('\n') : service.details?.description || INCLUDED[service.name] || null,
        imageUrl: service.details?.photos[0] ?? null,
        price: service.price,
        minutes: service.minutes,
        deposit: { need: amount > 0 ? service.depositMode : 'none', amount: amount > 0 ? amount : 0 } as BookableService['deposit'],
      };
    });
}

function serviceOf(id: string): BookableService {
  const service = services().find((item) => item.id === id);
  if (!service) throw new AuthApiError('not-found', 'Active service was not found');
  return service;
}

const peopleFor = (serviceId: string) => MOCK_PEOPLE.filter((person) => mockStaffDoes(person.id, serviceId));

/** every half hour the person works that day, and which are still free */
function grid(memberId: string, minutes: number, key: string, now: Date) {
  const availability = mockAvailabilityOf(memberId);
  if (!availability) return { all: [] as string[], free: new Set<string>() };
  const all = openTimes(availability, [], key, now, 30, minutes);
  const free = new Set(openTimes(availability, mockBusyAsBookings(now), key, now, 30, minutes));
  return { all, free };
}

function timesOn(serviceId: string, memberId: string | null, key: string, now = new Date()): DayTimes {
  const { minutes } = serviceOf(serviceId);
  const people = memberId ? peopleFor(serviceId).filter((person) => person.id === memberId) : peopleFor(serviceId);
  const all = new Set<string>();
  const free = new Set<string>();
  for (const person of people) {
    const day = grid(person.id, minutes, key, now);
    day.all.forEach((time) => all.add(time));
    day.free.forEach((time) => free.add(time));
  }
  if (!all.size) return { status: 'closed', times: [] };
  const times = [...all].sort().map((time) => ({ startsAt: lagosIso(key, time), available: free.has(time) }));
  return { status: free.size ? 'available' : 'full', times };
}

/** the soonest free start, from a day on */
function nextFree(serviceId: string, memberId: string | null, fromKey: string): string | null {
  for (let day = 0; day < SEARCH_DAYS; day++) {
    const first = timesOn(serviceId, memberId, addDaysToKey(fromKey, day)).times.find((time) => time.available);
    if (first) return first.startsAt;
  }
  return null;
}

/** who gets an "anyone available" booking: the first person free then */
function whoIsFree(serviceId: string, startsAt: string): string | null {
  const key = lagosDateKey(startsAt);
  return peopleFor(serviceId).find((person) => timesOn(serviceId, person.id, key).times.some((time) => time.startsAt === startsAt && time.available))?.id ?? null;
}

function bookingFrom(item: StoredAttempt): ConfirmedBooking {
  const service = serviceOf(item.request.serviceId);
  const person = MOCK_PEOPLE.find((p) => p.id === item.memberId);
  const start = new Date(item.request.startsAt);
  return {
    // the backend's format: GLY- and 16 hex characters
    code: `GLY-${item.attempt.id.replace(/-/g, '').slice(0, 16).toUpperCase()}`,
    startsAt: item.request.startsAt,
    endsAt: new Date(start.getTime() + service.minutes * 60_000).toISOString(),
    serviceName: service.name,
    memberId: item.memberId,
    memberName: person?.name ?? '',
    price: service.price,
    depositPaid: item.depositPaid,
    address: '14 Admiralty Way, Lekki, Lagos',
    // the booking's own page (/visit/:token) reads it back with mockBookedVisit
    visitToken: item.attempt.id,
  };
}

/** after the phone is checked: book, or ask about the deposit */
function next(item: StoredAttempt): NextStep {
  if (item.booking) return { kind: 'booked', booking: item.booking };
  const service = serviceOf(item.request.serviceId);
  const { need, amount } = service.deposit;
  if (need !== 'none' && item.depositPaid === 0) {
    if (need === 'optional' && item.email === null) return { kind: 'deposit-choice', amount };
    if (!item.email) return { kind: 'email-required', amount };
    const reference = `mock-${item.attempt.id}`;
    return { kind: 'payment-required', amount, checkoutUrl: `${window.location.origin}${import.meta.env.BASE_URL.replace(/\/$/, '')}/book/${item.slug}/paid?reference=${reference}` };
  }
  item.booking = bookingFrom(item);
  return { kind: 'booked', booking: item.booking };
}

function findAttempt(attempt: BookingAttempt): StoredAttempt {
  const store = readStore();
  const item = store[attempt.id];
  if (!item || item.attempt.token !== attempt.token) throw new AuthApiError('unauthorized', 'Invalid booking attempt credential');
  if (Date.now() > Date.parse(item.attempt.expiresAt) && !item.booking) throw new AuthApiError('conflict', 'The attempt expired');
  return item;
}

function save(item: StoredAttempt) {
  const store = readStore();
  store[item.attempt.id] = item;
  writeStore(store);
}

/** a booking made through these steps, as the calendar would hold it, for its /visit/:token pages */
export function mockBookedVisit(token: string): CalendarBooking | null {
  const item = readStore()[token];
  if (!item?.booking) return null;
  const person = MOCK_PEOPLE.find((p) => p.id === item.memberId);
  return {
    id: token,
    startsAt: item.booking.startsAt,
    endsAt: item.booking.endsAt,
    service: item.booking.serviceName,
    customerFirstName: item.request.name.split(' ')[0] ?? item.request.name,
    status: 'confirmed',
    staffId: item.memberId,
    staffName: person?.name ?? item.booking.memberName,
    customerPhone: item.request.phone,
    bookedVia: 'link',
    depositPaid: item.depositPaid,
  };
}

export const mockCustomerBookingApi: CustomerBookingApi = {
  async getBusiness(slug) {
    await wait(350);
    known(slug);
    const { name, trade, location, hours, logo } = mockPublishedProfile();
    const day = (hours ?? DEFAULT_HOURS)[weekdayOfDate(new Date())];
    const business: BookingBusiness = {
      slug: mockSlug(),
      name: name ?? 'My business',
      logoUrl: logo?.kind === 'photo' ? logo.url : null,
      trade: trade ?? null,
      area: location?.area ?? 'Lekki, Lagos',
      verified: true,
      today: day.open ? { opens: day.opens, closes: day.closes } : null,
    };
    return business;
  },

  async listServices(slug) {
    await wait(350);
    known(slug);
    return services();
  },

  async listProviders(slug, serviceId) {
    await wait(350);
    known(slug);
    serviceOf(serviceId);
    const today = lagosDateKey(new Date());
    const people: Provider[] = peopleFor(serviceId).map((person) => ({
      id: person.id,
      name: person.name,
      role: person.role,
      photoUrl: null,
      nextFreeAt: nextFree(serviceId, person.id, today),
    }));
    // the owner last, like the design
    return people.sort((a, b) => Number(a.role === 'owner') - Number(b.role === 'owner'));
  },

  async getDays(slug, serviceId, memberId, from, to) {
    await wait(250);
    known(slug);
    const days: BookingDay[] = [];
    for (let key = from; key <= to; key = addDaysToKey(key, 1)) {
      const { status } = timesOn(serviceId, memberId, key);
      days.push({ date: key, status, nextFreeAt: status === 'full' ? nextFree(serviceId, memberId, addDaysToKey(key, 1)) : null });
    }
    return days;
  },

  async getTimes(slug, serviceId, memberId, date) {
    await wait(250);
    known(slug);
    return timesOn(serviceId, memberId, date);
  },

  async startAttempt(slug, request, key) {
    await wait(600);
    known(slug);
    serviceOf(request.serviceId);
    const store = readStore();
    const repeat = Object.values(store).find((item) => item.attempt.id === key);
    if (repeat) return repeat.attempt;
    const memberId = request.memberId ?? whoIsFree(request.serviceId, request.startsAt) ?? peopleFor(request.serviceId)[0]?.id;
    if (!memberId) throw new AuthApiError('not-found', 'No eligible member');
    const attempt: BookingAttempt = {
      id: key,
      token: crypto.randomUUID(),
      expiresAt: new Date(Date.now() + HOLD_MS).toISOString(),
      resendAt: Date.now() + RESEND_MS,
      channel: 'whatsapp',
      slug,
    };
    save({ attempt, slug, request, memberId, wrongTries: 0, verified: false, email: null, depositPaid: 0, booking: null });
    return attempt;
  },

  async resendCode(attempt, channel) {
    await wait(400);
    const item = findAttempt(attempt);
    if (Date.now() < item.attempt.resendAt) throw new AuthApiError('too-many', 'Too many resends', item.attempt.resendAt);
    item.attempt = { ...item.attempt, channel, resendAt: Date.now() + RESEND_MS };
    save(item);
    return { channel, resendAt: item.attempt.resendAt };
  },

  async verifyCode(attempt, code) {
    await wait(600);
    if (code === EXPIRED_CODE) return { status: 'expired' };
    let item: StoredAttempt;
    try {
      item = findAttempt(attempt);
    } catch (error) {
      if (error instanceof AuthApiError && error.code === 'conflict') return { status: 'expired' };
      throw error;
    }
    if (code !== CODE) {
      item.wrongTries += 1;
      save(item);
      if (item.wrongTries >= MAX_TRIES) throw new AuthApiError('too-many', 'Too many attempts');
      return { status: 'wrong', triesLeft: MAX_TRIES - item.wrongTries };
    }
    item.verified = true;
    if (lagosMinutes(item.request.startsAt) === TAKEN_MINUTES && !item.booking) {
      const key = lagosDateKey(item.request.startsAt);
      const person = MOCK_PEOPLE.find((p) => p.id === item.memberId);
      const free = timesOn(item.request.serviceId, item.memberId, key).times.filter((time) => time.available && time.startsAt !== item.request.startsAt);
      // the closest three, either side
      const target = Date.parse(item.request.startsAt);
      const alternatives = free
        .map((time) => time.startsAt)
        .sort((a, b) => Math.abs(Date.parse(a) - target) - Math.abs(Date.parse(b) - target))
        .slice(0, 3)
        .sort();
      save(item);
      return { status: 'ok', next: { kind: 'select-time', alternatives, memberName: person?.name ?? null } };
    }
    const step = next(item);
    save(item);
    return { status: 'ok', next: step };
  },

  async chooseTime(attempt, startsAt, memberId) {
    await wait(500);
    const item = findAttempt(attempt);
    if (!item.verified) throw new AuthApiError('conflict', 'The phone is not verified yet');
    item.request = { ...item.request, startsAt, memberId: memberId ?? item.request.memberId };
    if (memberId) item.memberId = memberId;
    const step = next(item);
    save(item);
    return step;
  },

  async chooseDeposit(attempt, pay, email) {
    await wait(500);
    const item = findAttempt(attempt);
    const { need } = serviceOf(item.request.serviceId).deposit;
    if (!pay && need === 'required') throw new AuthApiError('conflict', 'This deposit is required');
    if (!pay) {
      item.booking = bookingFrom(item);
      save(item);
      return { kind: 'booked', booking: item.booking };
    }
    item.email = email ?? item.email ?? '';
    if (!item.email) {
      save(item);
      return { kind: 'email-required', amount: serviceOf(item.request.serviceId).deposit.amount };
    }
    const step = next(item);
    save(item);
    return step;
  },

  async resume(attempt) {
    await wait(400);
    const item = findAttempt(attempt);
    const step = next(item);
    save(item);
    return step;
  },

  async checkPayment(reference) {
    await wait(700);
    const id = reference.replace(/^mock-/, '');
    const store = readStore();
    const item = store[id];
    if (!item) return 'failed';
    if (item.request.phone.endsWith('0000') && !item.failedOnce) {
      writeStore({ ...store, [id]: { ...item, failedOnce: true } });
      return 'failed';
    }
    item.depositPaid = serviceOf(item.request.serviceId).deposit.amount;
    item.booking = bookingFrom(item);
    writeStore({ ...store, [id]: item });
    return 'paid';
  },
};
