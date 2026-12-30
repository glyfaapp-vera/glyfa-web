// C-10 and C-12: the customer's own booking, from their WhatsApp link. the design says "the salon";
// glyfa is for any business, so the business's own name, or "them"

import type { CancelWhy } from '@/services/customerVisitTypes';
import type { IssueReason } from '@/services/jobTypes';

export const customerVisitCopy = {
  loadFailed: 'We could not load your booking.',
  retry: 'Try again',
  notFound: 'This link isn’t valid any more',
  notFoundLine: 'Ask the business to send you a new one.',
  failed: 'That didn’t work',
  manage: {
    hi: (name: string) => (name ? `Hi ${name}` : 'Hi'),
    line: 'Need to change something?',
    yourBooking: 'Your booking',
    /** "Braids with Chioma · ₦8,000 · GLY-5107" */
    what: (service: string, staff: string, price: string, code: string) => `${service} with ${staff} · ${price} · ${code}`,
    change: 'Change the time',
    changeLine: (staff: string) => `Pick another free time with ${staff}`,
    changeClosed: (business: string) => `Message ${business} to change it`,
    cancel: 'Cancel booking',
    freeUntil: (when: string) => `Free until ${when}`,
    pastFree: 'Free cancellation has ended',
    reach: 'How we reach you',
    reachLine: 'WhatsApp or SMS, reminders and offers',
    note: (business: string) => `Changes and cancellations are free up to 24 hours before. After that, please message ${business}.`,
    message: (business: string) => `Message ${business}`,
  },
  cancel: {
    title: 'Cancel your booking?',
    /** "Tue 29 Dec, 10:00 am · Braids with Chioma" */
    line: (when: string, service: string, staff: string) => `${when} · ${service} with ${staff}`,
    free: 'It’s free to cancel now. Nothing to pay.',
    late: (business: string) => `It’s less than 24 hours before, so ${business} may ask you to pay. Please tell them why.`,
    why: 'Tell them why (optional)',
    whyNeeded: 'Tell them why',
    needWhy: 'Pick a reason first.',
    reasons: { 'cant-make-it': 'Can’t make it', 'found-another': 'Found another time', other: 'Other' } satisfies Record<CancelWhy, string>,
    keep: 'Keep it',
    confirm: 'Cancel booking',
  },
  cancelled: {
    title: 'Booking cancelled',
    line: (business: string) => `${business} has been told. Nothing more to do.`,
    again: 'Book another time',
  },
  change: {
    title: 'Pick a new time',
    line: (staff: string) => `Free times with ${staff}. Your current time stays until you confirm.`,
    now: 'Now',
    new: 'New',
    pick: 'Pick a time',
    confirm: 'Move my booking',
    moved: (when: string) => `Moved to ${when}.`,
    taken: 'That time was just taken. Pick another.',
  },
  confirm: {
    title: (name: string) => (name ? `How did it go, ${name}?` : 'How did it go?'),
    line: (business: string) => `${business} marked your visit as done.`,
    service: 'Service',
    /** "Braids with Chioma" */
    serviceValue: (service: string, staff: string) => `${service} with ${staff}`,
    date: 'Date',
    extra: 'Extra',
    totalPaid: 'Total paid',
    total: 'Total',
    note: (business: string) => `Confirming helps ${business} keep honest records. Nothing is charged.`,
    wrong: 'Something’s wrong',
    yes: 'Yes, all good',
  },
  confirmed: {
    title: (name: string) => (name ? `Thanks, ${name}` : 'Thanks'),
    line: (business: string) => `Your visit is confirmed. ${business} can see it now.`,
    again: 'Book your next visit',
  },
  wrong: {
    title: 'What went wrong?',
    line: (owner: string) => `${owner} will see this and get back to you.`,
    reasons: { price: 'Price is wrong', 'not-finished': 'Not finished', 'not-happy': 'Not happy with it', 'not-there': 'I wasn’t there' } satisfies Record<IssueReason, string>,
    reasonsLabel: 'What went wrong',
    noteLabel: 'Tell them more (optional)',
    placeholder: 'What happened?',
    needReason: 'Pick what went wrong first.',
    note: (business: string) => `The job stays open until you and ${business} sort it out.`,
    send: (owner: string) => `Send to ${owner}`,
  },
  sent: {
    title: (owner: string) => `Sent to ${owner}`,
    line: 'They’ll get back to you on WhatsApp. The job stays open until it’s sorted out.',
  },
  past: {
    title: (name: string) => (name ? `Hi ${name}` : 'Hi'),
    line: 'This visit has passed. Nothing to change here.',
    again: 'Book again',
  },
  back: 'Back',
} as const;
