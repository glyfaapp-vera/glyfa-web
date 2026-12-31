// shapes from staging Swagger at /api/v1/docs (customers)

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { writeStoredSession } from '@/session/sessionStore';
import { realCustomerApi as api, toCustomer, toCustomerVisits } from './customerReal';

const BASE = '/business/customers';
const fetchMock = vi.fn();
let routes: Record<string, (init: RequestInit) => unknown> = {};

const customer = (over: object = {}) => ({
  id: 'c1',
  name: 'Ada Okafor',
  phoneNumber: '+2348035550142',
  email: null,
  source: 'imported',
  agreedToMarketing: false,
  marketingConsentGivenAt: null,
  marketingConsentMethod: null,
  createdAt: '2026-12-01T10:00:00.000Z',
  updatedAt: '2026-12-15T10:02:00.000Z',
  ...over,
});
const page = (customers: object[], total = customers.length, totalPages = 1) => ({ customers, pagination: { page: 1, limit: 100, total, totalPages } });
const noBookings = { bookings: [], pagination: { page: 1, limit: 100, total: 0, totalPages: 1 } };
const history = (entries: object[]) => ({ history: entries, pagination: { page: 1, limit: 100, total: entries.length, totalPages: 1 } });
class Failure {
  constructor(readonly status: number) {}
}

beforeEach(() => {
  routes = {};
  writeStoredSession({ token: 'access-1', refreshToken: 'refresh-1', user: { displayName: 'Ngozi' } } as Parameters<typeof writeStoredSession>[0]);
  fetchMock.mockReset().mockImplementation(async (url: string, init: RequestInit) => {
    // a picked photo, turned into a file for the upload
    if (url.startsWith('data:')) return new Response(new Blob(['x'], { type: 'image/jpeg' }));
    const key = `${init.method ?? 'GET'} ${url.slice(url.indexOf(BASE))}`;
    const handler = routes[key];
    if (!handler) throw new Error(`unexpected ${key}`);
    const data = handler(init);
    const status = data instanceof Failure ? data.status : 200;
    return new Response(JSON.stringify({ success: status === 200, message: 'x', data: status === 200 ? data : undefined }), { status });
  });
  vi.stubGlobal('fetch', fetchMock);
});

const bodyOf = (init: RequestInit) => JSON.parse(String(init.body)) as unknown;

describe('customer list', () => {
  it('asks the backend for one page at a time', async () => {
    routes[`GET ${BASE}?page=2&limit=10&tag=not_agreed`] = () => ({ customers: [customer()], pagination: { page: 2, limit: 10, total: 11, totalPages: 2 } });
    const result = await api.listCustomers({ page: 2, search: '', filter: 'not-agreed' });
    expect(result).toMatchObject({ page: 2, total: 11, totalPages: 2 });
    expect(result.items[0]).toMatchObject({ phone: '+2348035550142', source: 'import', consent: null });
  });

  it('leaves searching to the backend', async () => {
    routes[`GET ${BASE}?page=1&limit=10&search=0805+222`] = () => ({ customers: [customer({ id: 'c2' })], pagination: { page: 1, limit: 10, total: 1, totalPages: 1 } });
    const { items } = await api.listCustomers({ page: 1, search: ' 0805 222 ', filter: 'all' });
    expect(items.map((item) => item.id)).toEqual(['c2']);
  });

  it('filters regulars, new and not seen lately with the backend tags', async () => {
    const one = () => ({ customers: [customer()], pagination: { page: 1, limit: 10, total: 1, totalPages: 1 } });
    routes[`GET ${BASE}?page=1&limit=10&tag=regular`] = one;
    routes[`GET ${BASE}?page=1&limit=10&tag=new`] = one;
    routes[`GET ${BASE}?page=1&limit=10&tag=not_seen_lately`] = one;
    for (const filter of ['regulars', 'new', 'lapsed'] as const) expect((await api.listCustomers({ page: 1, search: '', filter })).total).toBe(1);
  });

  it('reads visits, last visit and the note', () => {
    expect(toCustomer(customer({ visitCount: 12, lastVisitAt: '2026-12-15T10:00:00.000Z', note: ' Prefers Joy ' }) as Parameters<typeof toCustomer>[0])).toMatchObject({
      visitCount: 12,
      lastVisitAt: '2026-12-15T10:00:00.000Z',
      note: 'Prefers Joy',
      spent: null,
      usualGapDays: null,
    });
  });

  it('takes spend and the usual gap from the summary', () => {
    const one = customer({ visitCount: 3, summary: { visitCount: 12, totalSpentNaira: 96000, averageGapDays: 42 } }) as Parameters<typeof toCustomer>[0];
    expect(toCustomer(one)).toMatchObject({ visitCount: 12, spent: 96000, usualGapDays: 42 });
  });

  it('keeps customers added by hand out of Imported, in the list and the count', async () => {
    const added = () => page([customer(), customer({ id: 'c2', source: 'manual' })]);
    routes[`GET ${BASE}?page=1&limit=100&tag=added`] = added;
    routes[`GET ${BASE}?page=1&limit=1`] = () => page([], 5);
    routes[`GET ${BASE}?page=1&limit=1&tag=agreed`] = () => page([], 3);
    routes[`GET ${BASE}?page=1&limit=1&tag=not_agreed`] = () => page([], 2);
    routes[`GET ${BASE}?page=1&limit=1&tag=not_seen_lately`] = () => page([], 2);
    routes[`GET ${BASE}?page=1&limit=100&tag=not_seen_lately`] = () => page([customer(), customer({ id: 'c3', agreedToMarketing: true })]);
    expect((await api.listCustomers({ page: 1, search: '', filter: 'imported' })).items).toHaveLength(1);
    expect(await api.getStats()).toEqual({ customers: 5, agreedToMarketing: 3, notAgreed: 2, imported: 1, lapsed: 2, lapsedWithOffers: 1 });
    expect((await api.listLapsedWithOffers()).map((one) => one.id)).toEqual(['c3']);
  });
});

