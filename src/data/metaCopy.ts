// tab titles and search-result descriptions for the public pages. the site-wide
// description and the link preview text live in index.html
export const metaCopy = {
  landing: {
    title: 'glyfa · Keep proof of your work',
  },
  launch: {
    title: 'Join the waitlist · glyfa',
    joinedTitle: 'You’re on the list · glyfa',
    description: 'The booking and records app for businesses that run on word of mouth. Join the waitlist and we’ll text you when your spot opens.',
  },
  terms: {
    description: 'The terms for using glyfa to run your business, take bookings and deposits, and keep a record of your work.',
  },
  privacy: {
    description: 'How glyfa handles personal data: what we collect, why, who we share it with, how long we keep it and your rights.',
  },
  booking: {
    /** the tab while booking, before " · glyfa" */
    title: (name: string) => `${name}, book online`,
    description: (name: string) => `Book with ${name} on glyfa. See their services and pick a time that suits you.`,
  },
} as const;
