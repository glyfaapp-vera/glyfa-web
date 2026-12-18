import { alertsCopy } from '@/data/alertsCopy';
import { dateKey } from '@/lib/availability';
import { formatNaira } from '../services/serviceRules';
import type { Alert, AlertFilter } from '@/services/alertTypes';

const firstName = (name: string) => name.trim().split(/\s+/)[0] ?? name;
const weekday = new Intl.DateTimeFormat('en-GB', { weekday: 'short' });
const dayMonth = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });

/** "2:00pm", "10:00am" */
export function clock(iso: string): string {
  const date = new Date(iso);
  const hours = date.getHours();
  return `${hours % 12 || 12}:${String(date.getMinutes()).padStart(2, '0')}${hours < 12 ? 'am' : 'pm'}`;
}

/** "Sat 2:00pm" */
export const shortWhen = (iso: string) => `${weekday.format(new Date(iso))} ${clock(iso)}`;
/** "Mon 21 Dec" */
export const dayOf = (iso: string) => dayMonth.format(new Date(iso)).replace(',', '');
/** "Mon 21 Dec, 10:00am" */
export const longWhen = (iso: string) => `${dayOf(iso)}, ${clock(iso)}`;
/** "Monday" */
export const weekdayLong = (iso: string) => new Intl.DateTimeFormat('en-GB', { weekday: 'long' }).format(new Date(iso));

const isToday = (iso: string, now = new Date()) => dateKey(new Date(iso)) === dateKey(now);

/** "7:55am" today, "Wed" before */
export const stamp = (iso: string, now = new Date()) => (isToday(iso, now) ? clock(iso) : weekday.format(new Date(iso)));

export const firstNameOf = firstName;

export function titleOf(alert: Alert, staff: boolean): string {
  const name = firstName(alert.customer.name);
  switch (alert.kind) {
    case 'cancelled':
      return staff ? `${name} cancelled` : `${name} cancelled ${alert.service}`;
    case 'move-request':
      return `${name} wants to move their visit`;
    case 'booked':
      return staff ? `${name} booked you` : `${name} booked ${alert.service}`;
    case 'paid':
      return `${name} paid ${formatNaira(alert.amount ?? 0)} deposit`;
    case 'moved':
      return staff && alert.movedBy ? `${alert.movedBy} moved ${name} to ${clock(alert.startsAt)}` : `${name} moved their visit`;
  }
}

export function lineOf(alert: Alert, staff: boolean, now = new Date()): string {
  switch (alert.kind) {
    case 'cancelled':
      return staff ? `${alert.service} · ${shortWhen(alert.startsAt)}` : `${longWhen(alert.startsAt)} is free again`;
    case 'move-request':
      return `${shortWhen(alert.wasStartsAt ?? alert.startsAt)} → ${shortWhen(alert.startsAt)}`;
    case 'booked':
      return staff ? `${alert.service} · ${shortWhen(alert.startsAt)}` : `${shortWhen(alert.startsAt)} with ${alert.staffName}`;
    case 'paid':
      return `${alert.service} · ${dayOf(alert.startsAt)}`;
    case 'moved':
      return staff
        ? `${alert.service} · ${isToday(alert.startsAt, now) ? 'today' : dayOf(alert.startsAt)}`
        : `Now ${longWhen(alert.startsAt)} (was ${weekday.format(new Date(alert.wasStartsAt ?? alert.startsAt))})`;
  }
}

export const matches = (alert: Alert, filter: AlertFilter) =>
  filter === 'all' ? true : filter === 'needs' ? alert.needsYou : alert.kind === 'paid';

export type AlertGroup = { key: keyof typeof alertsCopy.groups; items: Alert[] };

/** Needs you, then Today, then Earlier. empty groups are left out */
export function grouped(alerts: readonly Alert[], now = new Date()): AlertGroup[] {
  const needs = alerts.filter((alert) => alert.needsYou);
  const rest = alerts.filter((alert) => !alert.needsYou);
  const groups: AlertGroup[] = [
    { key: 'needs', items: needs },
    { key: 'today', items: rest.filter((alert) => isToday(alert.at, now)) },
    { key: 'earlier', items: rest.filter((alert) => !isToday(alert.at, now)) },
  ];
  return groups.filter((group) => group.items.length > 0);
}

/** whole days from the alert to the visit */
export const daysBefore = (alert: Alert) =>
  Math.round((new Date(alert.startsAt).setHours(0, 0, 0, 0) - new Date(alert.at).setHours(0, 0, 0, 0)) / 86_400_000);

export const minutesOf = (alert: Alert) => Math.round((Date.parse(alert.endsAt) - Date.parse(alert.startsAt)) / 60_000);

/** "1 hour", "2 hours 30 min", "45 min" */
export function visitLength(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${rest} min`;
  return `${hours} ${hours === 1 ? 'hour' : 'hours'}${rest ? ` ${rest} min` : ''}`;
}
