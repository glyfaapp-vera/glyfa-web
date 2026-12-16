// TODO(backend): proposed path, see README. public, no sign-in

import { apiRequest } from '../http';
import type { Pricing, PricingApi } from '../pricingTypes';
import { call } from './authReal';

let cached: Promise<Pricing> | null = null;

export const realPricingApi: PricingApi = {
  /** GET /plans, cached per page load; failures aren't cached so a retry asks again */
  getPricing() {
    cached ??= call(() => apiRequest<Pricing>('/plans', { anonymous: true })).catch((error: unknown) => {
      cached = null;
      throw error;
    });
    return cached;
  },
};
