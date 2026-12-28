import { ListRowsSkeleton } from '@/components/ui/Skeleton';
import { customerBookingCopy as copy } from '@/data/customerBookingCopy';
import { formatSoon } from '@/lib/lagosTime';
import { cn } from '@/lib/cn';
import type { BookableService, Provider } from '@/services/customerBookingTypes';
import { LoadFailed } from '../customers/LoadFailed';
import { formatNaira } from '../services/serviceRules';
import { useBooking } from './bookingDraft';
import { earliestFree } from './bookingRules';
import { BookingBar, ContinueIcon, DarkButton, Icon, InfoNote, PhoneProgress, Pill, Radio, StepHeading } from './BookingParts';
import { PersonAvatar } from './PersonAvatar';
import { useProviders } from './useBookingData';
import users from '@/assets/icons/solar-users.svg';

const who = copy.who;

// C.3: anyone, or one of the people who do the service
export function WhoStep({ service }: { service: BookableService }) {
  const { draft, update, go } = useBooking();
  const providers = useProviders(service.id);

  function pick(memberId: string | null) {
    // a different person has different times
    if (memberId !== draft.memberId) update({ memberId, date: null, startsAt: null });
  }

  return (
    <>
      <div className="flex min-w-0 flex-1 flex-col gap-[22px]">
        <PhoneProgress step={2} />
        <StepHeading title={who.title} />
        {providers.state.status === 'failed' ? (
          <LoadFailed message={copy.loadFailed} retryLabel={copy.retry} onRetry={providers.retry} />
        ) : providers.state.status === 'ready' ? (
          <People people={providers.state.data} picked={draft.memberId} onPick={pick} serviceName={service.name} />
        ) : (
          providers.showSkeleton && <ListRowsSkeleton rows={4} withPill={false} />
        )}
      </div>
      <BookingBar
        title={copy.summary.servicePrice(service.name, formatNaira(service.price))}
        line={draft.memberId ? (providers.state.status === 'ready' ? providers.state.data.find((p) => p.id === draft.memberId)?.name : undefined) : who.anyone}
        action={
          <DarkButton onClick={() => go('time')}>
            {copy.continue}
            <ContinueIcon />
          </DarkButton>
        }
      />
    </>
  );
}

function People({ people, picked, onPick, serviceName }: { people: Provider[]; picked: string | null; onPick: (id: string | null) => void; serviceName: string }) {
  const earliest = earliestFree(people);
  return (
    <div role="radiogroup" aria-label={who.title} className="flex flex-col gap-[22px]">
      <button
        type="button"
        role="radio"
        aria-checked={picked === null}
        onClick={() => onPick(null)}
        className={cn(
          'flex items-center gap-3.5 rounded-[20px] border-[1.5px] px-[18px] py-4 text-left transition-colors duration-200',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#070b19] focus-visible:ring-offset-2',
          picked === null ? 'border-[#070b19] bg-[#faffcc]' : 'border-[#e2e4e9] bg-white hover:border-[#a6abb2]',
        )}
      >
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#eeff00]">
          <Icon src={users} className="h-[22px] w-[22px]" />
        </span>
        <span className="font-body flex min-w-0 flex-1 flex-col gap-1">
          <span className="flex flex-wrap items-center gap-2">
            <span className="text-[16px] leading-[19px] font-semibold text-[#070b19]">{who.anyone}</span>
            <Pill tone="yellow">{who.fastest}</Pill>
          </span>
          <span className="text-[13px] text-[#666666]">{earliest ? who.earliest(formatSoon(earliest)) : who.noneSoon}</span>
        </span>
        <Radio on={picked === null} />
      </button>

      {people.length > 0 && (
        <div className="flex flex-col gap-3">
          <p className="font-body text-[13px] font-medium text-[#666666]">{who.orPick}</p>
          <div className="overflow-hidden rounded-[24px] bg-white shadow-[0_6px_20px_rgba(0,26,51,0.07)]">
            {people.map((person, index) => (
              <button
                key={person.id}
                type="button"
                role="radio"
                aria-checked={picked === person.id}
                onClick={() => onPick(person.id)}
                className={cn(
                  'flex w-full items-center gap-3.5 px-[18px] py-3.5 text-left transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#070b19] focus-visible:ring-inset',
                  index > 0 && 'border-t border-[#e2e4e9]',
                  picked === person.id ? 'bg-[#faffcc]' : 'hover:bg-[#f9fafb]',
                )}
              >
                <PersonAvatar person={person} className="h-12 w-12 text-[16px]" />
                <span className="font-body flex min-w-0 flex-1 flex-col gap-[3px]">
                  <span className="truncate text-[15px] font-semibold text-[#070b19]">{person.name}</span>
                  <span className="text-[13px] text-[#666666]">{person.nextFreeAt ? who.nextFree(formatSoon(person.nextFreeAt)) : who.noneSoon}</span>
                  {person.role === 'owner' && <span className="text-[12px] text-[#666666] italic">{who.owner}</span>}
                </span>
                <Radio on={picked === person.id} />
              </button>
            ))}
          </div>
        </div>
      )}
      <InfoNote>{who.onlyThose(serviceName)}</InfoNote>
    </div>
  );
}
