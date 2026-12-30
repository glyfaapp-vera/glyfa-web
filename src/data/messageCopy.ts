// M-40 booking messages and X-05 contact choices. the designs say "she"; customers can be anyone,
// so "they". the sample preview stays Ada with Chioma

import type { DeliveryStatus, MessageKind } from '@/services/messageTypes';

/** glyfa's own wording for each message, with the business's name in it */
export function defaultWording(kind: MessageKind, business: string): { whatsapp: string; sms: string } {
  switch (kind) {
    case 'confirmed':
      return {
        whatsapp: `Hi {Name}, you’re booked for {Service} with {Staff} at ${business}, {Time}. Need to change it? {Change or cancel link}`,
        sms: `${business}: {Name}, you’re booked for {Service}, {Time}. Change: {Change or cancel link}`,
      };
    case 'day-before':
      return {
        whatsapp: `Hi {Name}, see you tomorrow at {Time} for {Service} with {Staff} at ${business}. Need to change it? {Change or cancel link}`,
        sms: `${business}: see you tomorrow at {Time}, {Name}. Change: {Change or cancel link}`,
      };
    case 'two-hours':
      return {
        whatsapp: `See you at {Time}, {Name}. Directions and your booking: {Change or cancel link}`,
        sms: `${business}: see you at {Time}. Directions: {Change or cancel link}`,
      };
    case 'changed':
      return {
        whatsapp: `Hi {Name}, your {Service} with {Staff} at ${business} has changed. See the details: {Change or cancel link}`,
        sms: `${business}: your booking changed. Details: {Change or cancel link}`,
      };
    case 'thank-you':
      return {
        whatsapp: `Thanks for coming in, {Name}. Book your next {Service} with {Staff} at ${business}: {Book again link}`,
        sms: `${business}: thanks, {Name}. Book again: {Book again link}`,
      };
    case 'miss-you':
      return {
        whatsapp: `Hi {Name}, it’s been a while. Book your next {Service} with {Staff} at ${business}: {Book again link}`,
        sms: `${business}: we miss you, {Name}. Book again: {Book again link}`,
      };
  }
}

