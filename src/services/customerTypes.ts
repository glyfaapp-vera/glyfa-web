// the shapes the M-37 screens (import) and the M-38 screens (customers, marketing consent,
// marketing list) need. real/customerReal.ts lists what the API doesn't have yet

import type { Page } from '@/lib/paging';

export interface CustomerStats {
  customers: number;
  agreedToMarketing: number;
  notAgreed: number;
  /** brought in from a file, whether or not they've agreed since */
  imported: number;
  /** not back in 8+ weeks (M-06.4). null when visits aren't known */
  lapsed: number | null;
  /** of those, the ones who said yes to offers */
  lapsedWithOffers: number | null;
}

/** the columns a file's fields come from, by index. null when the file has none */
export interface ImportColumns {
  name: number | null;
  phone: number | null;
  email: number | null;
  /** shown on the columns check, never brought in */
  notes: number | null;
}

/** the backend's check of a file: its columns, what it matched, and what importing would do */
export interface ImportAnalysis {
  /** names this check when picking a column or importing */
  id: string;
  /** the file's headers, in order */
  headers: string[];
  /** data rows in the file */
  rows: number;
  columns: ImportColumns;
  /** null until a name and a phone column are known */
  preview: ImportPreview | null;
}

export type ImportMergeReason = 'existing' | 'twice';
export type ImportSkipReason = 'no-phone' | 'bad-phone' | 'no-name';

export interface ImportPreview {
  /** rows checked */
  rows: number;
  newCount: number;
  merges: { line: number; name: string; reason: ImportMergeReason }[];
  skips: { line: number; name: string; reason: ImportSkipReason }[];
}

export interface ImportResult {
  rows: number;
  added: number;
  merged: number;
  skipped: number;
}

/** how they said yes, or took it back */
export type ConsentMethod = 'in-person' | 'whatsapp' | 'in-writing';

export interface Consent {
  /** ISO 8601 */
  agreedAt: string;
  /** null when it wasn't recorded by hand, like a yes given while booking */
  method: ConsentMethod | null;
}

export interface Customer {
  id: string;
  name: string;
  /** E.164 */
  phone: string;
  /** how they came to the business */
  source: 'booking' | 'import' | 'manual';
  /** ISO 8601 */
  addedAt: string;
  /** ISO 8601, null before their first visit */
  lastVisitAt: string | null;
  /** null until someone records a yes. everyone starts this way, imported contacts too */
  consent: Consent | null;
  /** ISO 8601, when their last yes was withdrawn. null when they agreed again or never did */
  withdrewAt: string | null;
  /** M-06. null when the backend can't say yet (no bookings) */
  visitCount: number | null;
  /** naira spent with the business. owner only; null when unknown */
  spent: number | null;
  /** days between their visits, usually. null with fewer than two visits */
  usualGapDays: number | null;
  /** what the owner noted when adding them */
  note: string | null;
  /** M-06.5, seen by the team only. missing or null shows their initials */
  photoUrl?: string | null;
}

/** kept for good: a withdrawal never removes the yes before it */
export interface ConsentEvent {
  id: string;
  kind: 'agreed' | 'withdrew';
  /** ISO 8601, stamped by the backend */
  at: string;
  /** how they told the business. null when it wasn't recorded */
  method: ConsentMethod | null;
  /** '' when nobody at the business did */
  recordedBy: string;
}

export interface CustomerVisit {
  id: string;
  /** ISO 8601 */
  startsAt: string;
  service: string;
  staffName: string;
  status: 'upcoming' | 'done';
}

export interface CustomerDetail extends Customer {
  /** newest first */
  history: ConsentEvent[];
  /** newest first */
  visits: CustomerVisit[];
}

/** M-06's chips (all, regulars, new, lapsed = not seen lately); the consent ones stay for M-38's links */
export type CustomerFilter = 'all' | 'regulars' | 'new' | 'lapsed' | 'agreed' | 'not-agreed' | 'imported';

export type CustomerSort = 'recent' | 'name';

export interface NewCustomer {
  name: string;
  /** E.164 */
  phone: string;
  note: string;
  /** they told the owner yes to offers, in person */
  agreed: boolean;
  /** a data URL from the photo picker, or null */
  photo?: string | null;
}

export interface MarketingContact {
  id: string;
  name: string;
  /** E.164 */
  phone: string;
  email: string;
}

export interface MarketingExport {
  included: MarketingContact[];
  /** why the rest aren't in it */
  leftOut: { imported: number; neverAsked: number; withdrew: number };
}

/** what staff get about the customer of one of their own visits */
export interface VisitConsent {
  consent: Consent | null;
  withdrewAt: string | null;
  /** the newest entry, for undo */
  latestEventId: string | null;
}

export interface CustomerApi {
  /** owner only, like every call here except the visit ones */
  getStats(): Promise<CustomerStats>;
  /** what an import would do. nothing is saved */
  /** the backend reads the file and matches its columns. nothing is added yet */
  analyzeImport(file: File): Promise<ImportAnalysis>;
  /** the owner's pick of the phone column, checked again */
  setImportPhoneColumn(analysisId: string, column: number): Promise<ImportAnalysis>;
  /** 'conflict' when the check is out of date (customers changed, or over 24 hours old) */
  importContacts(analysisId: string): Promise<ImportResult>;
  /** most recent visit first, or by name */
  listCustomers(input: { page: number; search: string; filter: CustomerFilter; sort?: CustomerSort }): Promise<Page<Customer>>;
  /** M-06.5. 'already-registered' when the number is already a customer */
  addCustomer(input: NewCustomer): Promise<Customer>;
  /** M-06.5's photo. off where the backend can't keep one */
  canPhoto: boolean;
  /** not seen in 8+ weeks and happy to get offers, for "Message them" */
  listLapsedWithOffers(): Promise<Customer[]>;
  getCustomer(id: string): Promise<CustomerDetail>;
  /** the backend stamps the date and who recorded it */
  recordConsent(id: string, method: ConsentMethod): Promise<CustomerDetail>;
  /** takes effect at once and stays in the history */
  withdrawConsent(id: string, method: ConsentMethod): Promise<CustomerDetail>;
  /** takes back one entry, for slips. refused with 'conflict' once something newer was recorded.
   * null when the backend can't do it */
  undoConsent: ((id: string, eventId: string) => Promise<CustomerDetail>) | null;
  /** only customers with a recorded yes */
  getMarketingExport(): Promise<MarketingExport>;
  /** staff on their own bookings, owners on any */
  getVisitConsent(bookingId: string): Promise<VisitConsent>;
  recordVisitConsent(bookingId: string, method: ConsentMethod): Promise<VisitConsent>;
  undoVisitConsent(bookingId: string, eventId: string): Promise<VisitConsent>;
}
