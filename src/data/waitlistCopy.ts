// C-14 rebook and M-21 waitlist. the designs say "Pay at the salon" and "she"; glyfa is for any
// business and customers can be anyone, so "Pay when you arrive" and "they"

import type { DayPart } from '@/services/waitlistTypes';

export const rebookCopy = {
  title: (name: string) => `Welcome back, ${name}`,
  line: 'Book the same again? It takes one tap.',
  /** "Braids with Chioma" */
  what: (service: string, staff: string) => `${service} with ${staff}`,
  /** "180 min · ₦8,000 · same as last time" */
  meta: (minutes: number, price: string) => `${minutes} min · ${price} · same as last time`,
  nextFree: (name: string) => `${name}’s next free times`,
  /** "Every 6 weeks suits you" */
  gap: (weeks: number) => `Every ${weeks} ${weeks === 1 ? 'week' : 'weeks'} suits you`,
  more: 'See more times',
  fewer: 'Show fewer',
  none: (name: string) => `${name} has no free times near your usual gap. Pick something different below.`,
  different: 'Something different this time?',
  change: 'Change',
  note: 'We know it’s you from this link, so there’s no code to type.',
  pick: 'Pick a time',
  book: 'Book it',
  taken: 'That time was just taken. Pick another.',
  failed: 'That didn’t work',
  loadFailed: 'We could not load your last booking.',
  retry: 'Try again',
  bookedTitle: (name: string) => `Booked again, ${name}`,
  bookedLine: 'Same as last time. Details are on your WhatsApp.',
  times: 'Free times',
};

export const waitlistCopy = {
  join: 'Join the waitlist',
  fullBody: 'Join the waitlist and we’ll message you on WhatsApp if a time opens up.',
  sheetTitle: (day: string) => `Join the waitlist for ${day}`,
  /** "Weave · 150 min. We’ll message you if a time opens." */
  sheetLine: (service: string, minutes: number) => `${service} · ${minutes} min. We’ll message you if a time opens.`,
  whatTimes: 'What times work?',
  anyTime: 'Any time',
  parts: { morning: 'Morning', afternoon: 'Afternoon', evening: 'Evening' } satisfies Record<DayPart, string>,
  with: 'With',
  anyone: 'Anyone',
  nextDay: (day: string) => `Also tell me about ${day}`,
  nextDayLine: (day: string) => `If ${day} stays full`,
  yourName: 'Your name',
  yourPhone: 'WhatsApp number',
  needName: 'Add your name.',
  needPhone: 'Enter a Nigerian mobile number.',
  joined: 'You’re on the waitlist.',
  failed: 'That didn’t work',
  // M-21.2
  onList: 'You’re on the waitlist',
  onListLine: 'We’ll WhatsApp you the moment a time opens.',
  place: 'Your place in line',
  /** "for Wed 23 Dec · morning or afternoon" */
  forDay: (day: string, parts: string) => `for ${day} · ${parts}`,
  partsText: (parts: readonly DayPart[]) => (parts.length === 0 || parts.length === 3 ? 'any time' : parts.map((part) => part).join(' or ')),
  steps: [
    { title: 'A time opens', line: 'Someone cancels or moves' },
    { title: 'It’s held for you for 15 minutes', line: 'Tap to take it, or skip' },
    { title: 'If you skip, the next person gets it', line: 'You stay on the list' },
  ],
  leave: 'Leave the waitlist',
  left: 'You’ve left the waitlist',
  leftLine: 'You won’t get messages about this day.',
  bookAnother: 'Book another time',
  // M-21.3
  goodNews: (name: string) => `Good news, ${name}`,
  opened: 'Someone cancelled. This time is yours if you want it.',
  aTimeOpened: 'A time opened',
  /** "Weave with Joy · until 4:30 pm · ₦10,000" */
  openedLine: (service: string, staff: string, until: string, price: string) => `${service} with ${staff} · until ${until} · ${price}`,
  held: 'Held for you',
  timeLeft: (time: string) => `${time} left`,
  heldNote: 'If you skip or the timer runs out, it goes to the next person. You stay on the list.',
  skip: 'Not this one',
  take: 'Take it',
  skipped: 'Skipped. You’re still on the list.',
  gone: 'The time went to the next person. You’re still on the list.',
  bookedTitle: (name: string) => `You’re booked, ${name}`,
  bookedLine: 'It came from the waitlist. Details are on your WhatsApp.',
  loadFailed: 'We could not load your place on the waitlist.',
  notFound: 'This waitlist link isn’t valid any more',
  retry: 'Try again',
  // M-21.4
  owner: {
    back: 'Calendar',
    panel: 'Waitlist',
    close: 'Close',
    title: (day: string) => `Waitlist · ${day}`,
    line: (full: boolean, count: number) => `${full ? 'Fully booked · ' : ''}${count} ${count === 1 ? 'person' : 'people'} waiting`,
    auto: 'Offer freed times automatically',
    autoLine: 'First in line gets 15 minutes',
    autoOn: 'Freed times go to the waitlist first.',
    autoOff: 'Freed times won’t be offered automatically.',
    /** "Weave · afternoon · anyone" */
    personLine: (service: string, parts: string, staff: string | null) => `${service} · ${parts} · ${staff ?? 'anyone'}`,
    offered: (time: string) => `Offered ${time}`,
    note: (staff: string, time: string, name: string) => `When ${staff}’s ${time} was cancelled, ${name} was offered it first. You’ll get an alert when they take it.`,
    empty: 'Nobody is waiting for this day.',
    loadFailed: 'We could not load the waitlist.',
    failed: 'That didn’t work',
    waiting: (count: number) => `${count} waiting`,
    /** "Waitlist · 3" */
    chip: (count: number) => `Waitlist · ${count}`,
    open: (day: string) => `Waitlist for ${day}`,
  },
};
