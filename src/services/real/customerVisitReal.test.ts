// shapes from staging Swagger on 2026-12-30: /customer-booking/customer-session

import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ConfirmedBooking } from '../customerBookingTypes';
import { customerRequest, rememberBooking, savePhoneSession } from './customerSession';
import { lastVisitAt, realCustomerVisitApi, toRebookOffer, type ApiPastBooking, type ApiPastBookingDetail } from './customerVisitReal';

function jsonResponse(status: number, body: unknown) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}
const ok = (data: unknown) => jsonResponse(200, { success: true, message: 'ok', data });
const fail = (statusCode: number) => jsonResponse(statusCode, { success: false, statusCode, error: 'Error', message: 'x' });
const session = (scope: string, access = 'access-1') => ({ accessToken: access, refreshToken: 'refresh-0123456789-0123456789-0123', expiresIn: 900, scope });

const past = (id: string, startsAt: string, over: Partial<ApiPastBooking> = {}): ApiPastBooking => ({
  id,
  bookingCode: `GLY-${id}`,
  status: 'completed',
  startsAt,
  endsAt: startsAt,
  business: { id: 'biz-1', name: 'Ngozi’s Hair Studio', slug: 'ngozis-studio' },
  service: { id: 'svc-1', name: 'Braids' },
  staff: { id: 'm2', name: 'Chioma' },
  priceKobo: 800000,
  ...over,
});
const detail: ApiPastBookingDetail = {
  id: 'b1',
  business: { id: 'biz-1', name: 'Ngozi’s Hair Studio', slug: 'ngozis-studio' },
  service: { id: 'svc-1', name: 'Braids', description: 'Neat braids', includedItems: ['Wash'], durationInMinutes: 180 },
  staff: { id: 'm2', name: 'Chioma' },
  startsAt: '2026-12-22T10:00:00.000Z',
  endsAt: '2026-12-22T13:00:00.000Z',
  previousPriceKobo: 800000,
  currentPriceKobo: 900000,
  nextFreeTimes: [{ startsAt: '2027-01-22T09:00:00.000Z' }, { startsAt: '2027-01-23T09:00:00.000Z' }],
};

let fetchMock: ReturnType<typeof vi.fn>;
beforeEach(() => {
  fetchMock = vi.fn();
  vi.stubGlobal('fetch', fetchMock);
  window.localStorage.clear();
});
const sent = (index: number) => {
  const [url, init] = fetchMock.mock.calls.at(index) as [string, RequestInit];
  const headers = new Headers(init.headers as HeadersInit);
  return { url, method: init.method ?? 'GET', body: init.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : null, auth: headers.get('Authorization') };
};

describe('booked here before', () => {
  it('picks their latest visit at this business, leaving out cancelled ones and other businesses', () => {
    const now = Date.parse('2026-12-30T12:00:00Z');
    const list = [
      past('b3', '2027-01-10T10:00:00.000Z'),
      past('b2', '2026-12-22T10:00:00.000Z'),
      past('b4', '2026-12-28T10:00:00.000Z', { status: 'cancelled' }),
      past('b5', '2026-12-29T10:00:00.000Z', { business: { id: 'x', name: 'Other', slug: 'other' } }),
      past('b1', '2026-11-01T10:00:00.000Z'),
    ];
    expect(lastVisitAt(list, 'ngozis-studio', now)?.id).toBe('b2');
    expect(lastVisitAt([past('b3', '2027-01-10T10:00:00.000Z')], 'ngozis-studio', now)?.id).toBe('b3');
    expect(lastVisitAt(list, 'nowhere', now)).toBeNull();
  });

  it('sends a code, signs the phone in, and opens their last visit here', async () => {
    fetchMock.mockResolvedValueOnce(ok({ challengeId: 'ch1', phoneNumber: '+2348062217730', expiresAt: 'x' }));
    const check = await realCustomerVisitApi.findReturning('ngozis-studio', '+2348062217730');
    expect(sent(0)).toMatchObject({ method: 'POST', body: { phoneNumber: '+2348062217730', deliveryMode: 'whatsapp' }, auth: null });

    fetchMock.mockResolvedValueOnce(ok(session('phone'))).mockResolvedValueOnce(ok({ bookings: [past('b2', '2026-12-22T10:00:00.000Z')], pagination: { page: 1, limit: 100, total: 1, totalPages: 1 } }));
    expect(await realCustomerVisitApi.verifyReturning(check, '123456')).toEqual({ status: 'ok', visitToken: 'b2' });
    expect(sent(1).body).toEqual({ phoneNumber: '+2348062217730', code: '123456' });
    expect(sent(2).auth).toBe('Bearer access-1');
  });

  it('says when the code is wrong or ran out, and when the number never booked here', async () => {
    const check = { id: 'ch1', token: JSON.stringify({ slug: 'ngozis-studio', phone: '+2348062217730' }), channel: 'whatsapp' as const, resendAt: 0 };
    fetchMock.mockResolvedValueOnce(fail(400));
    expect(await realCustomerVisitApi.verifyReturning(check, '000000')).toEqual({ status: 'wrong', triesLeft: null });
    fetchMock.mockResolvedValueOnce(fail(409));
    expect(await realCustomerVisitApi.verifyReturning(check, '123456')).toEqual({ status: 'expired' });
    fetchMock.mockResolvedValueOnce(ok(session('phone'))).mockResolvedValueOnce(ok({ bookings: [], pagination: { page: 1, limit: 100, total: 0, totalPages: 0 } }));
    await expect(realCustomerVisitApi.verifyReturning(check, '123456')).rejects.toMatchObject({ code: 'not-found' });
  });
});

