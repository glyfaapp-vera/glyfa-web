// shapes from staging Swagger at /api/v1/docs (business services)

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { writeStoredSession } from '@/session/sessionStore';
import { marginFor } from '@/flows/commission/commissionRules';
import { AuthApiError } from '../authTypes';
import type { ServiceDraft } from '../serviceTypes';
import { photosOf, realServiceApi, toApiChange } from './serviceReal';

vi.mock('../businessApi', () => ({
  businessApi: { getProfile: vi.fn(async () => ({ viewer: { displayName: 'Amina', role: 'owner' }, profile: { name: 'Amina Home Care' } })) },
}));

function jsonResponse(status: number, body: unknown) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}
const ok = (data: unknown) => jsonResponse(200, { success: true, message: 'ok', data });
const fail = (statusCode: number, message: string) => jsonResponse(statusCode, { success: false, statusCode, error: 'Error', message });

const braids = {
  id: 'svc-1',
  name: 'Braids',
  price: 8000,
  durationInMinutes: 180,
  depositRequirement: 'required',
  depositType: 'fixed_amount',
  depositAmount: 2000,
  materialsCost: 3000,
  staffCommissionPercentage: 20,
  bufferAfterServiceInMinutes: 10,
  commissionAmount: 1600,
  grossProfit: 3400,
  marginPercentage: 42.5,
  currency: 'NGN',
  archivedAt: null,
  createdAt: '2026-12-07T10:00:00.000Z',
  updatedAt: '2026-12-07T10:05:00.000Z',
};

const NO_DETAILS = { photos: [], category: null, description: '', included: [] };

const braidsDraft: ServiceDraft = {
  name: 'Braids',
  price: 8000,
  minutes: 180,
  depositMode: 'required',
  depositKind: 'fixed',
  depositValue: 2000,
  materials: 3000,
  commissionPercent: 20,
  bufferMinutes: 10,
};

let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  fetchMock = vi.fn();
  vi.stubGlobal('fetch', fetchMock);
  window.localStorage.clear();
  writeStoredSession({ token: 'access', refreshToken: 'refresh', user: { displayName: 'Amina' } });
});

function request(index: number) {
  const [url, init] = fetchMock.mock.calls.at(index) as [string, RequestInit];
  return { url, method: init.method, body: init.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : null };
}

