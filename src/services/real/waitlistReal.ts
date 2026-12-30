// M-21 on the backend: joining sends a code (POST /customer-booking/{slug}/waitlist), the code joins the
// line (POST /customer-booking/waitlist/{entryId}/verify), and the owner reads each day's line
// (GET /business/waitlist) and turns automatic offers on or off.
// an offered time opens from the message's link, /b/{slug}/waitlist-offer?entryId=…&token=…, and is
// read, taken or skipped with that one-use token.
// TODO(backend): no resend for the waitlist code (asking again starts a new check), no "also tell me
// about the next day", no way for the customer to leave or read their place again later, and no record
// of the last time freed

import { AuthApiError } from '../authTypes';
import { HttpError, apiRequest } from '../http';
import type { DayPart, DayWaitlist, OfferLink, WaitingPerson, WaitlistApi, WaitlistCheck, WaitlistEntry, WaitlistRequest } from '../waitlistTypes';
import type { BookingAttempt } from '../customerBookingTypes';
import { toAttempt, toNextStep } from './customerBookingReal';
import { call } from './authReal';
import { readAllPages } from './readAllPages';

interface ApiJoin {
  waitlistEntryId: string;
  phoneNumber: string;
  expiresAt: string;
}

interface ApiJoined {
  waitlistEntryId: string;
  position: number;
  date: string;
  dayparts: DayPart[];
  preferredMemberId: string | null;
  status: string;
}

export interface ApiWaitlistEntry {
  id: string;
  position: number;
  date: string;
  dayparts: DayPart[];
  status: 'waiting' | 'offered' | string;
  customer: { id: string; name: string; profilePicture?: string | null; phoneNumber?: string | null };
  offering: { id: string; name: string };
  preferredMember: { id: string; name: string } | null;
  offeredStartsAt: string | null;
  offerExpiresAt: string | null;
  joinedAt: string;
}

export interface ApiOffer {
  waitlistEntryId: string;
  customerName: string;
  businessName?: string;
  service: { id: string; name: string; priceKobo: number; durationInMinutes: number };
  member: { id: string; name: string } | null;
  startsAt: string;
  expiresAt: string;
  status: string;
}

interface ApiWaitlistPage {
  entries: ApiWaitlistEntry[];
  autoOfferEnabled?: boolean;
  pagination?: { totalPages: number };
}

const ALL_PARTS: readonly DayPart[] = ['morning', 'afternoon', 'evening'];
/** the backend says when the code runs out, not when another can be sent; the booking code waits this long */
const RESEND_MS = 30_000;
const enc = encodeURIComponent;
const anonymous = { anonymous: true } as const;
const notYet = (what: string) => () => Promise.reject(new AuthApiError('server', `${what} is not available yet`));

async function sendCode(slug: string, request: WaitlistRequest, channel: WaitlistCheck['channel']): Promise<WaitlistCheck> {
  const body = {
    offeringId: request.serviceId,
    date: request.date,
    // empty means any time on the screens; the backend wants the parts named
    dayparts: request.parts.length ? request.parts : ALL_PARTS,
    ...(request.memberId ? { preferredMemberId: request.memberId } : {}),
    customerName: request.name.trim(),
    phoneNumber: request.phone,
    deliveryMode: channel,
  };
  const sent = await apiRequest<ApiJoin>(`/customer-booking/${enc(slug)}/waitlist`, { method: 'POST', body, ...anonymous });
  return { entryId: sent.waitlistEntryId, phone: sent.phoneNumber || request.phone, channel, resendAt: Date.now() + RESEND_MS, slug, request };
}

/** the offer link's time, as the offer screen (M-21.3) shows it */
export function toOfferEntry(offer: ApiOffer, link: OfferLink): WaitlistEntry {
  const minutes = offer.service.durationInMinutes;
  return {
    id: offer.waitlistEntryId,
    businessSlug: link.slug,
    customerFirstName: offer.customerName.trim().split(/\s+/)[0] ?? '',
    service: offer.service.name,
    minutes,
    memberName: offer.member?.name ?? null,
    date: offer.startsAt.slice(0, 10),
    parts: [],
    // the line's order isn't sent with an offer: 0 leaves the place out
    position: 0,
    status: offer.status === 'offered' ? 'offered' : 'waiting',
    offer:
      offer.status === 'offered'
        ? { startsAt: offer.startsAt, endsAt: new Date(Date.parse(offer.startsAt) + minutes * 60_000).toISOString(), memberName: offer.member?.name ?? '', price: Math.round(offer.service.priceKobo / 100), expiresAt: offer.expiresAt }
        : null,
    booking: null,
    serviceId: offer.service.id,
    memberId: offer.member?.id ?? null,
  };
}

/**
 * taking the time carries on like a booking: booked straight away, or on to the deposit.
 * TODO(backend): the take answer has no attemptToken. the backend says customerSession.accessToken is
 * the customer's key from here (and earlier, the offer link's token); the deposit route only names
 * X-Booking-Token, so that's what carries it, in that order, until it's confirmed
 */
