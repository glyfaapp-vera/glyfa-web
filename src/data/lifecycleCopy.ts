// X-06 Pause, retire or delete a service. text as in the design (17 December redesign)

const visits = (count: number, kind: string) => `${count} ${kind} ${count === 1 ? 'visit' : 'visits'}`;

export const lifecycleCopy = {
  list: {
    add: 'Add service',
    filter: 'Show',
    tabs: { active: 'Active', retired: 'Retired' },
    mostBooked: 'Most booked',
    monthVisits: (count: number) => `${count} ${count === 1 ? 'visit' : 'visits'} this month`,
    earned: 'Earned this month',
    /** "+12% vs Nov" */
    change: (percent: number, month: string) => `${percent >= 0 ? '+' : '−'}${Math.abs(percent)}% vs ${month}`,
    booked: (count: number) => `${count} booked`,
    columns: { service: 'Service', length: 'Length', price: 'Price', month: 'This month', status: 'Status' },
    active: 'Active',
    back: (day: string) => `Back ${day}`,
    options: (name: string) => `Options for ${name}`,
    retiredNote: 'Retired services are hidden from your booking page. Their past visits stay in your records.',
    noRetired: 'No retired services.',
    retiredOn: (when: string) => `Retired ${when}`,
    past: (count: number) => visits(count, 'past'),
    restore: 'Restore',
    restoreLabel: (name: string) => `Restore ${name}`,
  },
  menu: {
    edit: 'Edit service',
    pause: 'Pause bookings',
    resume: 'Resume bookings',
    retire: 'Retire service',
    delete: 'Delete',
  },
  pause: {
    title: (name: string) => `Pause ${name}`,
    description: 'New bookings stop until the date you pick. You can resume any time.',
    length: 'Pause for',
    lengths: { week: '1 week', fortnight: '2 weeks', date: 'Until a date' },
    backOn: 'Back on',
    changeDate: 'Change the date',
    showBack: (day: string) => `Show “Back ${day}”`,
    showBackBody: 'On your booking page, instead of hiding it',
    booked: (count: number) => `${count} ${count === 1 ? 'visit already booked stays' : 'visits already booked stay'} booked. Nobody is cancelled.`,
    submit: (day: string) => `Pause until ${day}`,
    close: 'Close',
  },
  retire: {
    title: (name: string) => `Retire ${name}?`,
    body: 'It leaves your booking page. Past visits and money records stay as they are.',
    kept: (count: number | null, price: string) => (count === null ? `Upcoming visits keep their ${price} price` : `${count} upcoming ${count === 1 ? 'visit keeps its' : 'visits keep their'} ${price} price`),
    noWayBack: 'You can’t bring it back yet. To offer it again, you’d add it as a new service.',
    keep: 'Keep it',
    confirm: 'Retire',
  },
  blocked: {
    title: 'This one can’t be deleted',
    past: (count: number, name: string) => `${visits(count, 'past')} ${count === 1 ? 'uses' : 'use'} ${name}. Deleting it would break those records.`,
    upcoming: (count: number, name: string) => `${visits(count, 'booked')} ${count === 1 ? 'uses' : 'use'} ${name}. Retire it instead and they stay booked.`,
    note: 'Only services that were never booked can be deleted.',
    retire: 'Retire instead',
    cancel: 'Cancel',
  },
  /** not in the 17 December design; deleting can't be undone, so it still asks */
  remove: {
    title: (name: string) => `Delete “${name}”?`,
    body: 'It’s never been booked, so nothing else changes. This can’t be undone.',
    keep: 'Keep',
    confirm: 'Delete',
  },
  toast: {
    paused: (day: string) => `Paused until ${day}`,
    resumed: (name: string) => `${name} is taking bookings again`,
    retired: (name: string) => `${name} retired`,
    restored: (name: string) => `${name} is back on your booking page`,
    deleted: (name: string) => `${name} deleted`,
    undo: 'Undo',
    failed: 'Nothing was changed',
  },
} as const;
