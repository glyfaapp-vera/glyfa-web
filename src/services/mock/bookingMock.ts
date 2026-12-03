// fake booking details. staff are Chioma: b1 and b3 are hers, b2 is Blessing's, so opening it
// as staff is refused. customer numbers only come back for staff when the owner shows them

import { AuthApiError } from '../authTypes';
import type { BookingApi, BookingDetail } from '../bookingTypes';
import { mockBusinessControls } from './businessMock';
import { MOCK_CALENDAR_BOOKINGS } from './availabilityMock';
import { MOCK_SIGNED_IN_STAFF_ID, MOCK_STAFF_BOOKINGS, mockShowPhonesToStaff } from './teamMock';

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

const PHONES: Record<string, string> = { b1: '+2348025556748', b2: '+2348096661234', b3: '+2348071239876' };

function find(id: string) {
  for (const [memberId, bookings] of Object.entries(MOCK_STAFF_BOOKINGS)) {
    const booking = bookings.find((item) => item.id === id);
    if (booking) return { booking, memberId };
  }
  // the calendar's other bookings (M-16)
  const extra = MOCK_CALENDAR_BOOKINGS.find((item) => item.id === id);
  if (!extra) return null;
  const { id: bookingId, startsAt, service, customerFirstName, status } = extra;
  return { booking: { id: bookingId, startsAt, service, customerFirstName, status }, memberId: extra.staffId };
}

export const mockBookingApi: BookingApi = {
  async getBooking(id) {
    await wait(400);
    const found = find(id);
    if (!found) throw new AuthApiError('not-found', 'Booking not found');
    const staff = mockBusinessControls.getRole() === 'staff';
    if (staff && found.memberId !== MOCK_SIGNED_IN_STAFF_ID) throw new AuthApiError('forbidden', 'Not your booking');
    const shown = mockShowPhonesToStaff();
    const detail: BookingDetail = {
      ...found.booking,
      customerPhone: !staff || shown ? (PHONES[id] ?? null) : null,
      phonesShownToStaff: shown,
    };
    return structuredClone(detail);
  },

  async markBooking(id) {
    await wait(500);
    if (!find(id)) throw new AuthApiError('server', 'Booking not found');
  },
};