export function tookOffer(entry: WaitlistEntry, answer: unknown, link: OfferLink): WaitlistEntry {
  const step = toNextStep(answer);
  if (step.kind === 'booked') return { ...entry, status: 'booked', offer: null, booking: step.booking };
  let attempt: BookingAttempt;
  try {
    attempt = { ...toAttempt(answer), slug: link.slug };
  } catch {
    const source = (answer ?? {}) as { attemptId?: unknown; customerSession?: { accessToken?: unknown } | null };
    if (typeof source.attemptId !== 'string') throw new AuthApiError('server', 'The booking could not be started');
    const session = source.customerSession?.accessToken;
    attempt = {
      id: source.attemptId,
      token: typeof session === 'string' && session ? session : link.token,
      expiresAt: entry.offer?.expiresAt ?? new Date(Date.now() + 15 * 60_000).toISOString(),
      resendAt: 0,
      channel: 'whatsapp',
      slug: link.slug,
    };
  }
  return { ...entry, continueWith: { attempt, step } };
}

export function toPerson(entry: ApiWaitlistEntry): WaitingPerson {
  return {
    id: entry.id,
    name: entry.customer.name,
    service: entry.offering.name,
    parts: entry.dayparts.length === ALL_PARTS.length ? [] : entry.dayparts,
    memberName: entry.preferredMember?.name ?? null,
    position: entry.position,
    offeredAt: entry.status === 'offered' ? (entry.offeredStartsAt ?? entry.joinedAt) : null,
  };
}

const readEntries = async (query: Record<string, string> = {}) => readAllPages<ApiWaitlistPage, ApiWaitlistEntry>('/business/waitlist', (page) => page.entries, query);

export const realWaitlistApi: WaitlistApi = {
  support: { nextDay: false, leave: false, readEntry: false },

  startJoin: (slug, request, channel) => call(() => sendCode(slug, request, channel), { 409: 'conflict' }),

  // no resend route: a fresh check with the same details sends a new code
  resendJoin: (check, channel) => call(() => sendCode(check.slug, check.request, channel), { 409: 'conflict' }),

  async verifyJoin(check, code) {
    try {
      const joined = await apiRequest<ApiJoined>(`/customer-booking/waitlist/${enc(check.entryId)}/verify`, { method: 'POST', body: { code }, ...anonymous });
      const entry: WaitlistEntry = {
        id: joined.waitlistEntryId,
        businessSlug: check.slug,
        customerFirstName: check.request.name.trim().split(/\s+/)[0] ?? '',
        service: '',
        minutes: 0,
        memberName: null,
        date: joined.date,
        parts: joined.dayparts.length === ALL_PARTS.length ? [] : joined.dayparts,
        position: joined.position,
        status: 'waiting',
        offer: null,
        booking: null,
      };
      return { status: 'ok', entry };
    } catch (error) {
      // a wrong code is a 400, a check that ran out or was used a 409
      if (error instanceof HttpError && error.status === 400) return { status: 'wrong', triesLeft: null };
      if (error instanceof HttpError && error.status === 409) return { status: 'expired' };
      return call(() => Promise.reject(error));
    }
  },

  // without the offer link there's no way to read an entry yet
  getEntry: (id, link) => (link ? call(async () => toOfferEntry(await apiRequest<ApiOffer>(`/customer-booking/waitlist/${enc(id)}/offer?${new URLSearchParams({ token: link.token })}`, anonymous), link)) : notYet('Your place on the waitlist')()),
  leave: notYet('Leaving the waitlist'),

  take: (id, link) => {
    if (!link) return notYet('Taking the time')();
    return call(async () => {
      const offer = await apiRequest<ApiOffer>(`/customer-booking/waitlist/${enc(id)}/offer?${new URLSearchParams({ token: link.token })}`, anonymous);
      const answer = await apiRequest<unknown>(`/customer-booking/waitlist/${enc(id)}/take`, { method: 'POST', body: { token: link.token }, ...anonymous });
      return tookOffer(toOfferEntry(offer, link), answer, link);
    }, { 404: 'conflict', 409: 'conflict' });
  },

  skip: (id, link) => {
    if (!link) return notYet('Skipping the time')();
    return call(async () => {
      await apiRequest<unknown>(`/customer-booking/waitlist/${enc(id)}/skip`, { method: 'POST', body: { token: link.token }, ...anonymous });
      return { status: 'waiting' as const, offer: null };
    }, { 404: 'conflict', 409: 'conflict' });
  },

  getDay: (date) =>
    call(async (): Promise<DayWaitlist> => {
      const { first, all } = await readEntries({ date });
      return {
        date,
        // a day only has a line when it filled up
        full: true,
        autoOffer: first.autoOfferEnabled ?? true,
        people: all.map(toPerson).sort((a, b) => a.position - b.position),
        lastFreed: null,
      };
    }),

  countDays: (from, to) =>
    call(async () => {
      const { all } = await readEntries();
      const counts: Record<string, number> = {};
      for (const entry of all) if (entry.date >= from && entry.date <= to) counts[entry.date] = (counts[entry.date] ?? 0) + 1;
      return counts;
    }),

  setAutoOffer: (on) => call(async () => (await apiRequest<{ autoOfferEnabled: boolean }>('/business/waitlist/auto-offer', { method: 'PUT', body: { enabled: on } })).autoOfferEnabled),
};
