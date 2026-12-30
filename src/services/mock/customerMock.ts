// the 24 customers the Home screen counts, 17 of them agreed to marketing. imports are kept
// in memory, so a second import of the same file merges instead of adding.
// M-06: every sixth from the first is a regular, the next new, the next not seen in 8+ weeks

import { matchesSearch, pageOf } from '@/lib/paging';
import { AuthApiError } from '../authTypes';
import { parseCsv } from '@/lib/csv';
import type { ConsentEvent, ConsentMethod, Customer, CustomerApi, CustomerDetail, CustomerFilter, ImportAnalysis, ImportPreview, VisitConsent } from '../customerTypes';
import { mockBookingApi } from './bookingMock';
import { mockBusinessControls } from './businessMock';
import { matchColumns, toContacts, type ColumnMatch, type ImportContact } from './importAnalysisMock';
import { isLapsed, isNewCustomer, isRegular } from '@/flows/customers/customerRules';

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

const daysAgo = (days: number) => {
  const date = new Date();
  date.setDate(date.getDate() - days);
  date.setHours(11, 0, 0, 0);
  return date.toISOString();
};

interface MockCustomer extends CustomerDetail {
  email: string;
}

// name, phone, consent (method and days ago) or null, 'import' for the ones brought in from a file
const PEOPLE: [string, string, [ConsentMethod, number] | null, 'import'?][] = [
  ['Ada Okafor', '+2348031112233', null],
  ['Tola Bello', '+2348052229090', ['whatsapp', 9]],
  ['Funke Adeyemi', '+2348054447788', ['in-person', 12]],
  ['Chiamaka Eze', '+2347061234567', ['whatsapp', 14]],
  ['Halima Bello', '+2348129876543', ['in-person', 15]],
  ['Tolu Bakare', '+2349035551200', ['in-writing', 16]],
  ['Ngozi Obi', '+2348023344556', ['in-person', 18]],
  ['Aisha Musa', '+2348167788990', ['whatsapp', 20]],
  ['Bimpe Lawal', '+2347012003004', null],
  ['Kemi Adebayo', '+2348091122334', ['in-person', 21]],
  ['Ifeoma Nwosu', '+2349012345678', ['whatsapp', 22]],
  ['Zainab Sani', '+2348145566778', null],
  ['Yetunde Ogun', '+2347039988776', ['in-person', 25]],
  ['Amaka Chukwu', '+2348065544332', ['whatsapp', 26]],
  ['Bola Ajayi', '+2348187766554', null, 'import'],
  ['Hauwa Ibrahim', '+2349061122339', ['in-person', 28]],
  ['Ronke Fashola', '+2348014455667', ['in-person', 30]],
  ['Uche Okeke', '+2347051239876', null, 'import'],
  ['Sade Williams', '+2348179988112', ['whatsapp', 31]],
  ['Nkechi Agu', '+2349098877665', ['in-person', 33]],
  ['Fatima Garba', '+2348036677889', null, 'import'],
  ['Ebere Ume', '+2348152233441', ['whatsapp', 35]],
  ['Lola Adeniyi', '+2347083344559', null, 'import'],
  ['Grace Etim', '+2348041239870', ['in-person', 40]],
];

const VISITS: [string, string, number][] = [
  ['Braids', 'Chioma', 8000],
  ['Wash and style', 'Ngozi', 3000],
  ['Wig install', 'Blessing', 12000],
];

/** visits, days since the last one, days between them, by kind (M-06) */
function visitPlan(index: number): { count: number; lastDays: number; gap: number; upcoming: boolean } {
  switch (index % 6) {
    case 0:
      return { count: index === 0 ? 12 : 5 + (index % 4), lastDays: 9 + (index % 5), gap: 35 + (index % 3) * 7, upcoming: true };
    case 1:
      return { count: 1, lastDays: 1 + (index % 4), gap: 0, upcoming: false };
    case 2:
      return { count: 2 + (index % 5), lastDays: 63 + index * 3, gap: 35 + (index % 3) * 7, upcoming: false };
    default:
      return { count: 2 + (index % 2), lastDays: 7 + index, gap: 28 + (index % 4) * 7, upcoming: index % 5 === 0 };
  }
}

