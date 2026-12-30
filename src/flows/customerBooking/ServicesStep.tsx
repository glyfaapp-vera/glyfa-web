import { useState } from 'react';
import { customerBookingCopy as copy } from '@/data/customerBookingCopy';
import { cn } from '@/lib/cn';
import type { BookableService } from '@/services/customerBookingTypes';
import { canOpenVisits } from '@/services/customerVisitApi';
import { formatNaira } from '../services/serviceRules';
import { useBooking } from './bookingDraft';
import { depositPill, includedLines, payLine } from './bookingRules';
import { BookingBar, BookingSheet, CheckIcon, ContinueIcon, DarkButton, DesktopSteps, Icon, InfoNote, PhoneProgress, Pill, Radio, StepHeading, SummaryCard } from './BookingParts';
import calendar from '@/assets/icons/solar-calendar.svg';
import checkCircle from '@/assets/icons/solar-check-circle.svg';
import user from '@/assets/icons/solar-user.svg';
import arrowRight from '@/assets/icons/solar-arrow-right.svg';

const sheetCopy = copy.services;

// C.1 (and C.1 desktop): pick one service. on phones a tap opens its details (C.2) first
export function ServicesStep() {
  const { services, draft, update, go, isDesktop } = useBooking();
  const [open, setOpen] = useState<BookableService | null>(null);
  const chosen = services.find((service) => service.id === draft.serviceId) ?? null;

  function choose(service: BookableService) {
    // another service means another set of people and times
    if (service.id !== draft.serviceId) update({ serviceId: service.id, memberId: null, date: null, startsAt: null, rechoosing: false });
  }

  const next = () => chosen && go(isDesktop ? 'time' : 'who');
  const continueButton = (fullWidth: boolean) => (
    <DarkButton fullWidth={fullWidth} disabled={!chosen} onClick={next}>
      {copy.continue}
      <ContinueIcon />
    </DarkButton>
  );

  return (
    <>
      <div className="flex min-w-0 flex-1 flex-col gap-[22px]">
        <PhoneProgress step={1} />
        <DesktopSteps step={1} />
        <StepHeading title={sheetCopy.title} desktopLine={sheetCopy.desktopLine} />
        {canOpenVisits && (
          <button
            type="button"
            onClick={() => go('again')}
            className="font-body group -my-1 flex items-center gap-1.5 self-start rounded text-[13px] font-semibold text-[#007782] focus-visible:ring-2 focus-visible:ring-[#070b19] focus-visible:outline-none"
          >
            <span className="group-hover:underline">{sheetCopy.bookedBefore}</span>
            <Icon src={arrowRight} className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
          </button>
        )}
        {services.length === 0 ? (
          <InfoNote>{sheetCopy.none}</InfoNote>
        ) : (
          <div role="radiogroup" aria-label={sheetCopy.title} className="grid gap-[22px] lg:grid-cols-2 lg:gap-4">
            {services.map((service) => (
              <ServiceCard
                key={service.id}
                service={service}
                selected={service.id === draft.serviceId}
                onPick={() => {
                  choose(service);
                  if (!isDesktop) setOpen(service);
                }}
              />
            ))}
          </div>
        )}
      </div>

      <SummaryCard
        rows={[
          chosen ? { icon: checkCircle, title: chosen.name, line: sheetCopy.meta(chosen.minutes, formatNaira(chosen.price)) } : { icon: checkCircle, title: copy.steps[0], empty: true },
          { icon: user, title: copy.summary.who, empty: true },
          { icon: calendar, title: copy.summary.when, empty: true },
        ]}
        total={chosen ? formatNaira(chosen.price) : '—'}
        totalLine={chosen ? payLine(chosen) : copy.summary.payLater}
        action={continueButton(true)}
      />
      <BookingBar
        title={chosen ? copy.summary.servicePrice(chosen.name, formatNaira(chosen.price)) : sheetCopy.pickFirst}
        line={chosen ? `${chosen.minutes} min` : undefined}
        action={continueButton(false)}
      />

      {open && (
        <ServiceSheet
          service={open}
          onClose={() => setOpen(null)}
          onChoose={() => {
            choose(open);
            setOpen(null);
          }}
        />
      )}
    </>
  );
}

function ServiceCard({ service, selected, onPick }: { service: BookableService; selected: boolean; onPick: () => void }) {
  const pill = depositPill(service);
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onPick}
      className={cn(
        'flex items-center gap-3 rounded-[20px] bg-white px-[18px] py-4 text-left shadow-[0_6px_20px_rgba(0,26,51,0.07)] transition-[box-shadow,border-color] duration-200',
        'border-[1.5px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#070b19] focus-visible:ring-offset-2',
        selected ? 'border-[#070b19]' : 'border-transparent hover:border-[#e2e4e9]',
      )}
    >
      <ServicePhoto service={service} className="h-14 w-14 rounded-[14px]" />
      <span className="font-body flex min-w-0 flex-1 flex-col gap-1.5">
        <span className="truncate text-[16px] leading-[19px] font-semibold text-[#070b19]">{service.name}</span>
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="text-[13px] text-[#666666]">{sheetCopy.meta(service.minutes, formatNaira(service.price))}</span>
          <Pill tone={pill.due ? 'yellow' : 'grey'}>{pill.label}</Pill>
        </span>
      </span>
      <Radio on={selected} />
    </button>
  );
}

/** the service's photo, or a plain tile with a tick when there isn't one */
export function ServicePhoto({ service, className }: { service: Pick<BookableService, 'imageUrl'>; className: string }) {
  if (service.imageUrl) return <img src={service.imageUrl} alt="" className={cn('shrink-0 object-cover', className)} />;
  return (
    <span aria-hidden="true" className={cn('flex shrink-0 items-center justify-center bg-[#f4f5f7]', className)}>
      <Icon src={checkCircle} className="h-6 w-6 opacity-40" />
    </span>
  );
}

// C.2: what's in it, then choose it
function ServiceSheet({ service, onClose, onChoose }: { service: BookableService; onClose: () => void; onChoose: () => void }) {
  const { lines, paragraph } = includedLines(service.description);
  const deposit = depositPill(service).label.toLowerCase();
  return (
    <BookingSheet title={sheetCopy.details(service.name)} onClose={onClose}>
      {service.imageUrl && <img src={service.imageUrl} alt="" className="mt-1 h-[150px] w-full rounded-[20px] object-cover" />}
      <div>
        <p className="font-head text-[22px] leading-[33px] font-semibold text-[#070b19]">{service.name}</p>
        <p className="font-body mt-1 text-[14px] text-[#666666]">{sheetCopy.sheetMeta(service.minutes, formatNaira(service.price), deposit)}</p>
      </div>
      {lines.length > 0 && (
        <div className="font-body">
          <p className="text-[13px] font-medium text-[#666666]">{sheetCopy.included}</p>
          <ul className="mt-2.5 flex flex-col gap-2.5">
            {lines.map((line) => (
              <li key={line} className="flex items-center gap-2.5 text-[14px] text-[#070b19]">
                <Icon src={checkCircle} />
                {line}
              </li>
            ))}
          </ul>
        </div>
      )}
      {paragraph && <p className="font-body text-[14px] leading-5 text-[#070b19]">{paragraph}</p>}
      <DarkButton fullWidth onClick={onChoose}>
        <CheckIcon />
        {sheetCopy.choose(service.name)}
      </DarkButton>
    </BookingSheet>
  );
}
