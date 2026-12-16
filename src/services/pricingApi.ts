// mock until 'pricing' is live in backendLive.ts

import { isLive } from './backendLive';
import { mockPricingApi } from './mock/pricingMock';
import type { PricingApi } from './pricingTypes';
import { realPricingApi } from './real/pricingReal';

export * from './pricingTypes';

export const pricingApi: PricingApi = isLive('pricing') ? realPricingApi : mockPricingApi;