export const messageCopy = {
  back: 'More',
  title: 'Booking messages',
  line: 'Sent to customers on WhatsApp, or by SMS if WhatsApp fails.',
  loadFailed: 'We could not load your booking messages.',
  retry: 'Try again',
  failed: 'That didn’t work',
  allowance: {
    thisMonth: 'This month',
    left: (left: number, limit: number) => `${left} of ${limit} messages left`,
    resets: (day: string) => `Resets ${day}`,
  },
  low: {
    title: 'What happens when you run out',
    always: 'Confirmations and changes always send.',
    pause: (day: string) => `Reminders and thank-you messages pause until ${day}.`,
    options: 'See message options',
  },
  kinds: {
    confirmed: { title: 'Booking confirmed', line: 'Right after they book', editTitle: 'Booking confirmed' },
    'day-before': { title: 'Reminder: day before', line: '6:00 pm the evening before', editTitle: 'Day-before reminder' },
    'two-hours': { title: 'Reminder: 2 hours before', line: 'Short, with directions', editTitle: '2-hour reminder' },
    changed: { title: 'Visit moved or cancelled', line: 'Whenever it changes', editTitle: 'Visit moved or cancelled' },
    'thank-you': { title: 'Thank you and rebook', line: 'After a visit is done', editTitle: 'Thank you and rebook' },
    'miss-you': { title: 'We miss you', line: 'When someone hasn’t visited in 8 weeks', editTitle: 'We miss you' },
  } satisfies Record<MessageKind, { title: string; line: string; editTitle: string }>,
  always: 'Always',
  edit: (title: string) => `Edit ${title.toLowerCase()}`,
  turnedOn: (title: string) => `${title} turned on.`,
  turnedOff: (title: string) => `${title} turned off.`,
  editor: {
    whatsapp: 'WhatsApp',
    sms: 'SMS fallback',
    channel: 'Channel',
    preview: (name: string) => `Preview · what ${name} sees`,
    /** when the preview's message arrives */
    previewTime: { confirmed: '2:14 pm', 'day-before': '6:00 pm', 'two-hours': '8:00 am', changed: '9:30 am', 'thank-you': '1:30 pm', 'miss-you': '11:00 am' } satisfies Record<MessageKind, string>,
    message: 'Message',
    count: (length: number, max: number) => `${length} / ${max}`,
    tooLong: (max: number) => `Keep it to ${max} characters.`,
    empty: 'A message can’t be empty.',
    add: (token: string) => `+ ${token}`,
    addLabel: (token: string) => `Add ${token}`,
    reset: 'Reset to glyfa’s wording',
    resetDone: 'Back to glyfa’s wording.',
    save: 'Save',
    saved: 'Message saved.',
    /** M-40.2, on the WhatsApp tab */
    metaNote: 'On WhatsApp, Meta has to approve the wording first. You can fill in the details, but changes to the wording only go out by SMS until it’s approved.',
    /** M-40.2b and M-40.2c (30 Dec), for the messages with the Book again link */
    rebookNote: 'Book again link opens Book again (C-14.1) with their last visit filled in. On WhatsApp, Meta has to approve the wording first, so wording changes go out by SMS until it’s approved.',
  },
  sent: {
    back: (name: string) => `${name}’s visit`,
    title: (name: string) => `Messages to ${name}`,
    /** "Tue 17 Nov · Braids with Chioma" */
    line: (day: string, service: string, staff: string) => `${day} · ${service} with ${staff}`,
    meta: (when: string, channel: 'whatsapp' | 'sms') => `${when} · ${channel === 'sms' ? 'SMS' : 'WhatsApp'}`,
    status: { sent: 'Sent', delivered: 'Delivered', read: 'Read', failed: 'Not delivered' } satisfies Record<DeliveryStatus, string>,
    fellBack: (kind: string, name: string) => `${kind} didn’t reach ${name} on WhatsApp`,
    fellBackLine: (time: string) => `We sent it by SMS instead. It was delivered at ${time}.`,
    shortKind: { confirmed: 'Confirmation', 'day-before': 'Day-before reminder', 'two-hours': '2-hour reminder', changed: 'Change message', 'thank-you': 'Thank-you message', 'miss-you': 'We miss you message' } satisfies Record<MessageKind, string>,
    none: 'Nothing has been sent about this visit yet.',
    noneToCustomer: (name: string) => `Nothing has been sent to ${name} yet.`,
    loadFailed: 'We could not load the messages.',
    link: (name: string) => `Messages to ${name}`,
  },
  prefs: {
    label: (name: string) => `How ${name} wants to hear from you`,
    setBy: (name: string) => `Set by ${name}`,
    whatsapp: 'WhatsApp first',
    sms: 'SMS only',
    remindersOn: 'Reminders on',
    remindersOff: 'No reminders',
    offersOn: 'Offers on',
    offersOff: 'No offers',
    lastMessage: 'Last message',
    /** "Reminder · read" */
    lastValue: (kind: string, status: string) => `${kind} · ${status.toLowerCase()}`,
    offers: 'Offers',
    offersTurnedOff: (day: string) => `Turned off on ${day}`,
    offersAllowed: 'Allowed',
    note: (name: string, offers: boolean) => `${name} chose these themselves, so you can’t change them.${offers ? '' : ' They won’t appear in offer messages.'}`,
    /** M-40.3's line under the log */
    summary: (name: string, channel: 'whatsapp' | 'sms', reminders: boolean, offers: boolean) =>
      `${name} chose ${channel === 'whatsapp' ? 'WhatsApp with SMS as backup' : 'SMS only'}. They get ${reminders ? 'reminders' : 'no reminders'} ${offers ? 'and offers' : 'but no offers'}.`,
    lastKind: { confirmed: 'Confirmation', 'day-before': 'Reminder', 'two-hours': 'Reminder', changed: 'Change', 'thank-you': 'Thank you', 'miss-you': 'We miss you' } satisfies Record<MessageKind, string>,
  },
  reach: {
    title: 'How should we reach you?',
    line: (business: string) => `For your bookings at ${business}.`,
    whatsapp: 'WhatsApp',
    whatsappLine: 'SMS if it fails',
    sms: 'SMS only',
    smsLine: 'Standard texts',
    channel: 'How to reach you',
    changes: 'Booking changes',
    changesLine: 'If your visit moves or is cancelled',
    reminders: 'Reminders',
    remindersLine: 'Day before and 2 hours before',
    offers: 'Offers and news',
    offersLine: 'Discounts and new services',
    note: (business: string) => `Only ${business} can message you, and only about what you allow.`,
    save: 'Save my choices',
    saved: 'Your choices are saved.',
  },
} as const;
