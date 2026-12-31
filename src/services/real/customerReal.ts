// shapes from staging Swagger at /api/v1/docs (customers). owner only
//
// visits, last visit, spend, usual gap and the Regulars / New / Not seen lately tags come from the
// backend, which works them out from bookings. so does search
//
// TODO(backend): not in the API yet
//   undo of a consent entry: left out, the screen hides its Undo button
//   consent from a booking (staff): customerApi.ts keeps it on the mock, with the bookings

import { PAGE_SIZE, pageOf } from '@/lib/paging';
import { dataUrlToBlob } from '@/lib/photo';
import { AuthApiError } from '../authTypes';
import type { ConsentEvent, ConsentMethod, Customer, CustomerApi, CustomerDetail, CustomerVisit, CustomerFilter, ImportAnalysis, ImportSkipReason } from '../customerTypes';
import { apiRequest } from '../http';
import { call } from './authReal';
import { readAllPages, type ApiPage } from './readAllPages';

type ApiMethod = 'in_person' | 'in_chat' | 'in_writing';
type Tag = 'added' | 'agreed' | 'not_agreed' | 'self_booked' | 'new' | 'regular' | 'not_seen_lately';

interface ApiCustomer {
  id: string;
  name: string;
  phoneNumber: string;
  email?: string | null;
  source: 'imported' | 'manual' | 'self_booked';
  agreedToMarketing: boolean;
  marketingConsentGivenAt: string | null;
  marketingConsentMethod: ApiMethod | null;
  profilePicture?: string | null;
  note?: string | null;
  visitCount?: number | null;
  lastVisitAt?: string | null;
  /** only on a single customer */
  summary?: { visitCount?: number | null; totalSpentNaira?: number | null; averageGapDays?: number | null } | null;
  createdAt: string;
  updatedAt: string;
}

