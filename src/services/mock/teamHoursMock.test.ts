// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { HoursChange, TeamHoursApi } from '../teamHoursTypes';

// a Wednesday, so Chioma's bookings land on Thu 17 Dec 11am (Funke) and Tue 22 Dec 3pm (Aisha)
const NOW = new Date(2026, 11, 16, 8, 0);

let api: TeamHoursApi;
let setRole: (role: 'owner' | 'staff') => void;

beforeEach(async () => {
  window.localStorage.clear();
  vi.useFakeTimers({ now: NOW, shouldAdvanceTime: true, advanceTimeDelta: 400 });
  vi.resetModules();
  ({ mockTeamHoursApi: api } = await import('./teamHoursMock'));
  const { mockBusinessControls } = await import('./businessMock');
  setRole = mockBusinessControls.setRole;
  setRole('owner');
  return () => vi.useRealTimers();
});

const chioma = async () => (await api.getTeamHours()).find((person) => person.id === 'm2')!;

async function withoutThursday(): Promise<HoursChange> {
  const { weekly, breaks, canBlockOwnTime } = await chioma();
  return { weekly: { ...weekly, thu: { ...weekly.thu, open: false } }, breaks, canBlockOwnTime };
}

describe('changing someone’s hours', () => {
  it('saves nothing until every booking has a decision', async () => {
    const change = await withoutThursday();
    const clashes = await api.checkHours('m2', change);
    expect(clashes.map(({ booking }) => booking.customerFirstName)).toEqual(['Funke']);
    expect(clashes[0]!.takers.map((person) => person.name)).not.toContain('Chioma');
    await expect(api.saveHours('m2', change, {})).rejects.toMatchObject({ code: 'server' });
    expect((await chioma()).weekly.thu.open).toBe(true);
  });

  it('moves the booking, and Undo puts it all back', async () => {
    const change = await withoutThursday();
    const [clash] = await api.checkHours('m2', change);
    const taker = clash!.takers[0]!;
    const saved = await api.saveHours('m2', change, { [clash!.booking.id]: { kind: 'give', memberId: taker.id } });
    expect(saved.sorted).toEqual([{ customerFirstName: 'Funke', takenBy: taker }]);
    expect((await chioma()).weekly.thu.open).toBe(false);

    await api.undoHours(saved.undoId);
    expect((await chioma()).weekly.thu.open).toBe(true);
    expect(await api.checkHours('m2', change)).toHaveLength(1);
  });

  it('refuses someone who isn’t free', async () => {
    const change = await withoutThursday();
    const [clash] = await api.checkHours('m2', change);
    await expect(api.saveHours('m2', change, { [clash!.booking.id]: { kind: 'give', memberId: 'm2' } })).rejects.toMatchObject({ code: 'server' });
  });
});

describe('time off', () => {
  const tuesday = { date: '2026-12-22', reason: 'personal' } as const;

  it('goes to the owner when there’s a booking, and applies once it’s sorted', async () => {
    setRole('staff');
    await expect(api.blockMyTime(tuesday)).resolves.toMatchObject({ status: 'has-bookings' });
    await api.requestTimeOff(tuesday);
    expect((await api.getMyHours()).timeOff[0]).toMatchObject({ from: '2026-12-22', status: 'waiting' });

    setRole('owner');
    const [request] = await api.getRequests();
    expect(request).toMatchObject({ person: { name: 'Chioma' }, bookings: [{ booking: { customerFirstName: 'Aisha' } }] });
    await api.acceptRequest(request!.id, { [request!.bookings[0]!.booking.id]: { kind: 'rebook' } });
    expect(await api.getRequests()).toEqual([]);
    expect((await chioma()).timeOff[0]).toMatchObject({ from: '2026-12-22', status: 'blocked' });
  });

  it('declining leaves the calendar as it was', async () => {
    setRole('staff');
    await api.requestTimeOff(tuesday);
    setRole('owner');
    const [request] = await api.getRequests();
    await api.declineRequest(request!.id);
    expect((await chioma()).timeOff.some((item) => item.from === '2026-12-22')).toBe(false);
  });

  it('blocks part of a day around the bookings', async () => {
    setRole('staff');
    await expect(api.blockMyTime({ ...tuesday, start: '10:00', end: '12:00' })).resolves.toEqual({ status: 'blocked' });
    await expect(api.blockMyTime({ ...tuesday, start: '15:30', end: '17:00' })).resolves.toMatchObject({ status: 'has-bookings' });
  });

  it('is refused once the owner turns it off', async () => {
    const { weekly, breaks } = await chioma();
    await api.saveHours('m2', { weekly, breaks, canBlockOwnTime: false }, {});
    setRole('staff');
    await expect(api.blockMyTime({ date: '2026-12-18', reason: 'sick' })).rejects.toMatchObject({ code: 'forbidden' });
  });

  it('keeps staff away from the team’s hours', async () => {
    setRole('staff');
    await expect(api.getTeamHours()).rejects.toMatchObject({ code: 'forbidden' });
    await expect(api.getRequests()).rejects.toMatchObject({ code: 'forbidden' });
  });
});
