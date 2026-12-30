/** "Braids", "Braids and Weave", "Braids, Weave and Wash and style" */
export function andList(items: readonly string[]): string {
  if (items.length <= 1) return items.join('');
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}

export const teamHeroCopy = {
  owner: { title: 'Your team, your rules', description: 'Staff see only what you allow.' },
  staff: { title: 'Your own bookings', description: 'Staff see only what the owner allows.' },
} as const;

export const teamCopy = {
  // M-11.1: inside the app now, each row says what that person does
  list: {
    back: 'More',
    title: 'Team',
    description: (staff: number, plan: { name: string; staffLimit: number } | null) =>
      `${plan ? `${staff} staff of ${plan.staffLimit} on the ${plan.name} plan.` : `${staff} staff.`} Tap someone to set what they do.`,
    you: (name: string) => `${name} (you)`,
    owner: 'Owner',
    staff: 'Staff',
    line: (role: string, services: string[] | null) =>
      services === null ? role : `${role} · ${services.length ? services.join(', ') : 'No services yet'}`,
    add: 'Add a staff member',
    commission: 'Commission',
    hours: 'Team hours',
    loadFailed: 'We could not load your team.',
    retry: 'Try again',
  },
  // M-11.2 and M-11.4. the design says "her" and "she earns"; staff can be anyone, so it's by name
  staffServices: {
    back: 'Team',
    description: (title: string | undefined, name: string) =>
      `${title ?? 'Staff'}. Customers only see ${name} for the services you tick.`,
    line: (price: string, minutes: number, earns: string | null) => [price, `${minutes} min`, earns && `earns ${earns}`].filter(Boolean).join(' · '),
    toggle: (name: string, service: string) => `${name} does ${service}`,
    earnsTitle: 'What each service earns',
    earnsBody: (name: string, earns: string, keep: string, service: string) => `${name} earns ${earns} on ${service}. You keep ${keep} before materials.`,
    setRate: (name: string) => `Change ${name}’s rate`,
    earnsNone: (name: string) => `Turn on a service to see what ${name} earns from it.`,
    noServices: 'No services yet. Add them in Services and prices first.',
    save: (name: string) => `Save ${name}’s services`,
    saveFailed: 'The services were not saved',
    loadFailed: 'We could not load these services.',
    retry: 'Try again',
  },
  staffServicesSaved: {
    preview: 'Preview as a customer',
    title: (name: string) => `${name}’s services saved`,
    description: (name: string, services: string[]) =>
      services.length ? `Customers now see ${name} for ${andList(services)}.` : `Customers won’t see ${name} for any service until you turn one on.`,
    keptTitle: 'Bookings already made stay the same',
    keptBody: 'Only new bookings follow this change.',
    backToTeam: 'Back to team',
  },
  permissions: {
    title: 'Who can see what',
    description: 'Staff see only what is set here.',
    rows: {
      own: { title: 'Their own bookings', description: 'Staff see and update these' },
      others: { title: 'Other staff bookings', description: 'Refused, even by direct link' },
      record: { title: 'Business record and income', description: 'No history, records or totals' },
      customers: { title: 'Customer list and history', description: 'Never shown to staff' },
      phones: { title: 'Customer phone numbers', description: 'Staff see numbers on their own bookings only' },
    },
    staffPill: 'Staff',
    ownerOnlyPill: 'Owner only',
    seeWhat: (name: string) => `See what ${name} sees`,
    changes: 'Permission changes',
    confirm: {
      title: 'Show phone numbers to staff?',
      description:
        "Staff see a customer's number on their own bookings only. Numbers stay hidden in messages and exports for everyone else.",
      recorded: 'The change is recorded with your name and the time.',
      turnOn: 'Turn on',
      cancel: 'Cancel',
    },
    saveFailed: { title: 'The setting was not changed' },
    shownToast: { title: 'Staff can now see customer numbers', description: 'Only on their own bookings.' },
    hiddenToast: { title: 'Customer numbers hidden from staff' },
  },
  changes: {
    title: 'Permission changes',
    description: 'Every change records who made it and when.',
    empty: 'No changes yet.',
    footnote: 'Only the owner can change what staff see.',
  },
  preview: {
    back: 'Back to owner view',
    noticeTitle: (name: string) => `Previewing as ${name}`,
    noticeBody: 'This is their view. Nothing here can be changed.',
  },
} as const;

