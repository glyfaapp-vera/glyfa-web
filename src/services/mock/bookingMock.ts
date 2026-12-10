// staff is Chioma (b1, b3, b5 to b14). b2 is Blessing's, so staff get forbidden on it

import { AuthApiError } from '../authTypes';
import type { BookingApi, BookingDetail } from '../bookingTypes';
import { mockBusinessControls } from './businessMock';
import { depositAmount } from '@/flows/services/serviceRules';
import { MOCK_CALENDAR_BOOKINGS } from './availabilityMock';
import { mockServiceCatalog } from './serviceMock';
import { ledger, seedActivity } from './slotLedger';
import { MOCK_SIGNED_IN_STAFF_ID, MOCK_STAFF_BOOKINGS, mockShowPhonesToStaff } from './teamMock';

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

const PHONES: Record<string, string> = { b1: '+2348025556748', b2: '+2348096661234', b3: '+2348071239876' };

function find(id: string) {
  for (const [memberId, bookings] of Object.entries(MOCK_STAFF_BOOKINGS)) {
    const booking = bookings.find((item) => item.id === id);
    if (booking) return { booking, memberId };
  }
  // the calendar's other bookings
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

  async getActivity(id) {
    await wait(400);
    if (mockBusinessControls.getRole() === 'staff') throw new AuthApiError('forbidden', 'Only the owner sees booking activity');
    const booking = MOCK_CALENDAR_BOOKINGS.find((item) => item.id === id);
    if (!booking) throw new AuthApiError('not-found', 'Booking not found');
    if (!ledger.activity.has(id)) {
      const service = mockServiceCatalog().find((item) => item.name === booking.service);
      // c1 is Tola's 2pm today, the one paid twice in M-15.6
      seedActivity(id, booking.startsAt, service ? depositAmount(service) : 0, id === 'c1');
    }
    const { customerFirstName, service, staffName, startsAt, endsAt } = booking;
    return structuredClone({ id, customerFirstName, service, staffName, startsAt, endsAt, events: ledger.activity.get(id) ?? [] });
  },

  async markBooking(id) {
    await wait(500);
    if (!find(id)) throw new AuthApiError('server', 'Booking not found');
  },
};
