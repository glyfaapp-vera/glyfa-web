// says "device" rather than "phone" since web may be a laptop

import { UNLOCK_CODE_LENGTH } from '@/services/securityTypes';

export const securityHeroCopy = {
  title: 'Sign in, faster',
  description: 'Face ID or a passkey. Your choice.',
} as const;

export const shortcutCopy = {
  passkey: {
    title: 'Face ID or fingerprint',
    description: 'Open glyfa with your face or finger. No code needed each time.',
    unavailable: 'Not available on this device.',
  },
  google: { title: 'Continue with Google', description: 'Android phones. Linked to your verified phone number.' },
  apple: { title: 'Continue with Apple', description: 'iPhones. Linked to your verified phone number.' },
  toggle: (title: string) => `Turn on ${title}`,
} as const;

export const securityCopy = {
  setup: {
    title: 'Make sign-in quick',
    description: 'Your phone number stays the base of your account. These are optional shortcuts.',
    noBiometricsTitle: 'No Face ID or fingerprint here',
    noBiometricsBody: 'This device will ask for a one-time code to unlock glyfa.',
    extraCheckTitle: 'Extra check for important changes',
    extraCheckSetup:
      'We ask for Face ID, fingerprint or a fresh code before you change your bank account or phone number, or share your record with a partner. Your sign-in codes arrive on WhatsApp first, then by text.',
    continue: 'Continue',
  },
  settings: {
    title: 'Sign-in and security',
    description: 'Your phone number stays the base of your account.',
    extraCheckBody: 'We ask for Face ID, fingerprint or a fresh code before bank, phone or sharing changes.',
    lock: 'Lock the app to try it',
    someoneElse: 'Someone else is signed in?',
  },
  personal: {
    title: 'Sign-in is personal',
    description: 'glyfa does not support shared logins. Each person signs in on their own device.',
    thisDevice: 'This device',
    activeNow: 'Active now',
    end: 'End',
    selected: 'Selected',
    loggedTitle: 'Ending a session is logged',
    loggedBody: 'The device and time are recorded, and you can correct your record from an auditable action.',
    submit: 'End session and log it',
    cancel: 'Cancel',
    noOthers: 'No other devices are signed in.',
    loadFailed: 'We could not load your devices.',
    retry: 'Try again',
  },
  ended: {
    title: 'Session ended',
    description: 'The other device is signed out.',
    loggedTitle: 'Incident logged',
    logged: (device: string, when: string, actor: string, role: string) => `${device} · ${when} · by ${actor} (${role}).`,
    back: 'Back to security',
  },
  unlock: {
    title: (name: string) => `Welcome back, ${name}`,
    withPasskey: 'Unlock with Face ID',
    withCode: 'Use a code instead',
    footnote: 'glyfa asks again before you change your bank account or share your record.',
  },
  noMatch: {
    title: "Face ID didn't match",
    description: 'Try again, or use a one-time code.',
    calloutTitle: 'Not unlocked',
    calloutBody: 'glyfa stays locked until the check passes.',
    retry: 'Try Face ID again',
    withCode: 'Use a code instead',
  },
  code: {
    title: 'Enter your code',
    description: 'We send it to WhatsApp first. If it does not arrive, we send a text.',
    label: `${UNLOCK_CODE_LENGTH}-digit code`,
    sentTo: (phone: string) => `Code sent to ${phone}.`,
    wrong: 'That code is not right. Check it and try again.',
    submit: 'Unlock',
    resend: 'Resend by text',
    resent: { title: 'New code sent by text' },
  },
  done: {
    title: "You're in",
    description: (name: string) => `Welcome back, ${name}.`,
    calloutTitle: 'Unlocked',
    viaPasskey: 'Face ID matched.',
    viaCode: 'Code accepted.',
    goHome: 'Go to my business',
  },
  toasts: {
    passkeyFailed: { title: 'Face ID or fingerprint was not turned on' },
    shortcutChanged: (title: string, enabled: boolean) => ({ title: `${title} turned ${enabled ? 'on' : 'off'}` }),
    shortcutFailed: { title: 'The setting was not changed' },
  },
  devOnly: 'Dev only',
  devPretendPasskey: 'Pretend this device has Face ID',
  devNextFails: 'Next Face ID check fails',
} as const;
