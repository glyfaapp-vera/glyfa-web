// shared by mock and real, both implement ServiceApi so tsc catches drift
//
// M-10 service catalogue. Money is whole naira. Editing a service never changes bookings already
// made: they keep the price, duration, deposit and policy that were accepted (X-06).

export type DepositMode = 'required' | 'optional' | 'none';
export type DepositKind = 'percent' | 'fixed';

export interface ServiceDraft {
  name: string;
  /** naira */
  price: number;
  minutes: number;
  depositMode: DepositMode;
  depositKind: DepositKind;
  /** percent (0-100) or naira, by depositKind */
  depositValue: number;
  /** owner only from here down */
  materials: number;
  /** percent of the price paid to staff */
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

/** an upcoming booking a longer duration would run into */
export interface BookingOverlap {
  bookingId: string;
  /** ISO 8601 */
  startsAt: string;
  customerFirstName: string;
  /** ISO 8601, when it would end with the new duration */
  wouldEndAt: string;
  /** ISO 8601, start of the next booking it runs into */
  nextStartsAt: string;
}

export interface ServiceChangeCheck {
  /** upcoming bookings of this service, they keep what they booked */
  upcoming: number;
  overlaps: BookingOverlap[];
}

export interface ServiceApi {
  listServices(): Promise<Service[]>;
  createService(draft: ServiceDraft): Promise<ServiceSaved>;
  /** what a change would touch, before saving it */
  checkChange(id: string, change: Pick<ServiceDraft, 'price' | 'minutes'>): Promise<ServiceChangeCheck>;
  /** new bookings use the change; existing bookings keep what they booked */
  updateService(id: string, change: Pick<ServiceDraft, 'price' | 'minutes'>): Promise<ServiceSaved & { upcomingKept: number }>;
}
