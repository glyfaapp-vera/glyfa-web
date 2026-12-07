export const landingNavCopy = {
  label: 'Main',
  links: {
    howItWorks: 'How it works',
    whoItsFor: 'Who it’s for',
    forLenders: 'For lenders',
  },
  signIn: 'Sign in',
  getStarted: 'Get started',
  openMenu: 'Open menu',
  closeMenu: 'Close menu',
  home: 'glyfa home',
} as const;

export const heroCopy = {
  headlineStart: 'Keep proof of your work',
  headlineWith: 'with',
  headlineBrand: 'glyfa',
  description: 'Run your business, let customers confirm every job, and build a record you can choose to share.',
  getStarted: 'Get started',
  seeHowItWorks: 'See how it works',
  phoneAlt: 'The glyfa app home screen, with setup steps for a hair studio',
  booking: {
    label: 'YOUR BOOKING',
    stylist: 'Stylist · Amara',
    service: 'Knotless braids',
    deposit: '₦2,000 deposit',
    details: 'Details',
  },
  order: {
    title: 'New order Received',
    amount: '₦18,500',
    count: '3',
  },
  jobConfirmed: 'Job Confirmed',
  verifiedBusiness: 'Verified Business',
  verifiedPhotoAlt: 'A business owner smiling at her phone',
} as const;

export const bringsCopy = {
  titleStart: 'What',
  titleBrand: 'glyfa',
  titleEnd: 'brings to your business',
  subtitle: 'Your work deserves more than word of mouth. Build a record of who you are, what you do and how your business is growing.',
  rows: [
    {
      tag: '#Verified identity',
      titleLight: 'Show who you',
      titleBold: 'really are',
      body: 'Your identity and workplace are verified, giving customers and partners confidence in the person behind the business',
      imageAlt: 'The glyfa welcome screen on a phone, with verified businesses Queen Store and Fisayo Paints',
    },
    {
      tag: '#Confirmed work',
      titleLight: 'Every job,',
      titleBold: 'backed by proof',
      body: 'Customers confirm completed jobs with one tap. Your record reflects real work, not just claims.',
      imageAlt: 'A phone opening the glyfa app',
    },
    {
      tag: '#Business temperature',
      titleLight: 'See how your business is',
      titleBold: 'doing',
      body: 'Track jobs, repeat customers and business trends in one place. Understand your business beyond daily sales.',
      imageAlt: 'A hand holding a phone',
    },
  ],
  deposit: { amount: '₦15,000 deposit', from: 'by Praise Okoya', count: '1' },
} as const;

export const givesCopy = {
  titleStart: 'What',
  titleBrand: 'glyfa',
  titleEnd: 'gives you',
  subtitle: 'A verified identity, work your customers confirm, and a clear picture of how you’re doing. All yours, to share when you choose.',
  cards: [
    { title: 'Beauty & personal care', body: 'Hairdressers, barbers, makeup artists, nail technicians and more.', imageAlt: 'A hairdresser braiding a client’s hair in a salon' },
    { title: 'Vehicle services', body: 'Mechanics, auto electricians, vulcanisers and car washers.', imageAlt: 'A mechanic smiling as he works on a car engine' },
    { title: 'Fashion & tailoring', body: 'Tailors, seamstresses, designers and shoe makers.', imageAlt: 'A designer fitting fabric on a mannequin' },
    { title: 'Building & repairs', body: 'Electricians, plumbers, painters, carpenters and repairers.', imageAlt: 'Two builders in hard hats looking over a room' },
  ],
} as const;

export const pictureCopy = {
  title: 'Your business. One clearer picture.',
  subtitle: 'Everything happening in your business, brought together in one place',
  artworkAlt: 'The glyfa home screen on a tablet: today’s bookings, quick actions and this month’s jobs',
  tags: ['Monthly activity', 'Completed jobs', 'Repeat customers', 'Customer confirmations', 'Team performance', 'Business insights'],
  // the app screen inside the tablet
  app: {
    greeting: 'Good morning, Ngozi',
    date: 'Tue 17 Nov · 2 bookings today',
    actions: ['Log a job', 'Add booking', 'Share link'],
    today: 'Today',
    bookings: [
      { title: '10am · Braids', name: 'Ada' },
      { title: '1pm · Wig install', name: 'Funke' },
    ],
    confirmed: 'Confirmed',
    thisMonth: 'This month',
    stats: [
      { value: '18', label: 'Jobs done' },
      { value: '9', label: 'Repeat customers' },
      { value: 'Up', label: 'On last month' },
    ],
  },
} as const;

// real figures, update them here as they grow. `short` shows thousands as 2K
export const landingStats = [
  { value: 2000, short: true, label: 'Verified businesses' },
  { value: 4500, short: false, label: 'Daily users' },
  { value: 54, short: false, label: 'Countries' },
] as const;