describe('book again', () => {
  beforeEach(() => savePhoneSession('+2348062217730', session('phone')));

  it('offers the same again at today’s price, with the next free times', async () => {
    expect(toRebookOffer(detail)).toEqual({ serviceId: 'svc-1', service: 'Braids', minutes: 180, price: 9000, staffId: 'm2', staffName: 'Chioma', staffPhotoUrl: null, usualGapDays: null, times: ['2027-01-22T09:00:00.000Z', '2027-01-23T09:00:00.000Z'] });
  });

  it('books it with no second code, keeping the sign-in for that business', async () => {
    fetchMock
      .mockResolvedValueOnce(ok(detail))
      .mockResolvedValueOnce(ok({ attemptId: 'a1', status: 'completed', nextAction: 'booked', booking: { id: 'bk-9', code: 'GLY-9', startsAt: '2027-01-22T09:00:00.000Z', endsAt: '2027-01-22T12:00:00.000Z', serviceName: 'Braids', priceKobo: 900000 }, customerSession: session('business', 'biz-access') }));
    const result = await realCustomerVisitApi.rebook('b1', '2027-01-22T09:00:00.000Z');
    expect(result).toMatchObject({ status: 'booked', booking: { code: 'GLY-9', visitToken: 'bk-9' } });
    expect(sent(1)).toMatchObject({ method: 'POST', body: { startsAt: '2027-01-22T09:00:00.000Z' }, auth: 'Bearer access-1' });

    // the business sign-in opens their contact choices for that booking
    fetchMock.mockResolvedValueOnce(ok({ communicationChannel: 'sms', remindersEnabled: false, agreedToMarketing: true }));
    expect(await realCustomerVisitApi.getContactPrefs('bk-9')).toEqual({ channel: 'sms', reminders: false, offers: true });
    expect(sent(2).auth).toBe('Bearer biz-access');
  });

  it('carries on to the deposit with the session key when there is no attempt token', async () => {
    fetchMock.mockResolvedValueOnce(ok(detail)).mockResolvedValueOnce(ok({ attemptId: 'a1', status: 'verified', nextAction: 'deposit_choice', depositKobo: 200000, customerSession: session('business', 'biz-access') }));
    expect(await realCustomerVisitApi.rebook('b1', '2027-01-22T09:00:00.000Z')).toMatchObject({ status: 'deposit', attempt: { id: 'a1', token: 'biz-access', slug: 'ngozis-studio' }, step: { kind: 'deposit-choice', amount: 2000 } });
  });
});

describe('contact choices and the customer sign-in', () => {
  it('saves choices with the business sign-in kept from booking', async () => {
    const booking: ConfirmedBooking = { code: 'GLY-1', startsAt: '2027-01-22T09:00:00.000Z', endsAt: '2027-01-22T10:00:00.000Z', serviceName: 'Braids', memberId: null, memberName: 'Chioma', price: 8000, depositPaid: 0, address: null, visitToken: null };
    expect(rememberBooking('ngozis-studio', { booking: { id: 'bk-1' }, customerSession: session('business', 'biz-access') }, booking, 'Amaka Eze').visitToken).toBe('bk-1');
    fetchMock.mockResolvedValueOnce(ok({ communicationChannel: 'whatsapp', remindersEnabled: true, agreedToMarketing: false }));
    await realCustomerVisitApi.saveContactPrefs('bk-1', { channel: 'whatsapp', reminders: true, offers: false });
    expect(sent(0)).toMatchObject({ method: 'PUT', body: { communicationChannel: 'whatsapp', remindersEnabled: true, agreedToMarketing: false }, auth: 'Bearer biz-access' });
  });

  it('renews an expired key once and tries again', async () => {
    savePhoneSession('+2348062217730', session('phone', 'old'));
    fetchMock.mockResolvedValueOnce(fail(401)).mockResolvedValueOnce(ok({ accessToken: 'new', refreshToken: 'refresh-0123456789-0123456789-0124', expiresIn: 900, scope: 'phone' })).mockResolvedValueOnce(ok({ ok: true }));
    await customerRequest({ kind: 'phone' }, '/customer-booking/customer-session/bookings');
    expect(sent(1).url).toContain('/customer-session/refresh');
    expect(sent(2).auth).toBe('Bearer new');
  });

  it('can’t open a booking link with no sign-in on this device', async () => {
    await expect(realCustomerVisitApi.getVisit('somebody-else')).rejects.toMatchObject({ code: 'not-found' });
  });
});
