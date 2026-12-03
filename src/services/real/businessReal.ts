// business profile against the staging API (Swagger: /api/v1/docs). screens only see BusinessApi.
//
// differences from the screens' model, handled here:
// - the backend saves by section (profile, location, opening hours, logo); the screens publish
//   once, so saveProfile sends each section in turn
// - the logo is stored as soon as it's uploaded, not on "Save and publish"
// - "use my initials" isn't stored by the backend; it lasts until the page reloads
// - no change history or roles yet: the viewer is always the owner, history is empty

import { readStoredSession } from '@/session/sessionStore';
import {
  WEEKDAYS,
  type BusinessApi,
  type BusinessLocation,
  type BusinessProfile,
  type BusinessProfileState,
  type OpeningHours,
  type SavedProfile,
  type Weekday,
} from '../businessTypes';
import { apiRequest, uploadWithProgress } from '../http';
import { call } from './authReal';
import { fetchTrades, tradeLabel, toTradeFields } from './trades';

// wire formats

const API_DAYS: Record<Weekday, string> = {
  mon: 'monday',
  tue: 'tuesday',
  wed: 'wednesday',
  thu: 'thursday',
  fri: 'friday',
  sat: 'saturday',
  sun: 'sunday',
};

interface ApiDay {
  enabled: boolean;
  /** a time of day sent as a 1970-01-01 date, e.g. "1970-01-01T09:00:00.000Z" */
  openingTime?: string | null;
  closingTime?: string | null;
}

interface ApiLocation {
  streetAddress?: string | null;
  city?: string | null;
  state?: string | null;
  country?: string | null;
  landmark?: string | null;
}

interface ApiBusiness {
  id: string;
  businessName: string | null;
  slug: string;
  /** an object on reads, sometimes just the id on writes */
  trade: { id: string; name: string; slug: string } | string | null;
  alternateTrade: string | null;
  location: ApiLocation | null;
  openingHours: Record<string, ApiDay> | null;
  logo: string | null;
}

interface ApiProfileResponse {
  business: ApiBusiness;
}

// TODO(backend): UTC or Lagos time? read and written as UTC so 09:00 stays 09:00 either way
// (asked Daniel). if it's meant to be a real instant in WAT this needs a +1h shift
export function toApiTime(hhmm: string): string {
  return `1970-01-01T${hhmm}:00.000Z`;
}

export function fromApiTime(value: string | null | undefined): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return `${String(date.getUTCHours()).padStart(2, '0')}:${String(date.getUTCMinutes()).padStart(2, '0')}`;
}

// what a closed day shows if the owner opens it again
const CLOSED_DAY_DEFAULT = { opens: '09:00', closes: '18:00' };

function toHours(api: Record<string, ApiDay>): OpeningHours {
  return Object.fromEntries(
    WEEKDAYS.map((day) => {
      const entry = api[API_DAYS[day]];
      return [
        day,
        {
          open: Boolean(entry?.enabled),
          opens: fromApiTime(entry?.openingTime) ?? CLOSED_DAY_DEFAULT.opens,
          closes: fromApiTime(entry?.closingTime) ?? CLOSED_DAY_DEFAULT.closes,
        },
      ];
    }),
  ) as OpeningHours;
}

export function toApiHours(hours: OpeningHours): Record<string, ApiDay> {
  return Object.fromEntries(
    WEEKDAYS.map((day) => {
      const { open, opens, closes } = hours[day];
      return [
        API_DAYS[day],
        open ? { enabled: true, openingTime: toApiTime(opens), closingTime: toApiTime(closes) } : { enabled: false },
      ];
    }),
  );
}

/**
 * the profile's area (sent as city) and landmark. the state from sign-up doesn't count (decided
 * 2 Dec: a new owner starts with location to do), though the backend's completeness says it does
 */
function toLocation(api: ApiLocation | null): BusinessLocation | null {
  if (!api) return null;
  const area = api.city?.trim() || api.streetAddress?.trim() || '';
  const landmark = api.landmark?.trim() ?? '';
  return area || landmark ? { area, landmark } : null;
}

export function toProfile(business: ApiBusiness): BusinessProfile {
  return {
    name: business.businessName?.trim() || null,
    trade: tradeLabel(business.trade, business.alternateTrade),
    location: toLocation(business.location),
    hours: business.openingHours ? toHours(business.openingHours) : null,
    logo: business.logo ? { kind: 'photo', fileId: business.logo, url: business.logo } : null,
  };
}

const viewerName = () => readStoredSession()?.user.displayName ?? '';

export const realBusinessApi: BusinessApi = {
  listTrades: fetchTrades,

  getProfile: () =>
    call(async (): Promise<BusinessProfileState> => {
      const { business } = await apiRequest<ApiProfileResponse>('/business/profile');
      return {
        profile: toProfile(business),
        // TODO(backend): no roles yet, so whoever is signed in is the owner
        viewer: { role: 'owner', displayName: viewerName() },
        ownerName: viewerName(),
        // TODO(backend): business.slug will give the public booking page once it exists
        bookingPageUrl: null,
      };
    }),

  saveProfile: (profile) =>
    call(async (): Promise<SavedProfile> => {
      let latest: ApiBusiness | null = null;

      if (profile.name || profile.trade) {
        ({ business: latest } = await apiRequest<ApiProfileResponse>('/business/profile', {
          method: 'PATCH',
          body: {
            ...(profile.name ? { businessName: profile.name } : {}),
            ...(profile.trade ? await toTradeFields(profile.trade) : {}),
          },
        }));
      }
      if (profile.location) {
        ({ business: latest } = await apiRequest<ApiProfileResponse>('/business/location', {
          method: 'PATCH',
          body: { city: profile.location.area, landmark: profile.location.landmark },
        }));
      }
      if (profile.hours) {
        ({ business: latest } = await apiRequest<ApiProfileResponse>('/business/opening-hours', {
          method: 'PUT',
          body: toApiHours(profile.hours),
        }));
      }

      const saved = latest ? toProfile(latest) : profile;
      return {
        // keep "use my initials" for this visit, the backend has nowhere to store it
        profile: profile.logo?.kind === 'initials' && !saved.logo ? { ...saved, logo: profile.logo } : saved,
        savedAt: new Date().toISOString(),
        savedBy: { name: viewerName(), role: 'owner' },
      };
    }),

  uploadLogo: (file, onProgress) =>
    call(async () => {
      const form = new FormData();
      form.append('logo', file);
      // slow on mobile data, so allow a minute and report progress
      const { business } = await uploadWithProgress<ApiProfileResponse>('/business/logo', form, {
        onProgress,
        method: 'PUT',
      });
      const url = business.logo ?? '';
      return { fileId: url, url };
    }),

  // TODO(backend): no change history endpoint yet
  getProfileHistory: async () => [],
};