describe('marketing consent', () => {
  it('records a yes, then shows only the consent entries of the history', async () => {
    const at = '2026-12-15T10:02:00.000Z';
    let sent: unknown;
    routes[`PATCH ${BASE}/marketing-consent/agree`] = (init) => {
      sent = bodyOf(init);
      return { matchedCount: 1 };
    };
    routes[`GET ${BASE}/c1`] = () => customer({ agreedToMarketing: true, marketingConsentGivenAt: at, marketingConsentMethod: 'in_chat' });
    routes[`GET ${BASE}/c1/bookings?page=1&limit=100`] = () => noBookings;
    routes[`GET ${BASE}/c1/history?page=1&limit=100`] = () =>
      history([
        { id: 'h2', action: 'x', method: 'in_chat', actorName: 'Ngozi', changes: { agreedToMarketing: { before: false, after: true } }, createdAt: at },
        { id: 'h1', action: 'created', changes: { name: { before: null, after: 'Ada' }, agreedToMarketing: { before: null, after: false } }, createdAt: at },
      ]);
    const saved = await api.recordConsent('c1', 'whatsapp');
    expect(sent).toEqual({ customerIds: ['c1'], consentMethod: 'in_chat' });
    expect(saved.consent).toEqual({ agreedAt: at, method: 'whatsapp' });
    expect(saved.history).toEqual([{ id: 'h2', kind: 'agreed', at, method: 'whatsapp', recordedBy: 'Ngozi' }]);
  });

  it('withdraws with how they said it', async () => {
    const at = '2026-12-16T10:00:00.000Z';
    let sent: unknown;
    routes[`PATCH ${BASE}/marketing-consent/disagree`] = (init) => {
      sent = bodyOf(init);
      return { matchedCount: 1 };
    };
    routes[`GET ${BASE}/c1`] = () => customer();
    routes[`GET ${BASE}/c1/bookings?page=1&limit=100`] = () => noBookings;
    routes[`GET ${BASE}/c1/history?page=1&limit=100`] = () =>
      history([{ id: 'h1', action: 'marketing_consent_withdrawn', method: 'in_person', actorName: 'Ngozi', changes: { agreedToMarketing: { before: true, after: false } }, createdAt: at }]);
    const saved = await api.withdrawConsent('c1', 'in-person');
    expect(sent).toEqual({ customerIds: ['c1'], withdrawalMethod: 'in_person' });
    expect(saved).toMatchObject({ consent: null, withdrewAt: at });
  });

  it('fails when the backend ignored the customer', async () => {
    routes[`PATCH ${BASE}/marketing-consent/agree`] = () => ({ matchedCount: 0 });
    await expect(api.recordConsent('gone', 'in-person')).rejects.toMatchObject({ code: 'not-found' });
  });
});

