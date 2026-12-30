// customers coming back (C-14) and their contact choices (X-05.1), with the customer's own sign-in
// (see customerSession): Booked here before? signs the phone in, their last visit here opens Book
// again, and booking keeps a sign-in for that business for its contact choices.
// TODO(backend): no route to open a booking from its link, change its time, cancel it, or confirm or
// question the finished job (C-10, C-12). a booking made on this device is kept here so its pages open

import { AuthApiError } from '../authTypes';
import type { BookingAttempt } from '../customerBookingTypes';
import type { CustomerVisit, CustomerVisitApi, RebookOffer, ReturningCheck } from '../customerVisitTypes';
import { HttpError, apiRequest } from '../http';
import type { ContactPrefs } from '../messageTypes';
import { call } from './authReal';
import { realCustomerBookingApi, toAttempt, toNextStep } from './customerBookingReal';
import { customerRequest, rememberBooking, saveBusinessSession, savePhoneSession, visitRecord, type ApiCustomerSession, type Scope } from './customerSession';

const SESSION = '/customer-booking/customer-session';
const RESEND_MS = 30_000;
const PHONE: Scope = { kind: 'phone' };
const naira = (kobo: number | null | undefined) => Math.round((kobo ?? 0) / 100);
const notYet = (what: string) => () => Promise.reject(new AuthApiError('server', `${what} is not available yet`));

export interface ApiPastBooking {
  id: string;
  bookingCode?: string;
  status: string;
  startsAt: string;
  endsAt: string;
  business: { id: string; name: string; slug: string };
  service: { id: string; name?: string | null; image?: string | null };
  staff: { id: string; name: string } | null;
  priceKobo: number;
}

export interface ApiPastBookingDetail {
  id: string;
  business: { id: string; name: string; slug: string };
  /** the name is sometimes missing (staging, 2026-12-30): it's looked up from the business's services then */
  service: { id: string; name?: string | null; description?: string | null; includedItems?: string[]; durationInMinutes: number };
  staff: { id: string; name: string } | null;
  startsAt: string;
  endsAt: string;
  previousPriceKobo: number;
  currentPriceKobo: number;
  nextFreeTimes: { startsAt: string; endsAt?: string }[];
}

interface ApiPrefs {
  communicationChannel: 'whatsapp' | 'sms';
  remindersEnabled: boolean;
  agreedToMarketing: boolean;
}

/** the slug and phone the code was sent for, kept in the check's token */
const checkOf = (check: ReturningCheck): { slug: string; phone: string } => JSON.parse(check.token) as { slug: string; phone: string };

async function sendCode(slug: string, phone: string, channel: ReturningCheck['channel']): Promise<ReturningCheck> {
  const sent = await apiRequest<{ challengeId: string; phoneNumber: string }>(`${SESSION}/sign-in`, { method: 'POST', body: { phoneNumber: phone, deliveryMode: channel }, anonymous: true });
  return { id: sent.challengeId, token: JSON.stringify({ slug, phone: sent.phoneNumber || phone }), channel, resendAt: Date.now() + RESEND_MS };
}

async function pastBookings(): Promise<ApiPastBooking[]> {
  const all: ApiPastBooking[] = [];
  for (let page = 1; page <= 20; page++) {
    const read = await customerRequest<{ bookings: ApiPastBooking[]; pagination?: { totalPages: number } }>(PHONE, `${SESSION}/bookings?page=${page}&limit=100`);
    all.push(...read.bookings);
    if (page >= (read.pagination?.totalPages ?? 1)) break;
  }
  return all;
}

/** their last visit at this business: the latest that's been, else the latest booked */
export function lastVisitAt(bookings: readonly ApiPastBooking[], slug: string, now = Date.now()): ApiPastBooking | null {
  const here = bookings.filter((booking) => booking.business.slug === slug && !/cancel|no.?show/i.test(booking.status));
  const newest = (list: ApiPastBooking[]) => [...list].sort((a, b) => b.startsAt.localeCompare(a.startsAt))[0] ?? null;
  return newest(here.filter((booking) => Date.parse(booking.startsAt) <= now)) ?? newest(here);
}

const firstName = (name: string) => name.trim().split(/\s+/)[0] ?? '';

async function visitFromRecord(token: string): Promise<CustomerVisit | null> {
  const record = visitRecord(token);
  if (!record) return null;
  const business = await realCustomerBookingApi.getBusiness(record.slug);
  return {
    token,
    business,
    ownerFirstName: business.name,
    customerFirstName: firstName(record.customerName),
    serviceId: '',
    service: record.serviceName,
    memberId: '',
    staffName: record.memberName ?? '',
    startsAt: record.startsAt,
    endsAt: record.endsAt,
    price: record.price,
    code: record.code,
    status: Date.parse(record.startsAt) > Date.now() ? 'booked' : 'past',
    freeUntil: null,
    job: null,
  };
}

/** a past booking, with its service's name filled in when the backend left it out */
async function readPast(token: string): Promise<ApiPastBookingDetail> {
  const detail = await customerRequest<ApiPastBookingDetail>(PHONE, `${SESSION}/bookings/${encodeURIComponent(token)}`);
  if (detail.service.name) return detail;
  const services = await realCustomerBookingApi.listServices(detail.business.slug).catch(() => []);
  return { ...detail, service: { ...detail.service, name: services.find((service) => service.id === detail.service.id)?.name ?? '' } };
}