const inDays = (days: number, hour = 10) => {
  const date = new Date();
  date.setDate(date.getDate() + days);
  date.setHours(hour, 0, 0, 0);
  return date.toISOString();
};

let nextEventId = 1;
const eventOf = (kind: ConsentEvent['kind'], method: ConsentMethod | null, at: string, recordedBy: string): ConsentEvent => ({ id: `e${nextEventId++}`, kind, method, at, recordedBy });

let customers: MockCustomer[] = PEOPLE.map(([name, phone, consent, source], index) => {
  const visitsPlan = source ? null : visitPlan(index);
  const [service, staffName, price] = VISITS[index % VISITS.length]!;
  const done = visitsPlan
    ? Array.from({ length: visitsPlan.count }, (_, visit) => ({
        id: `v${index}-${visit}`,
        startsAt: daysAgo(visitsPlan.lastDays + visit * Math.max(visitsPlan.gap, 21)),
        service,
        staffName,
        status: 'done' as const,
      }))
    : [];
  const upcoming = visitsPlan?.upcoming ? [{ id: `v${index}-next`, startsAt: inDays(1 + (index % 6)), service, staffName, status: 'upcoming' as const }] : [];
  const firstVisit = done[done.length - 1]?.startsAt;
  return {
    id: `c${index + 1}`,
    name,
    phone,
    email: '',
    source: source ?? 'booking',
    // a new customer's first visit is when they were added
    addedAt: source ? daysAgo(4) : (firstVisit ?? daysAgo(120 + index * 3)),
    lastVisitAt: done[0]?.startsAt ?? null,
    consent: consent ? { method: consent[0], agreedAt: daysAgo(consent[1]) } : null,
    withdrewAt: null,
    history: consent ? [eventOf('agreed', consent[0], daysAgo(consent[1]), 'Ngozi')] : [],
    visits: [...upcoming, ...done],
    visitCount: done.length,
    spent: done.length * price,
    usualGapDays: done.length > 1 && visitsPlan ? visitsPlan.gap : null,
    note: null,
  };
});
let nextId = customers.length + 1;

/** what's true now, from the newest entry */
function withHistory(customer: MockCustomer, history: ConsentEvent[]): MockCustomer {
  const latest = history[0];
  return {
    ...customer,
    history,
    consent: latest?.kind === 'agreed' ? { method: latest.method!, agreedAt: latest.at } : null,
    withdrewAt: latest?.kind === 'withdrew' ? latest.at : null,
  };
}

function update(id: string, change: (customer: MockCustomer) => MockCustomer): CustomerDetail {
  const found = customers.find((customer) => customer.id === id);
  if (!found) throw new AuthApiError('not-found', 'Customer not found');
  const next = change(found);
  customers = customers.map((customer) => (customer.id === id ? next : customer));
  return toDetail(next);
}

const toDetail = ({ email: _email, ...detail }: MockCustomer): CustomerDetail => structuredClone(detail);
const toCustomer = ({ email: _email, history: _history, visits: _visits, ...customer }: MockCustomer): Customer => structuredClone(customer);

const record = (id: string, method: ConsentMethod, by: string) =>
  update(id, (customer) => (customer.consent ? customer : withHistory(customer, [eventOf('agreed', method, new Date().toISOString(), by), ...customer.history])));
const undo = (id: string, eventId: string) =>
  update(id, (customer) => {
    if (customer.history[0]?.id !== eventId) throw new AuthApiError('conflict', 'Something newer was recorded');
    return withHistory(customer, customer.history.slice(1));
  });

/** the mock bookings only carry a first name, so that's what links them */
async function customerOfBooking(bookingId: string): Promise<MockCustomer> {
  // throws forbidden for staff on someone else's booking
  const booking = await mockBookingApi.getBooking(bookingId);
  const found = customers.find((customer) => customer.name.split(' ')[0] === booking.customerFirstName);
  if (!found) throw new AuthApiError('not-found', 'Customer not found');
  return found;
}
const toVisitConsent = ({ consent, withdrewAt, history }: CustomerDetail): VisitConsent => structuredClone({ consent, withdrewAt, latestEventId: history[0]?.id ?? null });

