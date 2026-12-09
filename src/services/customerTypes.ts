// TODO(backend): no customers endpoint in Swagger yet. this is the shape the screen needs;
// search and pages are expected to be done by the backend, like the history lists

import type { Page } from '@/lib/paging';

export interface Customer {
  id: string;
  name: string;
  /** E.164, +234... */
  phone: string;
  visits: number;
  /** ISO 8601, null before their first visit */
  lastVisitAt: string | null;
}

export interface CustomerApi {
  /** most recent visit first. owner only */
  listCustomers(input: { page: number; search: string }): Promise<Page<Customer>>;
}
