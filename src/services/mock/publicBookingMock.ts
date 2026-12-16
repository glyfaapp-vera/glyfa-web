// the customer booking page on mock data. the link is /book/ngozi-s-hair-studio/<service>/<staff>,
// e.g. /book/ngozi-s-hair-studio/s1/m2 for Braids with Chioma.
// paying for a 2:00pm slot always loses to someone who paid a moment earlier, to show M-15.3a.
// going back from "You're booked" and paying again shows M-15.3b

import { depositAmount } from '@/flows/services/serviceRules';
import { addDays, openTimes } from '@/lib/availability';
import { addMinutesIso, dateKeyOf, firstClash, HOLD_MINUTES, holdActive, isoAt } from '@/lib/slots';
import { AuthApiError } from '../authTypes';
import type { CalendarBooking } from '../availabilityTypes';
import type { BookingPage, ConfirmedBooking, PayResult, PublicBookingApi, SlotHold, SlotOffer } from '../publicBookingTypes';
import { MOCK_CALENDAR_BOOKINGS, MOCK_PEOPLE, mockAvailabilityOf, mockBusyAsBookings } from './availabilityMock';
import { MOCK_BOOKING_SLUG } from './businessMock';
import { mockServiceCatalog, mockStaffDoes } from './serviceMock';
import { ledger, logEvent } from './slotLedger';

const BUSINESS = { name: 'Ngozi’s Hair Studio', area: 'Lekki, Lagos' };
/** the rival who pays for 2:00pm first */
const RIVAL = 'Funke';

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

function page(slug: string, serviceId: string, staffId: string): BookingPage {
  if (slug !== MOCK_BOOKING_SLUG) throw new AuthApiError('not-found', 'No booking page at this link');
  const service = mockServiceCatalog().find((item) => item.id === serviceId);
  const staff = MOCK_PEOPLE.find((person) => person.id === staffId);
  if (!service || !staff || !mockStaffDoes(staffId, serviceId)) throw new AuthApiError('not-found', 'This service is not offered with this person');
  return {
    business: BUSINESS,
    service: { id: service.id, name: service.name, minutes: service.minutes, price: service.price, deposit: depositAmount(service), depositOptional: service.depositMode === 'optional' },
    staff: { id: staff.id, name: staff.name },
  };
}

/** ISO starts on a date that fit the whole service */
export function mockFreeStarts(staffId: string, minutes: number, key: string, now = new Date(), exceptHoldId?: string): string[] {
  const availability = mockAvailabilityOf(staffId);
  if (!availability) return [];
  return openTimes(availability, mockBusyAsBookings(now, exceptHoldId), key, now, 30, minutes).map((time) => isoAt(key, time));
}

/** two more times with the same person that day, then the same time with someone else */
function alternatives(hold: Pick<SlotHold, 'startsAt' | 'staff' | 'service'>): SlotOffer[] {
  const key = dateKeyOf(hold.startsAt);
  const same = mockFreeStarts(hold.staff.id, hold.service.minutes, key);
  const later = same.filter((iso) => iso > hold.startsAt);
  const picks = [...later, ...same.filter((iso) => iso < hold.startsAt).reverse()].slice(0, 2);
  const offers: SlotOffer[] = picks.sort().map((startsAt) => ({ staffId: hold.staff.id, staffName: hold.staff.name, startsAt }));
  for (const person of MOCK_PEOPLE) {
    if (person.id === hold.staff.id || !mockStaffDoes(person.id, hold.service.id)) continue;
    const theirs = mockFreeStarts(person.id, hold.service.minutes, key);
    const nearest = theirs.find((iso) => iso >= hold.startsAt) ?? theirs[theirs.length - 1];
    if (nearest) {
      offers.push({ staffId: person.id, staffName: person.name, startsAt: nearest });
      break;
    }
  }
  return offers;
}

function confirmedFrom(booking: CalendarBooking, receipt: string, depositPaid: number): ConfirmedBooking {
  return {
    id: booking.id,
    receipt,
    startsAt: booking.startsAt,
    endsAt: booking.endsAt,
    staffName: booking.staffName,
    serviceName: booking.service,
    depositPaid,
  };
}

const receipts = new Map<string, ConfirmedBooking>();

