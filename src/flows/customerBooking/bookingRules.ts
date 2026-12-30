import { customerBookingCopy as copy } from '@/data/customerBookingCopy';
import { lagosMinutes } from '@/lib/lagosTime';
import { checkNigerianPhone } from '@/lib/phone';
import type { BookableService, OpenTime, Provider } from '@/services/customerBookingTypes';
import { formatNaira } from '../services/serviceRules';

/** the pill on a service card: yellow when a deposit is due */
export function depositPill(service: BookableService): { label: string; due: boolean } {
  const { need, amount } = service.deposit;
  if (need === 'required') return { label: copy.services.deposit(formatNaira(amount)), due: true };
  if (need === 'optional') return { label: copy.services.depositOptional, due: false };
  return { label: copy.services.noDeposit, due: false };
}

/** under the total: when the money is paid */
export function payLine(service: BookableService): string {
  const { need, amount } = service.deposit;
  if (need === 'required') return copy.summary.depositNow(formatNaira(amount));
  if (need === 'optional') return copy.summary.depositOptional(formatNaira(amount));
  return copy.summary.payLater;
}

/** "Wash and blow-dry\nCut" -> two included lines. one long line stays a paragraph */
export function includedLines(description: string | null): { lines: string[]; paragraph: string | null } {
  const text = description?.trim();
  if (!text) return { lines: [], paragraph: null };
  const lines = text
    .split(/\n|•/)
    .map((line) => line.replace(/^[-*]\s*/, '').trim())
    .filter(Boolean);
  return lines.length > 1 ? { lines, paragraph: null } : { lines: [], paragraph: text };
}

export const endOf = (startsAt: string, minutes: number) => new Date(Date.parse(startsAt) + minutes * 60_000).toISOString();

/** the design's two groups: before noon, then the rest of the day */
export function groupTimes(times: readonly OpenTime[]) {
  return {
    morning: times.filter((time) => lagosMinutes(time.startsAt) < 12 * 60),
    afternoon: times.filter((time) => lagosMinutes(time.startsAt) >= 12 * 60),
  };
}

/** "Anyone available": the soonest of everyone's next free time */
export function earliestFree(providers: readonly Provider[]): string | null {
  return providers.reduce<string | null>((best, person) => (person.nextFreeAt && (!best || person.nextFreeAt < best) ? person.nextFreeAt : best), null);
}

export interface DetailsErrors {
  name?: string;
  phone?: string;
  email?: string;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const isEmail = (value: string) => EMAIL.test(value.trim());

/** the email is optional: only one that's filled in is checked */
export function checkDetails(name: string, phone: string, email = ''): { errors: DetailsErrors; e164: string | null } {
  const errors: DetailsErrors = {};
  if (!name.trim()) errors.name = copy.details.errors.name;
  if (email.trim() && !isEmail(email)) errors.email = copy.details.errors.email;
  const checked = checkNigerianPhone(phone);
  if (!checked.ok) errors.phone = checked.reason === 'too-short' ? copy.details.errors.phoneShort : copy.details.errors.phoneInvalid;
  return { errors, e164: checked.ok ? checked.e164 : null };
}

/** C.4's "about 2½ hours": minutes under an hour, then hours to the quarter */
export function aboutLength(minutes: number): string {
  if (minutes < 60) return `${minutes} minutes`;
  const quarters = Math.round(minutes / 15);
  const whole = Math.floor(quarters / 4);
  const part = ['', '¼', '½', '¾'][quarters % 4];
  return `${whole}${part} ${whole === 1 && !part ? 'hour' : 'hours'}`;
}

/** "806 221 7730" as it's typed, without the leading 0 the +234 replaces */
export function formatPhoneTyping(input: string): string {
  let digits = input.replace(/\D/g, '');
  if (digits.startsWith('234')) digits = digits.slice(3);
  if (digits.startsWith('0')) digits = digits.slice(1);
  digits = digits.slice(0, 10);
  return [digits.slice(0, 3), digits.slice(3, 6), digits.slice(6)].filter(Boolean).join(' ');
}

/** "Amaka Eze" -> "Amaka" for "You're booked, Amaka" */
export const firstName = (name: string) => name.trim().split(/\s+/)[0] ?? '';

/** the business's initial, for a logo that isn't uploaded */
export const initialOf = (name: string) => name.trim().charAt(0).toUpperCase() || 'G';
