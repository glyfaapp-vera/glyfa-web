// one page of a longer list. lists the backend pages (change history, permission changes)
// come back in this shape; lists that arrive whole (services, bookings) are cut with pageOf

export const PAGE_SIZE = 10;

export interface Page<T> {
  items: T[];
  /** 1-based */
  page: number;
  totalPages: number;
  /** across every page */
  total: number;
}

/** the page asked for, kept between the first and last page */
export function pageOf<T>(items: readonly T[], page: number, size = PAGE_SIZE): Page<T> {
  const totalPages = Math.max(1, Math.ceil(items.length / size));
  const current = Math.min(Math.max(1, Math.floor(page) || 1), totalPages);
  return {
    items: items.slice((current - 1) * size, current * size),
    page: current,
    totalPages,
    total: items.length,
  };
}

const words = (text: string) => text.toLowerCase().replace(/\s+/g, ' ').trim();
const digits = (text: string) => text.replace(/\D/g, '');

/**
 * true when any field contains what was typed, ignoring case and extra spaces.
 * numbers match on digits alone, so "0803 111" finds +2348031112233
 */
export function matchesSearch(query: string, fields: readonly (string | null | undefined)[]): boolean {
  const typed = words(query);
  if (!typed) return true;
  const typedDigits = digits(typed);
  // "0803..." and "+234803..." are the same number
  const localDigits = typedDigits.replace(/^0/, '');
  return fields.some((field) => {
    if (!field) return false;
    if (words(field).includes(typed)) return true;
    return typedDigits.length >= 3 && typedDigits.length === typed.replace(/[\s+()-]/g, '').length && digits(field).includes(localDigits);
  });
}
