// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NO_FILTER, type ActivityApi } from '../activityTypes';
import type { BookingApi } from '../bookingTypes';

let bookings: BookingApi;
let activity: ActivityApi;
let setRole: (role: 'owner' | 'staff') => void;

// b1 is Chioma's 10am today, b3 is tomorrow, b2 is Blessing's
async function start(hour: number, minute: number) {
  vi.useFakeTimers({ now: new Date(2026, 11, 16, hour, minute), shouldAdvanceTime: true, advanceTimeDelta: 400 });
  vi.resetModules();
  ({ mockBookingApi: bookings } = await import('./bookingMock'));
  ({ mockActivityApi: activity } = await import('./activityMock'));
  const { mockBusinessControls } = await import('./businessMock');
  setRole = mockBusinessControls.setRole;
  setRole('staff');
}

beforeEach(() => {
  window.localStorage.clear();
  return () => vi.useRealTimers();
});

const latest = async () => {
  setRole('owner');
  return (await activity.listActivity({ page: 1, query: NO_FILTER })).items[0]!;
};

describe('marking a visit', () => {
  it('goes from arrived to done, and the owner sees who marked it', async () => {
    await start(10, 2);
    await expect(bookings.markBooking('b1', 'done')).rejects.toMatchObject({ code: 'conflict' });
    expect((await bookings.markBooking('b1', 'arrived')).marks?.arrivedBy).toBe('Chioma');
    expect((await bookings.markBooking('b1', 'done')).marks?.doneAt).toBeTruthy();
    expect(await latest()).toMatchObject({ kind: 'change', actorName: 'Chioma', summary: 'marked Ada done' });
  });

  it('only takes back the latest mark', async () => {
    await start(10, 2);
    await bookings.markBooking('b1', 'arrived');
    await bookings.markBooking('b1', 'done');
    expect((await bookings.undoMark('b1')).marks).toMatchObject({ doneAt: null, arrivedBy: 'Chioma' });
    expect((await bookings.undoMark('b1')).marks).toBeUndefined();
    await expect(bookings.undoMark('b1')).rejects.toMatchObject({ code: 'conflict' });
  });

  it('opens no-show 15 minutes after the start', async () => {
    await start(10, 10);
    await expect(bookings.markBooking('b1', 'no-show')).rejects.toMatchObject({ code: 'conflict' });
    vi.setSystemTime(new Date(2026, 11, 16, 10, 15));
    expect((await bookings.markBooking('b1', 'no-show')).marks?.noShowAt).toBeTruthy();
  });

  it('is refused before the day', async () => {
    await start(10, 2);
    await expect(bookings.markBooking('b3', 'arrived')).rejects.toMatchObject({ code: 'conflict' });
  });
});

describe('someone else’s booking', () => {
  it('is refused, and the owner sees both attempts', async () => {
    await start(14, 0);
    await expect(bookings.getBooking('b2')).rejects.toMatchObject({ code: 'forbidden' });
    await expect(bookings.markBooking('b2', 'no-show')).rejects.toMatchObject({ code: 'forbidden' });
    setRole('owner');
    const { items } = await activity.listActivity({ page: 1, query: { ...NO_FILTER, refusedOnly: true } });
    expect(items.slice(0, 2).map((entry) => entry.summary)).toEqual(['tried to mark Funke no-show', 'tried to open Funke’s booking']);
    expect((await bookings.getBooking('b2')).marks).toBeUndefined();
  });
});

describe('asking the owner', () => {
  it('changes nothing and waits for the owner', async () => {
    await start(9, 0);
    const before = await bookings.getBooking('b3');
    await bookings.requestChange({ bookingId: 'b3', change: 'move', note: ' Can she come at 3pm ' });
    expect(await bookings.getBooking('b3')).toEqual(before);
    expect(await latest()).toMatchObject({ kind: 'request', summary: 'asked to move Funke’s 11am', note: 'Can she come at 3pm' });
  });

  it('is for staff only, and the week chart for the owner only', async () => {
    await start(9, 0);
    await expect(activity.getWeek()).rejects.toMatchObject({ code: 'forbidden' });
    setRole('owner');
    await expect(bookings.requestChange({ bookingId: 'b3', change: 'cancel', note: '' })).rejects.toMatchObject({ code: 'forbidden' });
  });
});
