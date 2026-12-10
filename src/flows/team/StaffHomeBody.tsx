import { useNavigate } from 'react-router';
import { Button } from '@/components/ui/Button';
import { PagedRows } from '@/components/ui/PagedList';
import { ActionRow, ListRow, Pill } from '@/components/ui/ListRow';
import { homeCopy } from '@/data/homeCopy';
import { staffCopy } from '@/data/teamCopy';
import { formatBookingDay } from '@/flows/home/homeRules';
import { useClientList } from '@/hooks/usePagedList';
import type { HomeBooking } from '@/services/homeTypes';

interface StaffHomeBodyProps {
  bookings: HomeBooking[];
  /** owner's preview, read-only */
  preview?: boolean;
}

// shared by staff Home and the owner's preview
export function StaffHomeBody({ bookings, preview = false }: StaffHomeBodyProps) {
  const navigate = useNavigate();
  // pages only, no search
  const list = useClientList(bookings);

  return (
    <>
      <PagedRows
        page={list.page}
        empty={staffCopy.noBookings}
        getKey={(booking) => booking.id}
        renderItem={(booking) => {
          const props = {
            title: formatBookingDay(booking.startsAt),
            description: staffCopy.booking.title(booking.service, booking.customerFirstName),
            trailing: <Pill tone={booking.status === 'confirmed' ? 'success' : 'neutral'}>{homeCopy.status[booking.status]}</Pill>,
          };
          return preview ? <ListRow {...props} /> : <ActionRow {...props} onClick={() => navigate(`/app/bookings/${booking.id}`)} />;
        }}
        onPage={list.goToPage}
        listRef={list.listRef}
      />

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
