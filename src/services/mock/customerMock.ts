// the 24 customers the Home screen counts, 17 of them agreed to marketing. imports are kept
// in memory, so a second import of the same file merges instead of adding

import { matchesSearch, pageOf } from '@/lib/paging';
import { AuthApiError } from '../authTypes';
import type { ConsentEvent, ConsentMethod, Customer, CustomerApi, CustomerDetail, CustomerFilter, ImportContact, ImportPreview, VisitConsent } from '../customerTypes';
import { mockBookingApi } from './bookingMock';
import { mockBusinessControls } from './businessMock';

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

const VISITS: [string, string][] = [
  ['Braids', 'Chioma'],
  ['Wash and style', 'Ngozi'],
  ['Wig install', 'Blessing'],
];

let nextEventId = 1;
const eventOf = (kind: ConsentEvent['kind'], method: ConsentMethod | null, at: string, recordedBy: string): ConsentEvent => ({ id: `e${nextEventId++}`, kind, method, at, recordedBy });

let customers: MockCustomer[] = PEOPLE.map(([name, phone, consent, source], index) => {
  const visits = source
    ? []
    : Array.from({ length: 1 + (index % 3) }, (_, visit) => {
        const [service, staffName] = VISITS[(index + visit) % VISITS.length]!;
        return { id: `v${index}-${visit}`, startsAt: daysAgo(2 + (index % 9) + visit * 26), service, staffName };
      });
  return {
    id: `c${index + 1}`,
    name,
    phone,
    email: '',
    source: source ?? 'booking',
    addedAt: source ? daysAgo(4) : daysAgo(120 + index * 3),
    lastVisitAt: visits[0]?.startsAt ?? null,
    consent: consent ? { method: consent[0], agreedAt: daysAgo(consent[1]) } : null,
    withdrewAt: null,
    history: consent ? [eventOf('agreed', consent[0], daysAgo(consent[1]), 'Ngozi')] : [],
    visits,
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
  const preview: ImportPreview = { id: 'mock', rows: contacts.length, newCount: 0, merges: [], skips: [] };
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

export const mockCustomerApi: CustomerApi = {
  async getStats() {
    await wait(300);
    ownerOnly();
    return { customers: count('all'), agreedToMarketing: count('agreed'), notAgreed: count('not-agreed'), imported: count('imported') };
  },

  async previewImport(contacts) {
    await wait(500);
    ownerOnly();
    return structuredClone(plan(contacts).preview);
  },

  async importContacts(contacts) {
    await wait(800);
    ownerOnly();
    const { preview, added } = plan(contacts);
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
    }));
    customers = [...fresh, ...customers];
    return { rows: preview.rows, added: preview.newCount, merged: preview.merges.length, skipped: preview.skips.length };
  },

  async listCustomers({ page, search, filter }) {
    await wait(350);
    ownerOnly();
    const matching = customers.filter((customer) => FILTERS[filter](customer) && matchesSearch(search, [customer.name, customer.phone]));
    return pageOf(matching.map(toCustomer), page);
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
