// TODO(backend): no waitlist endpoints yet (2026-12-29): joining a full day, the 15-minute hold on a
// freed time, taking or skipping it, and the owner's list per day. stays off with 'customerBooking'

import { AuthApiError } from '../authTypes';
import type { WaitlistApi } from '../waitlistTypes';

const notYet = (what: string) => () => Promise.reject(new AuthApiError('server', `${what} is not available yet`));

export const realWaitlistApi: WaitlistApi = {
  join: notYet('The waitlist'),
  getEntry: notYet('The waitlist'),
  leave: notYet('Leaving the waitlist'),
  take: notYet('Taking the time'),
  skip: notYet('Skipping the time'),
  getDay: notYet('The waitlist'),
  // nobody waits until the API has a waitlist, so the calendar shows no count
  countDays: () => Promise.resolve({}),
  setAutoOffer: notYet('Changing the waitlist'),
};
