// TODO(backend): no endpoints for the customer's own booking yet (2026-12-29): opening it from the
// WhatsApp link, changing the time, cancelling, confirming or questioning the finished job, and
// finding a returning customer's last visit by their phone (C-14.0)

import { AuthApiError } from '../authTypes';
import type { CustomerVisitApi } from '../customerVisitTypes';

const notYet = (what: string) => () => Promise.reject(new AuthApiError('server', `${what} is not available yet`));

export const realCustomerVisitApi: CustomerVisitApi = {
  getVisit: notYet('Opening your booking'),
  changeTime: notYet('Changing the time'),
  cancel: notYet('Cancelling'),
  confirmJob: notYet('Confirming'),
  reportIssue: notYet('Sending this'),
  getRebook: notYet('Booking again'),
  rebook: notYet('Booking again'),
  findReturning: notYet('Finding your last visit'),
  resendReturning: notYet('Sending the code'),
  verifyReturning: notYet('Checking the code'),
  getContactPrefs: notYet('Your choices'),
  saveContactPrefs: notYet('Saving your choices'),
};
