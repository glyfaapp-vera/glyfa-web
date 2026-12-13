export const landingNavCopy = {
  label: 'Main',
  links: {
    howItWorks: 'How it works',
    whoItsFor: 'Who it’s for',
    forLenders: 'For lenders',
    pricing: 'Pricing',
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
  subtitle:
    'A verified identity, work your customers confirm, and a clear picture of how you’re doing. All yours, to share when you choose.',
  cards: [
    {
      title: 'Beauty & personal care',
      body: 'Hairdressers, barbers, makeup artists, nail technicians and more.',
      imageAlt: 'A hairdresser braiding a client’s hair in a salon',
    },
    {
      title: 'Vehicle services',
      body: 'Mechanics, auto electricians, vulcanisers and car washers.',
      imageAlt: 'A mechanic smiling as he works on a car engine',
    },
    {
      title: 'Fashion & tailoring',
      body: 'Tailors, seamstresses, designers and shoe makers.',
      imageAlt: 'A designer fitting fabric on a mannequin',
    },
    {
      title: 'Building & repairs',
      body: 'Electricians, plumbers, painters, carpenters and repairers.',
      imageAlt: 'Two builders in hard hats looking over a room',
    },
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

// `short` shows thousands as 2K; a `text` stat shows as written, with no count-up. `live` stats
// take the backend's count (GET /stats) when it's connected; the value here is the fallback
export type LandingStat =
  | { value: number; short: boolean; label: string; live?: 'businesses' | 'users' }
  | { text: string; label: string };

export const landingStats: readonly LandingStat[] = [
  { value: 2000, short: true, label: 'Verified businesses', live: 'businesses' },
  { value: 4500, short: false, label: 'Users', live: 'users' },
  { text: 'Nigeria', label: 'Country' },
];

export const recordCopy = {
  tag: '#YourDataYourChoice',
  titleStart: 'Your record belongs to',
  titleBrand: 'you',
  titleEnd: '. Always.',
  subtitle: 'Your business information is yours. You decide what to share, who gets access and how long they can see it.',
  share: {
    title: 'Share your record with interested partners',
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
    {
      title: 'Nothing shared without you',
      body: 'glyfa never shares your personal business record with a partner without your permission.',
    },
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
    {
      title: 'Verified business records',
      body: 'Understand the identity behind the business and its recorded activity.',
      action: 'See records',
    },
    {
      title: 'Evidence of business activity',
      body: 'Review customer-confirmed jobs and relevant business information.',
      action: 'See evidence',
    },
    { title: 'Consent-led access', body: 'Receive only the information an owner has chosen to share.', action: 'How consent works' },
  ],
  note: 'glyfa is not a lender and does not generate credit scores. It provides the records that help partners make more informed decisions.',
  partnersButton: 'Learn about glyfa for partners →',
} as const;

/** whole naira, e.g. 20250 -> "₦20,250" */
export const naira = (amount: number) => `₦${Math.round(amount).toLocaleString('en-NG')}`;

// "Pricing" in the landing .fig (node 1476:10992), added 2026-12-13. the plans themselves
// (prices, discounts, features) come from pricingApi; this is only the wording around them
export const pricingCopy = {
  title: 'Pricing',
  // TODO(Tobi): same line as "One clearer picture", probably a placeholder
  subtitle: 'Everything happening in your business, brought together in one place',
  perMonth: '/month',
  perQuarter: '/quarter',
  savePill: (percent: number) => `Save ${percent}% quarterly`,
  /** names: the plans the discount applies to, e.g. ["Team", "Studio"] */
  switchLabel: (percent: number, names: readonly string[]) => `Pay quarterly and save ${percent}% on ${joinAnd(names)}`,
  footnote: (extra: { price: number; bundle: number }) =>
    `Prices in naira. Extra messages are ${naira(extra.price)} for ${extra.bundle}. Glyfa takes no cut of deposits.`,
  // the line under a price. the quarterly ones aren't designed yet (Tobi)
  perProfile: (fee: number) => `Plus ${naira(fee)} per profile accessed.`,
  orQuarterly: (quarter: number, saving: number) => `Or ${naira(quarter)} a quarter, saving ${naira(saving)}.`,
  billedQuarterly: (saving: number) => `Billed quarterly, saving ${naira(saving)}.`,
  billedMonthly: 'Billed monthly.',
  freeDays: (days: number) => `Free for the first ${days} days.`,
  actions: {
    trial: (days: number) => `Start ${days}-day free trial`,
    apply: (planName: string) => `Apply for the ${planName.toLowerCase()}`,
    subscribe: 'Get started',
    contact: 'Talk to us',
  },
  loading: 'Loading plans',
  loadFailed: 'We couldn’t load our plans just now.',
  retry: 'Try again',
  partners: {
    pill: 'For partners',
    title: 'Partner plans',
    subtitle: 'For lenders, insurers, suppliers and programmes. Free until the month-six review.',
    footnote: 'Every partner plan includes anonymous and what-if counts and the programme overview.',
  },
} as const;

function joinAnd(names: readonly string[]) {
  return names.length < 2 ? (names[0] ?? '') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
}

// the team's full FAQ (2026-12-09); the design only drew the first few
export const faqCopy = {
  tag: '#GoodQuestions',
  titleStart: 'Questions,',
  titleAccent: 'answered',
  subtitle: 'What business owners ask us most. Still unsure about something? Talk to us.',
  talkToUs: 'Talk to us',
  items: [
    {
      question: 'What is glyfa?',
      answer:
        'glyfa helps small business owners in Nigeria keep proof of their work. You record your bookings, jobs and customers in one place, your customers confirm the jobs they received, and you build a verified record of your business that you control.',
    },
    {
      question: 'Who can use glyfa?',
      answer:
        'Any business owner in Nigeria who works for themselves: hairdressers, tailors, mechanics, caterers, tutors and more. You sign up with your phone number. You can also add staff, who see only their own bookings.',
    },
    {
      question: 'Do my customers need a glyfa account?',
      answer: 'No. Your customers book with just their name and phone number. They never have to download anything or create a password.',
    },
    {
      question: 'Does glyfa provide loans?',
      answer:
        'No. glyfa is not a lender, and we don’t promise that your records will get you a loan. If you choose to share your records with a lender, that is your decision, and you decide who sees what.',
    },
    {
      question: 'Can glyfa share my information without permission?',
      answer:
        'No. Your records belong to you, and only you can share them. If you share them with a partner, you pick who sees what and for how long, and you can stop sharing at any time. We never sell your data. The only exceptions are the companies that help us run glyfa, such as messaging and identity-check providers, and cases where the law requires it.',
    },
    {
      question: 'Does glyfa hold my money?',
      answer:
        'No. glyfa never holds, receives or moves your money. If payments or deposits are offered, a licensed payment provider handles them, and deposits go straight to your bank account.',
    },
    {
      question: 'How does glyfa confirm completed jobs?',
      answer:
        'Only your customer can confirm a job. After the job, your customer gets a message asking them to confirm it. You can’t mark a job confirmed yourself. A confirmed job then counts towards your verified record.',
    },
    {
      question: 'Is glyfa free?',
      answer:
        'glyfa has free features and paid plans. You see the price, billing date and message allowance in the app before you pay. If you cancel, you keep access until the end of the period you paid for.',
    },
    {
      question: 'How does glyfa verify my business?',
      answer:
        'There are three levels: phone, identity and business. Phone is the first and happens when you sign up. For identity, you can choose to confirm your NIN with a selfie. For business, you can add your business registration details. Each level shows only what has been checked.',
    },
    {
      question: 'Do I have to give my NIN?',
      answer: 'No. The identity check is optional. If you skip it, your account keeps working at phone level.',
    },
    {
      question: 'Does glyfa give me a score?',
      answer: 'No. glyfa doesn’t give scores or ratings. Your verified record shows real jobs that your customers confirmed.',
    },
    { question: 'Can my staff see all my records?', answer: 'No. Staff see only their own bookings. You decide who joins your team.' },
    {
      question: 'Who owns my records?',
      answer: 'You do. glyfa stores your records to run the service for you. You can export them or delete them at any time.',
    },
    {
      question: 'Can I message my customers through glyfa?',
      answer:
        'Yes. glyfa can send booking and job messages by WhatsApp, SMS or email, within your plan’s allowance. Marketing messages go only to customers who agreed to receive them.',
    },
    {
      question: 'What if I lose access to my account?',
      answer: 'You can recover it with your phone number. For your safety, recovery has a 24-hour wait before you can log back in.',
    },
    {
      question: 'Is my information safe?',
      answer:
        'We keep your data secure with access controls and encryption. We keep a record of changes, and staff can see only their own bookings. We never sell your data.',
    },
    {
      question: 'Can I delete my account?',
      answer: 'Yes. You can close your account at any time. We remove your data within 90 days, except what the law requires us to keep.',
    },
    { question: 'What language is glyfa in?', answer: 'English.' },
  ],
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
        { label: 'Pricing', to: '#pricing' },
        { label: 'Get started', to: '/signup' },
      ],
    },
    {
      title: 'For partners',
      links: [
        { label: 'For lenders', to: '#for-lenders' },
        { label: 'Partner enquiries', to: null },
        { label: 'Contact us', to: '/contact' },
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

// glyfaapp.com until launch (staging.glyfaapp.com keeps the full site)
export const holdingCopy = {
  pageTitle: 'glyfa · Coming soon',
  tag: 'Coming soon',
  headlineStart: 'Keep proof of your work',
  headlineWith: 'with',
  headlineBrand: 'glyfa',
  body: 'We’re putting the finishing touches on glyfa, the app that helps business owners in Nigeria keep proof of their work. We’ll be open soon.',
  questions: 'Questions?',
  email: 'admin@glyfaapp.com',
  rights: '© glyfa',
} as const;

// /contact: "book a chat". nothing links here until bookings have somewhere to go
export const contactCopy = {
  back: 'Back',
  title: 'Let’s',
  titleAccent: 'talk',
  subtitle: 'Book a chat with the glyfa team, the same way your customers book you.',
  steps: {
    reason: {
      question: 'What brings you here?',
      options: [
        { id: 'owner', label: 'I run a business', card: 'Business owner' },
        { id: 'partner', label: 'I’m a lender or partner', card: 'Lender or partner' },
        { id: 'help', label: 'I need help with my account', card: 'Account help' },
        { id: 'other', label: 'Press or something else', card: 'General enquiry' },
      ],
    },
    channel: {
      question: 'How should we reach you?',
      options: [
        { id: 'whatsapp', label: 'WhatsApp', card: 'WhatsApp' },
        { id: 'call', label: 'Phone call', card: 'Phone call' },
        { id: 'email', label: 'Email', card: 'Email' },
      ],
      // email only for now. the others stay on show as they are, but can't be picked yet
      soon: ['whatsapp', 'call'] as readonly string[],
      soonTag: 'Coming soon',
    },
    when: {
      question: 'When suits you?',
      options: [
        { id: 'today', label: 'Today', card: 'Today' },
        { id: 'tomorrow', label: 'Tomorrow', card: 'Tomorrow' },
        { id: 'week', label: 'Later this week', card: 'Later this week' },
      ],
      time: 'Around',
      next: 'Continue',
    },
    details: {
      question: 'Last thing, who are we talking to?',
      name: 'Your name',
      phone: 'Phone number',
      email: 'Email address',
      confirm: 'Book my chat',
    },
  },
  card: {
    label: 'YOUR CHAT',
    with: 'With · the glyfa team',
    empty: 'Pick an answer to start',
    reach: 'On',
    when: 'When',
    name: 'Name',
    stamp: 'Booked',
  },
  // email requests go to the team as a draft in the person's own mail app
  teamEmail: 'admin@glyfaapp.com',
  draft: {
    subject: (about: string) => `Chat request: ${about}`,
    body: ({ name, about, when, replyTo }: { name: string; about: string; when: string; replyTo: string }) =>
      `Hi glyfa team,\n\nI’d like to book a chat.\n\nName: ${name}\nAbout: ${about}\nWhen: ${when}\nReply to: ${replyTo}\n\nSent from the glyfa contact page`,
  },
  done: {
    title: 'You’re booked in.',
    body: (channel: string, when: string, time: string | null) =>
      `We’ll ${channel === 'Phone call' ? 'call you' : channel === 'Email' ? 'email you' : 'message you on WhatsApp'} ${when.toLowerCase()}${time ? ` around ${time} Lagos time` : ''}.`,
    again: 'Book another chat',
    /** shown under an email booking, for when no mail app opened */
    noMailApp: 'Your email app should have opened with your message ready to send. If it didn’t, write to us at',
  },
  stepOf: (step: number, total: number) => `Step ${step} of ${total}`,
  change: 'Change',
} as const;
