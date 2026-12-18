// M-46 Activity log

export const activityCopy = {
  title: 'Activity',
  mine: 'My activity',
  mineNote: (owner: string) => `You see your own activity. Only ${owner} sees the whole business.`,
  back: 'More',
  backToList: 'Activity',
  tabs: { all: 'All', bookings: 'Bookings', team: 'Team', money: 'Money', settings: 'Settings' },
  tabsLabel: 'Show',
  filter: 'Filter activity',
  seeDetail: 'See what changed',
  options: (line: string) => `Options for ${line}`,
  week: {
    title: 'This week',
    across: 'actions across the team',
    days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
    chart: (total: number) => `${total} ${total === 1 ? 'action' : 'actions'} this week`,
    refusedPhone: 'refused this week',
    refused: (count: number) => (count === 1 ? 'refused attempt' : 'refused attempts'),
    active: (count: number) => (count === 1 ? 'person active' : 'people active'),
    seeRefused: 'Show refused attempts',
  },
  you: 'You',
  youTag: (name: string) => `${name} (you)`,
  refusedLine: (reason: string) => `Refused · ${reason}`,
  notTheirs: 'not theirs',
  waiting: 'Waiting for you',
  line: (label: string, time: string) => `${label} · ${time}`,
  days: { today: 'Today', yesterday: 'Yesterday' },
  summary: {
    paid: (amount: string) => `${amount} marked paid`,
    actions: (count: number) => `${count} ${count === 1 ? 'action' : 'actions'}`,
    by: (count: number, area: string | null, who: string | null) => `${count} ${area ? `${area.toLowerCase()} ` : ''}${count === 1 ? 'action' : 'actions'}${who ? ` by ${who}` : ''}`,
  },
  chipRemove: (label: string) => `Remove ${label}`,
  periods: { today: 'Today', week: '7 days', month: '30 days', dates: 'Pick dates' },
  between: (from: string, to: string) => `${from} – ${to}`,
  sheet: {
    title: 'Filter activity',
    clear: 'Clear',
    who: 'Who',
    everyone: 'All',
    what: 'What',
    refusedOnly: 'Refused only',
    when: 'When',
    from: 'From',
    to: 'To',
    show: (count: number | null) => (count === null ? 'Show results' : `Show ${count} ${count === 1 ? 'result' : 'results'}`),
    close: 'Close',
  },
  empty: {
    title: 'Nothing matches',
    clear: 'Clear filters',
    none: 'Nothing recorded yet.',
  },
  detail: {
    by: (subject: string, who: string, time: string) => `${subject} · by ${who} · ${time}`,
    byYou: 'you',
    before: 'Before',
    after: 'After',
    who: 'Who',
    when: 'When',
    from: 'From',
    booking: 'Booking',
    note: 'Note',
    message: (name: string) => `Message ${name}`,
    review: 'Review request',
    notFound: 'That activity is not there anymore.',
  },
  loadFailed: 'We could not load the activity.',
  retry: 'Try again',
} as const;

const AREA_VERB = { bookings: 'changed any bookings', team: 'changed anything in the team', money: 'recorded any money', settings: 'changed any settings' } as const;

/** "Joy hasn’t changed any settings in the last 7 days." */
export function nothingMatches(who: string | null, area: keyof typeof AREA_VERB | null, refusedOnly: boolean, period: string): string {
  const what = refusedOnly ? 'been refused anything' : area ? AREA_VERB[area] : 'done anything';
  if (who) return `${who} hasn’t ${what}${period ? ` ${period}` : ''}.`;
  return `No one has ${what}${period ? ` ${period}` : ''}.`;
}
