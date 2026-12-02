import { useNavigate } from 'react-router';
import { Button } from '@/components/ui/Button';
import { ActionRow, ListRow, Pill } from '@/components/ui/ListRow';
import { homeCopy } from '@/data/homeCopy';
import { staffCopy } from '@/data/teamCopy';
import { formatBookingDay } from '@/flows/home/homeRules';
import type { HomeBooking } from '@/services/homeTypes';

interface StaffHomeBodyProps {
  bookings: HomeBooking[];
  /** owner's "See what Chioma sees": same screen, nothing can be opened or changed */
  preview?: boolean;
}

// staff Home below the greeting (M-45): their own bookings, ask the owner, and the areas they
// can't open. shared by the real staff Home and the owner's preview
export function StaffHomeBody({ bookings, preview = false }: StaffHomeBodyProps) {
  const navigate = useNavigate();

  return (
    <>
      {bookings.length === 0 ? (
        <p className="font-body text-[13px] text-[#5b6475]">{staffCopy.noBookings}</p>
      ) : (
        <ul className="flex flex-col gap-2.5">
          {bookings.map((booking) => {
            const props = {
              title: formatBookingDay(booking.startsAt),
              description: staffCopy.booking.title(booking.service, booking.customerFirstName),
              trailing: (
                <Pill tone={booking.status === 'confirmed' ? 'success' : 'neutral'}>{homeCopy.status[booking.status]}</Pill>
              ),
            };
            return (
              <li key={booking.id}>
                {preview ? <ListRow {...props} /> : <ActionRow {...props} onClick={() => navigate(`/app/bookings/${booking.id}`)} />}
              </li>
            );
          })}
        </ul>
      )}

      {!preview && (
        <Button variant="outline" fullWidth className="mt-4 lg:h-10 lg:text-[13px]" onClick={() => navigate('/app/ask-owner')}>
          {staffCopy.askOwner}
        </Button>
      )}

      <h2 className="font-head mt-6 mb-2.5 text-[13px] font-semibold text-[#0b0f19]">{staffCopy.notAvailable}</h2>
      <ul className="flex flex-col gap-2.5">
        {staffCopy.lockedRows.map((row) => (
          <li key={row.title}>
            {preview ? (
              <ListRow title={row.title} description={row.description} className="border-[#e8e2a8] bg-[#fefde8]" />
            ) : (
              <ActionRow
                title={row.title}
                description={row.description}
                className="border-[#e8e2a8] bg-[#fefde8]"
                onClick={() => navigate('/app/locked')}
              />
            )}
          </li>
        ))}
      </ul>
    </>
  );
}
