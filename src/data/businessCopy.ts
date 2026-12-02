// business profile copy (M-02), from the Figma designs

import { BUSINESS_NAME_MAX_LENGTH } from '@/services/businessTypes';

export const businessHeroCopy = {
  owner: {
    title: 'Your business, on record',
    description: 'Customers see these details on your booking page.',
  },
  saved: {
    title: 'Profile saved',
    description: 'Live on your booking page within one minute.',
  },
  staff: {
    title: 'Owner-only settings',
    description: 'Staff see bookings. The profile stays with the owner.',
  },
} as const;

// TODO(pm): the design shows these chips; sign-up uses a longer list (TRADES in authCopy). needs one final list
export const PROFILE_TRADES = ['Mechanic', 'Hairdresser', 'Makeup artist', 'Tailor', 'Electrician', 'Caterer'] as const;

export const businessCopy = {
  overview: {
    title: 'Business profile',
    setupDescription: 'These five things appear on your booking page.',
    completeDescription: 'All five are set. Click a row to change it.',
    completeDescriptionMobile: 'All five are set. Tap a row to change it.',
    progress: (done: number, total: number) => `${done} of ${total} done`,
    done: 'Done',
    toDo: 'To do',
    edit: 'Edit',
    continueSetup: 'Continue setup',
    reviewAndSave: 'Review and save',
    unsaved: 'You have changes that are not on your booking page yet.',
    viewBookingPage: 'View booking page',
    seeHistory: 'See change history',
    footnote: 'Changes show on your public booking page within one minute.',
    loadFailed: 'We could not load your profile.',
    retry: 'Try again',
    rows: {
      name: { title: 'Business name', hint: 'Add your business name' },
      trade: { title: 'Trade', hint: 'Pick what you do' },
      location: { title: 'Location', hint: 'Add your area' },
      hours: { title: 'Opening hours', hint: 'Set the days you work' },
      logo: { title: 'Logo', hint: 'Add a photo or use initials', photo: 'Added', initials: 'Using initials' },
    },
  },
  name: {
    title: 'Business name',
    description: 'Customers see this when they book you.',
    label: 'Business name',
    placeholder: "e.g. Ngozi's Hair Studio",
    helper: `Up to ${BUSINESS_NAME_MAX_LENGTH} characters.`,
    errors: {
      empty: 'Enter your business name to continue.',
      tooLong: `Keep it to ${BUSINESS_NAME_MAX_LENGTH} characters or fewer.`,
    },
    submit: 'Save name',
  },
  trade: {
    title: 'Your trade',
    description: 'Pick what fits. You can change it later.',
    label: 'What do you do?',
    other: 'Other',
    otherLabel: 'Describe your trade',
    otherHelper: 'Two or three words is enough.',
    errors: {
      none: 'Pick a trade to continue.',
      otherEmpty: 'Describe your trade to continue.',
    },
    submit: 'Save trade',
  },
  location: {
    title: 'Location',
    description: 'Customers use this to find you.',
    areaLabel: 'Area',
    areaHelper: 'Town or area.',
    areaError: 'Enter your town or area to continue.',
    landmarkLabel: 'Street or landmark (optional)',
    landmarkPlaceholder: 'e.g. Admiralty Way, near the roundabout',
    landmarkHelper: 'Helps customers who are new to the area.',
    shownTitle: 'Shown on your booking page',
    shownBody: 'Customers see this before they book.',
    submit: 'Save location',
  },
  hours: {
    title: 'Opening hours',
    description: 'Click a day to change its hours.',
    descriptionMobile: 'Tap a day to change its hours.',
    openToggle: (day: string) => `Open on ${day}`,
    editDay: (day: string) => `Change ${day} hours`,
    opens: 'Opens',
    closes: 'Closes',
    errors: {
      missing: 'Enter an opening and a closing time.',
      notATime: 'Pick a time from the list.',
      closesBeforeOpens: 'Closing time must be after opening time.',
    },
    saveDay: (day: string) => `Save ${day}`,
    submit: 'Save hours',
  },
  logo: {
    title: 'Your logo',
    description: 'Customers see it on your booking page.',
    dropTitle: 'Add your logo',
    dropHint: 'PNG or JPG, up to 5 MB',
    initialsHint: 'No logo yet? Customers will see your initials instead.',
    chooseFiles: 'Choose from files',
    chooseGallery: 'Choose from gallery',
    takePhoto: 'Take a photo',
    skip: 'Skip, use my initials',
    tooBig: { title: 'That photo is too big', body: 'Choose a photo under 5 MB, or take a new one.' },
    wrongType: { title: 'That file type is not supported', body: 'Choose a PNG or JPG photo.' },
    uploadFailed: { title: 'We could not upload that photo', body: 'Check your connection and try again.' },
    chooseAnother: 'Choose another photo',
    previewTitle: 'Looks good?',
    previewDescription: 'This is how your logo will look.',
    previewLoading: 'Loading your photo',
    uploading: (size: string) => `Uploading ${size}…`,
    uploadingAria: 'Uploading your logo',
    uploaded: 'Uploaded',
    useLogo: 'Use this logo',
    chooseAnotherShort: 'Choose another',
  },
  review: {
    title: 'Review and save',
    description: 'This is how your booking page will look.',
    submit: 'Save and publish',
    keepEditing: 'Keep editing',
    footnote: 'Live on your booking page within one minute. Every change is logged with your name and the time.',
  },
  saved: {
    title: 'Profile saved',
    description: 'Your booking page will show the new details within one minute.',
    savedBy: 'Saved by you',
    viewBookingPage: 'View booking page',
    backToProfile: 'Back to profile',
  },
  history: {
    title: 'Change history',
    description: 'Every change records who made it and when.',
    empty: 'No changes yet.',
    footnote: 'Only the owner can approve changes to these settings.',
    loadFailed: 'We could not load the change history.',
  },
  ownerOnly: {
    title: 'Only the owner can change this',
    description: (owner: string) =>
      `Business profile settings are managed by ${owner}, the owner. You can still see your bookings.`,
    goToBookings: 'Go to my bookings',
  },
  actor: (name: string, role: 'owner' | 'staff') => `${name} (${role})`,
  cancel: 'Cancel',
} as const;

// toasts aren't in M-02; motion and feedback are a frontend call (reuses the app's existing toast)
export const businessToastCopy = {
  saveFailed: { title: 'Your profile was not saved' },
  /** first time a field is set */
  fieldAdded: (label: string) => ({ title: `${label} added` }),
  /** a set field changed. the hint is for edits after setup, when the owner lands back on the overview */
  fieldUpdated: (label: string, withPublishHint: boolean) => ({
    title: `${label} updated`,
    description: withPublishHint ? 'Not live yet. Review and save to publish.' : undefined,
  }),
} as const;
