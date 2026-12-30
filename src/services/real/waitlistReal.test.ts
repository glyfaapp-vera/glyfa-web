// shapes from staging Swagger on 2026-12-30: customer-booking waitlist and /business/waitlist

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { writeStoredSession } from '@/session/sessionStore';
import { realWaitlistApi, toOfferEntry, toPerson } from './waitlistReal';

function jsonResponse(status: number, body: unknown) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}
const ok = (data: unknown, status = 200) => jsonResponse(status, { success: true, message: 'ok', data });
const fail = (statusCode: number) => jsonResponse(statusCode, { success: false, statusCode, error: 'Error', message: 'x' });

const request = { serviceId: 'svc-1', memberId: null, date: '2027-01-20', parts: [] as ('morning' | 'afternoon' | 'evening')[], nextDayToo: false, name: ' Amaka Eze ', phone: '+2348062217730' };
const entry = (over: object = {}) => ({
  id: 'w1',
  position: 2,
  date: '2027-01-20',
  dayparts: ['morning', 'afternoon'],
  status: 'waiting',
  customer: { id: 'c1', name: 'Amaka Eze', profilePicture: null, phoneNumber: '+2348062217730' },
  offering: { id: 'svc-1', name: 'Weave' },
  preferredMember: null,
  offeredStartsAt: null,
  offerExpiresAt: null,
  joinedAt: '2027-01-19T10:00:00.000Z',
  ...over,
});

let fetchMock: ReturnType<typeof vi.fn>;
beforeEach(() => {
  fetchMock = vi.fn();
  vi.stubGlobal('fetch', fetchMock);
  writeStoredSession({ token: 'access', refreshToken: 'refresh', user: { displayName: 'Amina' } });
});
const sent = (index: number) => {
  const [url, init] = fetchMock.mock.calls.at(index) as [string, RequestInit];
  return { url, method: init.method ?? 'GET', body: init.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : null };
};

describe('joining a waitlist', () => {
  it('sends the details for a code, naming every part of the day for any time', async () => {
    fetchMock.mockResolvedValueOnce(ok({ waitlistEntryId: 'w1', phoneNumber: '+2348062217730', expiresAt: '2027-01-20T10:10:00.000Z' }, 201));
    const check = await realWaitlistApi.startJoin('ngozis-studio', request, 'whatsapp');
    expect(sent(0).url).toContain('/customer-booking/ngozis-studio/waitlist');
    expect(sent(0).body).toEqual({ offeringId: 'svc-1', date: '2027-01-20', dayparts: ['morning', 'afternoon', 'evening'], customerName: 'Amaka Eze', phoneNumber: '+2348062217730', deliveryMode: 'whatsapp' });
    expect(check).toMatchObject({ entryId: 'w1', phone: '+2348062217730', channel: 'whatsapp', slug: 'ngozis-studio' });

    fetchMock.mockResolvedValueOnce(fail(409));
    await expect(realWaitlistApi.startJoin('ngozis-studio', request, 'whatsapp')).rejects.toMatchObject({ code: 'conflict' });
  });

  it('asks again with the same details for a new code, by SMS when picked', async () => {
    fetchMock.mockResolvedValueOnce(ok({ waitlistEntryId: 'w2', phoneNumber: '+2348062217730', expiresAt: 'x' }, 201));
    const check = { entryId: 'w1', phone: '+2348062217730', channel: 'whatsapp' as const, resendAt: 0, slug: 'ngozis-studio', request: { ...request, memberId: 'm2', parts: ['morning' as const] } };
    expect(await realWaitlistApi.resendJoin(check, 'sms')).toMatchObject({ entryId: 'w2', channel: 'sms' });
    expect(sent(0).body).toMatchObject({ dayparts: ['morning'], preferredMemberId: 'm2', deliveryMode: 'sms' });
  });

  it('joins the line with the right code, and says when it is wrong or ran out', async () => {
    const check = { entryId: 'w1', phone: '+2348062217730', channel: 'whatsapp' as const, resendAt: 0, slug: 'ngozis-studio', request };
    fetchMock.mockResolvedValueOnce(ok({ waitlistEntryId: 'w1', position: 2, date: '2027-01-20', dayparts: ['morning', 'afternoon'], preferredMemberId: null, status: 'waiting' }));
    expect(await realWaitlistApi.verifyJoin(check, '123456')).toMatchObject({ status: 'ok', entry: { id: 'w1', position: 2, parts: ['morning', 'afternoon'], customerFirstName: 'Amaka', businessSlug: 'ngozis-studio' } });
    expect(sent(0)).toMatchObject({ method: 'POST', body: { code: '123456' } });
    expect(sent(0).url).toContain('/customer-booking/waitlist/w1/verify');

    fetchMock.mockResolvedValueOnce(fail(400));
    expect(await realWaitlistApi.verifyJoin(check, '000000')).toEqual({ status: 'wrong', triesLeft: null });
    fetchMock.mockResolvedValueOnce(fail(409));
    expect(await realWaitlistApi.verifyJoin(check, '123456')).toEqual({ status: 'expired' });
  });
});