describe('import', () => {
  // the analyze example from Swagger (2026-12-30)
  const analysis = (over: object = {}) => ({
    analysisId: 'a1',
    source: 'csv',
    status: 'ready',
    columns: [
      { index: 0, name: 'Full name' },
      { index: 1, name: 'Mobile' },
      { index: 2, name: 'E-mail' },
      { index: 3, name: 'Comments' },
    ],
    mapping: { nameColumnIndex: 0, phoneColumnIndex: 1, emailColumnIndex: 2 },
    missingMappings: [],
    counts: { new: 1, merged: 1, skipped: 2 },
    new: [{ rowNumber: 2, name: 'Ada', phoneNumber: '+2348031112233', status: 'new' }],
    merged: [{ rowNumber: 3, name: 'Tola', mergeReason: 'existing_customer' }],
    skipped: [
      { rowNumber: 4, name: 'Kemi', skipReason: 'missing_phone_number' },
      { rowNumber: 5, skipReason: 'missing_name' },
    ],
    ...over,
  });

  it('sends the file as it is and shows what the backend matched and found', async () => {
    let uploaded: FormData | undefined;
    routes[`POST ${BASE}/import/analyze`] = (init) => {
      uploaded = init.body as FormData;
      return analysis();
    };
    const file = new File(['Full name,Mobile\nAda,0803 111 2233\n'], 'clients.csv', { type: 'text/csv' });
    const result = await api.analyzeImport(file);
    expect((uploaded!.get('file') as File).name).toBe('clients.csv');
    expect(result).toEqual({
      id: 'a1',
      headers: ['Full name', 'Mobile', 'E-mail', 'Comments'],
      rows: 4,
      columns: { name: 0, phone: 1, email: 2, notes: 3 },
      preview: {
        rows: 4,
        newCount: 1,
        merges: [{ line: 3, name: 'Tola', reason: 'existing' }],
        skips: [
          { line: 4, name: 'Kemi', reason: 'no-phone' },
          { line: 5, name: 'Row 5', reason: 'no-name' },
        ],
      },
    });
  });

  it('has no preview without a phone column, and sends the one the owner picks', async () => {
    routes[`POST ${BASE}/import/analyze`] = () => analysis({ mapping: { nameColumnIndex: 0 }, missingMappings: ['phoneNumber'] });
    const first = await api.analyzeImport(new File(['x'], 'clients.csv'));
    expect(first.columns.phone).toBeNull();
    expect(first.preview).toBeNull();

    let sent: unknown;
    routes[`PATCH ${BASE}/import/analyses/a1`] = (init) => {
      sent = bodyOf(init);
      return analysis({ mapping: { nameColumnIndex: 0, phoneColumnIndex: 3 } });
    };
    const picked = await api.setImportPhoneColumn('a1', 3);
    expect(sent).toEqual({ phoneColumnIndex: 3 });
    expect(picked.columns.phone).toBe(3);
    expect(picked.preview?.newCount).toBe(1);
  });

  it('imports the check, and says when it is out of date', async () => {
    routes[`POST ${BASE}/import/analyses/a1/import`] = () => ({ analysisId: 'a1', counts: { new: 1, merged: 1, skipped: 2 } });
    expect(await api.importContacts('a1')).toEqual({ rows: 4, added: 1, merged: 1, skipped: 2 });
    routes[`POST ${BASE}/import/analyses/a1/import`] = () => new Failure(410);
    await expect(api.importContacts('a1')).rejects.toMatchObject({ code: 'conflict' });
  });
});

