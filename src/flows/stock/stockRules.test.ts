import { describe, expect, it } from 'vitest';
import type { CommissionSettings } from '@/services/commissionTypes';
import type { StockItem } from '@/services/stockTypes';
import { daysText, fillOf, keepFor, levelOf, shoppingList, worthOf } from './stockRules';

const item = (change: Partial<StockItem>): StockItem => ({
  id: 'a',
  name: 'Braiding hair (X-pression)',
  category: 'Hair',
  unit: 'pack',
  units: 'packs',
  step: 1,
  amount: 4,
  alertBelow: 6,
  full: 24,
  costEach: 1500,
  supplier: null,
  daysLeft: 4,
  usedIn: [],
  ...change,
});

describe('stock rules', () => {
  it('reads the level the list shows', () => {
    expect(levelOf(item({}))).toBe('low');
    expect(levelOf(item({ amount: 0 }))).toBe('out');
    expect(levelOf(item({ amount: 6 }))).toBe('ok');
    expect(fillOf(item({ amount: 6 }))).toBe(0.25);
  });

  it('adds up what stock is worth', () => {
    expect(worthOf([item({}), item({ amount: 0.25, costEach: 1200 })])).toBe(6300);
  });

  it('says days and weeks', () => {
    expect(daysText(4)).toBe('about 4 days');
    expect(daysText(7)).toBe('about 1 week');
    expect(daysText(20)).toBe('about 3 weeks');
  });

  it('lists what to buy for low and empty shelves', () => {
    const list = shoppingList([item({}), item({ id: 'b', name: 'Hair net', unit: 'net', units: 'nets', amount: 0, alertBelow: 5, full: 20, costEach: 150 }), item({ id: 'c', amount: 30 })]);
    expect(list?.text).toBe('20 packs braiding hair, 20 nets hair net');
    expect(list?.total).toBe(20 * 1500 + 20 * 150);
  });
});

describe('what you keep', () => {
  const commission: CommissionSettings = {
    planName: null,
    defaultPercent: null,
    people: [
      { memberId: 'm1', name: 'Ngozi', role: 'owner', kind: 'percent', value: null, serviceRates: {}, services: [{ id: 's1', name: 'Braids', price: 8000, materials: 0 }] },
      { memberId: 'm2', name: 'Chioma', role: 'staff', kind: 'percent', value: 15, serviceRates: {}, services: [{ id: 's1', name: 'Braids', price: 8000, materials: 0 }] },
    ],
  };

  it('takes materials and the staff member’s commission off the price', () => {
    expect(keepFor({ id: 's1', price: 8000 }, 3300, commission)).toEqual({ materials: 3300, commission: 1200, keep: 3500, percent: 44, rateOf: { name: 'Chioma', rate: '15%' } });
  });

  it('has no commission when only the owner does it', () => {
    expect(keepFor({ id: 's9', price: 3000 }, 500, commission)).toMatchObject({ commission: 0, keep: 2500, rateOf: null });
  });
});
