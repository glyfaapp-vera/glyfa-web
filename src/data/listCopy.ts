// search and page controls shared by every long list, and the Customers and Activity log screens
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
  customers: 'Search by name or phone number',
  activity: 'Search by change or person',
} as const;

// TODO(backend): no customers endpoint yet, on mock data
export const customersCopy = {
  title: 'Customers and contacts',
  subtitle: 'Everyone who has booked you',
  empty: 'No customers yet. They show here after their first booking.',
  visits: (count: number) => `${count} ${count === 1 ? 'visit' : 'visits'}`,
  lastVisit: (date: string) => `Last visit ${date}`,
  noVisitYet: 'No visit yet',
} as const;

// TODO(backend): no activity log endpoint yet, on mock data
export const activityCopy = {
  title: 'Activity log',
  subtitle: 'Every change in your business, with who made it and when',
  empty: 'Nothing recorded yet.',
} as const;