interface ApiCustomerPage {
  customers: ApiCustomer[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
}

interface ApiHistoryEntry {
  id: string;
  action: string;
  method?: ApiMethod | null;
  actorName?: string | null;
  changes?: { agreedToMarketing?: { before?: boolean | null; after?: boolean | null } } | null;
  createdAt: string;
}

interface ApiAnalysis {
  analysisId: string;
  columns: { index: number; name: string }[];
  mapping: { nameColumnIndex?: number | null; firstNameColumnIndex?: number | null; lastNameColumnIndex?: number | null; phoneColumnIndex?: number | null; emailColumnIndex?: number | null };
  missingMappings: string[];
  counts: { new: number; merged: number; skipped: number };
  merged: { rowNumber: number; name?: string | null; mergeReason: string }[];
  skipped: { rowNumber: number; name?: string | null; skipReason: string }[];
}

const BASE = '/business/customers';
const path = (id: string) => `${BASE}/${encodeURIComponent(id)}`;
const UPLOAD_TIMEOUT_MS = 60_000;

const METHOD_TO_API: Record<ConsentMethod, ApiMethod> = { 'in-person': 'in_person', whatsapp: 'in_chat', 'in-writing': 'in_writing' };
const METHOD_FROM_API: Record<ApiMethod, ConsentMethod> = { in_person: 'in-person', in_chat: 'whatsapp', in_writing: 'in-writing' };
const SOURCE: Record<ApiCustomer['source'], Customer['source']> = { imported: 'import', manual: 'manual', self_booked: 'booking' };

const toMethod = (method: ApiMethod | null | undefined) => (method ? METHOD_FROM_API[method] : null);

export const toCustomer = (customer: ApiCustomer): Customer => ({
  id: customer.id,
  name: customer.name,
  phone: customer.phoneNumber,
  photoUrl: customer.profilePicture ?? null,
  source: SOURCE[customer.source],
  addedAt: customer.createdAt,
  lastVisitAt: customer.lastVisitAt ?? null,
  consent: customer.agreedToMarketing
    ? { agreedAt: customer.marketingConsentGivenAt ?? customer.updatedAt, method: toMethod(customer.marketingConsentMethod) }
    : null,
  withdrewAt: null,
  visitCount: customer.summary?.visitCount ?? customer.visitCount ?? null,
  spent: customer.summary?.totalSpentNaira ?? null,
  usualGapDays: customer.summary?.averageGapDays ?? null,
  note: customer.note?.trim() || null,
});

// the history also has the customer being added and edited. what the entry changed says which
// ones are about consent, and whether it was given or withdrawn
export function toConsentEvents(history: readonly ApiHistoryEntry[]): ConsentEvent[] {
  return history.flatMap((entry) => {
    const change = entry.changes?.agreedToMarketing;
    const agreed = change?.after === true;
    // someone added without a yes hasn't withdrawn one
    if (!change || (!agreed && change.before !== true)) return [];
    return [{ id: entry.id, kind: agreed ? 'agreed' : 'withdrew', at: entry.createdAt, method: toMethod(entry.method), recordedBy: entry.actorName ?? '' } as const];
  });
}

const query = (tag?: Tag, search = '') => ({ ...(tag ? { tag } : {}), ...(search.trim() ? { search: search.trim() } : {}) });

const listAll = async (tag?: Tag, search?: string) => (await readAllPages<ApiCustomerPage, ApiCustomer>(BASE, (page) => page.customers, query(tag, search))).all;

function listPage(page: number, limit: number, tag?: Tag, search?: string) {
  return apiRequest<ApiCustomerPage>(`${BASE}?${new URLSearchParams({ page: String(page), limit: String(limit), ...query(tag, search) })}`);
}

const countOf = async (tag?: Tag) => (await listPage(1, 1, tag)).pagination.total;

// 'added' also has the ones typed in by hand (the mobile app can), so imports are picked out here
const isImported = (customer: ApiCustomer) => customer.source === 'imported';

const TAGS: Record<CustomerFilter, Tag | undefined> = { all: undefined, regulars: 'regular', new: 'new', lapsed: 'not_seen_lately', agreed: 'agreed', 'not-agreed': 'not_agreed', imported: 'added' };

/** not seen lately and happy to get offers */
const lapsedWithOffers = async () => (await listAll('not_seen_lately')).filter((customer) => customer.agreedToMarketing);

interface ApiCustomerBooking {
  id: string;
  code?: string;
  status: string;
  serviceName: string;
  staffName: string | null;
  startsAt: string;
  endsAt?: string;
}

const DAY_MS = 24 * 3_600_000;

/**
 * GET /business/customers/{id}/bookings as M-06's visits: what's still booked, then what happened,
 * newest first. cancelled and no-show bookings aren't visits. the counts are only a fallback: the
 * backend's own summary comes first
 */
export function toCustomerVisits(bookings: readonly ApiCustomerBooking[], now = Date.now()): Pick<CustomerDetail, 'visits' | 'visitCount' | 'lastVisitAt' | 'usualGapDays'> {
  const visits = bookings
    .filter((booking) => !/cancel|no.?show|declin|expire/i.test(booking.status))
    .map((booking): CustomerVisit => ({
      id: booking.id,
      startsAt: booking.startsAt,
      service: booking.serviceName,
      staffName: booking.staffName ?? '',
      status: booking.status === 'scheduled' && Date.parse(booking.startsAt) > now ? 'upcoming' : 'done',
    }));
  const done = visits.filter((visit) => visit.status === 'done').sort((a, b) => Date.parse(b.startsAt) - Date.parse(a.startsAt));
  // the middle of the gaps between visits, once there are two
  const gaps = done.slice(1).map((visit, index) => Math.round((Date.parse(done[index]!.startsAt) - Date.parse(visit.startsAt)) / DAY_MS)).sort((a, b) => a - b);
  return {
    visits,
    visitCount: done.length,
    lastVisitAt: done[0]?.startsAt ?? null,
    usualGapDays: gaps[Math.floor(gaps.length / 2)] ?? null,
  };
}

async function readCustomer(id: string): Promise<CustomerDetail> {
  const [customer, { all }, bookings] = await Promise.all([
    apiRequest<ApiCustomer>(path(id)),
    readAllPages<{ history: ApiHistoryEntry[] } & ApiPage, ApiHistoryEntry>(`${path(id)}/history`, (page) => page.history),
    readAllPages<{ bookings: ApiCustomerBooking[] } & ApiPage, ApiCustomerBooking>(`${path(id)}/bookings`, (page) => page.bookings),
  ]);
  const history = toConsentEvents(all);
  const latest = history[0];
  const visits = toCustomerVisits(bookings.all);
  const known = toCustomer(customer);
  return {
    ...known,
    withdrewAt: !customer.agreedToMarketing && latest?.kind === 'withdrew' ? latest.at : null,
    history,
    visits: visits.visits,
    visitCount: known.visitCount ?? visits.visitCount,
    lastVisitAt: known.lastVisitAt ?? visits.lastVisitAt,
    usualGapDays: known.usualGapDays ?? visits.usualGapDays,
  };
}

/**
 * M-06.5's photo, after the customer is saved. a photo that doesn't go up leaves them without one
 * rather than failing the add: they're saved, and adding them again would say they already exist
 */
async function uploadPhoto(id: string, photo: string): Promise<string | null> {
  try {
    const form = new FormData();
    form.append('image', await dataUrlToBlob(photo), 'photo.jpg');
    return (await apiRequest<{ profilePicture: string | null }>(`${path(id)}/profile-picture`, { method: 'PUT', body: form, timeoutMs: UPLOAD_TIMEOUT_MS })).profilePicture;
  } catch {
    return null;
  }
}

async function setConsent(id: string, route: 'agree' | 'disagree', method: object): Promise<CustomerDetail> {
  const { matchedCount } = await apiRequest<{ matchedCount: number }>(`${BASE}/marketing-consent/${route}`, { method: 'PATCH', body: { customerIds: [id], ...method } });
  // ids it doesn't know are ignored, not refused
  if (matchedCount === 0) throw new AuthApiError('not-found', 'Customer not found');
  return readCustomer(id);
}

function skipReason(reason: string): ImportSkipReason {
  if (reason === 'missing_phone_number') return 'no-phone';
  // the docs only name the one above
  return /name/i.test(reason) ? 'no-name' : 'bad-phone';
}

// TODO(backend): the analysis doesn't say which column has notes. the columns check shows that row,
// though notes are never brought in, so it's picked out by its header
const NOTES = /^(notes?|comments?|remarks?)$/i;

/** the backend's analysis as the import screens show it. no preview while a name or phone column is missing */
export function toAnalysis(analysis: ApiAnalysis): ImportAnalysis {
  const headers = [...analysis.columns].sort((a, b) => a.index - b.index).map((column) => column.name.trim());
  const { mapping, counts } = analysis;
  const notes = headers.findIndex((header) => NOTES.test(header.replace(/[^a-z]/gi, '')));
  const rowName = (row: { rowNumber: number; name?: string | null }) => row.name || `Row ${row.rowNumber}`;
  const rows = counts.new + counts.merged + counts.skipped;
  return {
    id: analysis.analysisId,
    headers,
    rows,
    columns: {
      name: mapping.nameColumnIndex ?? mapping.firstNameColumnIndex ?? null,
      phone: mapping.phoneColumnIndex ?? null,
      email: mapping.emailColumnIndex ?? null,
      notes: notes === -1 ? null : notes,
    },
    preview:
      analysis.missingMappings.length > 0
        ? null
        : {
            rows,
            newCount: counts.new,
            merges: analysis.merged.map((row) => ({ line: row.rowNumber, name: rowName(row), reason: row.mergeReason === 'existing_customer' ? 'existing' : 'twice' })),
            skips: analysis.skipped.map((row) => ({ line: row.rowNumber, name: rowName(row), reason: skipReason(row.skipReason) })),
          },
  };
}

/** an analysis that ran out or was already imported has to be done again */
const ANALYSIS_GONE = { 409: 'conflict', 410: 'conflict' } as const;

export const realCustomerApi: Omit<CustomerApi, 'getVisitConsent' | 'recordVisitConsent' | 'undoVisitConsent'> = {
  getStats: () =>
    call(async () => {
      const [customers, agreedToMarketing, notAgreed, added, lapsed, withOffers] = await Promise.all([
        countOf(),
        countOf('agreed'),
        countOf('not_agreed'),
        listAll('added'),
        countOf('not_seen_lately'),
        lapsedWithOffers(),
      ]);
      return { customers, agreedToMarketing, notAgreed, imported: added.filter(isImported).length, lapsed, lapsedWithOffers: withOffers.length };
    }),

  // the file goes as it is: the backend reads it, matches the columns and tidies the numbers
  analyzeImport: (file) =>
    call(async () => {
      const form = new FormData();
      form.append('file', file, file.name);
      return toAnalysis(await apiRequest<ApiAnalysis>(`${BASE}/import/analyze`, { method: 'POST', body: form, timeoutMs: UPLOAD_TIMEOUT_MS }));
    }),

  setImportPhoneColumn: (analysisId, column) =>
    call(
      async () => toAnalysis(await apiRequest<ApiAnalysis>(`${BASE}/import/analyses/${encodeURIComponent(analysisId)}`, { method: 'PATCH', body: { phoneColumnIndex: column } })),
      ANALYSIS_GONE,
    ),

  // safe to repeat: the same analysis is only brought in once
  importContacts: (analysisId) =>
    call(
      async () => {
        const { counts } = await apiRequest<Pick<ApiAnalysis, 'counts'>>(`${BASE}/import/analyses/${encodeURIComponent(analysisId)}/import`, { method: 'POST', timeoutMs: UPLOAD_TIMEOUT_MS });
        return { rows: counts.new + counts.merged + counts.skipped, added: counts.new, merged: counts.merged, skipped: counts.skipped };
      },
      // customers changed meanwhile, or the check is over 24 hours old
      ANALYSIS_GONE,
    ),

  listCustomers: ({ page, search, filter, sort = 'recent' }) =>
    call(async () => {
      const tag = TAGS[filter];
      // imports are picked out of 'added', and the backend has no name order, so those read every page
      if (filter === 'imported' || sort === 'name') {
        const matching = (await listAll(tag, search)).filter((customer) => filter !== 'imported' || isImported(customer));
        if (sort === 'name') matching.sort((a, b) => a.name.localeCompare(b.name));
        return pageOf(matching.map(toCustomer), page);
      }
      const { customers, pagination } = await listPage(page, PAGE_SIZE, tag, search);
      return { items: customers.map(toCustomer), page: pagination.page, totalPages: Math.max(1, pagination.totalPages), total: pagination.total };
    }),

  getCustomer: (id) => call(() => readCustomer(id)),

  canPhoto: true,

  addCustomer: ({ name, phone, note, agreed, photo }) =>
    call(
      async () => {
        const created = await apiRequest<ApiCustomer>(BASE, { method: 'POST', body: { name, phoneNumber: phone, ...(note.trim() ? { note: note.trim() } : {}) } });
        const photoUrl = photo ? await uploadPhoto(created.id, photo) : null;
        const customer = { ...toCustomer(created), photoUrl };
        if (!agreed) return customer;
        // they told the owner yes face to face, so it's recorded as in person
        const detail = await setConsent(created.id, 'agree', { consentMethod: METHOD_TO_API['in-person'] });
        return { ...customer, consent: detail.consent };
      },
      { 409: 'already-registered' },
    ),

  listLapsedWithOffers: () => call(async () => (await lapsedWithOffers()).map(toCustomer)),

  recordConsent: (id, method) => call(() => setConsent(id, 'agree', { consentMethod: METHOD_TO_API[method] })),

  withdrawConsent: (id, method) => call(() => setConsent(id, 'disagree', { withdrawalMethod: METHOD_TO_API[method] })),

  undoConsent: null,

  getMarketingExport: () =>
    call(async () => {
      const [agreed, rest] = await Promise.all([listAll('agreed'), listAll('not_agreed')]);
      // a withdrawal keeps the date of the yes before it
      const neverAgreed = rest.filter((customer) => !customer.marketingConsentGivenAt);
      const imported = neverAgreed.filter(isImported).length;
      return {
        included: agreed.map(({ id, name, phoneNumber, email }) => ({ id, name, phone: phoneNumber, email: email ?? '' })),
        leftOut: { imported, neverAsked: neverAgreed.length - imported, withdrew: rest.length - neverAgreed.length },
      };
    }),
};
