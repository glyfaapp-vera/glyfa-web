import { apiRequest } from '../http';

// list routes come a page at a time (50 by default, 100 at most), so read every page
const PAGE_LIMIT = 100;

export interface ApiPage {
  pagination?: { totalPages: number };
}

export async function readAllPages<T extends ApiPage, I>(url: string, items: (page: T) => I[], query: Record<string, string> = {}): Promise<{ first: T; all: I[] }> {
  const pageUrl = (page: number) => `${url}?${new URLSearchParams({ page: String(page), limit: String(PAGE_LIMIT), ...query })}`;
  const first = await apiRequest<T>(pageUrl(1));
  const all = [...items(first)];
  for (let page = 2; page <= (first.pagination?.totalPages ?? 1); page++) {
    all.push(...items(await apiRequest<T>(pageUrl(page))));
  }
  return { first, all };
}
