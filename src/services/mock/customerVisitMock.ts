// the customer's side of a booking on the calendar's mock bookings. the link's token is the booking's
// id: /visit/c2 is Ada's braids in a few days (free to change), /visit/b1 is today's. finish b1's job
// as the owner with "Ask to confirm" on, then open /visit/b1 to confirm it. a booking made on the
// mock booking steps opens too, by its attempt id. "Booked here before?" (C-14.0) takes any number:
// one that booked before finds that visit, any other finds Ada's; the code is 123456

import { AuthApiError } from '../authTypes';
import type { CalendarBooking } from '../availabilityTypes';
import type { CustomerVisit, CustomerVisitApi, CustomerVisitStatus } from '../customerVisitTypes';
import type { Job } from '../jobTypes';
import { MOCK_CALENDAR_BOOKINGS, MOCK_PEOPLE } from './availabilityMock';
import { mockSlug } from './bookingLinkMock';
import { mockBookedVisit, mockCustomerBookingApi } from './customerBookingMock';
import { mockPriceOf } from './jobMock';
import { jobOf, saveJob } from './jobStore';
import { MOCK_CUSTOMER_IDS, mockPrefsOf, mockSavePrefs } from './messageMock';
import { mockServiceCatalog } from './serviceMock';
import { addDaysToKey, lagosDateKey, lagosMinutes } from '@/lib/lagosTime';
import type { ConfirmedBooking } from '../customerBookingTypes';

const RETURNING_CODE = '123456';
const RETURNING_TRIES = 5;
const RETURNING_HOLD_MS = 10 * 60_000;
const RETURNING_RESEND_MS = 30_000;
/** code checks in progress, by id: the visit they open, the wrong tries, when it runs out */
const returning = new Map<string, { visit: string; tries: number; until: number }>();

/** their latest visit that's been, for "Booked here before?" */
function lastVisitOf(phone: string): CalendarBooking | null {
  const now = Date.now();
  const past = (items: CalendarBooking[]) => items.filter((item) => item.status !== 'cancelled' && Date.parse(item.startsAt) < now).sort((a, b) => Date.parse(b.startsAt) - Date.parse(a.startsAt));
  return past(MOCK_CALENDAR_BOOKINGS.filter((item) => item.customerPhone === phone))[0] ?? past(MOCK_CALENDAR_BOOKINGS.filter((item) => item.customerFirstName === 'Ada'))[0] ?? null;
}

/** the saved customer behind the booking, or one keyed by the booking for a first-time customer */
const customerOf = (booking: CalendarBooking) => MOCK_CUSTOMER_IDS[booking.customerFirstName] ?? `booking-${booking.id}`;

/** the sample customers' usual gaps, as the visit page knows them */
const GAPS: Record<string, number> = { Ada: 42, Tola: 35, Kemi: 42, Funke: 35 };

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));
/** changes and cancelling are free up to this long before */
const FREE_MS = 24 * 3_600_000;

function find(token: string): CalendarBooking {
  const found = MOCK_CALENDAR_BOOKINGS.find((item) => item.id === token) ?? mockBookedVisit(token);
  if (!found) throw new AuthApiError('not-found', 'This link isn’t valid any more');
  return found;
}

function statusOf(booking: CalendarBooking, job: Job | null): CustomerVisitStatus {
  if (booking.status === 'cancelled') return 'cancelled';
  if (job?.confirmedAt) return 'confirmed';
  if (job?.issue) return 'questioned';
  if (job?.finishedAt && job.sentAt) return 'to-confirm';
  if (job || Date.now() >= Date.parse(booking.startsAt)) return 'past';
  return 'booked';
}

/** a booking code that stays the same for the same booking */
const codeOf = (id: string) => `GLY-${String(1000 + ([...id].reduce((sum, char) => sum * 31 + char.charCodeAt(0), 7) % 9000)).padStart(4, '0')}`;

