// the rules for marking a visit, shared by the screens and the mock. the server has to check them too

import { dateKey } from '@/lib/availability';
import type { BookingMark } from '@/services/bookingTypes';
import type { BookingStatus, HomeBooking } from '@/services/homeTypes';

export type VisitState = BookingStatus | BookingMark;

type Visit = Pick<HomeBooking, 'startsAt' | 'status' | 'marks'>;

/** a customer can be this late before it's a no-show */
export const NO_SHOW_AFTER_MINUTES = 15;

export function visitState({ status, marks }: Pick<Visit, 'status' | 'marks'>): VisitState {
  if (marks?.noShowAt) return 'no-show';
  if (marks?.doneAt) return 'done';
  if (marks?.arrivedAt) return 'arrived';
  return status;
}

export const isOnDay = ({ startsAt }: Pick<Visit, 'startsAt'>, now: Date) => dateKey(new Date(startsAt)) === dateKey(now);

/** ISO 8601 */
export const noShowFrom = ({ startsAt }: Pick<Visit, 'startsAt'>) => new Date(Date.parse(startsAt) + NO_SHOW_AFTER_MINUTES * 60_000).toISOString();

export function canMark(visit: Visit, mark: BookingMark, now: Date): boolean {
  const state = visitState(visit);
  if (!isOnDay(visit, now)) return false;
  if (mark === 'done') return state === 'arrived';
  if (state !== 'confirmed' && state !== 'pending') return false;
  return mark === 'arrived' || now.toISOString() >= noShowFrom(visit);
}
