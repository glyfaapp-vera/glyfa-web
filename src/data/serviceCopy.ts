// service catalogue copy (M-10), from the Figma designs

export const servicesHeroCopy = {
  title: 'Your services, your prices',
  description: 'Set them once. Customers book them.',
} as const;

export const serviceCopy = {
  list: {
    title: 'Services and prices',
    description: 'Customers see these when they book. You choose which ones need a deposit.',
    empty: 'No services yet. Add your first so customers can book you.',
    add: 'Add a service',
    loadFailed: 'We could not load your services.',
    retry: 'Try again',
    devFill: "Dev only: fill with the design's 4 services",
  },
  basics: {
    title: 'Add a service',
    description: 'Step 1 of 4. Name, time and price.',
    name: 'Name',
    namePlaceholder: 'e.g. Braids',
    nameError: 'Add a name to save.',
    price: 'Price',
    duration: 'How long does it take?',
    minutes: (minutes: number) => `${minutes} min`,
    missingTitle: 'Not saved yet',
    missingBody: 'A service needs a name, a time and a price.',
    next: 'Next',
    cancel: 'Cancel',
  },
  deposit: {
    title: 'Deposit',
    description: 'Step 2 of 4. Does a customer pay to book?',
    modes: { required: 'Required', optional: 'Optional', none: 'No deposit' },
    kinds: { percent: 'Percentage', fixed: 'Fixed amount' },
    amount: 'Deposit',
    requiredHelp:
      'The customer must pay this to book. Your time is held for 10 minutes while they pay. The money goes straight to your bank account.',
    optionalHelp: 'The customer is offered a deposit and can pay now or at the visit. The money goes straight to your bank account.',
    amountHint: 'Set how much the deposit is, or choose No deposit.',
    noneTitle: 'No payment step',
    noneBody: 'Customers book without paying anything online.',
    next: 'Next',
    cancel: 'Cancel',
  },
  costs: {
    title: 'What it costs you',
    description: 'Step 3 of 4. Only you see this.',
    materials: 'Materials',
    commission: 'Staff commission',
    buffer: 'Buffer time after the service',
    bufferOption: (minutes: number) => (minutes === 0 ? 'None' : `${minutes} min`),
    keepTitle: (amount: string) => `You keep ${amount}`,
    keepBody: (margin: number) => `Margin ${margin}% after materials and commission.`,
    next: 'Review service',
    cancel: 'Cancel',
  },
  review: {
    title: 'Review service',
    description: 'Step 4 of 4. Check before you save.',
    customerLine: (minutes: number, price: string, deposit: string) => `${minutes} min · ${price} · ${deposit}`,
    buffer: 'Buffer',
    bufferLine: (minutes: number) => (minutes === 0 ? 'No gap after each booking' : `${minutes} min after each booking`),
    onlyYou: 'Only you see',
    onlyYouLine: (materials: string, commission: number, kept: string) =>
      `Materials ${materials} · Commission ${commission}% · You keep ${kept}`,
    save: 'Save service',
    keepEditing: 'Keep editing',
  },
  added: {
    title: 'Service added',
    description: (name: string) => `Customers see ${name} when they book.`,
    savedBy: 'Saved by you',
    savedLine: (actor: string, role: string, when: string) => `${actor} (${role}) · ${when}`,
    back: 'Back to services',
    another: 'Add another service',
  },
  edit: {
    subtitle: (minutes: number, price: string) => `${minutes} min · ${price} today`,
    keepTitle: (price: string) => `Booked customers keep ${price}`,
    keepBody: 'Only bookings made from now use the new price.',
    save: 'Save changes',
    cancel: 'Cancel',
  },
  updated: {
    priceTitle: 'Price updated',
    timeTitle: 'Service updated',
    priceDescription: (price: string) => `New bookings use ${price}.`,
    timeDescription: (minutes: number) => `New bookings take ${minutes} min.`,
    keptTitle: 'Existing bookings unchanged',
    keptBody: (count: number, price: string) =>
      count === 0
        ? 'No upcoming bookings were affected.'
        : `${count} upcoming ${count === 1 ? 'booking keeps' : 'bookings keep'} ${price}, their time and deposit.`,
    back: 'Back to services',
  },
  overlap: {
    title: (count: number) => `This overlaps ${count} ${count === 1 ? 'booking' : 'bookings'}`,
    description: 'A longer time runs into bookings already made.',
    row: (when: string, customer: string) => `${when} · ${customer}`,
    rowDetail: (ends: string, next: string) => `Would end at ${ends}. Next booking is at ${next}.`,
    keepTitle: (minutes: number) => `Those bookings keep ${minutes} min`,
    keepBody: 'Nothing changes for them unless you choose.',
    keep: 'Keep them as booked',
    review: 'Review each booking',
    cancel: 'Cancel the change',
  },
} as const;
