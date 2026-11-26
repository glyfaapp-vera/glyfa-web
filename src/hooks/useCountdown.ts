import { useEffect, useState } from 'react';

/**
 * Seconds left until `endsAt` (a timestamp in ms), updated every second.
 * Returns 0 once the time has passed, or when `endsAt` is null.
 */
export function useCountdown(endsAt: number | null): number {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (endsAt === null) return;

    // Sync immediately so a new endsAt doesn't show a stale value for up to a second.
    setNow(Date.now());

    const timer = window.setInterval(() => {
      const current = Date.now();
      setNow(current);
      if (current >= endsAt) window.clearInterval(timer);
    }, 1000);

    return () => window.clearInterval(timer);
  }, [endsAt]);

  if (endsAt === null) return 0;
  return Math.max(0, Math.ceil((endsAt - now) / 1000));
}
