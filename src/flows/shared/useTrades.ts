import { useCallback, useEffect, useState } from 'react';
import { businessApi, OTHER_TRADE_SLUG } from '@/services/businessApi';

/** the backend's trade names, without its "Others" catch-all (screens show their own "Other") */
export function useTrades() {
  const [names, setNames] = useState<string[] | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    setFailed(false);
    try {
      const trades = await businessApi.listTrades();
      setNames(trades.filter((trade) => trade.slug !== OTHER_TRADE_SLUG).map((trade) => trade.name));
    } catch {
      setFailed(true);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return { names, failed, retry: load };
}

/** the list's spelling of `value`, or undefined if it isn't on the list */
export function matchTrade(names: readonly string[], value: string) {
  const needle = value.trim().toLowerCase();
  return names.find((name) => name.toLowerCase() === needle);
}
