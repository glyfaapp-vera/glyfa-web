// M-32 staff sign-in, from the Sprint 2 file. codes are 4 digits and lock after 5 wrong tries
// (the design shows 6 and 3; the user kept ours)

export const staffHeroCopy = {
  title: 'Your own sign-in',
  description: 'One phone. Only what you need.',
} as const;

export const staffJoinCopy = {
  invite: {
    title: (business: string) => `Join ${business}`,
    description: (owner: string) => `${owner} added you as staff. Sign in with your own phone number.`,
    who: (title: string | undefined, owner: string) => `${title ?? 'Staff'} · invited by ${owner}`,
    onlyYouTitle: 'Only you can use this sign-in',
    onlyYouBody: 'It works on one phone at a time.',
    continue: 'Continue',
    notMe: 'This isn’t me',
    // DESIGN-PENDING: no frame for a dead link
    notFoundTitle: 'This invite link doesn’t work',
    notFoundBody: 'It may have been cancelled or replaced. Ask your owner to send it again.',
    loadFailed: 'We could not open your invite.',
    retry: 'Try again',
  },
  number: {
    title: 'Your phone number',
    description: (owner: string) => `Use the number ${owner} added for you.`,
    label: 'Phone number',
    placeholder: '0800 000 0000',
    helper: 'We send a one-time code to this number.',
    notOnTeam: 'This number isn’t on a team.',
    askOwnerTitle: 'Ask your owner to add you',
    askOwnerBody: (owner: string) => `${owner} can add this number on the Team page.`,
    submit: 'Send code',
  },
  code: {
    title: 'Enter your code',
    description: 'We sent it on WhatsApp. If it doesn’t arrive, we send a text.',
    descriptionSms: 'We sent it by text message.',
    sentTo: (masked: string) => `Sent to ${masked}`,
    submit: 'Verify',
    resend: 'Resend by text',
    newCode: 'Send a new code',
    wrong: (triesLeft: number) => `That code didn’t match. ${triesLeft} ${triesLeft === 1 ? 'try' : 'tries'} left.`,
  },
  faceId: {
    title: 'Unlock faster next time',
    description: 'You’re signed in. Now use Face ID on this phone.',
    rowTitle: 'Face ID',
    rowBody: 'Only on this phone',
    unavailable: 'Not available on this device.',
    tiedTitle: 'Tied to this phone',
    tiedBody: 'If you sign in on another phone, this one signs out.',
    turnOn: 'Turn on Face ID',
    continue: 'Continue',
    notNow: 'Not now',
    failed: 'Face ID wasn’t turned on. You can try again from Sign in and security.',
  },
  otherPhone: {
    title: 'You’re signed in on another phone',
    description: 'One sign-in works on one phone.',
    used: (when: string) => `Used ${when}`,
    active: 'Active',
    noticeTitle: 'Signing in here signs that phone out',
    noticeBody: (owner: string) => `${owner} will see the change on your team page.`,
    submit: 'Sign in on this phone',
    cancel: 'Cancel',
  },
  signedOut: {
    title: 'You were signed out',
    body: (device: string, time: string, owner: string | null) =>
      `Your sign-in moved to ${/^[aeiou]/i.test(device) ? 'an' : 'a'} ${device} at ${time}. ${
        owner ? `If that wasn’t you, tell ${owner} now.` : 'If that wasn’t you, sign in and check your devices.'
      }`,
    signInAgain: 'Sign in again',
  },
} as const;

// the owner's view of one staff member's sign-in (M-32.9)
export const staffSignInCopy = {
  back: 'Team',
  line: (title: string | undefined, phone: string) => `${title ?? 'Staff'} · ${phone}`,
  heading: 'Sign-in',
  active: 'Active',
  signedOut: 'Signed out',
  signedInAt: (when: string, faceIdOn: boolean) => `Signed in ${when}${faceIdOn ? ' · Face ID on' : ''}`,
  signedOutAt: (when: string, movedTo: string | undefined) => `Signed out ${when}${movedTo ? ` · moved to ${movedTo}` : ''}`,
  none: 'Not signed in on any phone yet.',
  noticeTitle: 'One phone at a time',
  noticeBody: (name: string) => `${name} can only be signed in on one phone.`,
  signOut: (name: string) => `Sign ${name} out now`,
  signedOutToast: (name: string) => `${name} is signed out`,
  loadFailed: 'We could not load this sign-in.',
  retry: 'Try again',
} as const;
