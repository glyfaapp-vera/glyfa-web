// /business/services/staff/{staffMemberId}/services on staging Swagger. the backend keeps one
// percent for each person on each service they do
//
// TODO(backend): not in the API yet
//   a default for everyone: a service someone starts doing gets that service's own percent
//   fixed amounts per visit
//   what was earned and paid over the last 30 days: needs bookings
//   the plan's name

import { AuthApiError } from '../authTypes';
import type { TeamPerson } from '../availabilityTypes';
import type { CommissionApi, CommissionPerson, CommissionRate, CommissionSettings } from '../commissionTypes';
import { apiRequest } from '../http';
import { call } from './authReal';
import { realAvailabilityApi } from './availabilityReal';
import { readStaffServices, realServiceApi, staffServicesPath, type ApiStaffServices } from './serviceReal';

const isActive = (service: ApiStaffServices['services'][number]) => !service.archivedAt;
const isDone = (service: ApiStaffServices['services'][number]) => isActive(service) && service.enabled;

/** the rate most of their services have becomes theirs, the others are the ones that differ */
export function toRate(services: readonly { serviceId: string; staffCommissionPercentage: number }[]): CommissionRate {
  const counts = new Map<number, number>();
  for (const { staffCommissionPercentage: percent } of services) counts.set(percent, (counts.get(percent) ?? 0) + 1);
  const value = [...counts].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
  return {
    kind: 'percent',
    value,
    serviceRates: Object.fromEntries(services.filter((service) => service.staffCommissionPercentage !== value).map((service) => [service.serviceId, service.staffCommissionPercentage])),
  };
}

async function readSettings(): Promise<CommissionSettings> {
  const [people, catalog] = await Promise.all([realAvailabilityApi.listPeople(), realServiceApi.listServices()]);
  const materials = new Map(catalog.map((service) => [service.id, service.materials]));
  const toPerson = async (person: TeamPerson): Promise<CommissionPerson> => {
    const done = (await readStaffServices(person.id)).services.filter(isDone);
    return {
      memberId: person.id,
      name: person.name,
      role: person.role,
      title: person.title,
      services: done.map((service) => ({ id: service.serviceId, name: service.name, price: service.price, materials: materials.get(service.serviceId) ?? 0 })),
      ...toRate(person.role === 'owner' ? [] : done),
    };
  };
  const all = await Promise.all(people.map(toPerson));
  // staff first, the owner last, like the design
  return { planName: null, defaultPercent: null, people: [...all.filter((item) => item.role === 'staff'), ...all.filter((item) => item.role === 'owner')] };
}

const notYet = (what: string) => () => Promise.reject(new AuthApiError('server', `${what} is not available yet`));

export const realCommissionApi: CommissionApi = {
  hasFixedRates: false,
  hasTotals: false,

  getCommission: () => call(readSettings),

  // every active service has to be sent, on or off as it already is
  setPersonRate: (memberId, rate) =>
    call(
      async () => {
        const { value, kind, serviceRates } = rate;
        if (kind !== 'percent' || value === null) throw new AuthApiError('server', 'Only a percent can be saved');
        const { services } = await readStaffServices(memberId);
        const body = {
          services: services
            .filter(isActive)
            .map(({ serviceId, enabled }) => (enabled ? { serviceId, enabled, staffCommissionPercentage: serviceRates[serviceId] ?? value } : { serviceId, enabled })),
        };
        await apiRequest<unknown>(staffServicesPath(memberId), { method: 'PUT', body });
        return readSettings();
      },
      { 409: 'conflict' },
    ),

  setDefaultPercent: notYet('A default rate'),
  getServiceMargins: notYet('Margin totals'),
};
