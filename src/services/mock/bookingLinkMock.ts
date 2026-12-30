// the link's name, its pause and the names others have taken. kept in localStorage so the
// customer's page follows the owner's changes after a reload

import { addDays, dateKey } from '@/lib/availability';
import { AuthApiError } from '../authTypes';
import { NAME_MIN, tidyName, validName, type BookingLink, type BookingLinkApi, type BookingPause } from '../bookingLinkTypes';
import { mockBusinessControls, MOCK_BOOKING_SLUG } from './businessMock';
import { MOCK_CALENDAR_BOOKINGS } from './availabilityMock';

const KEY = 'glyfa.mock.bookingLink';
const FORWARD_DAYS = 30;
/** other businesses' links */
const TAKEN = new Set(['ngozihair-lekki', 'salon', 'braids', 'hair', 'book', 'glyfa', 'admin', 'app']);

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

interface Stored {
  slug: string;
  previous: { slug: string; until: string } | null;
  pause: BookingPause | null;
}

function read(): Stored {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (raw) return JSON.parse(raw) as Stored;
  } catch {
    // fall through
  }
  return { slug: MOCK_BOOKING_SLUG, previous: null, pause: null };
}

function write(next: Stored) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // the change just won't survive a reload
  }
}

const today = () => dateKey(new Date());

/** a pause ends by itself on its day */
function current(): Stored {
  const stored = read();
  const pause = stored.pause && (stored.pause.until === null || stored.pause.until > today()) ? stored.pause : null;
  const previous = stored.previous && stored.previous.until >= today() ? stored.previous : null;
  return { ...stored, pause, previous };
}

/** the link as it is now */
export const mockSlug = () => current().slug;
/** the current name, or the old one while it still forwards */
export const mockKnownSlug = (slug: string) => {
  const { slug: now, previous } = current();
  return slug === now || slug === previous?.slug;
};
export const mockBookingPause = () => current().pause;

function ownerOnly() {
  if (mockBusinessControls.getRole() === 'staff') throw new AuthApiError('forbidden', 'Only the owner can do this');
}

function suggestions(name: string): string[] {
  const base = name.replace(/-?\d+$/, '');
  const parts = base.split('-');
  return [`${base}1`, parts.length > 1 ? `${parts[0]}s-${parts.slice(1).join('-')}` : `${base}-studio`, `${parts[0]}-${parts.length > 1 ? parts[parts.length - 1] : 'bookings'}`].filter((item, index, all) => all.indexOf(item) === index && !TAKEN.has(item) && item !== name && item !== read().slug);
}

const link = (): BookingLink => ({ ...structuredClone(current()), stats: { opens: 214, opensByWeek: [21, 30, 26, 44, 38, 55], booked: 38 } });

export const mockBookingLinkApi: BookingLinkApi = {
  async getLink() {
    await wait(350);
    ownerOnly();
    return link();
  },

  async checkName(raw) {
    await wait(250);
    const name = tidyName(raw);
    if (!validName(name) || name.length < NAME_MIN) return { status: 'invalid' };
    if (TAKEN.has(name)) return { status: 'taken', suggestions: suggestions(name) };
    return { status: 'available' };
  },

  async changeName(raw) {
    await wait(500);
    ownerOnly();
    const name = tidyName(raw);
    const stored = current();
    if (name === stored.slug) return link();
    if (!validName(name) || TAKEN.has(name)) throw new AuthApiError('conflict', 'That name is taken');
    write({ ...stored, slug: name, previous: { slug: stored.slug, until: addDays(today(), FORWARD_DAYS) } });
    return link();
  },

  async pause(pause) {
    await wait(450);
    ownerOnly();
    write({ ...current(), pause: structuredClone(pause) });
    return link();
  },

  async resume() {
    await wait(350);
    ownerOnly();
    write({ ...current(), pause: null });
    return link();
  },

  async countBooked(until) {
    await wait(200);
    ownerOnly();
    const from = new Date().toISOString();
    return MOCK_CALENDAR_BOOKINGS.filter((booking) => booking.status !== 'cancelled' && booking.startsAt >= from && (until === null || dateKey(new Date(booking.startsAt)) < until)).length;
  },
};
