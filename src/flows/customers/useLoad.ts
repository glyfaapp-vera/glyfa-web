import { useCallback, useEffect, useRef, useState } from 'react';
import { useSkeletonTiming } from '@/components/ui/Skeleton';

/** loads one thing with the usual skeleton timing, error and retry */
export function useLoad<T>(fetch: () => Promise<T>) {
  const [state, setState] = useState<{ status: 'loading' } | { status: 'failed' } | { status: 'ready'; data: T }>({ status: 'loading' });
  const fetchRef = useRef(fetch);
  useEffect(() => {
    fetchRef.current = fetch;
  });

  const load = useCallback(async (isCancelled: () => boolean = () => false) => {
    setState({ status: 'loading' });
    try {
      const data = await fetchRef.current();
      if (!isCancelled()) setState({ status: 'ready', data });
    } catch {
      if (!isCancelled()) setState({ status: 'failed' });
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    void load(() => cancelled);
    return () => {
      cancelled = true;
    };
  }, [load]);

  const timing = useSkeletonTiming(state.status === 'loading');
  return { state, retry: () => void load(), ...timing };
}
