// M-17b on the backend: the link name is the business's slug (PUT /business/slug, the old name
// forwards for 30 days), and pausing is PUT/DELETE /business/bookings/pause, read back from the
// profile. TODO(backend): no name check (GET /business/public/{name} answers instead), no record
// of the previous name, no link stats

import { addDays, dateKey } from '@/lib/availability';
import { validName, type BookingLink, type BookingLinkApi, type NameCheck } from '../bookingLinkTypes';
import { HttpError, apiRequest } from '../http';
import { call } from './authReal';

interface ApiLinkBusiness {
  slug: string;
  takingBookings?: boolean;
  bookingsPauseUntilDate?: string | null;
  bookingsPauseMessage?: string | null;
}

const FORWARD_DAYS = 30;
/** the name before a change, kept on this device: the backend forwards it but doesn't say so */
const PREVIOUS_KEY = 'glyfa.bookingLink.previous';

function readPrevious(current: string): BookingLink['previous'] {
  try {
    const saved = JSON.parse(window.localStorage.getItem(PREVIOUS_KEY) ?? 'null') as BookingLink['previous'];
    return saved && saved.slug !== current && saved.until >= dateKey(new Date()) ? saved : null;
  } catch {
    return null;
  }
}

export function toBookingLink(business: ApiLinkBusiness, previous: BookingLink['previous'] = null): BookingLink {
  const paused = business.takingBookings === false;
  return {
    slug: business.slug,
    previous,
    pause: paused ? { until: business.bookingsPauseUntilDate ?? null, message: business.bookingsPauseMessage ?? '' } : null,
    stats: null,
  };
}

const readLink = async () => {
  const { business } = await apiRequest<{ business: ApiLinkBusiness }>('/business/profile');
  return toBookingLink(business, readPrevious(business.slug));
};

/** close variations, for a name that's taken */
export const suggestionsFor = (name: string) => [`${name}-2`, `${name}-bookings`, `book-${name}`].filter(validName).slice(0, 3);

export const realBookingLinkApi: BookingLinkApi = {
  getLink: () => call(readLink),

  checkName: (name) =>
    call(async (): Promise<NameCheck> => {
      if (!validName(name)) return { status: 'invalid' };
      const current = (await readLink()).slug;
      if (name === current) return { status: 'available' };
      try {
        await apiRequest<unknown>(`/business/public/${encodeURIComponent(name)}`, { anonymous: true });
        // someone has it, or had it in the last 30 days
        return { status: 'taken', suggestions: suggestionsFor(name) };
      } catch (error) {
        if (error instanceof HttpError && error.status === 404) return { status: 'available' };
        if (error instanceof HttpError && error.status === 400) return { status: 'invalid' };
        throw error;
      }
    }),

  // a 400 is "invalid or in use"; the name was checked first, so it's someone taking it meanwhile
  changeName: (name) =>
    call(
      async () => {
        const before = (await readLink()).slug;
        await apiRequest<unknown>('/business/slug', { method: 'PUT', body: { slug: name } });
        if (before !== name) {
          try {
            window.localStorage.setItem(PREVIOUS_KEY, JSON.stringify({ slug: before, until: addDays(dateKey(new Date()), FORWARD_DAYS) }));
          } catch {
            // the forwarding line just won't show
          }
        }
        return readLink();
      },
      { 400: 'conflict' },
    ),

  pause: ({ until, message }) =>
    call(async () => {
      await apiRequest<unknown>('/business/bookings/pause', { method: 'PUT', body: { ...(until ? { untilDate: until } : {}), ...(message.trim() ? { message: message.trim() } : {}) } });
      return readLink();
    }),

  resume: () =>
    call(async () => {
      await apiRequest<unknown>('/business/bookings/pause', { method: 'DELETE' });
      return readLink();
    }),

  // "until I turn it back on" counts the next year
  countBooked: (until) =>
    call(async () => {
      const day = until ?? addDays(dateKey(new Date()), 365);
      const { upcomingBookings } = await apiRequest<{ upcomingBookings: number }>(`/business/bookings/pause-preview?untilDate=${day}`);
      return upcomingBookings;
    }),
};

