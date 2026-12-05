// screens use trade names, the backend wants a trade id or alternateTrade

import { OTHER_TRADE_SLUG, type Trade } from '../businessTypes';
import { apiRequest } from '../http';
import { call } from './authReal';

let cached: Promise<Trade[]> | null = null;

/** cached per page load, failures aren't cached */
export function fetchTrades(): Promise<Trade[]> {
  cached ??= call(() => apiRequest<Trade[]>('/services', { anonymous: true })).catch((error: unknown) => {
    cached = null;
    throw error;
  });
  return cached;
}

/** for tests */
export function resetTradesCache() {
  cached = null;
}

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** a listed trade goes by id, anything else as alternateTrade. the backend rejects both together */
export async function toTradeFields(name: string): Promise<{ trade: string } | { alternateTrade: string }> {
  const trades = await fetchTrades();
  const match = trades.find((trade) => trade.slug !== OTHER_TRADE_SLUG && same(trade.name, name));
  return match ? { trade: match.id } : { alternateTrade: name.trim() };
}

/** alternateTrade for 'others', otherwise the trade name */
export function tradeLabel(
  trade: { name: string; slug: string } | string | null,
  alternateTrade: string | null | undefined,
): string | null {
  if (trade && typeof trade === 'object' && trade.slug !== OTHER_TRADE_SLUG) return trade.name;
  return alternateTrade?.trim() || null;
}
