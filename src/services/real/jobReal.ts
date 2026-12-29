// TODO(backend): no job endpoints yet (2026-12-29): starting, stock used, extras, finishing and the
// customer's confirmation aren't in the API. once finishing exists, it records how they paid with
// recordCustomerPayment (paymentReal.ts, POST /payments/customer-payments, live). until then every
// call here says so. stays off with 'bookings'

import { AuthApiError } from '../authTypes';
import type { JobApi } from '../jobTypes';

const notYet = (what: string) => () => Promise.reject(new AuthApiError('server', `${what} is not available yet`));

export const realJobApi: JobApi = {
  startJob: notYet('Starting a job'),
  setStock: notYet('Changing the stock used'),
  addExtra: notYet('Adding an extra'),
  removeExtra: notYet('Removing an extra'),
  finishJob: notYet('Finishing a job'),
  askToConfirm: notYet('Asking the customer to confirm'),
  remind: notYet('Reminding the customer'),
};
