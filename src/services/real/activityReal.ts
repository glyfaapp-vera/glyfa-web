// M-46 on the backend: GET /activity/business/{businessId} for the owner (everyone) and /mine for
// staff, filtered by category, person, refused-only and dates; /summary counts them.
// TODO(backend): no single entry route (the detail opens from the list it came in), staff change
// requests aren't logged as requests, and there's no device. people are filtered by id, so names
// are matched to the ids seen in the log

import { addDays, dateKey } from '@/lib/availability';
import type { Page } from '@/lib/paging';
import type { ActivityApi, ActivityArea, ActivityEntry, ActivityQuery, ActivityWeek } from '../activityTypes';
import { AuthApiError } from '../authTypes';
import { businessApi } from '../businessApi';
import { apiRequest } from '../http';
import { call } from './authReal';
import { readAllPages } from './readAllPages';

type ApiCategory = 'bookings' | 'customers' | 'money' | 'services' | 'settings' | 'team' | 'waitlist';

export interface ApiActivity {
  id: string;
  eventType: string;
  category: ApiCategory;
  /** a sentence that starts with who did it, or "You" for the person asking */
  message: string;
  actor: { id: string; type?: 'user' | 'customer' | string; memberId: string | null; name: string; profilePicture?: string | null };
  subject: { id: string; type: string; name: string | null; profilePicture?: string | null } | null;
  details?: Record<string, unknown> | null;
  changes?: { field: string; label?: string; before?: unknown; after?: unknown }[];
  refusedFor: string | null;
  refusalReason: string | null;
  occurredAt: string;
}

interface ApiActivityPage {
  activities: ApiActivity[];
  pagination?: { page: number; limit: number; total: number; totalPages: number };
}

const PAGE = 20;
const PERMISSIONS = '/app/team/permissions';

/** the screens have four tabs; the rest sit under the closest one, with their own label */
const AREA: Record<ApiCategory, ActivityArea> = { bookings: 'bookings', customers: 'bookings', waitlist: 'bookings', money: 'money', team: 'team', settings: 'settings', services: 'settings' };
const LABEL: Partial<Record<ApiCategory, string>> = { customers: 'Customers', waitlist: 'Waitlist', services: 'Services' };

/** what each refusal was about, in the log's short words */
const REFUSED: Record<string, string> = {
  customer_phone_number: 'staff can’t see customers’ numbers',
  customer_spend: 'staff can’t see what customers spent',
  give_discount: 'staff can’t give discounts',
  staff_days_off: 'staff can’t set their own days off',
  staff_hours: 'staff can’t set their own hours',
};

const show = (value: unknown): string | undefined => {
  if (value === null || value === undefined || value === '') return undefined;
  if (typeof value === 'boolean') return value ? 'On' : 'Off';
  return String(value);
};

/** "Ngozi marked Ada paid" → "marked Ada paid"; "You changed …" → "changed …" */
export function summaryOf(activity: ApiActivity): string {
  const message = activity.message.trim();
  for (const lead of ['You ', `${activity.actor.name} `]) if (message.startsWith(lead)) return message.slice(lead.length);
  return message;
}

export function toEntry(activity: ApiActivity): ActivityEntry {
  const refused = activity.refusedFor !== null || activity.refusalReason !== null;
  const change = activity.changes?.[0];
  const amountKobo = activity.details?.amountKobo;
  const area = AREA[activity.category] ?? 'bookings';
  return {
    id: activity.id,
    kind: refused ? 'refused' : 'change',
    summary: summaryOf(activity),
    actorName: activity.actor.name,
    // the owner's own account has no member id. a customer booking through the link isn't on the team
    actorRole: activity.actor.type === 'customer' ? 'customer' : activity.actor.memberId ? 'staff' : 'owner',
    at: activity.occurredAt,
    area,
    ...(LABEL[activity.category] ? { label: LABEL[activity.category] } : {}),
    ...(area === 'money' && typeof amountKobo === 'number' ? { amount: Math.round(amountKobo / 100) } : {}),
    ...(refused
      ? {
          reason: (activity.refusedFor && REFUSED[activity.refusedFor]) ?? undefined,
          reasonLong: activity.refusalReason ?? undefined,
          fix: { label: 'Who can see what', to: PERMISSIONS },
        }
      : {}),
    ...(change ? { headline: change.label ?? change.field, before: show(change.before), after: show(change.after) } : {}),
    ...(activity.subject?.name ? { subject: activity.subject.name } : {}),
  };
}

