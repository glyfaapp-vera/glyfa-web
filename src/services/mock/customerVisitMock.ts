// the customer's side of a booking on the calendar's mock bookings. the link's token is the booking's
// id: /visit/c2 is Ada's braids in a few days (free to change), /visit/b1 is today's. finish b1's job
// as the owner with "Ask to confirm" on, then open /visit/b1 to confirm it

import { AuthApiError } from '../authTypes';
import type { CalendarBooking } from '../availabilityTypes';
import type { CustomerVisit, CustomerVisitApi, CustomerVisitStatus } from '../customerVisitTypes';
import type { Job } from '../jobTypes';
import { MOCK_CALENDAR_BOOKINGS, MOCK_PEOPLE } from './availabilityMock';
import { mockSlug } from './bookingLinkMock';
import { mockCustomerBookingApi } from './customerBookingMock';
import { mockPriceOf } from './jobMock';
import { jobOf, saveJob } from './jobStore';
import { MOCK_CUSTOMER_IDS, mockPrefsOf, mockSavePrefs } from './messageMock';
import { mockServiceCatalog } from './serviceMock';

/** the saved customer behind the booking, or one keyed by the booking for a first-time customer */
const customerOf = (booking: CalendarBooking) => MOCK_CUSTOMER_IDS[booking.customerFirstName] ?? `booking-${booking.id}`;

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));
/** changes and cancelling are free up to this long before */
const FREE_MS = 24 * 3_600_000;

function find(token: string): CalendarBooking {
  const found = MOCK_CALENDAR_BOOKINGS.find((item) => item.id === token);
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