const FILTERS: Record<CustomerFilter, (customer: Customer) => boolean> = {
  all: () => true,
  regulars: (customer) => isRegular(customer),
  new: (customer) => isNewCustomer(customer),
  lapsed: (customer) => isLapsed(customer),
  agreed: (customer) => customer.consent !== null,
  'not-agreed': (customer) => customer.consent === null,
  imported: (customer) => customer.source === 'import',
};
const count = (filter: CustomerFilter) => customers.filter(FILTERS[filter]).length;

function ownerOnly() {
  if (mockBusinessControls.getRole() === 'staff') throw new AuthApiError('forbidden', 'Only the owner can do this');
}

// what the backend is expected to do: skip rows without a usable number, merge numbers it
// already has or that appear twice in the file, add the rest
function plan(contacts: ImportContact[]) {
  const known = new Set(customers.map((customer) => customer.phone));
  const inFile = new Set<string>();
  const preview: ImportPreview = { rows: contacts.length, newCount: 0, merges: [], skips: [] };
  const added: ImportContact[] = [];
  for (const contact of contacts) {
    const name = contact.name || contact.rawPhone || `Row ${contact.line}`;
    if (!contact.phone) {
      preview.skips.push({ line: contact.line, name, reason: contact.rawPhone ? 'bad-phone' : 'no-phone' });
    } else if (known.has(contact.phone)) {
      preview.merges.push({ line: contact.line, name, reason: 'existing' });
    } else if (inFile.has(contact.phone)) {
      preview.merges.push({ line: contact.line, name, reason: 'twice' });
    } else {
      inFile.add(contact.phone);
      preview.newCount++;
      added.push(contact);
    }
  }
  return { preview, added };
}

// files checked but not imported yet, like the backend's analyses
interface MockAnalysis {
  headers: string[];
  rows: string[][];
  columns: ColumnMatch;
}
const analyses = new Map<string, MockAnalysis>();
let nextAnalysis = 1;

function toAnalysis(id: string, { headers, rows, columns }: MockAnalysis): ImportAnalysis {
  // like the backend: no preview until there's a phone column
  const preview = columns.phone === null ? null : structuredClone(plan(toContacts(rows, columns)).preview);
  return { id, headers, rows: rows.length, columns: { ...columns }, preview };
}

function analysisOf(id: string): MockAnalysis {
  const analysis = analyses.get(id);
  // gone after an import, as the backend's are after 24 hours
  if (!analysis) throw new AuthApiError('conflict', 'This check has run out. Choose the file again');
  return analysis;
}

