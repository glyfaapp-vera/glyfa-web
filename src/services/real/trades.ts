// the trade list and the mapping between a trade name (what screens use) and the backend's
// trade id + alternateTrade. shared by sign up and the business profile

import { AuthApiError } from '../authTypes';
import { OTHER_TRADE_SLUG, type Trade } from '../businessTypes';
import { apiRequest } from '../http';
import { call } from './authReal';

let cached: Promise<Trade[]> | null = null;

/** fetched once per page load; a failure isn't cached so the next call retries */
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

/** "Plumbing" -> its id. anything not on the list -> "Others" plus the owner's words */
export async function toTradeFields(name: string): Promise<{ trade: string; alternateTrade?: string }> {
  const trades = await fetchTrades();
  const match = trades.find((trade) => trade.slug !== OTHER_TRADE_SLUG && same(trade.name, name));
  if (match) return { trade: match.id };
  const other = trades.find((trade) => trade.slug === OTHER_TRADE_SLUG);
  if (!other) throw new AuthApiError('server', 'The trade list has no "Others" option');
  return { trade: other.id, alternateTrade: name.trim() };
}

/** what to show for a saved trade: the owner's words for "Others", otherwise the trade's name */
export function tradeLabel(
  trade: { name: string; slug: string } | string | null,
  alternateTrade: string | null | undefined,
): string | null {
  if (trade && typeof trade === 'object' && trade.slug !== OTHER_TRADE_SLUG) return trade.name;
  return alternateTrade?.trim() || null;
}