export const staffCopy = {
  greeting: (name: string) => `Hi ${name}`,
  previewSubtitle: 'Their bookings',
  // M-36.7
  profile: {
    back: 'More',
    at: (title: string, business: string) => `${title} at ${business}`,
    staff: 'Staff',
    services: 'My services',
    noServices: 'None yet',
    hours: 'My hours',
    setBy: (owner: string) => `Set by ${owner}`,
    bookings: 'My bookings',
    today: (count: number) => (count === 0 ? 'None today' : `${count} today`),
    lockedTitle: 'Commission and margins',
    lockedBody: (owner: string) => `Owner only. Ask ${owner} about your pay.`,
    loadFailed: 'We could not load your profile.',
    retry: 'Try again',
  },
  locked: {
    title: 'Not available to staff',
    description: 'Business record, income and customer history are for the owner only. Direct links are refused too.',
    back: 'Back to my bookings',
  },
  notFound: {
    title: "We can't find this booking",
    description: 'It may have been cancelled, or the link is not right.',
    back: 'Back to my bookings',
    backOwner: 'Back to Home',
  },
} as const;

// M-31: the Team page and adding someone. the designs say "he"/"his"; staff can be anyone, so "they"
export const rosterCopy = {
  back: 'More',
  title: 'Team',
  /** desktop: "3 people · 2 waiting to join" */
  summary: (people: number, waiting: number) => [`${people} ${people === 1 ? 'person' : 'people'}`, waiting ? `${waiting} waiting to join` : null].filter(Boolean).join(' · '),
  add: 'Add staff',
  waiting: (count: number) => `Waiting to join · ${count}`,
  expiredOnly: (count: number) => `Invite expired · ${count}`,
  inTeam: (count: number) => `In your team · ${count}`,
  you: (name: string) => `${name} (you)`,
  owner: 'Owner',
  staff: 'Staff',
  /** "Stylist · 3 services" */
  services: (count: number) => `${count} ${count === 1 ? 'service' : 'services'}`,
  allServices: 'All services',
  noServices: 'No services yet',
  /** "Barber · 2 days ago" */
  sent: (when: string) => when,
  sentDesktop: (when: string) => `sent ${when}`,
  expired: (when: string) => `Link expired ${when}`,
  expiredDesktop: (when: string) => `expired ${when}`,
  invited: 'Invited',
  expiredPill: 'Expired',
  isNew: 'New',
  resend: 'Resend',
  options: (name: string) => `Options for ${name}`,
  open: (name: string) => `Open ${name}`,
  columns: { person: 'Person', services: 'Services', days: 'Working days', commission: 'Commission' },
  note: 'Staff sign in with their own phone number and only see their own bookings.',
  noteDesktop: 'Staff sign in with their own phone number and only see their own bookings. Invites last 7 days.',
  noteExpired: 'Invites last 7 days. Resending sends a new link and the old one stops working.',
  settings: 'Team settings',
  commission: 'Commission',
  /** "Default 15% · set per person or service" */
  commissionLine: (percent: number | null) => (percent === null ? 'Set per person or service' : `Default ${percent}% · set per person or service`),
  whoSees: 'Who can see what',
  whoSeesLine: 'What staff can open and change',

  loadFailed: 'We could not load your team.',
  retry: 'Try again',
  joined: (name: string) => `${name} joined your team. They can see their bookings now.`,
  view: 'View',
  menu: {
    /** "Invited 2 days ago · link works 5 more days" */
    line: (when: string, left: number | null) => [`Invited ${when}`, left === null ? null : left === 0 ? 'link stops working today' : `link works ${left} more ${left === 1 ? 'day' : 'days'}`].filter(Boolean).join(' · '),
    resend: 'Resend invite',
    resendLine: 'Send the same link again',
    copy: 'Copy invite link',
    copyLine: 'Share it any way you like',
    edit: 'Edit details',
    editLine: 'Name, phone, services and days',
    cancel: 'Cancel invite',
    cancelLine: 'The link stops working',
  },
  said: {
    resent: (name: string) => ({ title: `Invite sent to ${name} again`, description: 'The link works for another 7 days.' }),
    copied: { title: 'Invite link copied', description: 'Paste it in a chat with them.' },
    noLink: { title: 'No link to copy yet', description: 'Resend the invite to get a fresh link.' },
    cancelled: (name: string) => ({ title: `${name}'s invite cancelled`, description: 'The link no longer works.' }),
    failed: 'That didn’t work',
  },
} as const;