async function toVisit(booking: CalendarBooking): Promise<CustomerVisit> {
  const job = jobOf(booking);
  const freeUntil = Date.parse(booking.startsAt) - FREE_MS;
  const service = mockServiceCatalog().find((item) => item.name === booking.service);
  const price = job?.price ?? mockPriceOf(booking.service) ?? 0;
  return {
    token: booking.id,
    business: await mockCustomerBookingApi.getBusiness(mockSlug()),
    ownerFirstName: MOCK_PEOPLE.find((person) => person.role === 'owner')?.name ?? 'the owner',
    customerFirstName: booking.customerFirstName,
    serviceId: service?.id ?? '',
    service: booking.service,
    memberId: booking.staffId,
    staffName: booking.staffName,
    startsAt: booking.startsAt,
    endsAt: booking.endsAt,
    price,
    code: codeOf(booking.id),
    status: statusOf(booking, job),
    freeUntil: Date.now() < freeUntil ? new Date(freeUntil).toISOString() : null,
    job: job?.finishedAt ? { extras: job.extras, total: job.price + job.extras.reduce((sum, extra) => sum + extra.price, 0), paidBy: job.paidBy } : null,
  };
}

function toConfirm(booking: CalendarBooking): Job {
  const job = jobOf(booking);
  if (!job || statusOf(booking, job) !== 'to-confirm') throw new AuthApiError('conflict', 'There’s nothing to confirm on this visit');
  return job;
}