export const mockCustomerApi: CustomerApi = {
  async getStats() {
    await wait(300);
    ownerOnly();
    const lapsed = customers.filter(FILTERS.lapsed);
    return {
      customers: count('all'),
      agreedToMarketing: count('agreed'),
      notAgreed: count('not-agreed'),
      imported: count('imported'),
      lapsed: lapsed.length,
      lapsedWithOffers: lapsed.filter((customer) => customer.consent).length,
    };
  },

  async analyzeImport(file) {
    await wait(500);
    ownerOnly();
    let table: string[][];
    try {
      table = parseCsv(await file.text());
    } catch {
      throw new AuthApiError('server', 'Choose a CSV file with a header row.');
    }
    const [headers, ...rows] = table;
    if (!headers || headers.length < 2) throw new AuthApiError('server', 'Choose a CSV file with a header row.');
    if (rows.length === 0) throw new AuthApiError('server', 'Choose a CSV file with at least one row under the header.');
    const trimmed = headers.map((header) => header.trim());
    const id = `mock-${nextAnalysis++}`;
    const analysis = { headers: trimmed, rows, columns: matchColumns(trimmed) };
    analyses.set(id, analysis);
    return toAnalysis(id, analysis);
  },

  async setImportPhoneColumn(analysisId, column) {
    await wait(400);
    ownerOnly();
    const analysis = analysisOf(analysisId);
    analysis.columns = { ...analysis.columns, phone: column, name: analysis.columns.name === column ? null : analysis.columns.name };
    return toAnalysis(analysisId, analysis);
  },

  async importContacts(analysisId) {
    await wait(800);
    ownerOnly();
    const analysis = analysisOf(analysisId);
    if (analysis.columns.phone === null) throw new AuthApiError('server', 'Pick the column that has phone numbers');
    const { preview, added } = plan(toContacts(analysis.rows, analysis.columns));
    analyses.delete(analysisId);
    const fresh: MockCustomer[] = added.map((contact) => ({
      id: `c${nextId++}`,
      name: contact.name || contact.phone!,
      phone: contact.phone!,
      email: contact.email,
      source: 'import',
      addedAt: new Date().toISOString(),
      lastVisitAt: null,
      consent: null,
      withdrewAt: null,
      history: [],
      visits: [],
      visitCount: 0,
      spent: 0,
      usualGapDays: null,
      note: null,
    }));
    customers = [...fresh, ...customers];
    return { rows: preview.rows, added: preview.newCount, merged: preview.merges.length, skipped: preview.skips.length };
  },

  async listCustomers({ page, search, filter, sort = 'recent' }) {
    await wait(350);
    ownerOnly();
    const matching = customers.filter((customer) => FILTERS[filter](customer) && matchesSearch(search, [customer.name, customer.phone]));
    // not seen lately: the longest gone first. otherwise the latest visit, or by name
    const sorted = [...matching].sort((a, b) =>
      filter === 'lapsed'
        ? (a.lastVisitAt ?? '').localeCompare(b.lastVisitAt ?? '')
        : sort === 'name'
          ? a.name.localeCompare(b.name)
          : (b.lastVisitAt ?? b.addedAt).localeCompare(a.lastVisitAt ?? a.addedAt),
    );
    return pageOf(sorted.map(toCustomer), page);
  },

  canPhoto: true,

  async addCustomer({ name, phone, note, agreed, photo }) {
    await wait(500);
    ownerOnly();
    if (customers.some((customer) => customer.phone === phone)) throw new AuthApiError('already-registered', 'This number is already a customer');
    const now = new Date().toISOString();
    const added: MockCustomer = {
      id: `c${nextId++}`,
      name,
      phone,
      email: '',
      source: 'manual',
      addedAt: now,
      lastVisitAt: null,
      consent: null,
      withdrewAt: null,
      history: [],
      visits: [],
      visitCount: 0,
      spent: 0,
      usualGapDays: null,
      note: note || null,
      photoUrl: photo ?? null,
    };
    const withConsent = agreed ? withHistory(added, [eventOf('agreed', 'in-person', now, 'Ngozi')]) : added;
    customers = [withConsent, ...customers];
    return toCustomer(withConsent);
  },

  async listLapsedWithOffers() {
    await wait(300);
    ownerOnly();
    return customers.filter((customer) => FILTERS.lapsed(customer) && customer.consent).map(toCustomer);
  },

  async getCustomer(id) {
    await wait(300);
    ownerOnly();
    return update(id, (customer) => customer);
  },

  async recordConsent(id, method) {
    await wait(400);
    ownerOnly();
    return record(id, method, 'Ngozi');
  },

  async withdrawConsent(id, method) {
    await wait(400);
    ownerOnly();
    return update(id, (customer) =>
      customer.consent ? withHistory(customer, [eventOf('withdrew', method, new Date().toISOString(), 'Ngozi'), ...customer.history]) : customer,
    );
  },

  async undoConsent(id, eventId) {
    await wait(300);
    ownerOnly();
    return undo(id, eventId);
  },

  async getMarketingExport() {
    await wait(400);
    ownerOnly();
    const included = customers.filter((customer) => customer.consent).map(({ id, name, phone, email }) => ({ id, name, phone, email }));
    const rest = customers.filter((customer) => !customer.consent);
    const withdrew = rest.filter((customer) => customer.withdrewAt).length;
    const imported = rest.filter((customer) => !customer.withdrewAt && customer.source === 'import').length;
    return { included, leftOut: { imported, withdrew, neverAsked: rest.length - withdrew - imported } };
  },

  async getVisitConsent(bookingId) {
    return toVisitConsent(await customerOfBooking(bookingId));
  },

  async recordVisitConsent(bookingId, method) {
    const { id } = await customerOfBooking(bookingId);
    return toVisitConsent(record(id, method, mockBusinessControls.getRole() === 'staff' ? 'Chioma' : 'Ngozi'));
  },

  async undoVisitConsent(bookingId, eventId) {
    const { id } = await customerOfBooking(bookingId);
    return toVisitConsent(undo(id, eventId));
  },
};
