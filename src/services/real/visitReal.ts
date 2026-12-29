// TODO(backend): only GET /business/calendar exists for bookings (2026-12-29). moving, cancelling,
// marking whether someone came and offering a next visit aren't in the API yet, so every call here
// says so. the 'bookings' switch stays off until they are

import { AuthApiError } from '../authTypes';
import type { VisitApi } from '../visitTypes';

const notYet = (what: string) => () => Promise.reject(new AuthApiError('server', `${what} is not available yet`));

export const realVisitApi: VisitApi = {
  getVisit: notYet('Opening a visit'),
  freeTimes: notYet('Free times'),
  proposeMove: notYet('Moving a visit'),
  remindMove: notYet('Reminding the customer'),
  withdrawMove: notYet('Taking back a new time'),
  cancelVisit: notYet('Cancelling a visit'),
  markCame: notYet('Marking a visit'),
  markNoShow: notYet('Marking a visit'),
  offerNext: notYet('Booking a next visit'),
  remindWaiting: notYet('Reminding the customer'),
  freeWaiting: notYet('Freeing a time'),
};