/** the period as the backend's UTC instants, from the device's own days */
function rangeOf(query: ActivityQuery, now = new Date()): { from?: string; to?: string } {
  const today = dateKey(now);
  const startOf = (key: string) => new Date(`${key}T00:00:00`).toISOString();
  const endOf = (key: string) => new Date(new Date(`${addDays(key, 1)}T00:00:00`).getTime() - 1).toISOString();
  switch (query.period) {
    case 'today':
      return { from: startOf(today), to: endOf(today) };
    case 'week': {
      const monday = addDays(today, -((now.getDay() + 6) % 7));
      return { from: startOf(monday), to: endOf(today) };
    }
    case 'month':
      return { from: startOf(`${today.slice(0, 8)}01`), to: endOf(today) };
    case 'dates':
      return query.from && query.to ? { from: startOf(query.from), to: endOf(query.to) } : {};
    default:
      return {};
  }
}

let businessId: Promise<string> | null = null;
const readBusinessId = () =>
  (businessId ??= apiRequest<{ business: { id: string } }>('/business/profile').then(
    ({ business }) => business.id,
    (error: unknown) => {
      businessId = null;
      throw error;
    },
  ));

/** names to the ids the backend filters by, and entries for the detail, from what's been read */
const actorIds = new Map<string, string>();
const seen = new Map<string, ActivityEntry>();
function remember(activities: readonly ApiActivity[]) {
  for (const activity of activities) {
    if (activity.actor.type !== 'customer') actorIds.set(activity.actor.name, activity.actor.id);
    seen.set(activity.id, toEntry(activity));
  }
}

async function base(): Promise<string> {
  const [id, { viewer }] = await Promise.all([readBusinessId(), businessApi.getProfile()]);
  const path = `/activity/business/${encodeURIComponent(id)}`;
  return viewer.role === 'staff' ? `${path}/mine` : path;
}

function filtersOf(query: ActivityQuery): Record<string, string> {
  const range = rangeOf(query);
  const actorId = query.who ? actorIds.get(query.who) : undefined;
  return {
    ...(query.area ? { category: query.area } : {}),
    ...(actorId ? { actorId } : {}),
    ...(query.refusedOnly ? { refusedOnly: 'true' } : {}),
    ...(range.from ? { from: range.from } : {}),
    ...(range.to ? { to: range.to } : {}),
  };
}

export const realActivityApi: ActivityApi = {
  listActivity: ({ page, query }) =>
    call(async (): Promise<Page<ActivityEntry> & { amount: number }> => {
      const path = await base();
      const filters = filtersOf(query);
      const read = await apiRequest<ApiActivityPage>(`${path}?${new URLSearchParams({ page: String(page), limit: String(PAGE), ...filters })}`);
      remember(read.activities);
      // what came in, across every page, for the money summary
      let amount = 0;
      if (query.area === 'money') {
        const { all } = await readAllPages<ApiActivityPage, ApiActivity>(path, (each) => each.activities, filters);
        remember(all);
        amount = all.reduce((sum, activity) => sum + (toEntry(activity).amount ?? 0), 0);
      }
      return { items: read.activities.map(toEntry), page, totalPages: Math.max(1, read.pagination?.totalPages ?? 1), total: read.pagination?.total ?? read.activities.length, amount };
    }),

  getEntry: (id) =>
    call(async () => {
      const known = seen.get(id);
      if (known) return known;
      // opened straight from a link: look through the latest
      const path = await base();
      const read = await apiRequest<ApiActivityPage>(`${path}?${new URLSearchParams({ page: '1', limit: '100' })}`);
      remember(read.activities);
      const found = seen.get(id);
      if (!found) throw new AuthApiError('not-found', 'That activity isn’t there any more');
      return found;
    }),

  getWeek: () =>
    call(async (): Promise<ActivityWeek> => {
      const path = await base();
      const { all } = await readAllPages<ApiActivityPage, ApiActivity>(path, (each) => each.activities, filtersOf({ area: null, who: null, refusedOnly: false, period: 'week', from: null, to: null }));
      remember(all);
      const days = [0, 0, 0, 0, 0, 0, 0];
      for (const activity of all) days[(new Date(activity.occurredAt).getDay() + 6) % 7]! += 1;
      return {
        days,
        refused: all.filter((activity) => activity.refusedFor !== null || activity.refusalReason !== null).length,
        active: new Set(all.filter((activity) => activity.actor.type !== 'customer').map((activity) => activity.actor.id)).size,
      };
    }),

  listPeople: () =>
    call(async () => {
      const path = await base();
      const read = await apiRequest<ApiActivityPage>(`${path}?${new URLSearchParams({ page: '1', limit: '100' })}`);
      remember(read.activities);
      return [...actorIds.keys()];
    }),
};
