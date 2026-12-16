import { staffBookingCopy } from '@/data/staffBookingCopy';
import type { HomeBooking } from '@/services/homeTypes';
import { BookingGroups } from '../staffBookings/BookingGroups';
import { LockedRows } from '../staffBookings/StaffHome';

/** the owner's preview of a staff member's Home. nothing in it can be opened or marked */
export function StaffHomePreview({ bookings }: { bookings: HomeBooking[] }) {
  const copy = staffBookingCopy.home;
  return (
    <>
      {bookings.length > 0 ? <BookingGroups bookings={bookings} compact /> : <p className="font-body text-[13px] text-[#5b6475]">{copy.empty}</p>}
      <h2 className="font-head mt-6 mb-2.5 text-[16px] font-semibold text-[#070b19]">{copy.lockedTitle}</h2>
      <LockedRows />
    </>
  );
}
