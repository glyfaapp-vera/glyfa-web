import { apiRequest } from '../http';
import type { PublicStats } from '../statsApi';
import { call } from './authReal';

let cached: Promise<PublicStats> | null = null;

/** GET /stats, public. raw all-time counts; cached per page load, failures aren't cached */
export function fetchRealStats(): Promise<PublicStats> {
  cached ??= call(() => apiRequest<PublicStats>('/stats', { anonymous: true })).catch((error: unknown) => {
    cached = null;
    throw error;
  });
  return cached;
}
