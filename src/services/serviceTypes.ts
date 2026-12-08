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
  /** % of the price paid to staff */
  commissionPercent: number;
  bufferMinutes: number;
}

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

export interface ServiceApi {
  listServices(): Promise<Service[]>;
  createService(draft: ServiceDraft): Promise<ServiceSaved>;
  /** dry run */
  checkChange(id: string, change: Pick<ServiceDraft, 'price' | 'minutes'>): Promise<ServiceChangeCheck>;
  /** existing bookings keep their old terms */
  updateService(id: string, change: Pick<ServiceDraft, 'price' | 'minutes'>): Promise<ServiceSaved & { upcomingKept: number }>;
  /** archived rather than deleted, so past bookings keep their service */
  archiveService(id: string): Promise<void>;
}
