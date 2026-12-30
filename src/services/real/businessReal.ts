// backend saves per section, so saveProfile sends each one in turn. the logo is saved
// on upload, and initials aren't stored at all (they last until reload)

import { bookingUrl } from '@/lib/bookingLink';
import { PAGE_SIZE, type Page } from '@/lib/paging';
import { readStoredSession } from '@/session/sessionStore';
import {
  WEEKDAYS,
  type BusinessApi,
  type BusinessLocation,
  type BusinessProfile,
  type BusinessProfileState,
  type OpeningHours,
  type ProfileChange,
  type SavedProfile,
  type Weekday,
} from '../businessTypes';
import { apiRequest, uploadWithProgress } from '../http';
import { call } from './authReal';
import { fetchTrades, tradeLabel, toTradeFields } from './trades';

// wire formats

export const API_DAYS: Record<Weekday, string> = {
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
  /** time of day as a 1970-01-01 ISO date */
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

// the backend keeps every time in UTC, times of day too ("1970-01-01T08:00:00.000Z"), and the
// screens show the device's own time (backend, 2026-12-28). so 9am in Lagos goes as 08:00Z and
// comes back as 9am. today's offset is used, not 1970's, so places with summer time convert right
const pad = (value: number) => String(value).padStart(2, '0');

export function toApiTime(hhmm: string, now: Date = new Date()): string {
  const [hours = 0, minutes = 0] = hhmm.split(':').map(Number);
  const local = new Date(now.getFullYear(), now.getMonth(), now.getDate(), hours, minutes);
  return `1970-01-01T${pad(local.getUTCHours())}:${pad(local.getUTCMinutes())}:00.000Z`;
}

export function fromApiTime(value: string | null | undefined, now: Date = new Date()): string | null {
  if (!value) return null;
  const stored = new Date(value);
  if (Number.isNaN(stored.getTime())) return null;
  const local = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), stored.getUTCHours(), stored.getUTCMinutes()));
  return `${pad(local.getHours())}:${pad(local.getMinutes())}`;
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

// sign-up saves just the state. it counts as a location, as in the backend's completeness,
// and shows as the area until the owner adds their town
function toLocation(api: ApiLocation | null): BusinessLocation | null {
  if (!api) return null;
  const area = api.city?.trim() || api.streetAddress?.trim() || '';
  const landmark = api.landmark?.trim() ?? '';
  if (area || landmark) return { area, landmark };
  const state = api.state?.trim();
  return state ? { area: state, landmark: '', fromSignUp: true } : null;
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

// GET /business/history rows. field and action as seen on staging: businessName,
// business_name_set; trade, trade_selected; location, location_set; *_changed once it had a value
interface ApiHistoryRow {
  id: string;
  actorId: string;
  field: string;
  action: string;
  beforeValue: unknown;
  afterValue: unknown;
  createdAt: string;
}

interface ApiHistoryResponse {
  history: ApiHistoryRow[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
}

const FIELD_LABELS: Record<string, string> = {
  businessName: 'Business name',
  trade: 'Trade',
  location: 'Location',
  openingHours: 'Opening hours',
  logo: 'Logo',
};

/** "openingHours" -> "Opening hours", for a field we don't know yet */
function labelOf(field: string): string {
  const words = field.replace(/([A-Z])/g, ' $1').toLowerCase();
  return FIELD_LABELS[field] ?? words.charAt(0).toUpperCase() + words.slice(1);
}

// only the owner can edit the profile (docs/permissions.md), so every change is theirs.
// the rows carry actorId but no name yet
function toChange(row: ApiHistoryRow, ownerName: string): ProfileChange {
  const first = row.beforeValue === null || row.beforeValue === undefined;
  return { id: row.id, summary: `${labelOf(row.field)} ${first ? 'set' : 'changed'}`, actorName: ownerName, actorRole: 'owner', at: row.createdAt };
}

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
        // the booking page is live (C-01 to C-07)
        bookingPageUrl: bookingUrl(business.slug),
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
      // the sign-up state isn't sent back as a town: that would log a change nobody made
      if (profile.location && !profile.location.fromSignUp) {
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
      // can be slow on mobile data, hence the progress
      const { business } = await uploadWithProgress<ApiProfileResponse>('/business/logo', form, {
        onProgress,
        method: 'PUT',
      });
      const url = business.logo ?? '';
      return { fileId: url, url };
    }),

  getProfileHistory: ({ page }) =>
    call(async (): Promise<Page<ProfileChange>> => {
      const { history, pagination } = await apiRequest<ApiHistoryResponse>(`/business/history?page=${page}&limit=${PAGE_SIZE}`);
      const ownerName = viewerName();
      return {
        items: history.map((row) => toChange(row, ownerName)),
        page: pagination.page,
        totalPages: Math.max(1, pagination.totalPages),
        total: pagination.total,
      };
    }),
};
