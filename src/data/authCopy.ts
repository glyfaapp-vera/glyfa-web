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
    location: { label: 'Where do you work?', helper: 'Pick your state. Type to search.' },
    submit: 'Create my account',
    footnote: {
      before: 'By continuing you agree to the ',
      terms: 'Terms',
      and: ' and ',
      privacy: 'Privacy Notice',
      after: '. Your records stay yours.',
    },
    // Not in the design.
    errors: {
      businessName: 'Enter your business name.',
      trade: 'Pick the closest match from the list.',
      location: 'Pick your state from the list.',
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
    thisDevice: {
      title: (type: 'phone' | 'tablet' | 'computer') => `This ${type}`,
      description: 'Signed in just now',
      pill: 'Active',
    },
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
    thisDevice: (type: 'phone' | 'tablet' | 'computer') => `This ${type}`,
    activeNow: 'Active now',
    signOut: 'Sign out',
    signOutAll: 'Sign out of all other devices',
    footnote: 'Signing out never deletes your records.',
    // Not in the design.
    loadFailed: 'We could not load your devices. Check your connection and try again.',
    retry: 'Try again',
  },
} as const;

export const recoveryCopy = {
  cantGetCode: {
    title: "Can't get the code?",
    description: 'Pick what fits.',
    whatsApp: { title: 'Try WhatsApp again', description: 'We send a new code on WhatsApp.' },
    sms: { title: 'Text me the code', description: 'Get it by text message instead.' },
    lost: { title: 'I lost this number', description: 'Get back in with proof that it is you.', pill: 'Recovery' },
  },

  overview: {
    title: 'Lost your number?',
    description:
      'You can get back in with proof that it is you. Our team checks it, so it takes a little time.',
    safe: {
      title: 'Your records are safe',
      body: 'Jobs, customers and confirmations stay exactly as they are while we check.',
    },
    steps: [
      { title: 'Add your proof', description: 'An ID, a selfie and one more thing.' },
      { title: 'We check it', description: 'Our team reviews what you send.' },
      { title: 'You get back in', description: 'We message your new number.' },
    ],
    start: 'Start recovery',
    goBack: 'Go back',
  },

  newNumber: {
    title: 'Your new number',
    description: 'Once we approve, we send a code here.',
    oldLabel: 'Old number',
    oldHelper: 'The number you lost access to.',
    newLabel: 'New number',
    placeholder: '0800 000 0000',
    submit: 'Continue',
    // Not in the design.
    sameAsOld: 'This is the number you lost. Enter a number you can use now.',
  },

  proof: {
    title: 'Add your proof',
    description: 'Add at least two. The more you add, the faster we can decide.',
    items: [
      { id: 'id-photo', title: 'Photo of your ID', description: "NIN slip, licence or voter's card" },
      { id: 'selfie-id', title: 'Selfie with your ID', description: 'Hold it next to your face' },
      { id: 'workplace', title: 'Your workplace', description: 'A photo of your shop, chair or workshop' },
      { id: 'customer', title: 'A customer who can confirm', description: 'We message someone you have worked for' },
    ],
    add: 'Add',
    added: 'Added',
    uploading: 'Adding…',
    retry: 'Try again',
    submit: 'Send for review',
    // Not in the design.
    customerLabel: "Customer's phone number",
    customerSave: 'Save',
    customerCancel: 'Cancel',
    needTwo: (count: number) => `Add ${2 - count} more to send for review.`,
    tooBig: 'That photo is too large. Use one under 10 MB.',
    notImage: 'That file is not a photo. Use a JPG, PNG or HEIC image.',
    uploadFailed: 'That photo did not upload. Try again.',
  },

  review: {
    title: 'We are checking it',
    description: (phone: string, reference: string) =>
      `We will message ${phone} when we decide. Usually within 1 working day. Reference: ${reference}.`,
    onHold: { title: 'Your old number is on hold', body: 'Nobody can sign in with it while we check.' },
    timeline: {
      sent: { title: 'Proof sent', pill: 'Done' },
      checking: { title: 'Being checked', description: 'Our team is looking at it', pill: 'Now' },
      decision: { title: 'Decision', description: 'You get a message', pill: 'Next' },
    },
    addMore: 'Add more proof',
    cancel: 'Cancel recovery',
  },

  moreProof: {
    title: 'We need one more thing',
    description: 'Your review is still open. Nothing else changes.',
    retake: 'Retake',
    submit: 'Send new photo',
    talkToUs: 'Talk to us',
  },

  confirm: {
    approved: {
      title: 'Approved',
      body: 'We checked your proof. Confirm your new number to get back in.',
    },
    submit: 'Confirm number',
  },

  backIn: {
    title: (name: string) => (name ? `You are back in, ${name}` : 'You are back in'),
    description: (phone: string) => `Your number is now ${phone}.`,
    devices: (count: number) => ({
      title: 'Other devices signed out',
      description:
        count === 0
          ? 'No other devices were signed in'
          : `${count} ${count === 1 ? 'device was' : 'devices were'} signed out for your safety`,
      pill: 'Done',
    }),
    oldNumber: { title: 'Old number removed', description: 'It can no longer be used to sign in', pill: 'Done' },
    records: { title: 'Your records', description: 'Jobs and confirmations are unchanged', pill: 'Safe' },
    open: 'Open my business',
    seeDecision: 'See how this was decided',
  },

  decision: {
    title: 'How this was decided',
    description: 'Only you can see this record.',
    decision: 'Decision',
    proof: 'Proof reviewed',
    reviewer: 'Reviewed by',
    why: 'Why',
    devices: 'Devices signed out',
    approved: 'Approved',
    notApproved: 'Not approved',
    footnote: 'We keep this so you can always see what happened and why.',
  },

  notApproved: {
    title: 'We could not confirm it is you',
    description: 'Your account is unchanged. You can try again with new proof.',
    noticeTitle: 'Recovery was not approved',
    tryAgain: 'Try again with new proof',
    contact: 'Contact glyfa support',
    seeDecision: 'See how this was decided',
  },
} as const;

