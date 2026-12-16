// search and page controls shared by every long list and the Customers screen
// DESIGN-PENDING: no Figma for search or pages yet, built from our own field and buttons

export const listCopy = {
  pages: 'Pages',
  previous: 'Previous',
  next: 'Next',
  pageOf: (page: number, total: number) => `Page ${page} of ${total}`,
  clearSearch: 'Clear search',
  noMatches: (query: string) => `Nothing matches “${query.trim()}”.`,
  loadFailed: 'We could not load this list.',
  retry: 'Try again',
} as const;

export const searchCopy = {
  services: 'Search services',
} as const;