/** confirms a hold, with its deposit or without */
async function book(slug: string, holdId: string, requestId: string, paying: boolean): Promise<PayResult> {
  await wait(900);
  if (slug !== MOCK_BOOKING_SLUG) throw new AuthApiError('not-found', 'No booking page at this link');

  // the same request again, or another request for a hold that's already paid
  const firstId = ledger.payments.get(requestId) ?? ledger.paidHolds.get(holdId);
  const first = firstId ? receipts.get(firstId) : undefined;
  if (first) {
    // the owner's log calls it a repeated payment, so only when there was one
    if (first.depositPaid > 0) logEvent(first.id, { kind: 'repeat-ignored', at: new Date().toISOString() });
    return { status: 'already-paid', booking: structuredClone(first) };
  }

  const hold = ledger.holds.find((item) => item.id === holdId);
  if (!hold) throw new AuthApiError('not-found', 'This hold has ended');
  const now = new Date();
  const rivalWins = new Date(hold.startsAt).getHours() === 14 && new Date(hold.startsAt).getMinutes() === 0;
  const clash = firstClash(
    { staffId: hold.staff.id, startsAt: hold.startsAt, endsAt: hold.endsAt },
    MOCK_CALENDAR_BOOKINGS.filter((item) => item.status !== 'cancelled'),
  );

  if (!holdActive(hold, now) || rivalWins || clash) {
    ledger.holds = ledger.holds.filter((item) => item.id !== holdId);
    if (rivalWins && !clash) {
      MOCK_CALENDAR_BOOKINGS.push({
        id: `w${Date.now()}`,
        startsAt: hold.startsAt,
        endsAt: hold.endsAt,
        service: hold.service.name,
        customerFirstName: RIVAL,
        status: 'confirmed',
        staffId: hold.staff.id,
        staffName: hold.staff.name,
      });
    }
    return { status: 'taken', alternatives: alternatives(hold) };
  }

  const booking: CalendarBooking = {
    id: `w${Date.now()}`,
    startsAt: hold.startsAt,
    endsAt: hold.endsAt,
    service: hold.service.name,
    // DESIGN-PENDING: the page before "Pick a time" should ask who's booking
    customerFirstName: 'New customer',
    status: 'confirmed',
    staffId: hold.staff.id,
    staffName: hold.staff.name,
  };
  MOCK_CALENDAR_BOOKINGS.push(booking);
  const deposit = paying ? hold.service.deposit : 0;
  const receipt = `GLY-${ledger.nextReceipt++}`;
  const confirmed = confirmedFrom(booking, receipt, deposit);
  receipts.set(booking.id, confirmed);
  ledger.payments.set(requestId, booking.id);
  ledger.paidHolds.set(holdId, booking.id);

  const paidAt = now.toISOString();
  const heldAt = addMinutesIso(hold.expiresAt, -HOLD_MINUTES);
  logEvent(booking.id, { kind: 'held', at: heldAt, minutes: HOLD_MINUTES });
  if (deposit > 0) logEvent(booking.id, { kind: 'paid', at: paidAt, amount: deposit });
  logEvent(booking.id, { kind: 'confirmed', at: paidAt, receipt });
  return { status: 'booked', booking: structuredClone(confirmed) };
}

export const mockPublicBookingApi: PublicBookingApi = {
  async getBookingPage(slug, serviceId, staffId) {
    await wait(350);
    return page(slug, serviceId, staffId);
  },

  async getOpenDays(slug, serviceId, staffId, from, to) {
    await wait(300);
    const { service } = page(slug, serviceId, staffId);
    const days: string[] = [];
    for (let key = from; key <= to; key = addDays(key, 1)) {
      if (mockFreeStarts(staffId, service.minutes, key).length) days.push(key);
    }
    return days;
  },

  async getTimes(slug, serviceId, staffId, date) {
    await wait(350);
    const { service } = page(slug, serviceId, staffId);
    return mockFreeStarts(staffId, service.minutes, date);
  },

  async holdSlot(slug, { serviceId, staffId, startsAt }) {
    await wait(450);
    const { service, staff } = page(slug, serviceId, staffId);
    const request = { startsAt, staff, service };
    if (!mockFreeStarts(staffId, service.minutes, dateKeyOf(startsAt)).includes(startsAt)) {
      return { status: 'taken', alternatives: alternatives(request) };
    }
    const hold: SlotHold = {
      id: `hold${Date.now()}`,
      startsAt,
      endsAt: addMinutesIso(startsAt, service.minutes),
      expiresAt: addMinutesIso(new Date().toISOString(), HOLD_MINUTES),
      staff,
      service,
    };
    ledger.holds.push(hold);
    return { status: 'held', hold: structuredClone(hold) };
  },

  async releaseHold(slug, holdId) {
    await wait(200);
    if (slug !== MOCK_BOOKING_SLUG) throw new AuthApiError('not-found', 'No booking page at this link');
    ledger.holds = ledger.holds.filter((hold) => hold.id !== holdId || ledger.paidHolds.has(hold.id));
  },

  payDeposit: (slug, holdId, requestId) => book(slug, holdId, requestId, true),

  async bookWithoutDeposit(slug, holdId, requestId) {
    const hold = ledger.holds.find((item) => item.id === holdId);
    if (hold && hold.service.deposit > 0 && !hold.service.depositOptional) throw new AuthApiError('forbidden', 'This service needs its deposit');
    return book(slug, holdId, requestId, false);
  },
};
