import type { CommissionSettings } from '@/services/commissionTypes';
import type { StockItem, StockLevel } from '@/services/stockTypes';
import { earns, formatRate, rateKind, serviceRate } from '../commission/commissionRules';
import { amountText } from '../visit/jobRules';

export const levelOf = ({ amount, alertBelow }: Pick<StockItem, 'amount' | 'alertBelow'>): StockLevel => (amount <= 0 ? 'out' : amount < alertBelow ? 'low' : 'ok');

/** how full the shelf is, 0 to 1, for the bar */
export const fillOf = ({ amount, full }: Pick<StockItem, 'amount' | 'full'>) => (full > 0 ? Math.max(0, Math.min(1, amount / full)) : 0);

/** stock times what it cost */
export const worthOf = (items: readonly Pick<StockItem, 'amount' | 'costEach'>[]) => Math.round(items.reduce((sum, item) => sum + item.amount * item.costEach, 0));

/** "about 4 days", "about 1 week", "about 3 weeks" */
export function daysText(days: number): string {
  if (days < 7) return `about ${days} ${days === 1 ? 'day' : 'days'}`;
  const weeks = Math.round(days / 7);
  return `about ${weeks} ${weeks === 1 ? 'week' : 'weeks'}`;
}

/** what to buy to fill low and empty shelves back up, and roughly what it costs */
export function shoppingList(items: readonly StockItem[]): { text: string; total: number } | null {
  const needed = items.filter((item) => levelOf(item) !== 'ok');
  if (!needed.length) return null;
  const lines = needed.map((item) => {
    const count = Math.max(item.step, Math.ceil((Math.max(item.full, item.alertBelow * 2) - item.amount) / item.step) * item.step);
    return { text: `${amountText({ amount: count, unit: item.unit, units: item.units })} ${item.name.replace(/\s*\(.*\)$/, '').toLowerCase()}`, cost: count * item.costEach };
  });
  return { text: lines.map((line) => line.text).join(', '), total: Math.round(lines.reduce((sum, line) => sum + line.cost, 0)) };
}

/** a money field's typing as whole naira, or null */
export function parseAmount(text: string): number | null {
  const clean = text.replace(/[₦,\s]/g, '');
  if (!/^\d+(\.\d+)?$/.test(clean)) return null;
  return Number(clean);
}

export interface Keep {
  materials: number;
  commission: number;
  keep: number;
  /** of the price, rounded */
  percent: number;
  /** whose rate the commission uses: "Chioma’s 15%". null when only the owner does it */
  rateOf: { name: string; rate: string } | null;
}

/**
 * what the owner keeps on one visit: the price less materials less commission. commission changes with
 * who does it, so this uses the highest rate among the staff who do the service, the cautious figure
 */
export function keepFor(service: { id: string; price: number }, materials: number, commission: CommissionSettings | null): Keep {
  let best: { amount: number; name: string; rate: string } | null = null;
  for (const person of commission?.people ?? []) {
    if (person.role === 'owner' || !person.services.some((item) => item.id === service.id)) continue;
    const kind = rateKind(person);
    const value = serviceRate(person, service.id, commission!.defaultPercent);
    const amount = earns(kind, value, service.price);
    if (!best || amount > best.amount) best = { amount, name: person.name, rate: formatRate(kind, value) };
  }
  const commissionAmount = best?.amount ?? 0;
  const keep = service.price - materials - commissionAmount;
  return { materials, commission: commissionAmount, keep, percent: service.price > 0 ? Math.round((keep / service.price) * 100) : 0, rateOf: best ? { name: best.name, rate: best.rate } : null };
}

/** under this share, the margin shows red */
export const LOW_KEEP_PERCENT = 30;