export const addStaffCopy = {
  back: 'Team',
  drawerTitle: 'Add staff',
  close: 'Close',
  stepOf: (step: number) => `Step ${step} of 3`,
  steps: ['Details', 'Services and hours', 'Invite'] as const,
  cancel: 'Cancel',
  backStep: 'Back',
  continue: 'Continue',
  details: {
    title: 'Add someone to your team',
    line: 'They get an invite to sign in with their own phone.',
    name: 'Full name',
    phone: 'Phone number',
    country: 'NG  +234',
    title2: 'What they do (optional)',
    titlePlaceholder: 'e.g. Barber',
    can: (name: string) => `As staff, ${name} can`,
    canDo: ['See and run their own bookings', 'Mark visits done and log jobs'],
    cannot: 'See money, prices or other staff',
    errors: {
      name: 'Add their name.',
      phoneShort: 'That number looks too short.',
      phoneInvalid: 'Enter a Nigerian mobile number.',
      taken: (name: string) => `This number is already in your team as ${name}. Each person can only be added once.`,
    },
    view: (name: string) => `View ${name}`,
    fixPhone: 'Fix the phone number to continue',
  },
  setup: {
    title: (name: string) => `What does ${name} do?`,
    line: 'Customers can only book them for these.',
    lineDesktop: (name: string) => `Customers can only book ${name} for the services you pick.`,
    services: 'Services',
    selected: (count: number) => `${count} selected`,
    noServices: 'Add a service first, then you can pick what they do.',
    days: 'Working days',
    noDays: 'No days',
    hours: 'Hours',
    /** "9:00 am to 6:00 pm" */
    hoursLine: (start: string, end: string) => `${start} to ${end}`,
    commission: 'Commission',
    commissionDefault: (percent: number) => `Your default · ${percent}%`,
    commissionOwn: (percent: number) => `${percent}%`,
    commissionNone: 'No commission',
    hoursSheet: 'Their hours',
    starts: 'Starts',
    ends: 'Ends',
    endsBeforeStart: 'End after it starts.',
    commissionSheet: 'Their commission',
    commissionLabel: 'Percent of each service',
    useDefault: (percent: number) => `Use your default (${percent}%)`,
    done: 'Done',
    pickService: 'Pick at least one service',
    pickDay: 'Pick at least one day',
  },
  invite: {
    title: (name: string) => `Send ${name}’s invite`,
    line: 'They sign in with this link. It works for 7 days.',
    lineDesktop: (name: string) => `${name} signs in with this link. It works for 7 days.`,
    preview: 'Message preview',
    /** what goes in WhatsApp or SMS */
    message: (first: string, owner: string, business: string, link: string) =>
      `Hi ${first}, ${owner} added you to ${business} on glyfa. Open this link to sign in and see your bookings: ${link}`,
    copy: 'Copy',
    copied: 'Link copied',
    next: 'What happens next',
    steps: (first: string, phone: string) => [
      { title: `${first} opens the link`, line: 'On WhatsApp or SMS' },
      { title: `Signs in with ${phone}`, line: 'A code, no password' },
      { title: 'Shows up in your team', line: 'You get an alert' },
    ],
    sms: 'SMS',
    smsDesktop: 'Send by SMS',
    whatsApp: 'Send on WhatsApp',
    sending: 'Getting their link…',
    failed: 'We couldn’t create the invite',
  },
  sent: {
    title: (name: string) => `Invite sent to ${name}`,
    line: 'We’ll let you know when they sign in. Until then they show as Invited in your team.',
    note: 'The link works for 7 days. You can resend it anytime from Team.',
    another: 'Add another',
    done: 'Done',
  },
} as const;
