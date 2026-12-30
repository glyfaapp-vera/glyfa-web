// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { WaitlistApi } from '../waitlistTypes';

let api: WaitlistApi;
const today = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
};

beforeEach(async () => {
  vi.useFakeTimers({ now: new Date(2026, 11, 29, 9, 0), shouldAdvanceTime: true, advanceTimeDelta: 500 });
  window.localStorage.clear();
  vi.resetModules();
  ({ mockWaitlistApi: api } = await import('./waitlistMock'));
});

afterEach(() => {
  vi.useRealTimers();
});

describe('waitlist mock', () => {
  it('starts as M-21.4 draws it', async () => {
    const day = await api.getDay(today());
    expect(day.people.map((person) => [person.name, person.position, Boolean(person.offeredAt)])).toEqual([
      ['Amaka Eze', 1, true],
      ['Kemi Ojo', 2, false],
      ['Grace Ibe', 3, false],
    ]);
  });

  it('passes a skipped time to the next person, and the skipper stays at the back', async () => {
    await api.skip('w1');
    const kemi = await api.getEntry('w2');
    expect(kemi.status).toBe('offered');
    expect(kemi.offer?.startsAt).toBeTruthy();
    expect((await api.getEntry('w1')).position).toBe(3);
  });

  it('books the time when it’s taken and refuses an offer that’s gone', async () => {
    const taken = await api.take('w1');
    expect(taken.status).toBe('booked');
    expect(taken.booking?.code).toMatch(/^GLY-/);
    await expect(api.take('w2')).rejects.toMatchObject({ code: 'conflict' });
  });

  it('moves the offer on when the 15 minutes run out', async () => {
    expect((await api.getEntry('w1')).status).toBe('offered');
    vi.setSystemTime(new Date(2026, 11, 29, 9, 16));
    expect((await api.getEntry('w1')).status).toBe('waiting');
    expect((await api.getEntry('w2')).status).toBe('offered');
  });

  it('shortens the line when someone leaves', async () => {
    await api.leave('w2');
    expect((await api.getEntry('w3')).position).toBe(2);
    expect((await api.getDay(today())).people).toHaveLength(2);
  });

  it('joins only once the code is checked (30 Dec)', async () => {
    const { mockServiceCatalog } = await import('./serviceMock');
    const serviceId = mockServiceCatalog()[0]!.id;
    const check = await api.startJoin('ngozis-studio', { serviceId, memberId: null, date: today(), parts: ['morning'], nextDayToo: false, name: 'Amaka Eze', phone: '+2348062217730' }, 'whatsapp');
    expect(await api.verifyJoin(check, '000000')).toEqual({ status: 'wrong', triesLeft: null });
    const joined = await api.verifyJoin(check, '123456');
    expect(joined).toMatchObject({ status: 'ok', entry: { id: check.entryId, customerFirstName: 'Amaka', status: 'waiting' } });
    expect((await api.getEntry(check.entryId)).parts).toEqual(['morning']);
  });
});
