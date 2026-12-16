import type { BlockReason } from '@/services/availabilityTypes';

export const BLOCK_REASONS: readonly BlockReason[] = ['training', 'personal', 'other'];

// M-15 customer side: no app or sign-in
export const bookingPageCopy = {
  pick: {
    title: 'Pick a time',
    /** "Braids with Chioma · 3 hours" */
    description: (service: string, staff: string, length: string) => `${service} with ${staff} · ${length}`,
    days: 'Days',
    /** "Tue 17 Nov · times that fit 3 hours" */
    timesFor: (day: string, length: string) => `${day} · times that fit ${length}`,
    noTimes: 'No times that fit on this day. Try another day.',
    times: 'Times',
    next: 'Continue',
    loadFailed: 'We could not load the times.',
    retry: 'Try again',
  },
  confirm: {
    title: 'Confirm your booking',
    description: 'Check the details, then pay the deposit.',
    descriptionFree: 'Check the details, then confirm.',
    descriptionOptional: 'Check the details. You can pay a deposit now or skip it.',
    serviceRow: (service: string, staff: string) => `${service} with ${staff}`,
    /** "3 hours · ₦8,000" */
    serviceLine: (length: string, price: string) => `${length} · ${price}`,
    /** "Tue 17 Nov, 2:00pm" */
    when: (day: string, time: string) => `${day}, ${time}`,
    ends: (time: string) => `Ends ${time}`,
    depositTitle: 'Deposit due now',
    deposit: (amount: string) => `${amount} · the rest is paid at the visit`,
    depositOptionalTitle: 'Deposit, if you like',
    depositOptional: (amount: string) => `${amount} now, or pay it all at the visit`,
    heldTitle: (minutes: number) => `Held for you for ${minutes} minutes`,
    /** "Nobody else can book 2pm with Chioma while you pay." */
    held: (time: string, staff: string) => `Nobody else can book ${time} with ${staff} while you pay.`,
    heldFree: (time: string, staff: string) => `Nobody else can book ${time} with ${staff} while you check.`,
    pay: (amount: string) => `Pay ${amount} deposit`,
    confirmFree: 'Confirm booking',
    skipDeposit: 'Book without a deposit',
    changeTime: 'Change time',
    payFailed: 'The payment did not go through. You have not been charged. Try again.',
    confirmFailed: 'Your booking was not confirmed. Try again.',
  },
  booked: {
    title: 'You’re booked',
    /** "Braids with Chioma, Tue 17 Nov at 2:00pm." */
    description: (service: string, staff: string, day: string, time: string) => `${service} with ${staff}, ${day} at ${time}.`,
    receipt: (code: string) => `Receipt ${code}`,
    receiptLine: (amount: string) => `${amount} deposit · sent on WhatsApp`,
    receiptLineFree: 'Sent on WhatsApp',
    paid: 'Paid',
    addToCalendar: 'Add to my calendar',
    done: 'Done',
  },
  taken: {
    title: 'That time was just taken',
    /** "Someone booked 2:00pm with Chioma a moment before you." */
    description: (time: string, staff: string) => `Someone booked ${time} with ${staff} a moment before you.`,
    notChargedTitle: 'You haven’t been charged',
    notCharged: 'Your hold ended and no money left your account.',
    nextFree: 'Next free times',
    /** "Chioma 2:30pm" */
    offer: (staff: string, time: string) => `${staff} ${time}`,
    noOffers: 'No other times on this day.',
    bookInstead: (time: string) => `Book ${time} instead`,
    otherDays: 'See other days',
  },
  paidOnce: {
    title: 'Already booked',
    description: 'We got your payment once. Tapping again didn’t charge you twice.',
    descriptionFree: 'We got your booking once. Tapping again didn’t book you twice.',
    booking: 'One booking',
    /** "Tue 17 Nov, 2:00pm with Chioma" */
    bookingLine: (day: string, time: string, staff: string) => `${day}, ${time} with ${staff}`,
    confirmed: 'Confirmed',
    payment: 'One payment',
    paymentLine: (amount: string) => `${amount} deposit`,
    paid: 'Paid',
    receipt: 'One receipt',
    receiptLine: (code: string) => `${code} · sent once`,
    sent: 'Sent',
    view: 'View booking',
  },
  notFound: {
    title: 'This booking link isn’t working',
    description: 'Ask the business to send you their link again.',
  },
  loadFailed: 'We could not load this booking page.',
  retry: 'Try again',
  /** .ics event title, "Braids with Chioma" */
  calendarEvent: (service: string, staff: string, business: string) => `${service} with ${staff} · ${business}`,
} as const;

// M-15 owner side, inside the app
export const blockTimeCopy = {
  back: 'Calendar',
  title: 'Block time',
  description: 'Customers can’t book over blocked time.',
  who: 'Who',
  day: 'Day',
  from: 'From',
  to: 'To',
  why: 'Why',
  reasons: { leave: 'Leave', sick: 'Sick', training: 'Training', personal: 'Personal', other: 'Other' } satisfies Record<BlockReason, string>,
  submit: 'Block this time',
  cancel: 'Cancel',
  overlapTitle: 'This overlaps a booking',
  /** "Wed 18 Nov, 5:00pm · Funke, Wash and style. Move the booking or pick another time." */
  overlap: (day: string, time: string, customer: string, service: string) =>
    `${day}, ${time} · ${customer}, ${service}. Move the booking or pick another time.`,
  notWorking: (name: string) => `${name} isn’t working on this day.`,
  outsideHours: (range: string) => `Keep it inside working hours, ${range}.`,
  saved: (name: string, day: string, range: string) => `Blocked ${range} on ${day} for ${name}`,
  saveFailed: 'We could not block this time. Nothing was saved. Try again.',
  loadFailed: 'We could not load the team.',
  retry: 'Try again',
} as const;

export const bookingActivityCopy = {
  back: 'Calendar',
  /** "Tola · Braids" */
  title: (customer: string, service: string) => `${customer} · ${service}`,
  /** "Tue 17 Nov, 2:00–5:00pm with Chioma" */
  description: (day: string, span: string, staff: string) => `${day}, ${span} with ${staff}`,
  heading: 'Activity',
  held: (customer: string) => `Time held for ${customer}`,
  heldLine: (time: string, minutes: number) => `${time} · for ${minutes} minutes`,
  heldPill: 'Held',
  paid: 'Deposit received',
  paidLine: (time: string, amount: string) => `${time} · ${amount}`,
  paidPill: 'Paid',
  repeat: 'Same payment sent again',
  repeatLine: (time: string) => `${time} · matched, not charged`,
  repeatPill: 'Ignored',
  confirmed: 'Booking confirmed',
  confirmedLine: (time: string, receipt: string) => `${time} · receipt ${receipt} sent once`,
  confirmedPill: 'Booked',
  none: 'Nothing logged for this booking yet.',
  onceTitle: 'One booking, one payment, one receipt',
  once: 'Retries are matched to the first request.',
  openInCalendar: 'Open in calendar',
  loadFailed: 'We could not load this booking.',
  notFound: 'This booking no longer exists.',
  retry: 'Try again',
} as const;
