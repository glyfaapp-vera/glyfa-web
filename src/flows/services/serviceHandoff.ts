import type { Service, ServiceChange, ServiceChangeCheck, ServiceSaved } from '@/services/serviceTypes';

/** what the service page passes to ServiceFlow's overlap and updated screens, in the navigation */
export type ServiceHandoff =
  | { kind: 'overlap'; service: Service; change: ServiceChange; check: ServiceChangeCheck }
  | { kind: 'updated'; result: ServiceSaved & { upcomingKept: number }; before: Service };