describe("the owner's waitlist", () => {
  it('reads a day in line order, with the automatic offer setting', async () => {
    fetchMock.mockResolvedValueOnce(ok({ entries: [entry({ id: 'w2', position: 2 }), entry({ id: 'w1', position: 1, status: 'offered', offeredStartsAt: '2027-01-20T14:00:00.000Z' })], autoOfferEnabled: false, pagination: { page: 1, limit: 100, total: 2, totalPages: 1 } }));
    const day = await realWaitlistApi.getDay('2027-01-20');
    expect(sent(0).url).toContain('/business/waitlist?page=1&limit=100&date=2027-01-20');
    expect(day.autoOffer).toBe(false);
    expect(day.people.map((person) => person.id)).toEqual(['w1', 'w2']);
    expect(day.people[0]).toMatchObject({ name: 'Amaka Eze', service: 'Weave', offeredAt: '2027-01-20T14:00:00.000Z' });
  });

  it('counts who waits on each day in a range', async () => {
    fetchMock.mockResolvedValueOnce(ok({ entries: [entry(), entry({ id: 'w2' }), entry({ id: 'w3', date: '2027-02-10' })], pagination: { page: 1, limit: 100, total: 3, totalPages: 1 } }));
    expect(await realWaitlistApi.countDays('2027-01-18', '2027-01-24')).toEqual({ '2027-01-20': 2 });
  });

  it('turns automatic offers on or off', async () => {
    fetchMock.mockResolvedValueOnce(ok({ autoOfferEnabled: true }));
    expect(await realWaitlistApi.setAutoOffer(true)).toBe(true);
    expect(sent(0)).toMatchObject({ method: 'PUT', body: { enabled: true } });
  });

  it('reads any time and who they asked for', () => {
    expect(toPerson(entry({ dayparts: ['morning', 'afternoon', 'evening'], preferredMember: { id: 'm2', name: 'Chioma' } }) as Parameters<typeof toPerson>[0])).toMatchObject({ parts: [], memberName: 'Chioma', offeredAt: null });
  });
});

describe('an offered time, from the message link', () => {
  const link = { slug: 'ngozis-studio', token: 'one-time' };
  const offer = {
    waitlistEntryId: 'w1',
    customerName: 'Amaka Eze',
    businessName: 'Ngozi’s Hair Studio',
    service: { id: 'svc-1', name: 'Weave', priceKobo: 1_000_000, durationInMinutes: 150 },
    member: { id: 'm3', name: 'Joy' },
    startsAt: '2027-01-20T14:00:00.000Z',
    expiresAt: '2027-01-20T14:15:00.000Z',
    status: 'offered',
  };

  it('reads the time held for them with the token', async () => {
    fetchMock.mockResolvedValueOnce(ok(offer));
    const held = await realWaitlistApi.getEntry('w1', link);
    expect(sent(0).url).toContain('/customer-booking/waitlist/w1/offer?token=one-time');
    expect(held).toMatchObject({
      id: 'w1',
      businessSlug: 'ngozis-studio',
      customerFirstName: 'Amaka',
      service: 'Weave',
      status: 'offered',
      position: 0,
      serviceId: 'svc-1',
      memberId: 'm3',
      offer: { startsAt: '2027-01-20T14:00:00.000Z', endsAt: '2027-01-20T16:30:00.000Z', memberName: 'Joy', price: 10_000, expiresAt: '2027-01-20T14:15:00.000Z' },
    });
    await expect(realWaitlistApi.getEntry('w1')).rejects.toBeTruthy();
  });

  it('books when taking needs nothing more', async () => {
    fetchMock.mockResolvedValueOnce(ok(offer)).mockResolvedValueOnce(ok({ attemptId: 'a1', status: 'completed', nextAction: 'booked', booking: { code: 'GLY-9', startsAt: offer.startsAt, endsAt: '2027-01-20T16:30:00.000Z', serviceName: 'Weave', priceKobo: 1_000_000 } }));
    const taken = await realWaitlistApi.take('w1', link);
    expect(sent(1)).toMatchObject({ method: 'POST', body: { token: 'one-time' } });
    expect(taken).toMatchObject({ status: 'booked', booking: { code: 'GLY-9' } });
  });

  it('carries on to the deposit, or straight to the payment page', async () => {
    fetchMock.mockResolvedValueOnce(ok(offer)).mockResolvedValueOnce(ok({ attemptId: 'a1', attemptToken: 'tok', status: 'verified', nextAction: 'pay_deposit', depositKobo: 200_000 }));
    expect((await realWaitlistApi.take('w1', link)).continueWith).toMatchObject({ attempt: { id: 'a1', token: 'tok', slug: 'ngozis-studio' }, step: { kind: 'deposit-choice', amount: 2000 } });

    // no attemptToken, as on staging: the customer session's key, else the link's token, carries on
    fetchMock.mockResolvedValueOnce(ok(offer)).mockResolvedValueOnce(ok({ attemptId: 'a1', status: 'verified', nextAction: 'deposit_choice', depositKobo: 200_000, customerSession: { accessToken: 'session-key' } }));
    expect((await realWaitlistApi.take('w1', link)).continueWith).toMatchObject({ attempt: { id: 'a1', token: 'session-key' }, step: { kind: 'deposit-choice' } });
    fetchMock.mockResolvedValueOnce(ok(offer)).mockResolvedValueOnce(ok({ attemptId: 'a1', status: 'verified', nextAction: 'deposit_choice', depositKobo: 200_000 }));
    expect((await realWaitlistApi.take('w1', link)).continueWith?.attempt.token).toBe('one-time');
  });

  it('says the time went when the offer ran out, and skips with the token', async () => {
    fetchMock.mockResolvedValueOnce(fail(404));
    await expect(realWaitlistApi.take('w1', link)).rejects.toMatchObject({ code: 'conflict' });
    fetchMock.mockResolvedValueOnce(ok({}));
    expect(await realWaitlistApi.skip('w1', link)).toEqual({ status: 'waiting', offer: null });
    expect(sent(1).url).toContain('/customer-booking/waitlist/w1/skip');
  });

  it('shows no offer once it is no longer offered', () => {
    expect(toOfferEntry({ ...offer, status: 'expired' }, link)).toMatchObject({ status: 'waiting', offer: null });
  });
});
