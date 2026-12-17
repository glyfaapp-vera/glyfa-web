import type { CommissionKind, CommissionPerson, CommissionRate, CommissionService } from '@/services/commissionTypes';
import { formatNaira } from '../services/serviceRules';

type Rate = Pick<CommissionRate, 'kind' | 'value' | 'serviceRates'>;

/** the default is always a percent, so someone on it is too. without one, no rate yet reads as 0 */
export const rateKind = (rate: Rate): CommissionKind => (rate.value === null ? 'percent' : rate.kind);
export const rateValue = (rate: Rate, defaultPercent: number | null): number => rate.value ?? defaultPercent ?? 0;

/** false for someone with no rate yet, when there's no default to fall back on */
export const hasRate = (rate: Rate, defaultPercent: number | null): boolean => rate.value !== null || defaultPercent !== null;

export function serviceRate(rate: Rate, serviceId: string, defaultPercent: number | null): number {
  return rate.serviceRates[serviceId] ?? rateValue(rate, defaultPercent);
}

/** "20%" or "₦1,500" */
export const formatRate = (kind: CommissionKind, value: number): string => (kind === 'percent' ? `${value}%` : formatNaira(value));

/** naira someone earns for one visit */
export function earns(kind: CommissionKind, value: number, price: number): number {
  return kind === 'percent' ? Math.round((price * value) / 100) : value;
}

/** what the owner keeps: price less materials less commission. the owner earns no commission */
export function marginFor(person: Rate & Pick<CommissionPerson, 'role'>, service: Omit<CommissionService, 'name'>, defaultPercent: number | null): number {
  const commission = person.role === 'owner' ? 0 : earns(rateKind(person), serviceRate(person, service.id, defaultPercent), service.price);
  return service.price - service.materials - commission;
}

/** a loss reads "−₦500", with the sign first */
export const formatMargin = (amount: number): string => (amount < 0 ? `−${formatNaira(-amount)}` : formatNaira(amount));

/** ready to save: the default isn't stored as someone's own rate, and a service rate that matches the person's isn't either */
export function cleanRate(rate: Rate, defaultPercent: number | null): CommissionRate {
  const value = rateKind(rate) === 'percent' && rate.value === defaultPercent ? null : rate.value;
  const base = rateValue(rate, defaultPercent);
  return {
    kind: rateKind(rate),
    value,
    serviceRates: Object.fromEntries(Object.entries(rate.serviceRates).filter(([, own]) => own !== base)),
  };
}

export function sameRate(a: CommissionRate, b: CommissionRate): boolean {
  const keys = Object.keys(a.serviceRates);
  return a.kind === b.kind && a.value === b.value && keys.length === Object.keys(b.serviceRates).length && keys.every((key) => a.serviceRates[key] === b.serviceRates[key]);
}

/** lowest and highest rate on a service, "10% to 15%", or one when they match */
export function rateRange(people: readonly CommissionPerson[], serviceId: string, defaultPercent: number | null): string | null {
  const staff = people.filter((person) => person.role === 'staff' && person.services.some((service) => service.id === serviceId));
  const percents = staff.filter((person) => rateKind(person) === 'percent').map((person) => serviceRate(person, serviceId, defaultPercent));
  // a percent and a fixed amount don't make a range
  if (staff.length === 0 || percents.length !== staff.length) return null;
  const low = Math.min(...percents);
  const high = Math.max(...percents);
  return low === high ? `${low}%` : `${low}% to ${high}%`;
}
