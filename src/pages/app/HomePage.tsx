import { useState } from 'react';
import { useNavigate } from 'react-router';
import { useAppData } from '@/components/app/AppShell';
import { GreetingBanner } from '@/components/app/GreetingBanner';
import { Button } from '@/components/ui/Button';
import { Callout } from '@/components/ui/Callout';
import { FeedbackModal } from '@/components/ui/FeedbackModal';
import { ActionRow, ListRow, Pill } from '@/components/ui/ListRow';
import { QUICK_ACTION_ICON_URLS } from '@/data/assets';
import { homeCopy } from '@/data/homeCopy';
import {
  canShareBookingLink,
  firstUnfinishedSetupItem,
  formatBookingDay,
  formatBookingTime,
  formatShortDate,
  greetingFor,
  isSetupFinished,
  isSetupItemDone,
  SETUP_ITEMS,
  type SetupItem,
} from '@/flows/home/homeRules';
import { cn } from '@/lib/cn';
import type { HomeBooking, HomeSummary, SetupProgress } from '@/services/homeTypes';
import { usePageTitle } from './usePageTitle';

const SETUP_ROUTES: Record<SetupItem, string> = {
  profile: '/app/profile',
  services: '/app/services',
  payout: '/app/payout',
};

export function HomePage() {
  const { business, home } = useAppData();
  usePageTitle('Home');
  const name = business.viewer.displayName;
  const businessName = business.profile.name ?? '';

  if (home.role === 'staff') return <StaffHome name={name} bookings={home.myBookings} />;
  if (!isSetupFinished(home.setup)) return <SetupHome name={name} businessName={businessName} setup={home.setup} />;
  return <DailyHome name={name} home={home} />;
}

function SetupHome({ name, businessName, setup }: { name: string; businessName: string; setup: SetupProgress }) {
  const navigate = useNavigate();
  const [gateOpen, setGateOpen] = useState(false);
  const copy = homeCopy.setup;

  function rowDescription(item: SetupItem) {
    switch (item) {
      case 'profile':
        return copy.rows.profile.description(setup.profileDone, setup.profileTotal);
      case 'services':
        return setup.servicesCount > 0 ? copy.rows.services.doneDescription(setup.servicesCount) : copy.rows.services.description;
      case 'payout':
        return setup.payoutAdded ? copy.rows.payout.doneDescription : copy.rows.payout.description;
    }
  }

  return (
    <div className="animate-step flex flex-col">
      <GreetingBanner title={`${greetingFor(new Date())}, ${name}`} subtitle={businessName} />

      <div className="mt-5 mb-3 flex items-center gap-3">
        <h2 className="font-head text-[13px] font-semibold text-[#0b0f19]">{copy.title}</h2>
        {/* design: one dash per business profile detail, filled when set; the latest one is longer */}
        <div role="img" aria-label={copy.progress(setup.profileDone, setup.profileTotal)} className="flex items-center gap-1">
          {Array.from({ length: setup.profileTotal }, (_, index) => {
            const filled = index < setup.profileDone;
            const latest = index === setup.profileDone - 1;
            return (
              <span
                key={index}
                className={cn(
                  'h-[3px] rounded-full transition-[width,background-color] duration-300',
                  latest ? 'w-7' : 'w-3.5',
                  filled ? 'bg-[#0b0f19]' : 'bg-[#e4e7ec]',
                )}
              />
            );
          })}
        </div>
      </div>

      <ul className="flex flex-col gap-2.5">
        {SETUP_ITEMS.map((item) => {
          const itemDone = isSetupItemDone(setup, item);
          return (
            <li key={item}>
              <ActionRow
                title={copy.rows[item].title}
                description={rowDescription(item)}
                onClick={() => navigate(SETUP_ROUTES[item])}
                trailing={<Pill tone={itemDone ? 'success' : 'neutral'}>{itemDone ? copy.done : copy.toDo}</Pill>}
              />
            </li>
          );
        })}
      </ul>

      {/* design: on desktop two slim buttons side by side */}
      <div className="mt-6 flex flex-col gap-3 lg:mt-5 lg:flex-row">
        <Button
          fullWidth
          className="lg:h-8 lg:w-[260px] lg:text-[13px] lg:shadow-[0_3px_0_#0b0f19]"
          onClick={() => {
            const next = firstUnfinishedSetupItem(setup);
            if (next) navigate(SETUP_ROUTES[next]);
          }}
        >
          {copy.continue}
        </Button>
        <Button
          variant="outline"
          fullWidth
          className="lg:h-8 lg:w-[260px] lg:text-[13px]"
          onClick={() => (canShareBookingLink(setup) ? navigate('/app/booking-link') : setGateOpen(true))}
        >
          {copy.shareLink}
        </Button>
      </div>

      {/* gates, not walls: the booking link needs at least one service */}
      <FeedbackModal
        open={gateOpen}
        title={homeCopy.gate.title}
        description={homeCopy.gate.description}
        primaryLabel={homeCopy.gate.addService}
        secondaryLabel={homeCopy.gate.notNow}
        onPrimary={() => navigate('/app/services')}
        onClose={() => setGateOpen(false)}
        className="text-center"
      />
    </div>
  );
}

