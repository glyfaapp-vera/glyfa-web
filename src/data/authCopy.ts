// Text for the desktop auth screens, taken from the Figma designs.
// Merge into data/copy.ts if you'd rather keep all copy in one file.

export const heroCopy = {
  /** Sign up and sign in */
  main: {
    title: 'Keep proof of your work',
    description:
      'Run your business on glyfa. Customers confirm each job, and you decide who sees your record.',
  },
  /** Recovery */
  recovery: {
    title: 'Your records stay yours',
    description:
      'Your jobs, customers and confirmations stay exactly as they are while we check it is you.',
  },
} as const;

/** Shared by every auth screen. */
export const commonCopy = {
  network: 'Something went wrong. Check your connection and try again.',
} as const;

/** "Enter the code" screen, shared by sign up, sign in and recovery. */
export const otpCopy = {
  title: 'Enter the code',
  description: (phone: string) => `We sent a 4-digit code to ${phone}.`,
  label: '4-digit code',
  placeholder: '----',
  submit: 'Check code',
  resendIn: (time: string) => `Send again in ${time}`,
  resend: 'Send a new code',
  cantGetCode: "Can't get the code?",
  lostNumber: 'I lost access to this number',
  changeNumber: 'Change my number',
  sentWhatsApp: {
    title: 'Sent on WhatsApp',
    body: 'If it has not arrived in a minute, we send it by text. It works once and expires in 10 minutes.',
  },
  sentSms: {
    title: 'We texted you the code',
    body: 'WhatsApp did not go through, so we sent it by text message instead. It expires in 10 minutes.',
    helper: 'Check your text messages.',
  },
  wrong: (triesLeft: number) =>
    `That is not the right code. You have ${triesLeft} ${triesLeft === 1 ? 'try' : 'tries'} left.`,
  locked: {
    title: 'Too many wrong tries',
    body: 'For your safety, sign-in is locked for 15 minutes. Your account and records are not affected.',
    tryAgainIn: (time: string) => `Try again in ${time}`,
  },
  expired: {
    title: 'That code has expired',
    body: 'Codes work once and last 10 minutes. We can send you a new one.',
  },
} as const;

export const signUpCopy = {
  welcome: {
    title: 'Welcome to glyfa',
    description: 'Create an account, or sign in to carry on where you stopped.',
    features: [
      { title: 'Customers confirm your jobs', description: 'Only finished, confirmed work counts.' },
      { title: 'You own your data', description: 'Nothing is shared unless you say so.' },
      { title: 'Share when you qualify', description: 'Lenders see only what you choose.' },
    ],
    createAccount: 'Create account',
    haveAccount: 'I already have an account',
    footnote: 'Takes about 2 minutes. Keep your phone close.',
  },

  phone: {
    title: 'Your phone number',
    description: 'glyfa sends a code to check it is you.',
    label: 'Phone number',
    placeholder: '0800 000 0000',
    submit: 'Send code',
    footnote: 'We send the code on WhatsApp first. If it does not arrive, we text it.',
    errors: {
      tooShort: 'That looks too short. Nigerian numbers have 11 digits, like 0801 234 5678.',
      // Not in the design; covers numbers with the right length but a wrong prefix.
      invalid: 'That does not look like a Nigerian mobile number. Check it and try again.',
      sendFailed: 'We could not send a code by WhatsApp or text. Check the number and try again.',
    },
    alreadyRegistered: {
      title: 'This number already has an account',
      body: 'Sign in instead to carry on where you stopped.',
      signIn: 'Sign in instead',
      differentNumber: 'Use a different number',
    },
  },

  about: {
    title: 'About you',
    description: 'So customers know who they are booking.',
    fullName: { label: 'Your full name', helper: 'Use the name on your ID. We check it later.' },
    displayName: { label: 'Name customers see', helper: 'Shown on your booking link.' },
    submit: 'Continue',
    // Not in the design.
    errors: {
      fullName: 'Enter your full name.',
      displayName: 'Enter the name customers will see.',
    },
  },

  business: {
    title: 'Your business',
    description: 'Tell us what you do. You can change this later.',
    businessName: { label: 'Business name' },
    trade: { label: 'What do you do?', helper: 'Pick the closest match.' },
    location: { label: 'Where do you work?', helper: 'Town or area.' },
    submit: 'Create my account',
    footnote: 'By continuing you agree to the Terms and Privacy Notice. Your records stay yours.',
    // Not in the design.
    errors: {
      businessName: 'Enter your business name.',
      trade: 'Pick the closest match from the list.',
      location: 'Enter the town or area you work in.',
    },
  },

  ready: {
    title: (name: string) => `Welcome, ${name}`,
    description: 'Your account is ready. Here is what to do next, in any order.',
    nextSteps: [
      { title: 'Add your services and prices', description: 'So customers can book you.', pill: 'Next' },
      { title: 'Share your booking link', description: 'Post it on Instagram or WhatsApp.', pill: 'Next' },
      { title: 'Verify your identity', description: 'Needed before you can share your record.', pill: 'Later' },
    ],
    submit: 'Go to my business',
  },
} as const;

export const signInCopy = {
  phone: {
    title: 'Welcome back',
    description: 'Enter your number and we will send you a code.',
    label: 'Phone number',
    placeholder: '0800 000 0000',
    helper: 'We send the code on WhatsApp first. If it does not arrive, we text it.',
    submit: 'Send code',
    createAccount: 'New to glyfa? Create an account',
    notFound: {
      fieldError: 'We could not find an account with this number.',
      title: 'Are you new here?',
      body: 'Create an account in about 2 minutes, or try another number.',
      createAccount: 'Create an account',
      tryAnother: 'Try another number',
      changedNumber: 'I changed my phone number',
    },
  },

  otpSubmit: 'Sign in',

  signedIn: {
    title: (name: string) => (name ? `Welcome back, ${name}` : 'Welcome back'),
    lastSignIn: (when: string, device: string) => `Last sign-in: ${when} on a ${device}.`,
    firstSignIn: 'This is your first sign-in on record.',
    thisPhone: { title: 'This phone', description: 'Signed in just now', pill: 'Active' },
    notYou: {
      title: 'Not you?',
      body: 'If you did not just sign in, sign out of all devices now.',
    },
    open: 'Open my business',
    seeDevices: 'See where I am signed in',
  },

  devices: {
    title: 'Where you are signed in',
    description: 'If you do not know a device, sign it out.',
    thisDevice: 'This phone',
    activeNow: 'Active now',
    signOut: 'Sign out',
    signOutAll: 'Sign out of all other devices',
    footnote: 'Signing out never deletes your records.',
    // Not in the design.
    loadFailed: 'We could not load your devices. Check your connection and try again.',
    retry: 'Try again',
  },
} as const;

/**
 * PLACEHOLDER list for "What do you do?"
 * will need to be replaced later once i get the list from the PM 
 * or load it from the backend once there is an endpoint for it.
 */
export const TRADES = [
  'Barber',
  'Carpenter',
  'Caterer',
  'Electrician',
  'Event planner',
  'Fashion designer',
  'Hairdresser',
  'Makeup artist',
  'Mechanic',
  'Nail technician',
  'Painter',
  'Phone repairer',
  'Photographer',
  'Plumber',
  'Tailor',
] as const;