it('lists only people who agreed, and counts the rest', async () => {
  routes[`GET ${BASE}?page=1&limit=100&tag=agreed`] = () => page([customer({ agreedToMarketing: true, email: 'ada@example.com' })]);
  routes[`GET ${BASE}?page=1&limit=100&tag=not_agreed`] = () => page([customer({ id: 'c2' }), customer({ id: 'c3', source: 'self_booked' }), customer({ id: 'c4', marketingConsentGivenAt: '2026-12-10T10:00:00.000Z' })]);
  const list = await api.getMarketingExport();
  expect(list.included).toEqual([{ id: 'c1', name: 'Ada Okafor', phone: '+2348035550142', email: 'ada@example.com' }]);
  expect(list.leftOut).toEqual({ imported: 1, neverAsked: 1, withdrew: 1 });
});

describe("a customer's visits", () => {
  it('lists what is booked and what happened, leaves out cancelled ones, and works out the usual gap', () => {
    const now = Date.parse('2026-12-30T12:00:00Z');
    const result = toCustomerVisits(
      [
        { id: 'b4', code: 'GLY-4', status: 'scheduled', serviceName: 'Braids', staffName: 'Chioma', startsAt: '2027-01-20T10:00:00.000Z' },
        { id: 'b3', status: 'completed', serviceName: 'Braids', staffName: 'Chioma', startsAt: '2026-12-01T10:00:00.000Z' },
        { id: 'b2', status: 'cancelled', serviceName: 'Weave', staffName: null, startsAt: '2026-11-10T10:00:00.000Z' },
        { id: 'b1', status: 'completed', serviceName: 'Braids', staffName: null, startsAt: '2026-10-20T10:00:00.000Z' },
      ],
      now,
    );
    expect(result.visits.map((visit) => [visit.id, visit.status])).toEqual([
      ['b4', 'upcoming'],
      ['b3', 'done'],
      ['b1', 'done'],
    ]);
    expect(result).toMatchObject({ visitCount: 2, lastVisitAt: '2026-12-01T10:00:00.000Z', usualGapDays: 42 });
  });
});

describe("a customer's photo (M-06.5)", () => {
  const photo = 'data:image/jpeg;base64,eA==';

  it('shows the photo the backend has', () => {
    const read = (over: object) => toCustomer(customer(over) as Parameters<typeof toCustomer>[0]).photoUrl;
    expect(read({ profilePicture: 'https://res.cloudinary.com/x/c1.webp' })).toBe('https://res.cloudinary.com/x/c1.webp');
    expect(read({})).toBeNull();
  });

  it('puts the photo up once the customer is saved', async () => {
    let sent: FormData | undefined;
    routes[`POST ${BASE}`] = () => customer({ source: 'manual' });
    routes[`PUT ${BASE}/c1/profile-picture`] = (init) => {
      sent = init.body as FormData;
      return { customerId: 'c1', profilePicture: 'https://res.cloudinary.com/x/c1.webp' };
    };
    const added = await api.addCustomer({ name: 'Ada Okafor', phone: '+2348035550142', note: '', agreed: false, photo });
    expect(added.photoUrl).toBe('https://res.cloudinary.com/x/c1.webp');
    expect(sent!.get('image')).toBeInstanceOf(Blob);
  });

  it('saves the note with the customer, and leaves an empty one out', async () => {
    const sent: unknown[] = [];
    routes[`POST ${BASE}`] = (init) => {
      sent.push(bodyOf(init));
      return customer({ source: 'manual', note: 'Prefers Joy' });
    };
    const added = await api.addCustomer({ name: 'Ada Okafor', phone: '+2348035550142', note: ' Prefers Joy ', agreed: false });
    await api.addCustomer({ name: 'Ada Okafor', phone: '+2348035550142', note: '  ', agreed: false });
    expect(sent).toEqual([
      { name: 'Ada Okafor', phoneNumber: '+2348035550142', note: 'Prefers Joy' },
      { name: 'Ada Okafor', phoneNumber: '+2348035550142' },
    ]);
    expect(added.note).toBe('Prefers Joy');
  });

  it('still saves the customer when the photo does not go up', async () => {
    routes[`POST ${BASE}`] = () => customer({ source: 'manual' });
    routes[`PUT ${BASE}/c1/profile-picture`] = () => new Failure(503);
    await expect(api.addCustomer({ name: 'Ada Okafor', phone: '+2348035550142', note: '', agreed: false, photo })).resolves.toMatchObject({ id: 'c1', photoUrl: null });
  });
});
