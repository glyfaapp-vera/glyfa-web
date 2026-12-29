// TODO(backend): no booking-message or contact-preference endpoints yet (2026-12-29): the monthly
// allowance, turning reminders on and off, the wording, what was sent about a visit, and what each
// customer chose. the 'messages' switch stays off until they exist

import { AuthApiError } from '../authTypes';
import type { MessageApi } from '../messageTypes';

const notYet = (what: string) => () => Promise.reject(new AuthApiError('server', `${what} is not available yet`));

export const realMessageApi: MessageApi = {
  getSettings: notYet('Booking messages'),
  setOn: notYet('Turning a message on or off'),
  saveWording: notYet('Saving a message'),
  resetWording: notYet('Resetting a message'),
  listSent: notYet('Messages sent'),
  listSentToCustomer: notYet('Messages sent'),
  // nobody has chosen yet, so the consent switch shows as before
  getCustomerPrefs: () => Promise.resolve(null),
};
