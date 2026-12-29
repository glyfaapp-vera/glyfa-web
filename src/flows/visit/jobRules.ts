import type { Job, StockUse } from '@/services/jobTypes';

/** the service and its extras */
export const totalOf = (job: Pick<Job, 'price' | 'extras'>) => job.price + job.extras.reduce((sum, extra) => sum + extra.price, 0);

const FRACTIONS: Record<number, string> = { 0.25: '¼', 0.5: '½', 0.75: '¾' };

/** "2 packs", "¼ tub", "1½ tubs" */
export function amountText({ amount, unit, units }: Pick<StockUse, 'amount' | 'unit' | 'units'>): string {
  const whole = Math.floor(amount);
  const part = Math.round((amount - whole) * 100) / 100;
  const fraction = FRACTIONS[part];
  const number = fraction ? `${whole || ''}${fraction}` : String(Math.round(amount * 100) / 100);
  return `${number} ${amount > 1 ? units : unit}`;
}

/** "2 packs, ¼ tub" */
export const stockLine = (stock: readonly StockUse[]) => stock.map(amountText).join(', ');

/** whole seconds since it started */
export const secondsSince = (iso: string, now: number = Date.now()) => Math.max(0, Math.floor((now - Date.parse(iso)) / 1000));

/** "1:12:40", "0:04:09" */
export function clockText(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

/** "3 hrs", "1 hr 48 min", "45 min" */
export function durationText(minutes: number): string {
  const total = Math.max(0, Math.round(minutes));
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (!h) return `${m} min`;
  const hours = `${h} ${h === 1 ? 'hr' : 'hrs'}`;
  return m ? `${h} hr ${m} min` : hours;
}

/** how far through the service's time it is, 0 to 1 */
export const progressOf = (seconds: number, minutes: number) => (minutes > 0 ? Math.min(1, seconds / (minutes * 60)) : 1);

/** "About 1 hr 48 min left of 3 hrs", or "20 min over 3 hrs" */
export function timeLeftLine(seconds: number, minutes: number): string {
  const left = minutes - seconds / 60;
  if (left >= 1) return `About ${durationText(Math.ceil(left))} left of ${durationText(minutes)}`;
  if (left > -1) return `Almost at ${durationText(minutes)}`;
  return `${durationText(Math.floor(-left))} over ${durationText(minutes)}`;
}

/** the minutes it took, from start to finish */
export const minutesTaken = (job: Pick<Job, 'startedAt' | 'finishedAt'>) => (job.finishedAt ? Math.round((Date.parse(job.finishedAt) - Date.parse(job.startedAt)) / 60_000) : 0);

/** a money field's text as whole naira; null when it isn't a number */
export function parseNaira(text: string): number | null {
  const digits = text.replace(/[₦,\s]/g, '');
  if (!/^\d+(\.\d+)?$/.test(digits)) return null;
  return Math.round(Number(digits));
}
