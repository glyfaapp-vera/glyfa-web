// slot blocking (M-15): times that fit, holds, hand-made blocks. shared by the booking
// pages, the calendar and the mocks. dates are "YYYY-MM-DD", times local

import { dateKey, toMinutes } from './availability';

/** anything that takes a staff member's time: a booking, a hold or a block */
export interface BusySpan {
  staffId: string;
  /** ISO 8601 */
  startsAt: string;
  /** ISO 8601 */
  endsAt: string;
}

export const HOLD_MINUTES = 10;

/** "2026-11-17" + "14:00" -> ISO */
export function isoAt(key: string, time: string): string {
  const [year = 1970, month = 1, day = 1] = key.split('-').map(Number);
  const minutes = toMinutes(time);
  return new Date(year, month - 1, day, Math.floor(minutes / 60), minutes % 60).toISOString();
}

export function addMinutesIso(iso: string, minutes: number): string {
  return new Date(new Date(iso).getTime() + minutes * 60_000).toISOString();
}

export function spansOverlap(a: Pick<BusySpan, 'startsAt' | 'endsAt'>, b: Pick<BusySpan, 'startsAt' | 'endsAt'>): boolean {
  return a.startsAt < b.endsAt && a.endsAt > b.startsAt;
}

/** the first of `busy` that the new span would clash with, for the same person */
export function firstClash<T extends BusySpan>(span: BusySpan, busy: readonly T[]): T | null {
  return (
    busy
      .filter((item) => item.staffId === span.staffId && spansOverlap(span, item))
      .sort((a, b) => a.startsAt.localeCompare(b.startsAt))[0] ?? null
  );
}

/** a hold only counts until it runs out */
export function holdActive(hold: { expiresAt: string }, now: Date = new Date()): boolean {
  return new Date(hold.expiresAt).getTime() > now.getTime();
}

/** whole seconds left on a hold, never below 0 */
export function holdSecondsLeft(expiresAt: string, now: number = Date.now()): number {
  return Math.max(0, Math.ceil((new Date(expiresAt).getTime() - now) / 1000));
}

function parts(iso: string) {
  const date = new Date(iso);
  const hours = date.getHours();
  return {
    hour12: hours % 12 === 0 ? 12 : hours % 12,
    minutes: String(date.getMinutes()).padStart(2, '0'),
    seconds: String(date.getSeconds()).padStart(2, '0'),
    suffix: hours < 12 ? 'am' : 'pm',
  };
}

/** "2:00pm", always with minutes */
export function formatSlotTime(iso: string): string {
  const { hour12, minutes, suffix } = parts(iso);
  return `${hour12}:${minutes}${suffix}`;
}

/** 900 -> "3:00pm", for the block time steppers */
export function formatMinutesAsClock(total: number): string {
  const hours = Math.floor(total / 60) % 24;
  const hour12 = hours % 12 === 0 ? 12 : hours % 12;
  return `${hour12}:${String(total % 60).padStart(2, '0')}${hours < 12 ? 'am' : 'pm'}`;
}

/** "2:01:58pm", for the activity log */
export function formatLogTime(iso: string): string {
  const { hour12, minutes, seconds, suffix } = parts(iso);
  return `${hour12}:${minutes}:${seconds}${suffix}`;
}

/** "2:00–5:00pm", or "11:00am–2:00pm" across noon */
export function formatSlotSpan(startIso: string, endIso: string): string {
  const start = parts(startIso);
  const end = parts(endIso);
  const left = `${start.hour12}:${start.minutes}`;
  return start.suffix === end.suffix ? `${left}–${formatSlotTime(endIso)}` : `${left}${start.suffix}–${formatSlotTime(endIso)}`;
}

/** "3 hours", "1 hour", "1 hour 30 min", "45 min" */
export function formatLength(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (!hours) return `${rest} min`;
  const head = `${hours} ${hours === 1 ? 'hour' : 'hours'}`;
  return rest ? `${head} ${rest} min` : head;
}

export function dateKeyOf(iso: string): string {
  return dateKey(new Date(iso));
}
