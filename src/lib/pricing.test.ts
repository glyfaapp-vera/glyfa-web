import { describe, expect, it } from 'vitest';
import { MOCK_PRICING } from '@/services/mock/pricingMock';
import type { Plan } from '@/services/pricingTypes';
import { quarterlyPrice, quarterlySaving, sharedQuarterlyDiscount } from './pricing';

const plan = (id: string) => MOCK_PRICING.plans.find((item) => item.id === id)!;

describe('quarterlyPrice', () => {
  it('is three months less the discount, matching the design', () => {
    expect(quarterlyPrice(plan('team'))).toBe(20250);
    expect(quarterlyPrice(plan('studio'))).toBe(40500);
    expect(quarterlyPrice(plan('standard'))).toBe(67500);
    expect(quarterlyPrice(plan('programme'))).toBe(270000);
  });

  it('is null for monthly-only, free and custom plans', () => {
    expect(quarterlyPrice(plan('solo'))).toBeNull();
    expect(quarterlyPrice(plan('pilot'))).toBeNull();
    expect(quarterlyPrice(plan('enterprise'))).toBeNull();
  });

  it('rounds to whole naira', () => {
    const odd: Plan = { ...plan('team'), monthlyPrice: 1001, quarterlyDiscountPercent: 15 };
    expect(quarterlyPrice(odd)).toBe(2553);
  });
});

describe('quarterlySaving', () => {
  it('is what three monthly payments cost over the quarter', () => {
    expect(quarterlySaving(plan('team'))).toBe(2250);
    expect(quarterlySaving(plan('studio'))).toBe(4500);
    expect(quarterlySaving(plan('standard'))).toBe(7500);
    expect(quarterlySaving(plan('programme'))).toBe(30000);
    expect(quarterlySaving(plan('solo'))).toBeNull();
  });
});

describe('sharedQuarterlyDiscount', () => {
  it('finds the one discount and the plans it applies to', () => {
    const owners = MOCK_PRICING.plans.filter((item) => item.audience === 'owner');
    const shared = sharedQuarterlyDiscount(owners);
    expect(shared?.percent).toBe(10);
    expect(shared?.plans.map((item) => item.name)).toEqual(['Team', 'Studio']);
  });

  it('is null when nothing has a quarterly price', () => {
    expect(sharedQuarterlyDiscount([plan('solo'), plan('pilot')])).toBeNull();
  });

  it('is null when the discounts differ, since one switch label cannot cover both', () => {
    expect(sharedQuarterlyDiscount([plan('team'), { ...plan('studio'), quarterlyDiscountPercent: 15 }])).toBeNull();
  });
});
