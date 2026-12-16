import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { isoAt } from '@/lib/slots';
import type { AvailabilityApi } from '../availabilityTypes';
import type { BookingApi } from '../bookingTypes';
import type { PublicBookingApi } from '../publicBookingTypes';

// Mon 16 Nov 2026, 8am Lagos. the mocks place their bookings relative to "now" when
// they load, so they're imported after the clock is set
const NOW = new Date(2026, 10, 16, 8, 0, 0);
const SLUG = 'ngozi-s-hair-studio';
const TUE = '2026-11-17';
const WED = '2026-11-18';

let book: PublicBookingApi;
let availability: AvailabilityApi;
let bookings: BookingApi;

/** runs the mock's pretend network wait */
async function settle<T>(promise: Promise<T>): Promise<T> {
  // caught now so a rejection isn't reported as unhandled while the timers run
  promise.catch(() => undefined);
  await vi.runAllTimersAsync();
  return promise;
}

beforeAll(async () => {
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
  window.localStorage.clear();
  ({ mockPublicBookingApi: book } = await import('./publicBookingMock'));
  ({ mockAvailabilityApi: availability } = await import('./availabilityMock'));
  ({ mockBookingApi: bookings } = await import('./bookingMock'));
});

afterAll(() => {
  vi.useRealTimers();
});

describe('times that fit (M-15.1)', () => {
  it('offers only starts that fit the whole service, around the lunch break', async () => {
    // Ngozi works 9:00–18:00 with lunch 13:00–13:30. Braids is 3 hours
    const times = await settle(book.getTimes(SLUG, 's1', 'm1', TUE));
    expect(times).toContain(isoAt(TUE, '09:00'));
    expect(times).toContain(isoAt(TUE, '10:00'));
    // 10:30 would run into lunch
    expect(times).not.toContain(isoAt(TUE, '10:30'));
    expect(times).toContain(isoAt(TUE, '15:00'));
    // past 18:00
    expect(times).not.toContain(isoAt(TUE, '15:30'));
  });

  it('only offers people ticked for the service (M-11)', async () => {
    // Chioma does s4, Blessing doesn't. the owner does everything
    await expect(settle(book.getBookingPage(SLUG, 's4', 'm2'))).resolves.toMatchObject({ staff: { name: 'Chioma' } });
    await expect(settle(book.getBookingPage(SLUG, 's4', 'm1'))).resolves.toMatchObject({ staff: { name: 'Ngozi' } });
    await expect(settle(book.getBookingPage(SLUG, 's4', 'm3'))).rejects.toMatchObject({ code: 'not-found' });
  });

  it('turns an unknown link into not-found', async () => {
    await expect(settle(book.getBookingPage('someone-else', 's1', 'm1'))).rejects.toMatchObject({ code: 'not-found' });
  });
});

describe('hold, pay, pay again (M-15.2, 15.3, 15.3b)', () => {
  it('holds a slot so nobody else is offered it', async () => {
    const result = await settle(book.holdSlot(SLUG, { serviceId: 's1', staffId: 'm1', startsAt: isoAt(TUE, '09:00') }));
    expect(result.status).toBe('held');
    const times = await settle(book.getTimes(SLUG, 's1', 'm1', TUE));
    expect(times).not.toContain(isoAt(TUE, '09:00'));
    const second = await settle(book.holdSlot(SLUG, { serviceId: 's1', staffId: 'm1', startsAt: isoAt(TUE, '09:00') }));
    expect(second.status).toBe('taken');
  });

  it('books once, and a repeat of the same payment is matched, not charged', async () => {
    // Wig install takes a deposit and is 2 hours
    const held = await settle(book.holdSlot(SLUG, { serviceId: 's2', staffId: 'm1', startsAt: isoAt(WED, '16:00') }));
    if (held.status !== 'held') throw new Error('expected a hold');

    const first = await settle(book.payDeposit(SLUG, held.hold.id, 'req-1'));
    expect(first.status).toBe('booked');
    if (first.status !== 'booked') return;

    const again = await settle(book.payDeposit(SLUG, held.hold.id, 'req-1'));
    expect(again).toEqual({ status: 'already-paid', booking: first.booking });
    // a fresh request for a hold that's already paid is matched too
    const fresh = await settle(book.payDeposit(SLUG, held.hold.id, 'req-2'));
    expect(fresh.status).toBe('already-paid');

    const calendar = await settle(availability.getBookings(WED, WED, 'm1'));
    expect(calendar.filter((item) => item.startsAt === isoAt(WED, '16:00'))).toHaveLength(1);

    const activity = await settle(bookings.getActivity(first.booking.id));
    expect(activity.events.map((event) => event.kind)).toEqual(['held', 'paid', 'confirmed', 'repeat-ignored', 'repeat-ignored']);
  });

  it('gives the slot to whoever paid first at 2:00pm, without charging the other', async () => {
    const held = await settle(book.holdSlot(SLUG, { serviceId: 's1', staffId: 'm1', startsAt: isoAt(TUE, '14:00') }));
    if (held.status !== 'held') throw new Error('expected a hold');
    const paid = await settle(book.payDeposit(SLUG, held.hold.id, 'req-race'));
    expect(paid).toMatchObject({ status: 'taken', alternatives: expect.arrayContaining([expect.objectContaining({ staffId: expect.any(String) })]) });
    // other times only come from people who do Braids
    const offered = paid.status === 'taken' ? paid.alternatives.map((offer) => offer.staffId) : [];
    expect(offered.every((id) => id === 'm1' || id === 'm2')).toBe(true);
    const times = await settle(book.getTimes(SLUG, 's1', 'm1', TUE));
    expect(times).not.toContain(isoAt(TUE, '14:00'));
  });

  it('lets the slot go when the 10 minutes run out', async () => {
    const held = await settle(book.holdSlot(SLUG, { serviceId: 's4', staffId: 'm1', startsAt: isoAt(WED, '11:00') }));
    if (held.status !== 'held') throw new Error('expected a hold');
    vi.setSystemTime(new Date(Date.now() + 11 * 60_000));
    const paid = await settle(book.payDeposit(SLUG, held.hold.id, 'req-late'));
    expect(paid.status).toBe('taken');
  });

  it('frees the slot straight away on Change time', async () => {
    const held = await settle(book.holdSlot(SLUG, { serviceId: 's4', staffId: 'm1', startsAt: isoAt(WED, '12:00') }));
    if (held.status !== 'held') throw new Error('expected a hold');
    await settle(book.releaseHold(SLUG, held.hold.id));
    expect(await settle(book.getTimes(SLUG, 's4', 'm1', WED))).toContain(isoAt(WED, '12:00'));
  });
});

