// TODO(backend): paths and shapes are a proposal (see README, "Working hours and days off").
// only this file needs updating, screens only see AvailabilityApi

import type { AppliedChange, Availability, AvailabilityApi, AvailabilityChange, CalendarBooking, TeamPerson } from '../availabilityTypes';
import { apiRequest } from '../http';
import { call } from './authReal';

const member = (memberId: string) => `/availability/${encodeURIComponent(memberId)}`;

/** each kind of change has its own endpoint, so the server can allow staff only breaks and days off */
function changeRequest(memberId: string, change: AvailabilityChange) {
  switch (change.kind) {
    case 'weekly':
      return { path: `${member(memberId)}/weekly`, method: 'PUT' as const, body: { weekly: change.weekly, breaks: change.breaks } };
    case 'breaks':
      return { path: `${member(memberId)}/breaks`, method: 'PUT' as const, body: { breaks: change.breaks } };
    case 'days-off':
      return { path: `${member(memberId)}/days-off`, method: 'POST' as const, body: { from: change.from, to: change.to, reason: change.reason } };
  }
}

export const realAvailabilityApi: AvailabilityApi = {
  listPeople: () => call(() => apiRequest<TeamPerson[]>('/availability/people')),

  getAvailability: (memberId) => call(() => apiRequest<Availability>(member(memberId))),

  getBookings: (from, to, memberId) => {
    const query = new URLSearchParams({ from, to });
    if (memberId) query.set('memberId', memberId);
    return call(() => apiRequest<CalendarBooking[]>(`/calendar/bookings?${query}`));
  },

  checkChange: (memberId, change) =>
    call(async () => {
      const { clashes } = await apiRequest<{ clashes: CalendarBooking[] }>(`${member(memberId)}/check`, { method: 'POST', body: change });
      return clashes;
    }),

  applyChange: (memberId, change, onClash) => {
    const request = changeRequest(memberId, change);
    return call(() => apiRequest<AppliedChange>(request.path, { method: request.method, body: { ...request.body, onClash } }));
  },

  getOpenTimes: (memberId, date) =>
    call(async () => {
      const { times } = await apiRequest<{ times: string[] }>(`${member(memberId)}/open-times?date=${encodeURIComponent(date)}`);
      return times;
    }),
};
