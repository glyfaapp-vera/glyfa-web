// TODO(backend): no stock endpoints yet (2026-12-29): items, counts, restocks as stock expenses, and
// what each service uses per visit. the service's total materials cost is already live (PATCH
// /business/services/{id} materials), so M-12 saves its total there too

import { AuthApiError } from '../authTypes';
import type { StockApi } from '../stockTypes';

const notYet = (what: string) => () => Promise.reject(new AuthApiError('server', `${what} is not available yet`));

export const realStockApi: StockApi = {
  listItems: notYet('Stock'),
  getItem: notYet('Stock'),
  addItem: notYet('Adding stock'),
  adjust: notYet('Changing the count'),
  restock: notYet('Restocking'),
  // nothing itemised yet: the page shows the service's single materials amount
  listCosts: () => Promise.resolve([]),
  addCost: notYet('Adding a cost'),
  removeCost: notYet('Removing a cost'),
};