describe('services', () => {
  it('lists the business services in the screen shape', async () => {
    fetchMock.mockResolvedValue(
      ok({
        services: [braids, { ...braids, id: 'svc-2', name: 'Trim', depositRequirement: 'off', depositType: null, depositAmount: null, materialsCost: 0, staffCommissionPercentage: null, bufferAfterServiceInMinutes: null }],
        pagination: { page: 1, limit: 100, total: 2, totalPages: 1 },
      }),
    );

    await expect(realServiceApi.listServices()).resolves.toEqual([
      { id: 'svc-1', ...braidsDraft, details: NO_DETAILS, upcoming: null, past: null, monthVisits: null, pause: null },
      { id: 'svc-2', name: 'Trim', price: 8000, minutes: 180, depositMode: 'none', depositKind: 'percent', depositValue: 0, materials: 0, commissionPercent: 0, bufferMinutes: 0, details: NO_DETAILS, upcoming: null, past: null, monthVisits: null, pause: null },
    ]);
    expect(request(0)).toMatchObject({ url: '/business/services?page=1&limit=100', method: 'GET' });
  });

  it('reads every page of services', async () => {
    const pagination = { limit: 100, total: 2, totalPages: 2 };
    fetchMock
      .mockResolvedValueOnce(ok({ services: [braids], pagination: { ...pagination, page: 1 } }))
      .mockResolvedValueOnce(ok({ services: [{ ...braids, id: 'svc-2' }], pagination: { ...pagination, page: 2 } }));

    const services = await realServiceApi.listServices();

    expect(services.map((service) => service.id)).toEqual(['svc-1', 'svc-2']);
    expect(request(1)).toMatchObject({ url: '/business/services?page=2&limit=100', method: 'GET' });
  });

  it('creates a service with the API field names and says who saved it', async () => {
    fetchMock.mockResolvedValue(jsonResponse(201, { success: true, data: braids }));

    const saved = await realServiceApi.createService({ ...braidsDraft, name: '  Braids ' });

    expect(request(0)).toMatchObject({
      url: '/business/services',
      method: 'POST',
      body: {
        name: 'Braids',
        price: 8000,
        durationInMinutes: 180,
        depositRequirement: 'required',
        depositType: 'fixed_amount',
        depositAmount: 2000,
        materialsCost: 3000,
        staffCommissionPercentage: 20,
        bufferAfterServiceInMinutes: 10,
      },
    });
    expect(saved).toEqual({ service: { id: 'svc-1', ...braidsDraft, details: NO_DETAILS }, savedAt: '2026-12-07T10:05:00.000Z', actorName: 'Amina', actorRole: 'owner' });
  });

  it('sends the description and included list, then adds the photos after creating', async () => {
    const cover = 'data:image/jpeg;base64,eA==';
    const withPhoto = { ...braids, description: 'Neat braids', includedItems: ['Wash'], images: [{ id: 'img-1', url: 'https://cdn.example/1.jpg' }], coverImage: { id: 'img-1', url: 'https://cdn.example/1.jpg' } };
    fetchMock
      .mockResolvedValueOnce(jsonResponse(201, { success: true, data: { ...braids, description: 'Neat braids', includedItems: ['Wash'] } }))
      .mockResolvedValueOnce(new Response('x'))
      .mockResolvedValueOnce(jsonResponse(201, { success: true, data: withPhoto }))
      .mockResolvedValueOnce(jsonResponse(200, { success: true, data: withPhoto }));

    const saved = await realServiceApi.createService({ ...braidsDraft, details: { photos: [cover], category: 'Hair', description: ' Neat braids ', included: [' Wash ', ''] } });

    expect(request(0).body).toMatchObject({ description: 'Neat braids', includedItems: ['Wash'] });
    const [url, init] = fetchMock.mock.calls[2] as [string, RequestInit];
    expect(url).toContain('/business/services/svc-1/images');
    expect(init.method).toBe('POST');
    expect(init.body).toBeInstanceOf(FormData);
    // the one added first is the cover
    expect((fetchMock.mock.calls[3] as [string, RequestInit])[0]).toContain('/business/services/svc-1/images/img-1/cover');
    expect(saved.service.details).toEqual({ photos: ['https://cdn.example/1.jpg'], category: null, description: 'Neat braids', included: ['Wash'] });
  });

  it('takes off a removed photo and makes the one put first the cover', async () => {
    const one = { id: 'img-1', url: 'https://cdn.example/1.jpg' };
    const two = { id: 'img-2', url: 'https://cdn.example/2.jpg' };
    const three = { id: 'img-3', url: 'https://cdn.example/3.jpg' };
    fetchMock
      .mockResolvedValueOnce(jsonResponse(200, { success: true, data: { ...braids, images: [one, two, three], coverImage: one } }))
      .mockResolvedValueOnce(jsonResponse(200, { success: true, data: { ...braids, images: [one, three], coverImage: one } }))
      .mockResolvedValueOnce(jsonResponse(200, { success: true, data: { ...braids, images: [one, three], coverImage: three, category: { id: 'cat-1', name: 'Hair' } } }));

    const details = await realServiceApi.saveDetails('svc-1', { photos: [three.url, one.url], category: null, description: '', included: [] });

    expect(fetchMock.mock.calls[1]).toMatchObject([expect.stringContaining('/business/services/svc-1/images/img-2'), { method: 'DELETE' }]);
    expect(fetchMock.mock.calls[2]).toMatchObject([expect.stringContaining('/business/services/svc-1/images/img-3/cover'), { method: 'PUT' }]);
    expect(details).toEqual({ photos: [three.url, one.url], category: 'Hair', description: '', included: [] });
  });

  it('reads the old single photo as the cover', () => {
    expect(photosOf({ image: 'https://cdn.example/old.jpg', images: [], coverImage: null })).toEqual([{ id: null, url: 'https://cdn.example/old.jpg' }]);
  });

  it('leaves out deposit type and amount when there is no deposit', async () => {
    fetchMock.mockResolvedValue(jsonResponse(201, { success: true, data: { ...braids, depositRequirement: 'off', depositType: null, depositAmount: null } }));

    await realServiceApi.createService({ ...braidsDraft, depositMode: 'none', depositKind: 'percent', depositValue: 30 });

    const body = request(0).body!;
    expect(body.depositRequirement).toBe('off');
    expect(body).not.toHaveProperty('depositType');
    expect(body).not.toHaveProperty('depositAmount');
  });

  it('sends a percentage deposit as percentage', async () => {
    fetchMock.mockResolvedValue(jsonResponse(201, { success: true, data: braids }));
    await realServiceApi.createService({ ...braidsDraft, depositMode: 'optional', depositKind: 'percent', depositValue: 25 });
    expect(request(0).body).toMatchObject({ depositRequirement: 'optional', depositType: 'percentage', depositAmount: 25 });
  });

  it('updates price and duration only', async () => {
    fetchMock.mockResolvedValue(ok({ ...braids, price: 9000, durationInMinutes: 200 }));

    const result = await realServiceApi.updateService('svc-1', { price: 9000, minutes: 200 });

    expect(request(0)).toMatchObject({ url: '/business/services/svc-1', method: 'PATCH', body: { price: 9000, durationInMinutes: 200 } });
    expect(result).toMatchObject({ service: { price: 9000, minutes: 200 }, upcomingKept: 0, actorName: 'Amina' });
  });

  it('sends only what changed, and a deposit as a whole', async () => {
    fetchMock.mockResolvedValue(ok(braids));
    await realServiceApi.updateService('svc-1', { materials: 1500 });
    expect(request(0).body).toEqual({ materialsCost: 1500 });
    expect(toApiChange({ depositMode: 'required', depositKind: 'percent', depositValue: 30 })).toEqual({ depositRequirement: 'required', depositType: 'percentage', depositAmount: 30 });
    // the API rejects a type and amount when the deposit is off
    expect(toApiChange({ depositMode: 'none', depositKind: 'percent', depositValue: 30 })).toEqual({ depositRequirement: 'off' });
  });

  it('reports no clashes while bookings are not in the API, but still checks the service exists', async () => {
    fetchMock.mockResolvedValueOnce(ok(braids));
    await expect(realServiceApi.checkChange('svc-1', { price: 9000, minutes: 240 })).resolves.toEqual({ upcoming: 0, overlaps: [] });
    expect(request(0)).toMatchObject({ url: '/business/services/svc-1', method: 'GET' });

    fetchMock.mockResolvedValueOnce(fail(404, 'The business service was not found'));
    const error = await realServiceApi.checkChange('gone', { price: 1, minutes: 1 }).catch((caught: unknown) => caught);
    expect((error as AuthApiError).code).toBe('not-found');
  });

  it('archives with DELETE', async () => {
    fetchMock.mockResolvedValue(ok({ ...braids, archivedAt: '2026-12-07T10:15:00.000Z' }));
    await realServiceApi.archiveService('svc-1');
    expect(request(0)).toMatchObject({ url: '/business/services/svc-1', method: 'DELETE' });
  });
});