export const recordCopy = {
  tag: '#YourDataYourChoice',
  titleStart: 'Your record belongs to',
  titleBrand: 'you',
  titleEnd: '. Always.',
  subtitle: 'Your business information is yours. You decide what to share, who gets access and how long they can see it.',
  share: {
    title: 'Share your record',
    subtitle: 'Choose what this partner can see and for how long.',
    partnerInitials: 'LM',
    partnerName: 'Lagos Microfinance Bank',
    partnerRole: 'Partner · Lender',
    verified: 'Verified partner',
    whatTheySee: 'What they’ll see',
    items: [
      { title: 'Verified identity', detail: 'Name, trade, area and ID check', on: true },
      { title: 'Customer-confirmed jobs', detail: 'Last 12 months', on: true },
      { title: 'Monthly activity', detail: 'Jobs and repeat customers', on: true },
      { title: 'Customer phone numbers', detail: 'Never shared by default', on: false },
    ],
    accessFor: 'Access for',
    durations: ['7 days', '30 days', '90 days'],
    selectedDuration: '30 days',
    button: 'Share record',
    footnote: 'You can end access at any time.',
  },
  history: {
    title: 'Access history',
    subtitle: 'Every view of your shared record.',
    rows: [
      { title: 'Lagos Microfinance Bank viewed', detail: 'Today, 10:42 · Identity, jobs, activity', pill: 'Viewed' },
      { title: 'Lagos Microfinance Bank viewed', detail: 'Mon 30 Nov, 16:05', pill: 'Viewed' },
      { title: 'You shared your record', detail: 'Mon 30 Nov · for 30 days', pill: null },
      { title: 'AXA Mansard access ended', detail: 'Sat 14 Nov · expired', pill: 'Ended' },
    ],
    endsTitle: 'Access ends Wed 30 Dec',
    endsDetail: 'After that, Lagos Microfinance Bank sees nothing new.',
    endNow: 'End access now',
  },
  notes: [
    { title: 'Nothing shared without you', body: 'glyfa never shares your personal business record with a partner without your permission.' },
    { title: 'You see every view', body: 'You can also see when your shared record is accessed, by whom and what they saw.' },
  ],
} as const;

export const lendersCopy = {
  tag: 'For lenders, insurers & programmes',
  titleStart: 'Better',
  titleAccent: 'visibility',
  titleEnd: 'into the businesses you support.',
  intro: 'Access verified business information and customer-confirmed work records, with consent from the business owner.',
  cards: [
    { title: 'Verified business records', body: 'Understand the identity behind the business and its recorded activity.', action: 'See records' },
    { title: 'Evidence of business activity', body: 'Review customer-confirmed jobs and relevant business information.', action: 'See evidence' },
    { title: 'Consent-led access', body: 'Receive only the information an owner has chosen to share.', action: 'How consent works' },
  ],
  note: 'glyfa is not a lender and does not generate credit scores. It provides the records that help partners make more informed decisions.',
  partnersButton: 'Learn about glyfa for partners →',
} as const;

// TODO(copy): only "What is glyfa?" is in the design. the others are drafted from what the
// page already says, two still need answers from the team
export const faqCopy = {
  tag: '#GoodQuestions',
  titleStart: 'Questions,',
  titleAccent: 'answered',
  subtitle: 'What business owners ask us most. Still unsure about something? Talk to us.',
  talkToUs: 'Talk to us',
  items: [
    {
      question: 'What is glyfa?',
      answer: 'glyfa is a digital record platform that helps informal business owners verify their identity, document customer-confirmed work and understand their business activity.',
    },
    {
      question: 'Who can use glyfa?',
      answer: 'Business owners and their teams across everyday trades: hairdressers, barbers, makeup artists, mechanics, tailors, electricians, plumbers, builders and more.',
    },
    { question: 'Do my customers need a glyfa account?', answer: null },
    {
      question: 'Does glyfa provide loans?',
      answer: 'No. glyfa is not a lender and does not generate credit scores. It provides the records that help partners make more informed decisions.',
    },
    {
      question: 'Can glyfa share my information without permission?',
      answer: 'No. glyfa never shares your business record with a partner without your permission. You choose what they see and for how long, and you can end access at any time.',
    },
    { question: 'Does glyfa hold my money?', answer: null },
    {
      question: 'How does glyfa confirm completed jobs?',
      answer: 'Your customer confirms each completed job with one tap. Only finished, confirmed work counts towards your record.',
    },
  ],
  answerPending: 'Answer coming soon.',
} as const;

export const finalCtaCopy = {
  titleStart: 'Your work matters. Make sure there’s a',
  titleAccent: 'record',
  titleEnd: 'of it.',
  body: 'Start building a business record that reflects the work you do every day. With glyfa, every confirmed job takes you a step further.',
  button: 'Get started with glyfa →',
  haveAccount: 'Already have an account?',
  signIn: 'Sign in',
  jobTitle: 'Job confirmed',
  jobDetail: 'Ada confirmed Braids · ₦8,000',
} as const;

export const footerCopy = {
  tagline: 'Your work, your record.',
  description: 'A trusted digital record for the businesses that keep Africa moving.',
  columns: [
    {
      title: 'Explore',
      links: [
        { label: 'How it works', to: '#how-it-works' },
        { label: 'Who it’s for', to: '#who-its-for' },
        { label: 'Get started', to: '/signup' },
      ],
    },
    {
      title: 'For partners',
      links: [
        { label: 'For lenders', to: '#for-lenders' },
        { label: 'Partner enquiries', to: null },
        { label: 'Contact us', to: null },
      ],
    },
    {
      title: 'Account',
      links: [
        { label: 'Sign in', to: '/signin' },
        { label: 'Create an account', to: '/signup' },
      ],
    },
    {
      title: 'Legal',
      links: [
        { label: 'Privacy policy', to: '/privacy' },
        { label: 'Terms of service', to: '/terms' },
      ],
    },
  ],
  contactUs: 'Contact us',
  builtFor: 'Built for the people building businesses across Africa.',
  rights: (year: number) => `© ${year} glyfa. All rights reserved.`,
  home: 'glyfa home',
} as const;
