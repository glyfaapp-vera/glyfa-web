// default 15%, Blessing has her own 10%. kept in localStorage so the Services and Team screens
// agree after a reload. last month's totals use the rates from before any change

import { AuthApiError } from '../authTypes';
import type { CommissionApi, CommissionPerson, CommissionRate, CommissionSettings } from '../commissionTypes';
import { mockBusinessControls } from './businessMock';
import { mockTeam } from './teamMock';

const KEY = 'glyfa.mock.commission';
const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

interface Stored {
  defaultPercent: number;
  rates: Record<string, CommissionRate>;
}

const ON_DEFAULT: CommissionRate = { kind: 'percent', value: null, serviceRates: {} };
const START: Stored = { defaultPercent: 15, rates: { m3: { kind: 'percent', value: 10, serviceRates: {} } } };

function read(): Stored {
  try {
    const raw = window.localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Stored) : structuredClone(START);
  } catch {
    return structuredClone(START);
  }
}

function write(next: Stored) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // the change just won't survive a reload
  }
}

/** naira a person earns for one visit, for the services mock */
export function mockEarns(memberId: string, serviceId: string, price: number): number {
  const { defaultPercent, rates } = read();
  const rate = rates[memberId] ?? ON_DEFAULT;
  const value = rate.serviceRates[serviceId] ?? rate.value ?? defaultPercent;
  return rate.value !== null && rate.kind === 'fixed' ? value : Math.round((price * value) / 100);
}

function ownerOnly() {
  if (mockBusinessControls.getRole() === 'staff') throw new AuthApiError('forbidden', 'Only the owner sees commission');
}

async function settings(): Promise<CommissionSettings> {
  // imported here: the services mock reads rates from this file
  const { mockServicesOf } = await import('./serviceMock');
  const { defaultPercent, rates } = read();
  const team = mockTeam();
  const people = team.members.map((member): CommissionPerson => ({
    memberId: member.id,
    name: member.name,
    role: member.role,
    title: member.title,
    services: mockServicesOf(member.id),
    ...(member.role === 'owner' ? ON_DEFAULT : (rates[member.id] ?? ON_DEFAULT)),
  }));
  // staff first, the owner last, like the design
  return structuredClone({ planName: team.plan?.name ?? null, defaultPercent, people: [...people.filter((p) => p.role === 'staff'), ...people.filter((p) => p.role === 'owner')] });
}

export const mockCommissionApi: CommissionApi = {
  hasFixedRates: true,
  hasTotals: true,

  async getCommission() {
    await wait(350);
    ownerOnly();
    return settings();
  },

  async setDefaultPercent(percent) {
    await wait(300);
    ownerOnly();
    write({ ...read(), defaultPercent: percent });
    return settings();
  },

  async setPersonRate(memberId, rate) {
    await wait(450);
    ownerOnly();
    const member = mockTeam().members.find((item) => item.id === memberId);
    if (!member) throw new AuthApiError('not-found', 'The member is not active in this business');
    if (member.role === 'owner') throw new AuthApiError('server', 'The owner earns no commission');
    const current = read();
    write({ ...current, rates: { ...current.rates, [memberId]: structuredClone(rate) } });
    return settings();
  },

  async getServiceMargins(serviceId) {
    await wait(300);
    ownerOnly();
    const { people } = await settings();
    const totals = { margin: 0, commissionPaid: 0, visits: 0 };
    people.forEach((person, index) => {
      const service = person.services.find((item) => item.id === serviceId);
      if (!service) return;
      const visits = 6 + index * 4;
      const percent = person.role === 'owner' ? 0 : (START.rates[person.memberId]?.value ?? START.defaultPercent);
      const commission = Math.round((service.price * percent) / 100);
      totals.visits += visits;
      totals.commissionPaid += visits * commission;
      totals.margin += visits * (service.price - service.materials - commission);
    });
    return totals;
  },
};
