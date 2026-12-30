// M-21 on the backend: joining sends a code (POST /customer-booking/{slug}/waitlist), the code joins the
// line (POST /customer-booking/waitlist/{entryId}/verify), and the owner reads each day's line
// (GET /business/waitlist) and turns automatic offers on or off.
// TODO(backend): no resend for the waitlist code (asking again starts a new check), no "also tell me
// about the next day", no way for the customer to leave or read their place again later, and no record
// of the last time freed. taking or skipping an offered time goes by the offer's one-use token, which
// isn't connected yet

import { AuthApiError } from '../authTypes';
import { HttpError, apiRequest } from '../http';
import type { DayPart, DayWaitlist, WaitingPerson, WaitlistApi, WaitlistCheck, WaitlistEntry, WaitlistRequest } from '../waitlistTypes';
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

  getEntry: notYet('Your place on the waitlist'),
  leave: notYet('Leaving the waitlist'),
  take: notYet('Taking the time'),
  skip: notYet('Skipping the time'),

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
