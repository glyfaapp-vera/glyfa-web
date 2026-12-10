// TODO(backend): no activity log endpoint in Swagger yet. one line per thing anyone did in the
// business; search and pages are expected to be done by the backend

import type { Page } from '@/lib/paging';
import type { BusinessRole } from './businessTypes';

export interface ActivityEntry {
  id: string;
  summary: string;
  actorName: string;
  actorRole: BusinessRole;
  /** ISO 8601 */
  at: string;
}

export interface ActivityApi {
  /** newest first. owner only */
  listActivity(input: { page: number; search: string }): Promise<Page<ActivityEntry>>;
}
