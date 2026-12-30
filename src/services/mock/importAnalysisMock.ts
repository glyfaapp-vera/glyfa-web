// what the backend does with an imported file, for the mock only: match the columns by their
// headers and tidy the numbers. the real check is POST /business/customers/import/analyze

import { checkNigerianPhone } from '@/lib/phone';

/** one row of the file, after the columns are matched and the number tidied */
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

export type ContactField = 'name' | 'phone' | 'email' | 'notes';

export const CONTACT_FIELDS: readonly ContactField[] = ['name', 'phone', 'email', 'notes'];

/** notes are shown as found but not brought in */
export const IMPORTED_FIELDS: readonly ContactField[] = ['name', 'phone', 'email'];

// headers other apps use for each field, compared without case, spaces or punctuation
const HEADERS: Record<ContactField, readonly string[]> = {
  name: ['name', 'fullname', 'clientname', 'customername', 'client', 'customer', 'contactname'],
  phone: ['phone', 'mobile', 'phonenumber', 'mobilenumber', 'mobilephone', 'telephone', 'tel', 'cell', 'cellphone', 'whatsapp', 'whatsappnumber', 'gsm'],
  email: ['email', 'emailaddress', 'mail'],
  notes: ['notes', 'note', 'comments', 'comment', 'remarks'],
};

const squash = (header: string) => header.toLowerCase().replace(/[^a-z]/g, '');

export type ColumnMatch = Record<ContactField, number | null>;

/** the column each field comes from, null when the file has none */
export function matchColumns(headers: readonly string[]): ColumnMatch {
  const squashed = headers.map(squash);
  const taken = new Set<number>();
  const match = {} as ColumnMatch;
  for (const field of CONTACT_FIELDS) {
    const index = squashed.findIndex((header, column) => !taken.has(column) && HEADERS[field].includes(header));
    match[field] = index === -1 ? null : index;
    if (index !== -1) taken.add(index);
  }
  return match;
}

/** the data rows as contacts. numbers become +234 E.164, or null when they can't be read */
export function toContacts(rows: readonly (readonly string[])[], columns: ColumnMatch): ImportContact[] {
  const cell = (row: readonly string[], column: number | null) => (column === null ? '' : (row[column] ?? '').trim());
  return rows.map((row, index) => {
    const rawPhone = cell(row, columns.phone);
    const check = rawPhone ? checkNigerianPhone(rawPhone) : null;
    return {
      line: index + 2,
      name: cell(row, columns.name),
      phone: check?.ok ? check.e164 : null,
      rawPhone,
      email: cell(row, columns.email),
    };
  });
}
