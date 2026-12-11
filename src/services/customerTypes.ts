// TODO(backend): no customers endpoint in Swagger yet. these are the shapes the M-37 screens
// (Customers and contacts, import, marketing consent, export) need

import type { Page } from '@/lib/paging';

export interface CustomerStats {
  customers: number;
  agreedToMarketing: number;
}

/** one row of an imported file, after the columns are matched and the number tidied */
export interface ImportContact {
  /** line in the file, the header is line 1 */
  line: number;
  name: string;
  /** E.164; null when the row has no number we can read */
  phone: string | null;
  /** the number as it was in the file, so a bad one can be told apart from a missing one */
  rawPhone: string;
  /** '' when there is none */
  email: string;
}

export type ImportMergeReason = 'existing' | 'twice';
export type ImportSkipReason = 'no-phone' | 'bad-phone';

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

export type ConsentMethod = 'in-person' | 'whatsapp' | 'in-app';

export interface ConsentEntry {
  id: string;
  name: string;
  /** E.164 */
  phone: string;
  /** how they came to the business */
  source: 'booking' | 'import';
  /** null until the owner records that they agreed */
  consent: { agreedAt: string; method: ConsentMethod } | null;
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
  leftOut: number;
}

export interface CustomerApi {
  /** owner only, like every call here */
  getStats(): Promise<CustomerStats>;
  /** what an import would do. nothing is saved */
  previewImport(contacts: ImportContact[]): Promise<ImportPreview>;
  importContacts(contacts: ImportContact[]): Promise<ImportResult>;
  /** everyone, most recently added first */
  listConsent(input: { page: number; search: string }): Promise<Page<ConsentEntry>>;
  /** the backend stamps the date; turning it on records the owner as the one who asked */
  saveConsent(changes: { id: string; agreed: boolean }[]): Promise<void>;
  /** only customers who agreed */
  getMarketingExport(): Promise<MarketingExport>;
}
