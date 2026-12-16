// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { readSignedOutReason } from '@/session/sessionStore';
import type { RemovalDecisions, RemoveStaffApi } from '../removeStaffTypes';

const NOW = new Date(2026, 11, 16, 8, 0);

let api: RemoveStaffApi;
let setRole: (role: 'owner' | 'staff') => void;

beforeEach(async () => {
  window.localStorage.clear();
  window.sessionStorage.clear();
  vi.useFakeTimers({ now: NOW, shouldAdvanceTime: true, advanceTimeDelta: 400 });
  vi.resetModules();
  ({ mockRemoveStaffApi: api } = await import('./removeStaffMock'));
  const { mockBusinessControls } = await import('./businessMock');
  setRole = mockBusinessControls.setRole;
  setRole('owner');
  return () => vi.useRealTimers();
});

async function decideAll(memberId: string): Promise<RemovalDecisions> {
  const bookings = await api.getBookingsToSort(memberId);
  return Object.fromEntries(bookings.map(({ booking, takers }) => [booking.id, takers[0] ? { kind: 'give', memberId: takers[0].id } : { kind: 'rebook' }]));
}

describe('removing a staff member', () => {
  it('changes nothing while a booking has no decision', async () => {
    const decisions = await decideAll('m3');
    const [first] = Object.keys(decisions);
    delete decisions[first!];
    await expect(api.removeStaff('m3', decisions)).rejects.toMatchObject({ code: 'server' });
    expect((await api.listProfiles()).map((person) => person.name)).toContain('Blessing');
  });

  it('counts the bookings it asks about', async () => {
    const blessing = (await api.listProfiles()).find((person) => person.id === 'm3')!;
    expect(await api.getBookingsToSort('m3')).toHaveLength(blessing.upcomingBookings);
  });

  it('never offers the person being removed', async () => {
    const bookings = await api.getBookingsToSort('m2');
    expect(bookings.flatMap(({ takers }) => takers.map((person) => person.id))).not.toContain('m2');
  });

  it('hands the bookings over, takes them off the team and keeps their past work', async () => {
    const decisions = await decideAll('m3');
    const started = await api.removeStaff('m3', decisions);
    expect(started.removedAt).toBeNull();
    await vi.advanceTimersByTimeAsync(5000);
    const removal = await api.getRemoval('m3');
    expect(removal).toMatchObject({ name: 'Blessing', bookingsSorted: true, customersTold: true, phones: 1 });
    expect(removal.removedAt).not.toBeNull();

    expect((await api.listProfiles()).map((person) => person.id)).toEqual(['m1', 'm2']);
    const { mockAvailabilityApi } = await import('./availabilityMock');
    const left = await mockAvailabilityApi.getBookings('2026-12-16', '2027-12-31', null);
    expect(left.some((booking) => booking.staffId === 'm3')).toBe(false);
    const work = await api.getPastWork('m3', { page: 1 });
    expect(work).toMatchObject({ name: 'Blessing', visits: 48, mostBooked: 'Wig install' });
  });

  it('cancels a visit when that was the decision', async () => {
    const decisions = await decideAll('m3');
    const [first] = Object.keys(decisions);
    decisions[first!] = { kind: 'cancel' };
    const { outcomes } = await api.removeStaff('m3', decisions);
    expect(outcomes[0]).toMatchObject({ kind: 'cancel', takenBy: null });
  });

  it('tells the removed person why they were signed out', async () => {
    await api.removeStaff('m2', await decideAll('m2'));
    setRole('staff');
    const { mockBusinessApi } = await import('./businessMock');
    await expect(mockBusinessApi.getProfile()).rejects.toMatchObject({ code: 'unauthorized' });
    expect(window.sessionStorage.getItem('glyfa.signedOutElsewhere')).toContain('removedFrom');
    expect(readSignedOutReason()).toMatchObject({ ownerName: 'Ngozi' });
  });

  it('is for the owner only', async () => {
    setRole('staff');
    await expect(api.listProfiles()).rejects.toMatchObject({ code: 'forbidden' });
    await expect(api.removeStaff('m3', {})).rejects.toMatchObject({ code: 'forbidden' });
  });
});
