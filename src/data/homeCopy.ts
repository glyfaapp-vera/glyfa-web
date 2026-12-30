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
      services: { title: 'Services and prices', description: 'Time, price and deposit' },
      team: { title: 'Team', description: 'Staff and what they see' },
      bookingLink: { title: 'Booking link', description: 'Share one link to book' },
      messages: { title: 'Booking messages', description: 'Reminders and what customers get' },
      customers: { title: 'Customers', description: 'Find people, see visits, add someone' },
      alerts: { title: 'Alerts', description: 'What you hear about, and where' },
      me: { title: 'My profile', description: 'Your services, hours and bookings' },
      activity: { title: 'Activity log', description: 'Who changed what, and when' },
      backupOwner: { title: 'Backup owner', description: 'Someone who can take over if needed' },
      takeOver: { title: 'Take over the business', description: 'If the owner can’t be reached' },
      myActivity: { title: 'My activity', description: 'What you changed, and anything that was refused' },
      payout: { title: 'Payout account', description: 'Bank account and phone number' },
      security: { title: 'Sign-in and security', description: 'Phone, Apple or Google, Face ID' },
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
