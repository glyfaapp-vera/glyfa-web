// shapes from staging Swagger at /api/v1/docs (business services)

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { writeStoredSession } from '@/session/sessionStore';
import { realCommissionApi as api, toRate } from './commissionReal';

vi.mock('./availabilityReal', () => ({
  realAvailabilityApi: {
    listPeople: vi.fn(async () => [
      { id: 'ngozi', name: 'Ngozi', role: 'owner' },
      { id: 'joy', name: 'Joy', role: 'staff', title: 'Braider' },
      { id: 'new', name: 'Tunde', role: 'staff' },
    ]),
  },
}));

const entry = (serviceId: string, enabled: boolean, staffCommissionPercentage: number, archivedAt: string | null = null) => ({ serviceId, name: serviceId, price: 8000, durationInMinutes: 60, enabled, staffCommissionPercentage, archivedAt });
let joys: ReturnType<typeof entry>[];
let sent: unknown;

beforeEach(() => {
  writeStoredSession({ token: 'access', refreshToken: 'refresh', user: { displayName: 'Ngozi' } });
  sent = null;
  joys = [entry('braids', true, 15), entry('wigs', true, 15), entry('wash', true, 30), entry('relaxer', false, 20), entry('old', true, 50, '2026-12-01T10:00:00.000Z')];
  const staff = (id: string, role: string, services: object[]) => ({ staffMember: { id, name: id, role }, services, pagination: { totalPages: 1 } });
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init: RequestInit) => {
      const key = `${init.method ?? 'GET'} ${url}`;
      const answers: Record<string, () => unknown> = {
        'GET /business/services?page=1&limit=100': () => ({ services: [{ id: 'braids', name: 'braids', price: 8000, durationInMinutes: 60, depositRequirement: 'off', materialsCost: 3000 }], pagination: { totalPages: 1 } }),
        'GET /business/services/staff/ngozi/services?page=1&limit=100': () => staff('ngozi', 'OWNER', [entry('braids', true, 20)]),
        'GET /business/services/staff/joy/services?page=1&limit=100': () => staff('joy', 'STAFF', joys),
        'GET /business/services/staff/new/services?page=1&limit=100': () => staff('new', 'STAFF', [entry('braids', false, 20)]),
        'PUT /business/services/staff/joy/services': () => {
          sent = JSON.parse(String(init.body));
          return {};
        },
      };
      if (!answers[key]) throw new Error(`unexpected ${key}`);
      return new Response(JSON.stringify({ success: true, message: 'x', data: answers[key]() }), { status: 200 });
    }),
  );
});

describe('commission', () => {
  it('reads the commonest percent as theirs and the others as different', async () => {
    const { people, defaultPercent } = await api.getCommission();
    expect(defaultPercent).toBeNull();
    expect(people.map((person) => person.name)).toEqual(['Joy', 'Tunde', 'Ngozi']);
    expect(people[0]).toMatchObject({ kind: 'percent', value: 15, serviceRates: { wash: 30 } });
    // only active services they do, with the materials from the service
    expect(people[0]!.services.map((service) => [service.id, service.materials])).toEqual([
      ['braids', 3000],
      ['wigs', 0],
      ['wash', 0],
    ]);
  });

  it('gives nobody a rate they don’t have', async () => {
    const { people } = await api.getCommission();
    expect(people[1]).toMatchObject({ name: 'Tunde', value: null, services: [] });
    // the backend sends a percent for the owner, who earns none
    expect(people[2]).toMatchObject({ role: 'owner', value: null, serviceRates: {} });
    expect(toRate([{ serviceId: 'a', staffCommissionPercentage: 0 }]).value).toBe(0);
  });

  it('sends every active service, changing rates only where they do it', async () => {
    await api.setPersonRate('joy', { kind: 'percent', value: 25, serviceRates: { wash: 10 } });
    expect(sent).toEqual({
      services: [
        { serviceId: 'braids', enabled: true, staffCommissionPercentage: 25 },
        { serviceId: 'wigs', enabled: true, staffCommissionPercentage: 25 },
        { serviceId: 'wash', enabled: true, staffCommissionPercentage: 10 },
        { serviceId: 'relaxer', enabled: false },
      ],
    });
  });

  it('never saves a fixed amount as a percent', async () => {
    await expect(api.setPersonRate('joy', { kind: 'fixed', value: 1500, serviceRates: {} })).rejects.toMatchObject({ code: 'server' });
    expect(sent).toBeNull();
  });
});
