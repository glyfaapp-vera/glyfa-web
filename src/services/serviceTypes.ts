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
}

/** what the owner can change later. anything left out stays as it is */
export type ServiceChange = Partial<Pick<ServiceDraft, 'price' | 'minutes' | 'depositMode' | 'depositKind' | 'depositValue' | 'materials'>>;

export interface Service extends ServiceDraft {
  id: string;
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
  listServices(): Promise<Service[]>;
  getService(id: string): Promise<Service>;
  createService(draft: ServiceDraft): Promise<ServiceSaved>;
  /** dry run */
  checkChange(id: string, change: Pick<ServiceDraft, 'price' | 'minutes'>): Promise<ServiceChangeCheck>;
  /** existing bookings keep their old terms */
  updateService(id: string, change: ServiceChange): Promise<ServiceSaved & { upcomingKept: number }>;
  /** archived rather than deleted, so past bookings keep their service */
  archiveService(id: string): Promise<void>;

  // services per staff member (M-11). owner only. the owner always does every service
  getStaffServices(memberId: string): Promise<StaffServices>;
  /** the complete set they do; anything left out is turned off. turning off a service they still have upcoming bookings for is refused for now (no screen yet to choose reassign or ask to rebook) */
  setStaffServices(memberId: string, serviceIds: string[]): Promise<StaffServices>;
}
