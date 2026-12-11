// the landing page's live counts (GB0-200). with mocks, or if the call fails, the landing page
// keeps the figures written in landingCopy

import { isLive } from './backendLive';
import { fetchRealStats } from './real/statsReal';

export interface PublicStats {
  /** registered business profiles */
  businesses: number;
  /** user accounts */
  users: number;
}

export async function fetchPublicStats(): Promise<PublicStats | null> {
  if (!isLive('stats')) return null;
  try {
    return await fetchRealStats();
  } catch {
    return null;
  }
}
