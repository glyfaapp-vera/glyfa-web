// the public waitlist page (Waitlist · Glyfa.fig, 31 Dec 2026). the design mixes "Glyfa" and
// "glyfa"; it's always "glyfa"

import type { FooterColumn } from '@/components/landing/LandingFooter';
import type { LaunchTrade } from '@/services/launchWaitlistTypes';

export const launchCopy = {
  nav: { label: 'Main', howItWorks: 'How it works', join: 'Join the waitlist', joinShort: 'Join', home: 'glyfa waitlist' },
  hero: {
    // the landing page's businesses figure. the design's "are already on the list" would call them waitlist sign-ups
    count: (figure: string) => `${figure} business owners`,
    countLine: 'are already on glyfa',
    lineOne: 'Get booked.',
    lineTwo: 'Know your profit.',
    sticker: 'Build proof',
    lineThree: 'for when you need a loan or visa application.',
    body: 'The booking and records app for salons, barbers, tailors and every business that runs on word of mouth.',
    bodyMore: 'Join the waitlist and we’ll text you when your spot opens.',
  },
  form: {
    label: 'Your phone number',
    countryShort: 'NG',
    dial: '+234',
    submit: 'Join the waitlist',
    note: 'We only text you about your spot. No spam',
    noteMore: ', no sharing your number',
    empty: 'Enter your phone number.',
    tooShort: 'That number is too short. Check it and try again.',
    invalid: 'Enter a Nigerian mobile number, like 0803 123 4567.',
  },
  trades: {
    title: 'Made for the businesses that keep Africa moving',
    body: 'If customers book you, pay you a deposit or come back every month, glyfa is for you.',
    names: { hair: 'Hair stylist', barber: 'Barber', lash: 'Lash tech', braider: 'Braider', makeup: 'Makeup artist', tailor: 'Tailor', nails: 'Nail tech' },
  },
  why: {
    tag: 'WHY GLYFA',
    title: 'Why business owners choose glyfa',
    proof: {
      title: 'Start building your proof today',
      body: 'Every job your customers confirm adds to your record. When you apply for a loan or visa, you’ll have proof of your work to show.',
      note: 'glyfa does not lend money or guarantee loans or visas. Lenders and embassies make their own decisions.',
      card: 'Your record',
      count: '128 jobs',
      jobs: [
        { title: 'Braids for Ada', line: 'Confirmed by Ada · 12 Dec' },
        { title: 'Knotless for Funke', line: 'Confirmed by Funke · 14 Dec' },
        { title: 'Cornrows for Kemi', line: 'Confirmed by Kemi · 18 Dec' },
      ],
    },
    deposit: {
      title: 'Get a deposit before you start',
      body: 'Customers pay a deposit when they book, straight to your bank account. glyfa never holds your money.',
      card: 'Deposit received',
      amount: '₦2,000',
      line: 'Makeup for Bisi · Sat 10:00 am',
      paid: 'Paid to your bank',
    },
    profit: {
      title: 'See what you really make on each service',
      body: 'Know your profit on every service, so you can price with confidence.',
      card: 'Haircut and lining',
      rows: [
        { label: 'Price', value: '₦4,500' },
        { label: 'Your costs', value: '₦1,300' },
      ],
      keep: 'You keep',
      kept: '₦3,200',
      share: '71%',
    },
    bookings: {
      title: 'Bookings without the back and forth',
      body: 'Share one link. Customers pick a free time and get reminders.',
      link: 'glyfa.me/tundetailoring',
      day: 'Fri, 9 Jan',
      times: ['10:00 am', '11:30 am', '2:00 pm'],
      picked: '11:30 am',
      reminder: 'Reminder sent · Thu 6:00 pm',
    },
    customers: {
      title: 'Easy for your customers',
      body: 'No account needed. They book with just a name and phone number.',
      fields: [
        { label: 'Your name', value: 'Amaka Eze' },
        { label: 'Phone number', value: '+234 806 221 7730' },
      ],
      button: 'Book 11:30 am',
      note: 'No account needed',
    },
    yours: { title: 'Your record belongs to you', body: 'Nobody sees it unless you choose to share it.', label: 'Shared with', value: 'Nobody yet' },
  },
  steps: {
    tag: 'HOW THE WAITLIST WORKS',
    title: 'From the list to your first booking',
    join: { title: 'Join with your number', body: 'It takes ten seconds. We text you so you know you’re on the list.' },
    text: { title: 'We text you when it’s your turn', body: 'When glyfa opens where you work, you get a text with your link to set up.' },
    paid: { title: 'Get booked and paid', body: 'Share your link. Customers book a time and pay deposits straight to you.' },
  },
  cta: {
    title: 'Get on the list with your phone number.',
    bodyStart: 'No forms, no app to download yet.',
    body: 'One number, and we text you when glyfa opens where you work.',
  },
  joined: {
    title: 'You’re on the list.',
    titleAgain: 'You’re already on the list.',
    body: (phone: string) => `We sent a text to ${phone}. When glyfa opens where you work, we’ll text you your link to set up.`,
    bodyAgain: (phone: string) => `${phone} joined before. When glyfa opens where you work, we’ll text you your link to set up.`,
    details: {
      title: 'Help us get ready for you',
      line: 'Optional. Takes ten seconds.',
      trade: 'What do you do?',
      trades: [
        { id: 'hair', label: 'Hair' },
        { id: 'barbing', label: 'Barbing' },
        { id: 'tailoring', label: 'Tailoring' },
        { id: 'makeup', label: 'Makeup' },
        { id: 'nails', label: 'Nails' },
        { id: 'other', label: 'Other' },
      ] satisfies { id: LaunchTrade; label: string }[],
      area: 'Where do you work?',
      areaHint: 'Lekki, Lagos',
      save: 'Save',
      empty: 'Pick what you do, or add where you work.',
      saved: 'Saved. Thank you',
      failed: 'That didn’t save',
    },
    share: {
      title: 'Know someone who should be on glyfa?',
      body: 'Send them the link. They join with their own number.',
      whatsApp: 'Share on WhatsApp',
      copy: 'Copy link',
      copied: 'Link copied',
      copyFailed: 'We couldn’t copy the link',
      message: (link: string) => `I just joined the glyfa waitlist. It’s the booking and records app for businesses like ours. Join with your number: ${link}`,
    },
  },
} as const;

