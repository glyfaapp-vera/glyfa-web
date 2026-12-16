import { describe, expect, it } from 'vitest';
import type { CommissionPerson } from '@/services/commissionTypes';
import { cleanRate, formatMargin, marginFor, rateRange, sameRate, serviceRate } from './commissionRules';

const BRAIDS = { id: 's1', name: 'Braids', price: 8000, materials: 1500 };
const WEAVE = { id: 's2', name: 'Weave', price: 10000, materials: 3500 };
const person = (patch: Partial<CommissionPerson>): CommissionPerson => ({ memberId: 'm2', name: 'Chioma', role: 'staff', kind: 'percent', value: null, serviceRates: {}, services: [BRAIDS, WEAVE], ...patch });

describe('margins, with the numbers in the M-36 design', () => {
  it('takes materials and the person’s rate off the price', () => {
    expect(marginFor(person({ value: 20 }), BRAIDS, 15)).toBe(4900);
    expect(marginFor(person({ value: 10 }), BRAIDS, 15)).toBe(5700);
    expect(marginFor(person({ role: 'owner' }), BRAIDS, 15)).toBe(6500);
  });

  it('uses the default, then their rate, then the service’s own', () => {
    expect(serviceRate(person({}), 's1', 15)).toBe(15);
    expect(serviceRate(person({ value: 20 }), 's1', 15)).toBe(20);
    const own = person({ value: 20, serviceRates: { s2: 25 } });
    expect(serviceRate(own, 's1', 15)).toBe(20);
    expect(marginFor(own, WEAVE, 15)).toBe(4000);
  });

  it('handles a fixed amount, and a loss', () => {
    expect(marginFor(person({ kind: 'fixed', value: 2000 }), BRAIDS, 15)).toBe(4500);
    expect(formatMargin(marginFor(person({ kind: 'fixed', value: 7000 }), BRAIDS, 15))).toBe('−₦500');
  });
});

describe('saving a rate', () => {
  it('doesn’t store the default or a matching service rate as someone’s own', () => {
    expect(cleanRate({ kind: 'percent', value: 15, serviceRates: { s1: 15, s2: 25 } }, 15)).toEqual({ kind: 'percent', value: null, serviceRates: { s2: 25 } });
  });

  it('keeps a fixed amount that happens to equal the default percent', () => {
    expect(cleanRate({ kind: 'fixed', value: 15, serviceRates: {} }, 15)).toEqual({ kind: 'fixed', value: 15, serviceRates: {} });
  });

  it('compares rates', () => {
    const rate = { kind: 'percent', value: 20, serviceRates: { s1: 10 } } as const;
    expect(sameRate(rate, { ...rate, serviceRates: { s1: 10 } })).toBe(true);
    expect(sameRate(rate, { ...rate, serviceRates: { s2: 10 } })).toBe(false);
  });
});

describe('rate range on a service', () => {
  it('spans the staff who do it', () => {
    expect(rateRange([person({ value: 10 }), person({ memberId: 'm3' }), person({ memberId: 'm1', role: 'owner' })], 's1', 15)).toBe('10% to 15%');
    expect(rateRange([person({})], 's1', 15)).toBe('15%');
  });
  it('has none when nobody does it or the kinds differ', () => {
    expect(rateRange([], 's1', 15)).toBeNull();
    expect(rateRange([person({}), person({ kind: 'fixed', value: 500 })], 's1', 15)).toBeNull();
  });
});
