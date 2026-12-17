// there's no bookings route yet, but GET /business/services/staff/{id}/services lists each
// person's upcoming ones, with the customer

import { formatPhoneForDisplay } from '@/lib/phone';
import type { CalendarBooking } from '../availabilityTypes';
import type { ApiStaffServices } from './serviceReal';

/** the name isn't always known, the number they booked with is */
const customerName = (booking: { customerName?: string | null; customerPhoneNumber: string }) => booking.customerName?.trim().split(/\s+/)[0] || formatPhoneForDisplay(booking.customerPhoneNumber);

/** upcoming bookings with how long each keeps its person busy, soonest first */
export function upcomingOf({ staffMember, services }: ApiStaffServices) {
  return services
    .flatMap((service) =>
      (service.upcomingBookings ?? []).map((item) => ({
        serviceId: service.serviceId,
        archived: Boolean(service.archivedAt),
        busyUntil: item.blockedUntil ?? item.endsAt,
        booking: {
          id: item.bookingId,
          startsAt: item.startsAt,
          endsAt: item.endsAt,
          service: service.name,
          customerFirstName: customerName(item),
          // only scheduled bookings come back
          status: 'confirmed',
          staffId: staffMember.id,
          staffName: staffMember.name,
          customerPhone: item.customerPhoneNumber,
        } satisfies CalendarBooking,
      })),
    )
    .sort((a, b) => a.booking.startsAt.localeCompare(b.booking.startsAt));
}