describe('margin on the screen matches the backend calculator', () => {
  it('gives the same gross profit as the Swagger example', () => {
    // backend: price 8000, materials 3000, commission 20% -> grossProfit 3400
    const person = { role: 'staff', kind: 'percent', value: 20, serviceRates: {} } as const;
    expect(marginFor(person, { id: 's', price: braidsDraft.price, materials: braidsDraft.materials }, 15)).toBe(3400);
  });
});

describe('services per staff member (M-11)', () => {
  const chioma = {
    staffMember: { id: 'sm-2', name: 'Chioma', role: 'STAFF', roleInBusiness: 'Stylist' },
    services: [
      { serviceId: 'svc-1', name: 'Braids', price: 8000, durationInMinutes: 180, enabled: true, staffCommissionPercentage: 30, staffEarnings: 2400, businessKeeps: 5600, currency: 'NGN' },
      { serviceId: 'svc-2', name: 'Wig install', price: 15000, durationInMinutes: 120, enabled: false, staffCommissionPercentage: 30, staffEarnings: 4500, businessKeeps: 10500, currency: 'NGN' },
    ],
  };

  it("reads a staff member's services", async () => {
    fetchMock.mockResolvedValue(ok(chioma));
    await expect(realServiceApi.getStaffServices('sm-2')).resolves.toEqual({
      member: { id: 'sm-2', name: 'Chioma', role: 'staff', title: 'Stylist' },
      services: [
        { serviceId: 'svc-1', name: 'Braids', price: 8000, minutes: 180, enabled: true, commissionPercent: 30, staffEarns: 2400, businessKeeps: 5600 },
        { serviceId: 'svc-2', name: 'Wig install', price: 15000, minutes: 120, enabled: false, commissionPercent: 30, staffEarns: 4500, businessKeeps: 10500 },
      ],
    });
    expect(request(0)).toMatchObject({ url: '/business/services/staff/sm-2/services?page=1&limit=100', method: 'GET' });
  });

  it('leaves out archived services that only come back for their bookings', async () => {
    const archived = { ...chioma.services[1], serviceId: 'svc-3', name: 'Old cut', archivedAt: '2026-12-10T09:00:00.000Z' };
    fetchMock.mockResolvedValueOnce(ok({ ...chioma, services: [...chioma.services, archived] })).mockResolvedValueOnce(ok(chioma));

    await realServiceApi.setStaffServices('sm-2', ['svc-1']);

    expect(request(1).body).toEqual({
      services: [
        { serviceId: 'svc-1', enabled: true },
        { serviceId: 'svc-2', enabled: false },
      ],
    });
  });

  it('sends every active service with on or off on save', async () => {
    fetchMock.mockResolvedValueOnce(ok(chioma)).mockResolvedValueOnce(ok(chioma));
    await realServiceApi.setStaffServices('sm-2', ['svc-2']);
    expect(request(0)).toMatchObject({ url: '/business/services/staff/sm-2/services?page=1&limit=100', method: 'GET' });
    expect(request(1)).toMatchObject({
      url: '/business/services/staff/sm-2/services',
      method: 'PUT',
      body: {
        services: [
          { serviceId: 'svc-1', enabled: false },
          { serviceId: 'svc-2', enabled: true },
        ],
      },
    });
  });

  it('passes on the refusal when a service being turned off still has bookings', async () => {
    fetchMock.mockResolvedValueOnce(ok(chioma)).mockResolvedValueOnce(fail(409, 'The booking list changed or is missing a decision'));
    await expect(realServiceApi.setStaffServices('sm-2', [])).rejects.toBeInstanceOf(AuthApiError);
  });

  it('passes on the not-found for someone who left', async () => {
    fetchMock.mockResolvedValue(fail(404, 'The member is not active in the authenticated business'));
    await expect(realServiceApi.getStaffServices('sm-9')).rejects.toBeInstanceOf(AuthApiError);
  });
});

describe('retired services', () => {
  it('lists only archived ones, latest first', async () => {
    const list = vi.fn(async () =>
      ok({ services: [braids, { ...braids, id: 'a', name: 'Wash', archivedAt: '2026-10-01T10:00:00.000Z' }, { ...braids, id: 'b', name: 'Relaxer', archivedAt: '2026-12-01T10:00:00.000Z' }], pagination: { totalPages: 1 } }),
    );
    vi.stubGlobal('fetch', list);
    expect((await realServiceApi.listRetired()).map((service) => service.name)).toEqual(['Relaxer', 'Wash']);
    expect(list).toHaveBeenCalledWith('/business/services?page=1&limit=100&includeArchived=true', expect.anything());
  });

  it('adds up everyone’s upcoming bookings', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ok({ staff: [{ upcomingBookingCount: 2 }, { upcomingBookingCount: 1 }, {}], pagination: { totalPages: 1 } })));
    expect(await realServiceApi.countUpcoming('svc-1')).toBe(3);
  });
});
