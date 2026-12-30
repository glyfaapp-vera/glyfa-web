// money is whole naira. edits never touch existing bookings

export type DepositMode = 'required' | 'optional' | 'none';
export type DepositKind = 'percent' | 'fixed';

export interface ServiceDraft {
  name: string;
  price: number;
  minutes: number;
  depositMode: DepositMode;
  depositKind: DepositKind;
  /** percent (0-100) or naira, depending on depositKind */
  depositValue: number;
  /** owner only from here down */
  materials: number;
  /** one % for everyone. replaced by each person's rate (M-36), kept until the backend has those */
  commissionPercent: number;
  bufferMinutes: number;
  /** M-10.2b, what customers see. missing on services from before it */
  details?: ServiceDetails;
}

/** M-10.2b: the photos, category, description and what's included */
export interface ServiceDetails {
  /** the cover first, at most 5. a saved photo's URL, or a data URL picked but not saved yet */
  photos: string[];
  category: string | null;
  description: string;
  /** one line each */
  included: string[];
}

export const EMPTY_DETAILS: ServiceDetails = { photos: [], category: null, description: '', included: [] };

/** what the owner can change later. anything left out stays as it is */
export type ServiceChange = Partial<Pick<ServiceDraft, 'price' | 'minutes' | 'depositMode' | 'depositKind' | 'depositValue' | 'materials'>>;

export interface Service extends ServiceDraft {
  id: string;
}

/** no new bookings for a while (X-06). booked visits stay booked */
export interface ServicePause {
  /** "YYYY-MM-DD", the first day customers can book it again */
  until: string;
  /** customers see "Back 10 Jan". false hides it until then */
  showBack: boolean;
}

/** a service in the owner's list, with what's booked on it */
export interface ListedService extends Service {
  /** visits still to come and done. null when the backend can't say */
  upcoming: number | null;
  past: number | null;
  /** visits this month, for the chart */
  monthVisits: number | null;
  /** null when it's taking bookings */
  pause: ServicePause | null;
}

/** what the services brought in, whole naira */
export interface ServiceEarnings {
  thisMonth: number;
  lastMonth: number;
}

export interface RetiredService {
  id: string;
  name: string;
  price: number;
  minutes: number;
  /** ISO 8601 */
  retiredAt: string;
  past: number | null;
}

export interface ServiceSaved {
  service: Service;
  /** ISO 8601 */
  savedAt: string;
  actorName: string;
  actorRole: 'owner' | 'staff';
}

export interface BookingOverlap {
  bookingId: string;
  /** ISO 8601 */
  startsAt: string;
  customerFirstName: string;
  /** ISO 8601, with the new duration */
  wouldEndAt: string;
  /** ISO 8601 */
  nextStartsAt: string;
}

export interface ServiceChangeCheck {
  upcoming: number;
  overlaps: BookingOverlap[];
}

/** one service as it applies to one team member (M-11) */
export interface StaffServiceRow {
  serviceId: string;
  name: string;
  price: number;
  minutes: number;
  /** they do it, so customers can book them for it */
  enabled: boolean;
  commissionPercent: number;
  /** what they earn each time, whole naira */
  staffEarns: number;
  /** what the business keeps each time, whole naira */
  businessKeeps: number;
}

export interface StaffServices {
  member: { id: string; name: string; role: 'owner' | 'staff'; title?: string };
  /** every active service */
  services: StaffServiceRow[];
}

export interface ServiceApi {
  /** the ones on offer, paused ones too */
  listServices(): Promise<ListedService[]>;
  getService(id: string): Promise<Service>;
  createService(draft: ServiceDraft): Promise<ServiceSaved>;
  /** dry run */
  checkChange(id: string, change: Pick<ServiceDraft, 'price' | 'minutes'>): Promise<ServiceChangeCheck>;
  /** existing bookings keep their old terms */
  updateService(id: string, change: ServiceChange): Promise<ServiceSaved & { upcomingKept: number }>;

  /** M-10.2b. what the backend can keep: the rest of the step is left out where it can't */
  detailsSupport: { photos: number; category: boolean; included: boolean };
  /** the categories already in use, for the chips */
  listCategories(): Promise<string[]>;
  saveDetails(id: string, details: ServiceDetails): Promise<ServiceDetails>;

  // X-06. what the backend can't do yet is left out of the menu
  canPause: boolean;
  canRestore: boolean;
  canDelete: boolean;
  listRetired(): Promise<RetiredService[]>;
  /** null when the backend can't say */
  getEarnings(): Promise<ServiceEarnings | null>;
  /** visits still to come, for the retire and pause screens */
  countUpcoming(id: string): Promise<number>;
  pauseService(id: string, pause: ServicePause): Promise<void>;
  resumeService(id: string): Promise<void>;
  /** off the booking page. booked visits keep their price, past ones keep their service */
  archiveService(id: string): Promise<void>;
  restoreService(id: string): Promise<void>;
  /** for good. 'conflict' when it has ever been booked */
  deleteService(id: string): Promise<void>;

  // services per staff member (M-11). owner only. the owner always does every service
  getStaffServices(memberId: string): Promise<StaffServices>;
  /** the complete set they do; anything left out is turned off. turning off a service they still have upcoming bookings for is refused for now (no screen yet to choose reassign or ask to rebook) */
  setStaffServices(memberId: string, serviceIds: string[]): Promise<StaffServices>;
}