async function visitFromPast(token: string): Promise<CustomerVisit> {
  const detail = await readPast(token);
  const business = await realCustomerBookingApi.getBusiness(detail.business.slug);
  return {
    token,
    business,
    ownerFirstName: business.name,
    customerFirstName: '',
    serviceId: detail.service.id,
    service: detail.service.name ?? '',
    memberId: detail.staff?.id ?? '',
    staffName: detail.staff?.name ?? '',
    startsAt: detail.startsAt,
    endsAt: detail.endsAt,
    price: naira(detail.previousPriceKobo),
    code: '',
    status: Date.parse(detail.startsAt) > Date.now() ? 'booked' : 'past',
    freeUntil: null,
    job: null,
  };
}

export function toRebookOffer(detail: ApiPastBookingDetail): RebookOffer {
  return {
    serviceId: detail.service.id,
    service: detail.service.name ?? '',
    minutes: detail.service.durationInMinutes,
    // what it costs now, not what they paid last time
    price: naira(detail.currentPriceKobo),
    staffId: detail.staff?.id ?? '',
    staffName: detail.staff?.name ?? '',
    staffPhotoUrl: null,
    usualGapDays: null,
    times: detail.nextFreeTimes.map((time) => time.startsAt),
  };
}

/** the business a visit token belongs to, for its sign-in */
async function slugOf(token: string): Promise<string> {
  const record = visitRecord(token);
  if (record) return record.slug;
  return (await customerRequest<ApiPastBookingDetail>(PHONE, `${SESSION}/bookings/${encodeURIComponent(token)}`)).business.slug;
}

const toPrefs = (prefs: ApiPrefs): ContactPrefs => ({ channel: prefs.communicationChannel === 'sms' ? 'sms' : 'whatsapp', reminders: prefs.remindersEnabled, offers: prefs.agreedToMarketing });

export const realCustomerVisitApi: CustomerVisitApi = {
  support: { manage: false },

  getVisit: (token) =>
    call(async () => {
      const kept = await visitFromRecord(token);
      if (kept) return kept;
      try {
        return await visitFromPast(token);
      } catch (error) {
        // no sign-in on this device, or not theirs: the link can't open it yet
        if (error instanceof HttpError && [401, 403, 404].includes(error.status)) throw new AuthApiError('not-found', 'This link can’t be opened here');
        throw error;
      }
    }),

  changeTime: notYet('Changing the time'),
  cancel: notYet('Cancelling'),
  confirmJob: notYet('Confirming'),
  reportIssue: notYet('Sending this'),

  getRebook: (token) => call(async () => toRebookOffer(await readPast(token)), { 401: 'not-found' }),

  rebook: (token, startsAt) =>
    call(
      async () => {
        const detail = await customerRequest<ApiPastBookingDetail>(PHONE, `${SESSION}/bookings/${encodeURIComponent(token)}`);
        const slug = detail.business.slug;
        const answer = await customerRequest<unknown>(PHONE, `${SESSION}/bookings/${encodeURIComponent(token)}/rebook`, {
          method: 'POST',
          body: { startsAt },
          headers: { 'Idempotency-Key': `${token}-${startsAt}` },
        });
        const session = (answer as { customerSession?: ApiCustomerSession | null } | null)?.customerSession;
        saveBusinessSession(slug, session);
        const step = toNextStep(answer);
        if (step.kind === 'booked') return { status: 'booked' as const, booking: rememberBooking(slug, answer, step.booking, '') };
        let attempt: BookingAttempt;
        try {
          attempt = { ...toAttempt(answer), slug };
        } catch {
          // TODO(backend): the rebook answer has no attemptToken; the customer session's key carries the steps after it
          const id = (answer as { attemptId?: unknown } | null)?.attemptId;
          if (typeof id !== 'string' || !session?.accessToken) throw new AuthApiError('server', 'The booking could not be started');
          attempt = { id, token: session.accessToken, expiresAt: new Date(Date.now() + 15 * 60_000).toISOString(), resendAt: 0, channel: 'whatsapp', slug };
        }
        return { status: 'deposit' as const, attempt, step };
      },
      { 409: 'conflict' },
    ),

  findReturning: (slug, phone) => call(() => sendCode(slug, phone, 'whatsapp')),

  resendReturning: (check, channel) =>
    call(async () => {
      const { slug, phone } = checkOf(check);
      return sendCode(slug, phone, channel);
    }),

  async verifyReturning(check, code) {
    const { slug, phone } = checkOf(check);
    try {
      savePhoneSession(phone, await apiRequest<ApiCustomerSession>(`${SESSION}/verify`, { method: 'POST', body: { phoneNumber: phone, code }, anonymous: true }));
    } catch (error) {
      if (error instanceof HttpError && error.status === 400) return { status: 'wrong', triesLeft: null };
      if (error instanceof HttpError && (error.status === 409 || error.status === 410)) return { status: 'expired' };
      return call(() => Promise.reject(error));
    }
    const last = await call(async () => lastVisitAt(await pastBookings(), slug));
    if (!last) throw new AuthApiError('not-found', 'We couldn’t find a booking with that number here. Check it, or start a new booking.');
    return { status: 'ok', visitToken: last.id };
  },

  getContactPrefs: (token) => call(async () => toPrefs(await customerRequest<ApiPrefs>({ kind: 'business', slug: await slugOf(token) }, `${SESSION}/preferences`))),

  saveContactPrefs: (token, prefs) =>
    call(async () =>
      toPrefs(
        await customerRequest<ApiPrefs>({ kind: 'business', slug: await slugOf(token) }, `${SESSION}/preferences`, {
          method: 'PUT',
          body: { communicationChannel: prefs.channel, remindersEnabled: prefs.reminders, agreedToMarketing: prefs.offers },
        }),
      ),
    ),
};