// pages that aren't open before launch say "Soon" rather than lead nowhere
export const launchFooterColumns: readonly FooterColumn[] = [
  {
    title: 'Explore',
    links: [
      { label: 'How it works', to: '/waitlist#how-it-works' },
      { label: 'Who it’s for', to: '/waitlist#who-its-for' },
      { label: 'Pricing', to: null, soon: true },
      { label: 'Get started', to: null, soon: true },
    ],
  },
  {
    title: 'For partners',
    links: [
      { label: 'For lenders', to: null, soon: true },
      { label: 'Partner enquiries', to: null, soon: true },
      { label: 'Contact us', to: '/contact' },
    ],
  },
  {
    title: 'Account',
    links: [
      { label: 'Sign in', to: null, soon: true },
      { label: 'Create an account', to: null, soon: true },
    ],
  },
  {
    title: 'Legal',
    links: [
      { label: 'Privacy policy', to: '/privacy' },
      { label: 'Terms of service', to: '/terms' },
    ],
  },
];

/** the phone footer is drawn shorter. Contact us is ours, so there's a way to reach the team */
export const launchFooterColumnsShort: readonly FooterColumn[] = [
  {
    title: 'Explore',
    links: [
      { label: 'How it works', to: '/waitlist#how-it-works' },
      { label: 'Who it’s for', to: '/waitlist#who-its-for' },
      { label: 'Pricing', to: null, soon: true },
      { label: 'Contact us', to: '/contact' },
    ],
  },
  {
    title: 'Legal',
    links: [
      { label: 'Privacy policy', to: '/privacy' },
      { label: 'Terms of service', to: '/terms' },
    ],
  },
];