/** Pages outside the auth flows. No designs yet: wording is a placeholder. */
export const pageCopy = {
  notFound: {
    title: 'We could not find that page',
    description: 'The link may be old or typed wrong. Your account and records are not affected.',
    home: 'Go to the start',
    documentTitle: 'Page not found',
  },
  error: {
    title: 'Something went wrong',
    description: 'This is on our side. Reload the page to try again. Your account and records are not affected.',
    reload: 'Reload the page',
    home: 'Go to the start',
    documentTitle: 'Something went wrong',
  },
  app: {
    title: (name: string) => (name ? `Hi ${name}` : 'You are signed in'),
    description: 'Your business dashboard is on its way. For now, you are signed in and your account is ready.',
    devices: 'See where I am signed in',
    signOut: 'Sign out',
  },
  legal: {
    terms: { title: 'Terms of Service' },
    privacy: { title: 'Privacy Notice' },
    comingSoon: 'The full text is being prepared and will appear here soon.',
    back: 'Go back',
  },
} as const;

/** Short pop-up messages. */
export const toastCopy = {
  codeResent: (channel: 'whatsapp' | 'sms') => ({
    title: channel === 'sms' ? 'New code sent by text' : 'New code sent on WhatsApp',
    description: 'Use the newest code. Older codes no longer work.',
  }),
  deviceSignedOut: (deviceName: string) => ({ title: `Signed out of ${deviceName}` }),
  allDevicesSignedOut: { title: 'Signed out of all other devices', description: 'Only this device is signed in now.' },
  photoSent: { title: 'New photo sent', description: 'We added it to your review.' },
  recoveryCancelled: { title: 'Recovery cancelled', description: 'Your account and records are unchanged.' },
  signedOut: { title: 'You are signed out' },
  sessionExpired: { title: 'Your session ended', description: 'Sign in again to carry on.' },
} as const;

/**
 * PLACEHOLDER list for "What do you do?". Replace with the real list from the PM,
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

/**
 * Placeholder list for "Where do you work?": the 36 states and the FCT.
 * Confirm with the backend whether it wants states, LGAs or towns, and the exact values.
 */
export const LOCATIONS = [
  'Abia', 'Abuja (FCT)', 'Adamawa', 'Akwa Ibom', 'Anambra', 'Bauchi', 'Bayelsa', 'Benue',
  'Borno', 'Cross River', 'Delta', 'Ebonyi', 'Edo', 'Ekiti', 'Enugu', 'Gombe', 'Imo',
  'Jigawa', 'Kaduna', 'Kano', 'Katsina', 'Kebbi', 'Kogi', 'Kwara', 'Lagos', 'Nasarawa',
  'Niger', 'Ogun', 'Ondo', 'Osun', 'Oyo', 'Plateau', 'Rivers', 'Sokoto', 'Taraba', 'Yobe',
  'Zamfara',
] as const;