describe('block time (M-15.5, 15.5a)', () => {
  it("won't block over a booking", async () => {
    // the 4pm booking paid for above
    const result = await settle(availability.blockTime('m1', { startsAt: isoAt(WED, '15:00'), endsAt: isoAt(WED, '16:30'), reason: 'training' }));
    expect(result.status).toBe('overlaps');
  });

  it('blocks free time and stops offering it to customers', async () => {
    const result = await settle(availability.blockTime('m1', { startsAt: isoAt(WED, '09:00'), endsAt: isoAt(WED, '10:00'), reason: 'personal' }));
    expect(result.status).toBe('blocked');
    const times = await settle(book.getTimes(SLUG, 's4', 'm1', WED));
    expect(times).not.toContain(isoAt(WED, '09:00'));
    expect(times).not.toContain(isoAt(WED, '09:30'));
    expect(times).toContain(isoAt(WED, '10:00'));
    expect(await settle(availability.getBlocks(WED, WED, 'm1'))).toHaveLength(1);
  });
});

describe('a service with no deposit', () => {
  it('is booked once and leaves no payment in the owner’s log', async () => {
    const day = '2026-11-20';
    const [first] = await settle(book.getTimes(SLUG, 's4', 'm1', day));
    const held = await settle(book.holdSlot(SLUG, { serviceId: 's4', staffId: 'm1', startsAt: first! }));
    if (held.status !== 'held') throw new Error('expected a hold');
    expect(held.hold.service.deposit).toBe(0);
    const booked = await settle(book.bookWithoutDeposit(SLUG, held.hold.id, 'free-1'));
    if (booked.status !== 'booked') throw new Error('expected a booking');
    expect(booked.booking.depositPaid).toBe(0);
    await expect(settle(book.bookWithoutDeposit(SLUG, held.hold.id, 'free-1'))).resolves.toMatchObject({ status: 'already-paid', booking: { id: booked.booking.id } });
    const { events } = await settle(bookings.getActivity(booked.booking.id));
    expect(events.map((event) => event.kind)).toEqual(['held', 'confirmed']);
  });
});

describe('booking without the deposit', () => {
  const hold = async (serviceId: string, day: string) => {
    const times = await settle(book.getTimes(SLUG, serviceId, 'm1', day));
    const held = await settle(book.holdSlot(SLUG, { serviceId, staffId: 'm1', startsAt: times[0]! }));
    if (held.status !== 'held') throw new Error('expected a hold');
    return held.hold;
  };

  it('works when the deposit is optional, and paying afterwards charges nothing', async () => {
    const held = await hold('s3', '2026-11-19');
    expect(held.service).toMatchObject({ deposit: 900, depositOptional: true });
    await expect(settle(book.bookWithoutDeposit(SLUG, held.id, 'skip-1'))).resolves.toMatchObject({ status: 'booked', booking: { depositPaid: 0 } });
    await expect(settle(book.payDeposit(SLUG, held.id, 'skip-2'))).resolves.toMatchObject({ status: 'already-paid', booking: { depositPaid: 0 } });
  });

  it('is refused when the deposit is required', async () => {
    const held = await hold('s2', '2026-11-19');
    await expect(settle(book.bookWithoutDeposit(SLUG, held.id, 'skip-3'))).rejects.toMatchObject({ code: 'forbidden' });
  });
});
