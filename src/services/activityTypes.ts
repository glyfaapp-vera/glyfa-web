// TODO(backend): no activity log endpoint in Swagger yet. one line per thing anyone did in the
// business, and everything staff were refused. filters and pages are expected from the backend

import type { Page } from '@/lib/paging';
import type { BusinessRole } from './businessTypes';

export interface ActivityEntry {
  id: string;
  /** 'request' = staff asked the owner to change a booking, still waiting */
  kind: 'change' | 'refused' | 'request';
  /** reads after the name: "marked Ada arrived" */
  summary: string;
  actorName: string;
  actorRole: BusinessRole;
  /** ISO 8601 */
  at: string;
  /** the booking it was about */
  booking?: { service: string; startsAt: string; staffId: string };
  /** what staff wrote to the owner */
  note?: string;
}

export type ActivityFilter = 'all' | 'refused' | 'request';

export interface ActivityApi {
  /** newest first. owner only */
  listActivity(input: { page: number; filter: ActivityFilter }): Promise<Page<ActivityEntry>>;
  /** for the filters. owner only */
  getCounts(): Promise<{ refused: number; requests: number }>;
}
