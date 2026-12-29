import { useCallback, useEffect, useRef, useState } from 'react';
import { useSkeletonTiming } from '@/components/ui/Skeleton';
import { addDaysToKey, lagosDateKey } from '@/lib/lagosTime';
import { customerBookingApi } from '@/services/customerBookingApi';
import type { BookingDay, DayTimes, Provider } from '@/services/customerBookingTypes';
import { useBooking } from './bookingDraft';

type Remote<T> = { status: 'loading' } | { status: 'failed' } | { status: 'ready'; data: T };

/** loads again whenever key changes; an older answer never overwrites a newer one */
export function useRemote<T>(key: string | null, fetch: () => Promise<T>) {
  const [state, setState] = useState<Remote<T>>({ status: 'loading' });
  const fetchRef = useRef(fetch);
  useEffect(() => {
    fetchRef.current = fetch;
  });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (key === null) return;
    let cancelled = false;
    setState({ status: 'loading' });
    fetchRef.current().then(
      (data) => !cancelled && setState({ status: 'ready', data }),
      () => !cancelled && setState({ status: 'failed' }),
    );
    return () => {
      cancelled = true;
    };
  }, [key, attempt]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  const timing = useSkeletonTiming(state.status === 'loading');
  return { state, retry, ...timing };
}

export function useProviders(serviceId: string) {
  const { business } = useBooking();
  return useRemote<Provider[]>(`${business.slug}|${serviceId}`, () => customerBookingApi.listProviders(business.slug, serviceId));
}

/** the next 31 days (the most one call returns) */
export const DAYS_AHEAD = 31;

export function useDays(serviceId: string, memberId: string | null) {
  const { business } = useBooking();
  return useDaysAt(business.slug, serviceId, memberId);
}

/** the same, for a page outside the booking steps (C-10's new time) */
export function useDaysAt(slug: string, serviceId: string, memberId: string | null) {
  const from = lagosDateKey(new Date());
  const to = addDaysToKey(from, DAYS_AHEAD - 1);
  return useRemote<BookingDay[]>(`${slug}|${serviceId}|${memberId ?? 'any'}|${from}`, () => customerBookingApi.getDays(slug, serviceId, memberId, from, to));
}

export function useTimesAt(slug: string, serviceId: string, memberId: string | null, date: string | null) {
  return useRemote<DayTimes>(date ? `${slug}|${serviceId}|${memberId ?? 'any'}|${date}` : null, () => customerBookingApi.getTimes(slug, serviceId, memberId, date ?? ''));
}