export const mockCustomerVisitApi: CustomerVisitApi = {
  support: { manage: true },

  async getVisit(token) {
    await wait(350);
    return toVisit(find(token));
  },

  async changeTime(token, startsAt) {
    await wait(600);
    const booking = find(token);
    const visit = await toVisit(booking);
    if (visit.status !== 'booked' || !visit.freeUntil) throw new AuthApiError('conflict', 'This booking can’t be changed online any more');
    const date = startsAt.slice(0, 10);
    const times = await mockCustomerBookingApi.getTimes(mockSlug(), visit.serviceId, booking.staffId, date).catch(() => null);
    if (times && !times.times.some((item) => item.startsAt === startsAt && item.available)) throw new AuthApiError('conflict', 'That time was just taken');
    const length = Date.parse(booking.endsAt) - Date.parse(booking.startsAt);
    booking.startsAt = startsAt;
    booking.endsAt = new Date(Date.parse(startsAt) + length).toISOString();
    return toVisit(booking);
  },

  async cancel(token, why) {
    await wait(500);
    const booking = find(token);
    const visit = await toVisit(booking);
    if (visit.status !== 'booked') throw new AuthApiError('conflict', 'This booking can’t be cancelled any more');
    if (!visit.freeUntil && !why) throw new AuthApiError('server', 'Tell them why you’re cancelling');
    booking.status = 'cancelled';
    return toVisit(booking);
  },

  async confirmJob(token) {
    await wait(500);
    const booking = find(token);
    const job = toConfirm(booking);
    saveJob(booking, { ...job, confirmedAt: new Date().toISOString(), confirmedBy: 'customer' });
    return toVisit(booking);
  },

  async getRebook(token) {
    await wait(400);
    const booking = find(token);
    const service = mockServiceCatalog().find((item) => item.name === booking.service);
    if (!service) throw new AuthApiError('not-found', 'That service isn’t offered any more');
    const gap = GAPS[booking.customerFirstName] ?? null;
    const today = lagosDateKey(new Date());
    const target = addDaysToKey(lagosDateKey(booking.startsAt), gap ?? 28);
    const from = target < today || addDaysToKey(target, -7) < today ? today : addDaysToKey(target, -7);
    const clock = lagosMinutes(booking.startsAt);
    // the next six weeks at once, then the first nine days with room, at the same time when it's free
    const days = Array.from({ length: 42 }, (_, index) => addDaysToKey(from, index));
    const found = await Promise.all(days.map((day) => mockCustomerBookingApi.getTimes(mockSlug(), service.id, booking.staffId, day).catch(() => null)));
    const times = found
      .map((result) => {
        const open = result?.times.filter((item) => item.available) ?? [];
        return (open.find((item) => lagosMinutes(item.startsAt) === clock) ?? open[0])?.startsAt;
      })
      .filter((iso): iso is string => Boolean(iso))
      .slice(0, 9);
    return { serviceId: service.id, service: service.name, minutes: service.minutes, price: service.price, staffId: booking.staffId, staffName: booking.staffName, staffPhotoUrl: null, usualGapDays: gap, times };
  },

  async rebook(token, startsAt) {
    await wait(700);
    const from = find(token);
    const service = mockServiceCatalog().find((item) => item.name === from.service);
    if (!service) throw new AuthApiError('not-found', 'That service isn’t offered any more');
    const times = await mockCustomerBookingApi.getTimes(mockSlug(), service.id, from.staffId, lagosDateKey(startsAt)).catch(() => null);
    if (!times?.times.some((item) => item.startsAt === startsAt && item.available)) throw new AuthApiError('conflict', 'That time was just taken');
    const id = `r${Date.now()}`;
    const endsAt = new Date(Date.parse(startsAt) + service.minutes * 60_000).toISOString();
    MOCK_CALENDAR_BOOKINGS.push({ id, startsAt, endsAt, service: service.name, customerFirstName: from.customerFirstName, status: 'confirmed', staffId: from.staffId, staffName: from.staffName, customerPhone: from.customerPhone, bookedVia: 'link' });
    const booking: ConfirmedBooking = { code: codeOf(id), startsAt, endsAt, serviceName: service.name, memberId: from.staffId, memberName: from.staffName, price: service.price, depositPaid: 0, address: null, visitToken: id };
    return { status: 'booked', booking };
  },

  async findReturning(_slug, phone) {
    await wait(600);
    const visit = lastVisitOf(phone);
    if (!visit) throw new AuthApiError('not-found', 'No booking with that number');
    const id = crypto.randomUUID();
    returning.set(id, { visit: visit.id, tries: 0, until: Date.now() + RETURNING_HOLD_MS });
    return { id, token: id, channel: 'whatsapp', resendAt: Date.now() + RETURNING_RESEND_MS };
  },

  async resendReturning(check, channel) {
    await wait(400);
    const item = returning.get(check.id);
    if (!item || Date.now() > item.until) throw new AuthApiError('conflict', 'The code ran out');
    if (Date.now() < check.resendAt) throw new AuthApiError('too-many', 'Too many resends', check.resendAt);
    return { ...check, channel, resendAt: Date.now() + RETURNING_RESEND_MS };
  },

  async verifyReturning(check, code) {
    await wait(600);
    const item = returning.get(check.id);
    if (!item || Date.now() > item.until) return { status: 'expired' };
    if (code !== RETURNING_CODE) {
      item.tries += 1;
      if (item.tries >= RETURNING_TRIES) throw new AuthApiError('too-many', 'Too many attempts');
      return { status: 'wrong', triesLeft: RETURNING_TRIES - item.tries };
    }
    returning.delete(check.id);
    return { status: 'ok', visitToken: item.visit };
  },

  async getContactPrefs(token) {
    await wait(300);
    const prefs = mockPrefsOf(customerOf(find(token)));
    return prefs ? { channel: prefs.channel, reminders: prefs.reminders, offers: prefs.offers } : { channel: 'whatsapp', reminders: true, offers: false };
  },

  async saveContactPrefs(token, prefs) {
    await wait(450);
    const booking = find(token);
    mockSavePrefs(customerOf(booking), prefs);
    return { ...prefs };
  },

  async reportIssue(token, { reasons, note }) {
    await wait(500);
    const booking = find(token);
    const job = toConfirm(booking);
    if (!reasons.length) throw new AuthApiError('server', 'Pick what went wrong');
    saveJob(booking, { ...job, issue: { reasons, note: note.trim(), at: new Date().toISOString() } });
    return toVisit(booking);
  },
};
