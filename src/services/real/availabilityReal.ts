// TODO(backend): proposed paths, see README

import type { AppliedChange, Availability, AvailabilityApi, AvailabilityChange, BlockResult, CalendarBooking, TeamPerson, TimeBlock } from '../availabilityTypes';
import { apiRequest } from '../http';
import { call } from './authReal';

const member = (memberId: string) => `/availability/${encodeURIComponent(memberId)}`;

/** separate endpoints so the server can limit staff to breaks and days off */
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

  getBlocks: (from, to, memberId) => {
    const query = new URLSearchParams({ from, to });
    if (memberId) query.set('memberId', memberId);
    return call(() => apiRequest<TimeBlock[]>(`/calendar/blocks?${query}`));
  },

  blockTime: (memberId, block) => call(() => apiRequest<BlockResult>(`${member(memberId)}/blocks`, { method: 'POST', body: block })),
};
