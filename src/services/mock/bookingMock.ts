// staff is Chioma (b1, b3, b5 to b14). b2 is Blessing's, so staff get forbidden on it and the owner sees the attempt

import { AuthApiError } from '../authTypes';
import type { BookingApi, BookingDetail, BookingMark } from '../bookingTypes';
import { canMark } from '@/flows/staffBookings/visitMarks';
import { formatBookingTime } from '@/flows/home/homeRules';
import { mockBusinessControls } from './businessMock';
import { depositAmount } from '@/flows/services/serviceRules';
import { MOCK_CALENDAR_BOOKINGS } from './availabilityMock';
import { mockServiceCatalog } from './serviceMock';
import { ledger, seedActivity } from './slotLedger';
import { MOCK_SIGNED_IN_STAFF_ID, MOCK_STAFF_BOOKINGS, mockShowPhonesToStaff } from './teamMock';
import { logTeamActivity, marksOf, setMarks, withMarks } from './visitStore';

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

const isStaff = () => mockBusinessControls.getRole() === 'staff';
const actor = () => (isStaff() ? { actorName: 'Chioma', actorRole: 'staff' as const } : { actorName: 'Ngozi', actorRole: 'owner' as const });

type Found = NonNullable<ReturnType<typeof find>>;

function toDetail({ booking, memberId }: Found): BookingDetail {
  const slot = MOCK_CALENDAR_BOOKINGS.find((item) => item.id === booking.id);
  const shown = mockShowPhonesToStaff();
  const staff = isStaff();
  return structuredClone({
    ...withMarks(booking),
    endsAt: slot?.endsAt ?? new Date(Date.parse(booking.startsAt) + 60 * 60_000).toISOString(),
    staffName: slot?.staffName ?? '',
    mine: memberId === (staff ? MOCK_SIGNED_IN_STAFF_ID : 'm1'),
    customerPhone: !staff || shown ? (PHONES[booking.id] ?? null) : null,
    phonesShownToStaff: shown,
  });
}

/** the booking, or a refusal the owner can see in team activity */
function open(id: string, tried: (customer: string) => string): Found {
  const found = find(id);
  if (!found) throw new AuthApiError('not-found', 'Booking not found');
  if (isStaff() && found.memberId !== MOCK_SIGNED_IN_STAFF_ID) {
    logTeamActivity({ ...actor(), kind: 'refused', summary: tried(found.booking.customerFirstName) });
    throw new AuthApiError('forbidden', 'Not your booking');
  }
  return found;
}

const about = ({ booking, memberId }: Found) => ({ service: booking.service, startsAt: booking.startsAt, staffId: memberId });
const MARK_WORDS: Record<BookingMark, string> = { arrived: 'arrived', done: 'done', 'no-show': 'no-show' };

export const mockBookingApi: BookingApi = {
  async getBooking(id) {
    await wait(400);
    return toDetail(open(id, (customer) => `tried to open ${customer}’s booking`));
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

  async markBooking(id, mark) {
    await wait(500);
    const found = open(id, (customer) => `tried to mark ${customer} ${MARK_WORDS[mark]}`);
    const { booking } = found;
    const now = new Date();
    const marks = marksOf(booking) ?? { arrivedAt: null, doneAt: null, noShowAt: null };
    if (!canMark({ ...booking, marks }, mark, now)) throw new AuthApiError('conflict', 'This can’t be marked now');
    const at = now.toISOString();
    setMarks(booking, { ...marks, ...(mark === 'arrived' ? { arrivedAt: at, arrivedBy: actor().actorName } : mark === 'done' ? { doneAt: at, doneBy: actor().actorName } : { noShowAt: at }) });
    logTeamActivity({ ...actor(), kind: 'change', summary: `marked ${booking.customerFirstName} ${MARK_WORDS[mark]}`, booking: about(found) });
    return toDetail(found);
  },

  async undoMark(id) {
    await wait(400);
    const found = open(id, (customer) => `tried to change ${customer}’s booking`);
    const { booking } = found;
    const marks = marksOf(booking);
    const mark: BookingMark | null = marks?.noShowAt ? 'no-show' : marks?.doneAt ? 'done' : marks?.arrivedAt ? 'arrived' : null;
    if (!marks || !mark) throw new AuthApiError('conflict', 'Nothing is marked');
    setMarks(booking, mark === 'done' ? { ...marks, doneAt: null, doneBy: undefined } : null);
    logTeamActivity({ ...actor(), kind: 'change', summary: `took back “${MARK_WORDS[mark]}” for ${booking.customerFirstName}`, booking: about(found) });
    return toDetail(found);
  },

  async requestChange({ bookingId, change, note }) {
    await wait(500);
    if (!isStaff()) throw new AuthApiError('forbidden', 'Owners change bookings themselves');
    const found = open(bookingId, (customer) => `tried to change ${customer}’s booking`);
    const { customerFirstName, startsAt } = found.booking;
    const visit = `${customerFirstName}’s ${formatBookingTime(startsAt)}`;
    const asked = { move: `asked to move ${visit}`, give: `asked to give ${visit} to someone else`, cancel: `asked to cancel ${visit}` }[change];
    logTeamActivity({ ...actor(), kind: 'request', summary: asked, booking: about(found), note: note.trim() || undefined });
  },
};
