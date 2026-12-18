// what customers see when they open a business's link (M-17). money is whole naira

import type { DepositMode } from './serviceTypes';

export interface PublicService {
  id: string;
  name: string;
  minutes: number;
  price: number;
  depositMode: DepositMode;
  /** 0 when there's none */
  deposit: number;
  /** "YYYY-MM-DD" when it's paused: shown, but not bookable until then */
  backOn?: string | null;
}

export interface PublicProfile {
  /** the end of the link */
  slug: string;
  name: string;
  trade: string | null;
  /** "Lekki, Lagos" */
  area: string | null;
  logoUrl: string | null;
  verified: boolean;
  jobsDone: number;
  /** one sentence about the business */
  about: string | null;
  /** 24h "HH:MM". null = closed today */
  today: { opens: string; closes: string } | null;
  /** ISO 8601, the soonest start for any service with anyone. null = nothing in the next 7 days */
  nextFree: string | null;
  services: PublicService[];
  /** not taking bookings for now (M-17b). null or left out when it is */
  paused?: { until: string | null; message: string } | null;
  /** E.164, for customers to message the business. null when it isn't shared */
  whatsApp?: string | null;
}

/** someone who does a service */
export interface PublicStaff {
  id: string;
  name: string;
  role: 'owner' | 'staff';
  title?: string;
}

export interface PublicProfileApi {
  /** owner only */
  getMine(): Promise<PublicProfile>;
  /** no sign-in. 'not-found' for an unknown link */
  getProfile(slug: string): Promise<PublicProfile>;
  /** no sign-in. everyone customers can book for this service, the owner last (M-11). 'not-found' for an unknown service */
  listStaff(slug: string, serviceId: string): Promise<PublicStaff[]>;
  /** no sign-in. who can start this service soonest, null when nobody is free in the next 7 days */
  findStaff(slug: string, serviceId: string): Promise<string | null>;
}
