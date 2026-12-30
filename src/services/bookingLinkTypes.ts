// M-17b: the owner's booking link: change the link name (the old one forwards for 30 days), pause
// bookings with a message, and how often the link was opened. the backend has the first two
// (PUT /business/slug, /business/bookings/pause); TODO(backend): no name check or link stats yet

export interface BookingPause {
  /** "YYYY-MM-DD", the day bookings open again. null = until the owner turns them back on */
  until: string | null;
  /** shown to customers */
  message: string;
}

export interface BookingLink {
  slug: string;
  /** the name it had before, still forwarding until `until` ("YYYY-MM-DD") */
  previous: { slug: string; until: string } | null;
  /** null when taking bookings */
  pause: BookingPause | null;
  /** null where the backend can't count them yet */
  stats: LinkStats | null;
}

export interface LinkStats {
  /** this month */
  opens: number;
  /** opens each week, oldest first, for the chart */
  opensByWeek: number[];
  /** bookings made from the link this month */
  booked: number;
}

export type NameCheck = { status: 'available' } | { status: 'taken'; suggestions: string[] } | { status: 'invalid' };

export interface BookingLinkApi {
  /** owner only */
  getLink(): Promise<BookingLink>;
  checkName(name: string): Promise<NameCheck>;
  /** 'conflict' when someone took it since the check */
  changeName(name: string): Promise<BookingLink>;
  pause(pause: BookingPause): Promise<BookingLink>;
  resume(): Promise<BookingLink>;
  /** visits already booked that stay booked, up to the day (null = all upcoming) */
  countBooked(until: string | null): Promise<number>;
}

/** letters, numbers and dashes, as typed: spaces become dashes, capitals go small */
export const tidyName = (value: string) => value.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '').replace(/-{2,}/g, '-').slice(0, 40);

export const NAME_MIN = 3;
export const validName = (name: string) => name.length >= NAME_MIN && /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/.test(name);
