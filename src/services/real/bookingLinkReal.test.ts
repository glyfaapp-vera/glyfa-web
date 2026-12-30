// shapes from staging on 2026-12-30: GET /business/profile, /business/public/{slug}, pause-preview

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { writeStoredSession } from '@/session/sessionStore';
import { realBookingLinkApi, toBookingLink } from './bookingLinkReal';

function jsonResponse(status: number, body: unknown) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}
const ok = (data: unknown) => jsonResponse(200, { success: true, message: 'ok', data });
const fail = (statusCode: number, message: string) => jsonResponse(statusCode, { success: false, statusCode, error: 'Error', message });
const profile = (business: Record<string, unknown>) => ok({ business: { id: 'b1', businessName: 'Acetekh', slug: 'acetekh', takingBookings: true, bookingsPauseUntilDate: null, bookingsPauseMessage: null, ...business }, completeness: {} });

let fetchMock: ReturnType<typeof vi.fn>;
beforeEach(() => {
  fetchMock = vi.fn();
  vi.stubGlobal('fetch', fetchMock);
  window.localStorage.clear();
  writeStoredSession({ token: 'access', refreshToken: 'refresh', user: { displayName: 'Amina' } });
});
const request = (index: number) => {
  const [url, init] = fetchMock.mock.calls.at(index) as [string, RequestInit];
  return { url, method: init.method ?? 'GET', body: init.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : null };
};

describe('booking link', () => {
  it('reads the name and a pause from the profile, with no stats yet', () => {
    expect(toBookingLink({ slug: 'acetekh', takingBookings: true })).toEqual({ slug: 'acetekh', previous: null, pause: null, stats: null });
    expect(toBookingLink({ slug: 'acetekh', takingBookings: false, bookingsPauseUntilDate: '2027-01-04', bookingsPauseMessage: 'On holiday' }).pause).toEqual({ until: '2027-01-04', message: 'On holiday' });
  });

  it('calls a name free when no business has it, taken when one does', async () => {
    fetchMock.mockResolvedValueOnce(profile({})).mockResolvedValueOnce(fail(404, 'Public business profile was not found'));
    await expect(realBookingLinkApi.checkName('ngozi-hair')).resolves.toEqual({ status: 'available' });
    expect(request(1).url).toContain('/business/public/ngozi-hair');

    fetchMock.mockResolvedValueOnce(profile({})).mockResolvedValueOnce(ok({ slug: 'braids' }));
    await expect(realBookingLinkApi.checkName('braids')).resolves.toMatchObject({ status: 'taken' });
  });

  it('keeps the old name on this device after a change, for the forwarding line', async () => {
    fetchMock.mockResolvedValueOnce(profile({})).mockResolvedValueOnce(ok({})).mockResolvedValueOnce(profile({ slug: 'acetekh-lagos' }));
    const link = await realBookingLinkApi.changeName('acetekh-lagos');
    expect(request(1)).toMatchObject({ method: 'PUT', body: { slug: 'acetekh-lagos' } });
    expect(link.slug).toBe('acetekh-lagos');
    expect(link.previous?.slug).toBe('acetekh');
  });

  it('treats a 400 on the change as the name being taken meanwhile', async () => {
    fetchMock.mockResolvedValueOnce(profile({})).mockResolvedValueOnce(fail(400, 'The link name is invalid or in use'));
    await expect(realBookingLinkApi.changeName('braids')).rejects.toMatchObject({ code: 'conflict' });
  });

  it('pauses with the date and message, and resumes', async () => {
    fetchMock.mockResolvedValueOnce(ok({})).mockResolvedValueOnce(profile({ takingBookings: false, bookingsPauseUntilDate: '2027-01-04', bookingsPauseMessage: 'Back soon' }));
    const paused = await realBookingLinkApi.pause({ until: '2027-01-04', message: ' Back soon ' });
    expect(request(0)).toMatchObject({ method: 'PUT', body: { untilDate: '2027-01-04', message: 'Back soon' } });
    expect(paused.pause).toEqual({ until: '2027-01-04', message: 'Back soon' });

    fetchMock.mockResolvedValueOnce(ok({})).mockResolvedValueOnce(profile({}));
    await realBookingLinkApi.resume();
    expect(request(2)).toMatchObject({ method: 'DELETE' });
    expect(request(2).url).toContain('/business/bookings/pause');
  });

  it('counts the bookings before the day, or the next year when there is no day', async () => {
    fetchMock.mockImplementation(async () => ok({ untilDate: '2027-01-04', upcomingBookings: 2 }));
    await expect(realBookingLinkApi.countBooked('2027-01-04')).resolves.toBe(2);
    expect(request(0).url).toContain('pause-preview?untilDate=2027-01-04');
    await realBookingLinkApi.countBooked(null);
    expect(request(1).url).toMatch(/pause-preview\?untilDate=\d{4}-\d{2}-\d{2}/);
  });
});
