// the customer's booking flow (C-01 to C-07). the designs say "salon" in places; glyfa is for
// any business, so those lines are neutral here

export const customerBookingCopy = {
  back: 'Back',
  verified: 'Verified business',
  bookingsBy: 'Bookings by glyfa',
  /** "Tailor · Lekki, Lagos · open today 9am to 6pm" */
  openToday: (opens: string, closes: string) => `open today ${opens} to ${closes}`,
  closedToday: 'closed today',
  steps: ['Service', 'Who', 'Time', 'Your details'] as const,
  /** "Step 1 of 4 · Service" */
  stepOf: (index: number, label: string) => `Step ${index} of 4 · ${label}`,
  loadFailed: 'We couldn’t load this booking page.',
  retry: 'Try again',
  continue: 'Continue',

  services: {
    title: 'What would you like?',
    desktopLine: 'Pick a service. You choose who and when next.',
    all: 'All',
    none: 'No services to book yet.',
    /** "180 min · ₦8,000" */
    meta: (minutes: number, price: string) => `${minutes} min · ${price}`,
    deposit: (amount: string) => `Deposit ${amount}`,
    noDeposit: 'No deposit',
    depositOptional: 'Deposit optional',
    details: (name: string) => `About ${name}`,
    included: 'What’s included',
    /** "150 min · ₦10,000 · no deposit" */
    sheetMeta: (minutes: number, price: string, deposit: string) => `${minutes} min · ${price} · ${deposit}`,
    choose: (name: string) => `Choose ${name}`,
    pickFirst: 'Pick a service to carry on.',
    bookedBefore: 'Booked here before? Book again',
  },

  who: {
    title: 'Who would you like?',
    anyone: 'Anyone available',
    fastest: 'Fastest',
    earliest: (when: string) => `Earliest: ${when}`,
    noneSoon: 'Nothing free soon',
    orPick: 'Or choose a person',
    nextFree: (when: string) => `Next free: ${when}`,
    owner: 'Owner',
    onlyThose: (service: string) => `Only people who do ${service} are shown.`,
    label: 'Who',
  },

  time: {
    title: 'When suits you?',
    desktopTitle: 'Who and when?',
    desktopLine: 'Times update as you pick a person.',
    lagos: 'Times shown in Lagos time',
    previous: 'Earlier days',
    next: 'Later days',
    full: 'Full',
    closed: 'Closed',
    morning: 'Morning',
    afternoon: 'Afternoon',
    fullTitle: (day: string) => `${day} is fully booked`,
    closedTitle: (day: string) => `${day} is closed`,
    closedBody: 'Pick another day.',
    fullBody: 'Pick another day, or take the next free time below.',
    nextFree: 'Next free time',
    pick: 'Pick',
    pickATime: 'Pick a time',
    taken: 'Taken',
    noTimes: 'Nothing free in the next few weeks.',
    /** "These are start times. Weave takes about 2½ hours, so the end time is worked out for you." */
    startTimes: (service: string, length: string) => `These are start times. ${service} takes about ${length}, so the end time is worked out for you.`,
  },

  summary: {
    title: 'Your booking',
    who: 'Who',
    when: 'When',
    total: 'Total',
    /** "Weave with Chioma" */
    withPerson: (service: string, person: string) => `${service} with ${person}`,
    withAnyone: (service: string) => `${service} with anyone available`,
    /** "Weave · ₦10,000" */
    servicePrice: (service: string, price: string) => `${service} · ${price}`,
    ends: (time: string) => `ends ${time}`,
    until: (time: string) => `Until about ${time}`,
    pickedForYou: 'Picked for you, they’re free then',
    payLater: 'Pay after your visit',
    payLaterLong: 'Pay after your visit',
    depositNow: (amount: string) => `${amount} deposit now, the rest after your visit`,
    depositOptional: (amount: string) => `Deposit of ${amount} optional`,
  },

  details: {
    title: 'Your details',
    line: 'No account needed. We text you a code to confirm.',
    name: 'Your name',
    phone: 'Phone number',
    country: 'NG  +234',
    email: 'Email (optional)',
    emailDesktop: 'Email (optional) · for your receipt',
    emailPlaceholder: 'you@example.com',
    emailHint: 'For your receipt when you pay a deposit.',
    note: 'Note for the business (optional)',
    notePlaceholder: 'e.g. anything they should know before you arrive',
    reminders: 'Remind me on WhatsApp',
    remindersLine: 'A day before and 2 hours before',
    remindersLineDesktop: 'A day before and 2 hours before. You can stop anytime.',
    privacy: (business: string) => `${business} only uses your number for this booking and the reminders you choose.`,
    errors: {
      name: 'Add your name so they know who’s coming.',
      phoneShort: 'That number looks too short.',
      phoneInvalid: 'Enter a Nigerian mobile number.',
      email: 'That email doesn’t look right.',
    },
  },

  review: {
    title: 'Check your booking',
    change: 'Change',
    changeWhat: (what: string) => `Change ${what}`,
    free: 'Free to change or cancel up to 24 hours before.',
    confirm: 'Confirm booking',
    startFailed: 'We couldn’t hold that time',
  },

  code: {
    title: 'Enter the code',
    /** "We sent 6 digits to 0806 221 7730 on WhatsApp." */
    sent: (phone: string, channel: 'whatsapp' | 'sms') => `We sent 6 digits to ${phone} ${channel === 'sms' ? 'by text' : 'on WhatsApp'}.`,
    label: 'Code',
    digit: (index: number) => `Digit ${index} of 6`,
    resendIn: (time: string) => `Resend in ${time}`,
    resend: 'Send again',
    bySms: 'Send by SMS instead',
    byWhatsApp: 'Send on WhatsApp instead',
    holding: (time: string) => `We’re holding ${time} for you`,
    /** "for the next 5 minutes" */
    forNext: (minutes: number) => (minutes <= 1 ? 'for the next minute' : `for the next ${minutes} minutes`),
    verify: 'Verify',
    wrong: (left: number | null) => (left === null ? 'That code isn’t right. Check it and try again.' : `That code isn’t right. ${left} ${left === 1 ? 'try' : 'tries'} left.`),
    tooMany: 'Too many tries. Start again to get a new code.',
    expiredTitle: 'Your time was let go',
    expiredBody: 'We hold a time for 15 minutes. Pick it again to get a new code.',
    startAgain: 'Pick a time again',
    resent: (channel: 'whatsapp' | 'sms') => (channel === 'sms' ? 'New code sent by text' : 'New code sent on WhatsApp'),
  },

  // C-14.0 and C-14.0b, from "Booked here before?" on the services step
  returning: {
    title: 'Booked here before?',
    line: 'Enter the number you booked with. We’ll text you a code, then show your last visit so you can book it again.',
    note: 'No password or account. Your phone number is how we know it’s you. The “Book again” link in your thank-you message brings you straight here too.',
    /** C-14.0 on desktop (30 Dec) */
    noteDesktop: 'No password or account. Your phone number is how we know it’s you.',
    /** "Last time at Ngozi’s" */
    lastTime: (business: string) => `Last time at ${business.replace(/[’']s\b.*$/, '’s')}`,
    lastVisit: 'Your last visit',
    lastVisitLine: 'Shows after the code',
    sendCode: 'Send code',
    newHere: 'New here?',
    startNew: 'Start a new booking',
    // TODO(design): C-14.0 has no state for a number that never booked here
    notFound: 'We couldn’t find a booking with that number. Check it, or start a new booking.',
    /** "Sent to 0806 221 7730" */
    sentTo: (phone: string) => `Sent to ${phone}`,
    expired: 'That code ran out. Send a new one.',
    sendFailed: 'We couldn’t send the code',
  },

  taken: {
    title: 'That time was just booked',
    /** "Someone took 10:30 am while you were checking. These are the closest times with Chioma on Tue 22:" */
    body: (time: string, person: string | null, day: string) =>
      `Someone took ${time} while you were checking. These are the closest times${person ? ` with ${person}` : ''} on ${day}:`,
    none: (time: string) => `Someone took ${time} while you were checking. Pick another time.`,
    seeAll: 'See all times',
    bookInstead: (time: string) => `Book ${time} instead`,
  },

  // C.8a / C.8b (C.3a / C.3b on desktop). the designs say "at the salon"; here it's "after your visit"
  deposit: {
    title: 'Pay the deposit',
    /** "₦2,000 holds your Braids booking. You pay the other ₦6,000 after your visit." */
    line: (amount: string, service: string, rest: string) => `${amount} holds your ${service} booking. You pay the other ${rest} after your visit.`,
    optionalLine: (amount: string, service: string) => `${amount} holds your ${service} booking, or you can pay everything after your visit.`,
    dueNow: 'Deposit due now',
    /** "Braids with Chioma · Tue 29 Dec, 10:00 am" */
    payWith: 'Pay with',
    methods: {
      card: { title: 'Card', line: 'Visa, Mastercard or Verve' },
      transfer: { title: 'Bank transfer', line: 'We give you an account number to pay into' },
      ussd: { title: 'USSD', line: 'Dial a code from your bank' },
    },
    safe: 'Paid safely through Paystack. Your receipt goes to your email and phone. The business’s cancellation rules apply.',
    barTitle: 'Deposit',
    /** "₦2,000 · rest after your visit" */
    barLine: (amount: string) => `${amount} · rest after your visit`,
    depositNow: 'Deposit now',
    /** "₦6,000 after your visit" */
    restLater: (rest: string) => `${rest} after your visit`,
    /** the summary card's service line: "180 min · ₦8,000 · ₦2,000 deposit" */
    serviceLine: (minutes: number, price: string, amount: string) => `${minutes} min · ${price} · ${amount} deposit`,
    email: 'Email for your receipt',
    emailPlaceholder: 'you@example.com',
    emailError: 'Enter an email so we can send your receipt.',
    pay: (amount: string) => `Pay ${amount}`,
    // TODO(design): C.8a has no way to skip an optional deposit
    skip: 'Book without a deposit',
    returning: 'Checking your payment',
    returningLine: 'This takes a few seconds.',
    failedTitle: 'Payment didn’t go through',
    /** "No money left your account. Your time is held for 10 more minutes." */
    failedBody: (minutes: number) => `No money left your account. Your time is held for ${minutes <= 1 ? '1 more minute' : `${minutes} more minutes`}.`,
    // the reason isn't sent back, so this doesn't say it was the card (C.8b: "Your bank declined the card")
    declined: 'Your payment was declined. Try again or pick another way to pay.',
    heldUntil: (time: string) => `Held until ${time}`,
    tryAgain: 'Try again',
    goneTitle: 'Your time was let go',
    goneBody: 'Nothing was taken. We hold a time for 15 minutes, so pick it again to carry on.',
    pending: 'Your payment is still processing. We’ll message you on WhatsApp once it’s confirmed.',
    reviewTitle: 'We’ve got your payment',
    review: (business: string) => `${business} needs to confirm the time with you. They’ll message you on WhatsApp. If it can’t go ahead, your deposit is returned.`,
    receivedTitle: 'Payment received',
    received: 'Your booking details are on your WhatsApp.',
  },

  booked: {
    title: (name: string) => `You’re booked, ${name}`,
    line: 'We sent the details to your WhatsApp.',
    lineDesktop: 'We sent the details to your WhatsApp. Show your booking code when you arrive.',
    date: 'Date',
    time: 'Time',
    service: 'Service',
    with: 'With',
    code: 'Booking code',
    paid: (amount: string) => `${amount} paid`,
    addToCalendar: 'Add to calendar',
    share: 'Share',
    shareText: (service: string, when: string, business: string) => `${service}, ${when} at ${business}`,
    copied: 'Booking details copied',
    changeTitle: 'Need to change or cancel?',
    reachYou: 'Choose how we reach you',
    changeBody: 'Free to change or cancel up to 24 hours before. Use the link in your WhatsApp message.',
    changeBodyDesktop: 'Need to change or cancel? It’s free up to 24 hours before. Use the link in your WhatsApp message.',
  },
} as const;
