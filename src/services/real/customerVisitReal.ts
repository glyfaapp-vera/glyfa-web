// TODO(backend): no endpoints for the customer's own booking yet (2026-12-29): opening it from the
// WhatsApp link, changing the time, cancelling, and confirming or questioning the finished job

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
  getContactPrefs: notYet('Your choices'),
  saveContactPrefs: notYet('Saving your choices'),
};
