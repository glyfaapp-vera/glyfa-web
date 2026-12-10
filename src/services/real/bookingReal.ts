// TODO(backend): proposed paths, see README

import type { BookingActivity, BookingApi, BookingDetail } from '../bookingTypes';
import { apiRequest } from '../http';
import { call } from './authReal';

export const realBookingApi: BookingApi = {
  getBooking: (id) => call(() => apiRequest<BookingDetail>(`/bookings/${encodeURIComponent(id)}`)),
  markBooking: (id, mark) =>
    call(() => apiRequest<void>(`/bookings/${encodeURIComponent(id)}/mark`, { method: 'POST', body: { mark } })),
  getActivity: (id) => call(() => apiRequest<BookingActivity>(`/bookings/${encodeURIComponent(id)}/activity`)),
};
