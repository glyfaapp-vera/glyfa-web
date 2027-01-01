// the public counts, shared by the landing page and the waitlist page

import { useEffect, useState } from 'react';
import { landingStats, type LandingStat } from '@/data/landingCopy';
import { fetchPublicStats } from '@/services/statsApi';

/** 2000 -> "2K+" when short, otherwise "2000+" */
export const formatStat = (short: boolean) => (value: number) => {
  if (short && value >= 1000) return `${Math.round(value / 100) / 10}K+`;
  return `${value}+`;
};

/** the landing figures, with the backend's counts swapped in once they arrive */
export function useLandingStats(): readonly LandingStat[] {
  const [stats, setStats] = useState(landingStats);
  useEffect(() => {
    let current = true;
    void fetchPublicStats().then((live) => {
      if (!current || !live) return;
      setStats(landingStats.map((stat) => ('live' in stat && stat.live ? { ...stat, value: live[stat.live] } : stat)));
    });
    return () => {
      current = false;
    };
  }, []);
  return stats;
}

/** the landing page's businesses figure. null until it's settled, so the number never changes on screen */
export function useBusinessCount(): number | null {
  const [count, setCount] = useState<number | null>(null);
  useEffect(() => {
    let current = true;
    void fetchPublicStats().then((live) => {
      const written = landingStats.find((stat) => 'live' in stat && stat.live === 'businesses');
      if (current) setCount(live?.businesses ?? (written && 'value' in written ? written.value : null));
    });
    return () => {
      current = false;
    };
  }, []);
  return count;
}
