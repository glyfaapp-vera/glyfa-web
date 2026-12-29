// mock until 'stock' is live in backendLive.ts

import { isLive } from './backendLive';
import { mockStockApi } from './mock/stockMock';
import { realStockApi } from './real/stockReal';
import type { StockApi } from './stockTypes';

export * from './stockTypes';

export const stockApi: StockApi = isLive('stock') ? realStockApi : mockStockApi;
