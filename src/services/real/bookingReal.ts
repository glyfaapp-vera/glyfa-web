// TODO(backend): proposed paths, see README

import type { BookingActivity, BookingApi, BookingDetail } from '../bookingTypes';
import { apiRequest } from '../http';
import { call } from './authReal';

const path = (id: string) => `/bookings/${encodeURIComponent(id)}`;

export const realBookingApi: BookingApi = {
  getBooking: (id) => call(() => apiRequest<BookingDetail>(path(id))),
  markBooking: (id, mark) => call(() => apiRequest<BookingDetail>(`${path(id)}/mark`, { method: 'POST', body: { mark } })),
  undoMark: (id) => call(() => apiRequest<BookingDetail>(`${path(id)}/mark`, { method: 'DELETE' })),
  requestChange: ({ bookingId, change, note }) => call(() => apiRequest<void>(`${path(bookingId)}/change-requests`, { method: 'POST', body: { change, note } })),
  getActivity: (id) => call(() => apiRequest<BookingActivity>(`${path(id)}/activity`)),
};
