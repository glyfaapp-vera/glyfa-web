import { describe, expect, it } from 'vitest';
import type { ServiceDraft } from '@/services/serviceTypes';
import { amountKept, basicsMissing, depositAmount, depositLabel, formatNaira, marginPercent, serviceSummary } from './serviceRules';

const braids: ServiceDraft = {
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

describe('service money', () => {
  it('works out what the owner keeps before commission (₦5,000, 63%)', () => {
    expect(amountKept(braids)).toBe(5000);
    expect(marginPercent(braids)).toBe(63);
  });

  it('works out the deposit, fixed or a percentage of the price', () => {
    expect(depositAmount(braids)).toBe(2000);
    expect(depositAmount({ price: 4500, depositMode: 'optional', depositKind: 'percent', depositValue: 20 })).toBe(900);
    expect(depositAmount({ ...braids, depositMode: 'none' })).toBe(0);
  });

  it('never asks for a fixed deposit above the price', () => {
    expect(depositAmount({ ...braids, depositValue: 99_000 })).toBe(8000);
  });

  it('formats naira and the list summary', () => {
    expect(formatNaira(12000)).toBe('₦12,000');
    expect(depositLabel({ ...braids, depositMode: 'optional', depositKind: 'percent', depositValue: 20 })).toBe('Deposit optional ₦1,600');
    expect(serviceSummary(braids)).toBe('180 min · ₦8,000. Deposit required ₦2,000. Margin 63% before commission.');
  });

  it('needs a name, a time and a price before saving', () => {
    expect(basicsMissing({ name: ' ', price: 8000, minutes: 180 })).toBe(true);
    expect(basicsMissing({ name: 'Braids', price: 0, minutes: 180 })).toBe(true);
    expect(basicsMissing({ name: 'Braids', price: 8000, minutes: 0 })).toBe(true);
    expect(basicsMissing({ name: 'Braids', price: 8000, minutes: 180 })).toBe(false);
  });
});
