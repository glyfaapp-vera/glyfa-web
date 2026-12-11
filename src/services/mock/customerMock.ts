// the 24 customers the Home screen counts, 17 of them agreed to marketing. imports are kept
// in memory, so a second import of the same file merges instead of adding

import { matchesSearch, pageOf } from '@/lib/paging';
import { AuthApiError } from '../authTypes';
import type { ConsentEntry, ConsentMethod, CustomerApi, ImportContact, ImportPreview } from '../customerTypes';
import { mockBusinessControls } from './businessMock';

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

const daysAgo = (days: number) => {
  const date = new Date();
  date.setDate(date.getDate() - days);
  date.setHours(11, 0, 0, 0);
  return date.toISOString();
};

interface MockCustomer extends ConsentEntry {
  email: string;
}

// name, phone, consent (method and days ago) or null
const PEOPLE: [string, string, [ConsentMethod, number] | null][] = [
  ['Ada Okafor', '+2348031112233', ['in-person', 9]],
  ['Tola Bello', '+2348052229090', ['whatsapp', 9]],
  ['Funke Adeyemi', '+2348054447788', ['in-person', 12]],
  ['Chiamaka Eze', '+2347061234567', ['whatsapp', 14]],
  ['Halima Bello', '+2348129876543', ['in-person', 15]],
  ['Tolu Bakare', '+2349035551200', null],
  ['Ngozi Obi', '+2348023344556', ['in-person', 18]],
  ['Aisha Musa', '+2348167788990', ['whatsapp', 20]],
  ['Bimpe Lawal', '+2347012003004', null],
  ['Kemi Adebayo', '+2348091122334', ['in-person', 21]],
  ['Ifeoma Nwosu', '+2349012345678', ['whatsapp', 22]],
  ['Zainab Sani', '+2348145566778', null],
  ['Yetunde Ogun', '+2347039988776', ['in-person', 25]],
  ['Amaka Chukwu', '+2348065544332', ['whatsapp', 26]],
  ['Bola Ajayi', '+2348187766554', null],
  ['Hauwa Ibrahim', '+2349061122339', ['in-person', 28]],
  ['Ronke Fashola', '+2348014455667', ['in-person', 30]],
  ['Uche Okeke', '+2347051239876', null],
  ['Sade Williams', '+2348179988112', ['whatsapp', 31]],
  ['Nkechi Agu', '+2349098877665', ['in-person', 33]],
  ['Fatima Garba', '+2348036677889', null],
  ['Ebere Ume', '+2348152233441', ['whatsapp', 35]],
  ['Lola Adeniyi', '+2347083344559', null],
  ['Grace Etim', '+2348041239870', ['in-person', 40]],
];

let customers: MockCustomer[] = PEOPLE.map(([name, phone, consent], index) => ({
  id: `c${index + 1}`,
  name,
  phone,
  email: '',
  source: 'booking',
  consent: consent ? { method: consent[0], agreedAt: daysAgo(consent[1]) } : null,
}));
let nextId = customers.length + 1;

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

export const mockCustomerApi: CustomerApi = {
  async getStats() {
    await wait(300);
    ownerOnly();
    return { customers: customers.length, agreedToMarketing: customers.filter((customer) => customer.consent).length };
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
      consent: null,
    }));
    customers = [...fresh, ...customers];
    return { rows: preview.rows, added: preview.newCount, merged: preview.merges.length, skipped: preview.skips.length };
  },

  async listConsent({ page, search }) {
    await wait(350);
    ownerOnly();
    const matching = customers.filter((customer) => matchesSearch(search, [customer.name, customer.phone]));
    return structuredClone(pageOf(matching.map(({ email: _email, ...entry }) => entry), page));
  },

  async saveConsent(changes) {
    await wait(500);
    ownerOnly();
    const now = new Date().toISOString();
    customers = customers.map((customer) => {
      const change = changes.find((item) => item.id === customer.id);
      if (!change) return customer;
      if (!change.agreed) return { ...customer, consent: null };
      return customer.consent ? customer : { ...customer, consent: { agreedAt: now, method: 'in-app' } };
    });
  },

  async getMarketingExport() {
    await wait(400);
    ownerOnly();
    const included = customers
      .filter((customer) => customer.consent)
      .map(({ id, name, phone, email }) => ({ id, name, phone, email }));
    return { included, leftOut: customers.length - included.length };
  },
};
