export const navCopy = {
  home: 'Home',
  whoOwes: 'Who owes',
  stock: 'Stock',
  calendar: 'Calendar',
  more: 'More',
  record: 'Record',
  label: 'Main',
  notifications: 'Notifications',
  signOut: 'Sign out',
  collapse: 'Collapse',
  expand: 'Expand menu',
  businessLogo: (name: string) => `${name} logo`,
} as const;

export const homeCopy = {
  setup: {
    title: 'Finish setting up',
    progress: (done: number, total: number) => `${done} of ${total} done`,
    toDo: 'To do',
    done: 'Done',
    rows: {
      profile: { title: 'Business profile', description: (done: number, total: number) => `${done} of ${total} details done` },
      services: { title: 'Services and prices', description: 'Add your first service', doneDescription: (count: number) => `${count} ${count === 1 ? 'service' : 'services'}` },
      payout: { title: 'Payout account', description: 'Needed before deposits', doneDescription: 'Added' },
    },
    continue: 'Continue setup',
    shareLink: 'Share booking link',
  },
  daily: {
    todayLine: (date: string, count: number) =>
      `${date} · ${count === 0 ? 'No bookings today' : `${count} ${count === 1 ? 'booking' : 'bookings'} today`}`,
    quickActions: { logJob: 'Log a job', addBooking: 'Add booking', shareLink: 'Share link' },
    today: 'Today',
    noBookings: 'No bookings today.',
    thisMonth: 'This month',
    jobsDone: 'Jobs done',
    repeatCustomers: 'Repeat customers',
    onLastMonth: 'On last month',
    trend: { up: 'Up', down: 'Down', same: 'Same' },
  },
  status: { confirmed: 'Confirmed', pending: 'Pending', cancelled: 'Cancelled' },
  gate: {
    title: 'Add a service first',
    description: 'Customers need something to book. Add at least one service, then share your link.',
    addService: 'Add a service',
    notNow: 'Not now',
  },

  more: {
    title: 'Your business',
    rows: {
      profile: { title: 'Business profile', description: 'Name, trade, area, hours, logo' },
      services: { title: 'Services and prices', description: 'Set the price, time and deposit for each' },
      team: { title: 'Team', description: 'Staff and what they see. Each sees only their own bookings' },
      bookingLink: { title: 'Booking link', description: 'Share one link so customers book themselves' },
      messages: { title: 'Booking messages', description: 'Confirmations and reminders customers get' },
      customers: { title: 'Customers and contacts', description: 'Bring your list from another app. Export your own marketing list' },
      me: { title: 'My profile', description: 'Your services, hours and bookings' },
      // TODO(design): temporary, remove once M-34 gives hours and time off their own place
      hours: { title: 'Hours and days off', description: 'When customers can book, with breaks and leave' },
      blockTime: { title: 'Block time', description: 'Close off part of a day so customers can’t book it' },
      // DESIGN-PENDING: not in the More design yet
      activity: { title: 'Activity', description: 'Who changed what, and anything that was refused' },
      backupOwner: { title: 'Backup owner', description: 'Someone you trust, if you ever lose access' },
      takeOver: { title: 'Take over the business', description: 'If the owner can’t be reached' },
      myActivity: { title: 'My activity', description: 'What you changed, and anything that was refused' },
      payout: { title: 'Payout account', description: 'Your earnings go to this bank account' },
      security: { title: 'Sign in and security', description: 'Face ID and extra checks' },
    },
    // TODO(design): move to an account menu once there is one
    signOut: 'Sign out',
    devOnly: 'Dev only',
    devRole: 'View as',
    devSetup: 'Setup finished',
    devMoved: 'Sign in on another phone',
  },
  ready: {
    title: 'Account ready',
    subtitle: (business: string) => `${business} is created`,
    nextTitle: 'Next step',
    nextBody: 'Finish the rest from Home, in your own time.',
    goHome: 'Go to Home',
  },
  // DESIGN-PENDING: unbuilt screens
  comingSoon: {
    description: 'This part of glyfa is on its way.',
    back: 'Back to Home',
  },
  loadFailed: 'We could not load your home screen.',
  retry: 'Try again',
} as const;