function DailyHome({ name, home }: { name: string; home: Extract<HomeSummary, { role: 'owner' }> }) {
  const navigate = useNavigate();
  const copy = homeCopy.daily;
  const actions = [
    { key: 'logJob', label: copy.quickActions.logJob, icon: QUICK_ACTION_ICON_URLS.logJob, to: '/app/log-job' },
    { key: 'addBooking', label: copy.quickActions.addBooking, icon: QUICK_ACTION_ICON_URLS.addBooking, to: '/app/add-booking' },
    { key: 'shareLink', label: copy.quickActions.shareLink, icon: QUICK_ACTION_ICON_URLS.shareLink, to: '/app/booking-link' },
  ] as const;
  const stats = [
    { value: String(home.month.jobsDone), label: copy.jobsDone },
    { value: String(home.month.repeatCustomers), label: copy.repeatCustomers },
    { value: copy.trend[home.month.trend], label: copy.onLastMonth },
  ];

  return (
    <div className="animate-step flex flex-col">
      <GreetingBanner
        title={`${greetingFor(new Date())}, ${name}`}
        subtitle={copy.todayLine(formatShortDate(new Date()), home.today.length)}
      />

      <div className="mt-4 grid grid-cols-3 gap-2.5">
        {actions.map((action) => (
          <button
            key={action.key}
            type="button"
            onClick={() => navigate(action.to)}
            className="font-head flex flex-col items-center gap-2 rounded-[14px] border border-[#e4e7ec] bg-white px-2 py-3.5 text-[12.5px] font-semibold text-[#0b0f19] transition hover:border-[#0b0f19] active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0b0f19] focus-visible:ring-offset-2"
          >
            <img src={action.icon} alt="" className="h-[43px] w-[43px]" />
            {action.label}
          </button>
        ))}
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <section>
          <h2 className="font-head mb-2.5 text-[13px] font-semibold text-[#0b0f19]">{copy.today}</h2>
          {home.today.length === 0 ? (
            <p className="font-body text-[13px] text-[#5b6475]">{copy.noBookings}</p>
          ) : (
            <BookingList bookings={home.today} title={(booking) => `${formatBookingTime(booking.startsAt)} · ${booking.service}`} description={(booking) => booking.customerFirstName} />
          )}
        </section>

        <section>
          <h2 className="font-head mb-2.5 text-[13px] font-semibold text-[#0b0f19]">{copy.thisMonth}</h2>
          {/* counts only, no scores (design note) */}
          <div className="grid grid-cols-3 gap-2.5">
            {stats.map((stat) => (
              <div key={stat.label} className="rounded-[12px] bg-[#f2f4f7] px-2 py-3 text-center">
                <p className="font-head text-[18px] font-bold text-[#0b0f19]">{stat.value}</p>
                <p className="font-body mt-0.5 text-[11.5px] leading-[1.3] text-[#5b6475]">{stat.label}</p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

function StaffHome({ name, bookings }: { name: string; bookings: HomeBooking[] }) {
  const copy = homeCopy.staff;
  return (
    <div className="animate-step flex flex-col">
      <GreetingBanner title={copy.greeting(name)} subtitle={copy.subtitle} />

      <span className="font-head mt-4 mb-3 self-start rounded-full border-[1.5px] border-[#0b0f19] bg-[#eeff00] px-2.5 py-0.5 text-[12px] font-semibold text-[#0b0f19]">
        {copy.signedInAs(name)}
      </span>

      {bookings.length === 0 ? (
        <p className="font-body text-[13px] text-[#5b6475]">{copy.noBookings}</p>
      ) : (
        <BookingList
          bookings={bookings}
          title={(booking) => formatBookingDay(booking.startsAt)}
          description={(booking) => copy.bookingTitle(booking.service, booking.customerFirstName)}
        />
      )}

      <Callout tone="notice" title={copy.ownerOnlyTitle} className="mt-4">
        {copy.ownerOnlyBody}
      </Callout>
    </div>
  );
}

function BookingList({
  bookings,
  title,
  description,
}: {
  bookings: HomeBooking[];
  title: (booking: HomeBooking) => string;
  description: (booking: HomeBooking) => string;
}) {
  return (
    <ul className="flex flex-col gap-2.5">
      {bookings.map((booking) => (
        <li key={booking.id}>
          <ListRow
            title={title(booking)}
            description={description(booking)}
            trailing={
              <Pill tone={booking.status === 'confirmed' ? 'success' : 'neutral'}>{homeCopy.status[booking.status]}</Pill>
            }
          />
        </li>
      ))}
    </ul>
  );
}
