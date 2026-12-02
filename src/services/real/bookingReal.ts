// TODO(backend): proposal (see README, "Team"). only this file needs updating

import type { BookingApi, BookingDetail } from '../bookingTypes';
import { apiRequest } from '../http';
import { call } from './authReal';

export const realBookingApi: BookingApi = {
  getBooking: (id) => call(() => apiRequest<BookingDetail>(`/bookings/${encodeURIComponent(id)}`)),
  markBooking: (id, mark) =>
    call(() => apiRequest<void>(`/bookings/${encodeURIComponent(id)}/mark`, { method: 'POST', body: { mark } })),
};
