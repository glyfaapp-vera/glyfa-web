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
    earnsBody: (name: string, percent: number, keep: string, service: string) =>
      `${name} gets ${percent}% commission. You keep ${keep} on every ${service}.`,
    // commission is set on each service, so it can differ
    earnsMixed: (name: string, percent: number, keep: string, service: string) =>
      `${name} gets ${percent}% on ${service}, so you keep ${keep}. Each service sets its own commission.`,
    earnsNone: (name: string) => `Turn on a service to see what ${name} earns from it.`,
    noServices: 'No services yet. Add them in Services and prices first.',
    save: (name: string) => `Save ${name}’s services`,
    saveFailed: 'The services were not saved',
    loadFailed: 'We could not load these services.',
    retry: 'Try again',
  },
  staffServicesSaved: {
    title: (name: string) => `${name}’s services saved`,
    description: (name: string, services: string[]) =>
      services.length ? `Customers now see ${name} for ${andList(services)}.` : `Customers won’t see ${name} for any service until you turn one on.`,
    keptTitle: 'Bookings already made stay the same',
    keptBody: 'Only new bookings follow this change.',
    backToTeam: 'Back to team',
  },
  add: {
    title: 'Add a staff member',
    description: 'They get an invite by SMS and see only their own bookings.',
    nameLabel: 'Name',
    phoneLabel: 'Mobile number',
    phoneHelper: 'We send the invite to this number.',
    roleTitle: 'Role',
    roleDescription: 'One role per business',
    rolePill: 'Staff',
    errors: {
      phoneIncomplete: 'Enter the full 11-digit mobile number',
      phoneInvalid: 'Check the number. It should start with 070, 080, 081, 090 or 091.',
      phoneTaken: 'This number is already on your team.',
    },
    submit: 'Send invite',
    cancel: 'Cancel',
  },
  invited: {
    title: (name: string) => `Invite sent to ${name}`,
    description: 'She will see only her own bookings. You can change what staff see at any time.',
    descriptionNeutral: 'They will see only their own bookings. You can change what staff see at any time.',
    roleTitle: 'Role: Staff',
    roleBody: (name: string) => `${name} has one role in this business.`,
    review: 'Review what staff can see',
    back: 'Back to team',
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
    noticeBody: 'This is her view. Nothing here can be changed.',
  },
} as const;

export const staffCopy = {
  signedInAs: (name: string) => `Signed in as ${name}, staff`,
  greeting: (name: string) => `Hi ${name}`,
  subtitle: 'Your bookings',
  previewSubtitle: 'Her bookings',
  askOwner: 'Ask the owner to change a booking',
  notAvailable: 'Not available to staff',
  lockedRows: [
    { title: 'Business record and income', description: 'Owner only' },
    { title: 'Customer list and history', description: 'Owner only' },
  ],
  noBookings: 'No upcoming bookings.',
  booking: {
    back: 'My bookings',
    title: (service: string, customer: string) => `${service} for ${customer}`,
    customer: 'Customer',
    service: 'Service',
    phone: 'Phone number',
    hiddenByOwner: 'Hidden by the owner',
    hiddenPill: 'Hidden',
    shownPill: 'Shown',
    numbersOnTitle: 'Numbers are on',
    numbersOnBody: 'You see a number on your own bookings only.',
    arrived: 'Arrived',
    done: 'Done',
    noShow: 'No-show',
    marked: { arrived: 'Marked as arrived', done: 'Marked as done', 'no-show': 'Marked as no-show' },
    loadFailed: 'We could not load this booking.',
  },
  profile: {
    back: 'Home',
    title: 'Your profile',
    subtitle: (name: string, business: string) => `${name} · ${business}`,
    role: 'Role',
    roleValue: { staff: 'Staff · One role in this business', owner: 'Owner · One role in this business' },
    mobile: 'Mobile number',
    business: 'Business',
    setByOwnerTitle: 'Set by the owner',
    setByOwnerBody: 'Only the owner can change your role.',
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
  refused: {
    title: "You can't open this booking",
    description: 'It belongs to another team member. Ask the owner if it needs a change.',
    calloutTitle: 'Access refused',
    calloutBody: 'Staff can only open their own bookings.',
    back: 'Back to my bookings',
  },
} as const;
