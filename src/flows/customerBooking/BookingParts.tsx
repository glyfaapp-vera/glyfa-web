import { useId, type InputHTMLAttributes, type ReactNode } from 'react';
import { Button } from '@/components/ui/Button';
import { darkButtonClass } from '@/components/ui/buttonStyles';
import { useDialog } from '@/components/ui/useDialog';
import { customerBookingCopy as copy } from '@/data/customerBookingCopy';
import { formatHourShort } from '@/lib/lagosTime';
import { cn } from '@/lib/cn';
import type { BookingBusiness } from '@/services/customerBookingTypes';
import { initialOf } from './bookingRules';
import arrowLeft from '@/assets/icons/arrow-left.svg';
import arrowRight from '@/assets/icons/solar-arrow-right.svg';
import checkCircle from '@/assets/icons/solar-check-circle.svg';
import info from '@/assets/icons/solar-info.svg';
import shieldCheck from '@/assets/icons/solar-shield-check.svg';
import verified from '@/assets/icons/verified.svg';

/** the design's dark button: 46 tall, 16 round */
export const bookingButton = cn(darkButtonClass, 'h-[46px] rounded-[16px] px-5 text-[15px] lg:h-[46px] lg:text-[15px]');
/** the white buttons on "You're booked" */
export const bookingLightButton = 'h-[46px] rounded-[16px] border-0 bg-white px-2.5 text-[15px] whitespace-nowrap max-[380px]:text-[14px] lg:h-[46px] lg:text-[15px]';

export function Icon({ src, className = 'h-[18px] w-[18px]' }: { src: string; className?: string }) {
  return <img src={src} alt="" aria-hidden="true" className={cn('shrink-0', className)} />;
}

export function ContinueIcon() {
  return <Icon src={arrowRight} />;
}

export function CheckIcon() {
  return <Icon src={checkCircle} />;
}

export function BusinessLogo({ business, className, textClass }: { business: Pick<BookingBusiness, 'name' | 'logoUrl'>; className: string; textClass: string }) {
  if (business.logoUrl) return <img src={business.logoUrl} alt="" className={cn('shrink-0 rounded-full object-cover', className)} />;
  return (
    <span aria-hidden="true" className={cn('font-body inline-flex shrink-0 items-center justify-center rounded-full bg-[#eeff00] font-semibold text-[#070b19]', className, textClass)}>
      {initialOf(business.name)}
    </span>
  );
}

/** "Tailor · Lekki, Lagos · open today 9am to 6pm" */
export function businessLine(business: BookingBusiness) {
  const today = business.today ? copy.openToday(formatHourShort(business.today.opens), formatHourShort(business.today.closes)) : copy.closedToday;
  return [business.trade, business.area, today].filter(Boolean).join(' · ');
}

/** phones: back, logo and name across the top (C.1–C.8) */
export function PhoneHeader({ business, onBack }: { business: BookingBusiness; onBack?: () => void }) {
  return (
    <div className="flex items-center gap-2.5 px-5 pt-[calc(0.75rem+env(safe-area-inset-top))] lg:hidden">
      {onBack && (
        <Button variant="outline" aria-label={copy.back} title={copy.back} className="h-10 w-10 shrink-0 rounded-full border border-[#e2e4e9] px-0 lg:h-10" onClick={onBack}>
          <Icon src={arrowLeft} />
        </Button>
      )}
      <BusinessLogo business={business} className="h-9 w-9" textClass="text-[14px]" />
      <p className="font-body flex min-w-0 items-center gap-1 text-[15px] font-semibold text-[#070b19]">
        <span className="truncate">{business.name}</span>
        {business.verified && <img src={verified} alt={copy.verified} title={copy.verified} className="h-4 w-4 shrink-0" />}
      </p>
    </div>
  );
}

/** desktop: the business across the top, "Bookings by glyfa" on the right */
export function DesktopTopBar({ business }: { business: BookingBusiness }) {
  return (
    <header className="hidden bg-white lg:block">
      <div className="mx-auto flex h-[81px] max-w-[1160px] items-center gap-3.5 px-6 xl:px-0">
        <BusinessLogo business={business} className="h-11 w-11" textClass="text-[18px]" />
        <div className="font-body min-w-0 flex-1">
          <p className="flex items-center gap-1.5 text-[17px] font-semibold text-[#070b19]">
            <span className="truncate">{business.name}</span>
            {business.verified && <img src={shieldCheck} alt={copy.verified} title={copy.verified} className="h-[18px] w-[18px] shrink-0" />}
          </p>
          <p className="mt-0.5 truncate text-[13px] text-[#666666]">{businessLine(business)}</p>
        </div>
        <p className="font-body shrink-0 text-[12px] font-medium text-[#666666]">{copy.bookingsBy}</p>
      </div>
    </header>
  );
}

/** "Step 1 of 4 · Service" and four bars (phones) */
export function PhoneProgress({ step }: { step: 1 | 2 | 3 | 4 }) {
  return (
    <div className="lg:hidden">
      <p className="font-body text-[13px] font-medium text-[#666666]">{copy.stepOf(step, copy.steps[step - 1] ?? '')}</p>
      <div className="mt-2 grid grid-cols-4 gap-1.5" aria-hidden="true">
        {[1, 2, 3, 4].map((index) => (
          <span key={index} className={cn('h-1 rounded-[2px] transition-colors duration-300', index <= step ? 'bg-[#070b19]' : 'bg-[#e2e4e9]')} />
        ))}
      </div>
    </div>
  );
}

/** desktop: four pills, done ones pale yellow (C.1–C.3 desktop) */
export function DesktopSteps({ step }: { step: 1 | 2 | 3 | 4 }) {
  return (
    <ol className="hidden flex-wrap gap-2 lg:flex" aria-label={copy.stepOf(step, copy.steps[step - 1] ?? '')}>
      {copy.steps.map((label, index) => {
        const number = index + 1;
        const state = number < step ? 'done' : number === step ? 'now' : 'todo';
        return (
          <li
            key={label}
            aria-current={state === 'now' ? 'step' : undefined}
            className={cn(
              'font-body flex h-8 items-center rounded-full px-3.5 text-[13px] whitespace-pre transition-colors duration-300',
              state === 'done' && 'bg-[#faffcc] font-medium text-[#070b19]',
              state === 'now' && 'bg-[#070b19] font-semibold text-white',
              state === 'todo' && 'border border-[#e2e4e9] font-medium text-[#666666]',
            )}
          >
            {`${number}  ${label}`}
          </li>
        );
      })}
    </ol>
  );
}

export function StepHeading({ title, line, desktopTitle, desktopLine }: { title: string; line?: string; desktopTitle?: string; desktopLine?: string }) {
  return (
    <div>
      <h1 tabIndex={-1} className="font-head text-[26px] leading-[34px] font-semibold text-[#070b19] outline-none lg:text-[30px] lg:leading-[38px]">
        <span className={cn(desktopTitle && 'lg:hidden')}>{title}</span>
        {desktopTitle && <span className="hidden lg:inline">{desktopTitle}</span>}
      </h1>
      {(line || desktopLine) && (
        <p className="font-body mt-1.5 text-[14px] leading-5 text-[#666666] lg:text-[15px] lg:leading-[18px]">
          {line && <span className={cn(desktopLine !== undefined && 'lg:hidden')}>{line}</span>}
          {desktopLine && <span className="hidden lg:inline">{desktopLine}</span>}
        </p>
      )}
    </div>
  );
}

export function InfoNote({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <p className={cn('font-body flex gap-2.5 text-[13px] leading-[18px] text-[#666666] italic', className)}>
      <Icon src={info} className="mt-px h-4 w-4 opacity-70" />
      <span>{children}</span>
    </p>
  );
}

export function Radio({ on }: { on: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={cn('flex h-6 w-6 shrink-0 items-center justify-center rounded-full transition-colors duration-200', on ? 'bg-[#070b19]' : 'border-[1.5px] border-[#e2e4e9]')}
    >
      {on && <img src={checkCircle} alt="" className="h-4 w-4 invert" />}
    </span>
  );
}

export function Pill({ children, tone = 'grey' }: { children: ReactNode; tone?: 'yellow' | 'grey' }) {
  return (
    <span className={cn('font-body inline-flex shrink-0 items-center rounded-full px-[9px] py-[3px] text-[11px] leading-[13px] font-semibold text-[#070b19]', tone === 'yellow' ? 'bg-[#eeff00]' : 'bg-[#f4f5f7]')}>
      {children}
    </span>
  );
}

export interface SummaryRow {
  icon: string;
  title: string;
  line?: string;
  /** not picked yet: the row shows only its label, faded */
  empty?: boolean;
}

/** desktop: "Your booking" on the right, with the total and the next button */
export function SummaryCard({ rows, total, totalLine, totalLabel = copy.summary.total, action }: { rows: SummaryRow[]; total: string; totalLine: string; totalLabel?: string; action: ReactNode }) {
  return (
    <aside className="hidden w-[400px] shrink-0 self-start overflow-hidden rounded-[24px] bg-white shadow-[0_8px_24px_rgba(0,26,51,0.06)] lg:sticky lg:top-6 lg:block">
      <h2 className="font-body px-[22px] pt-5 pb-2 text-[16px] font-semibold text-[#070b19]">{copy.summary.title}</h2>
      {rows.map((row) => (
        <div key={row.icon} className="flex items-center gap-3 px-[22px] py-3">
          <span className={cn('flex h-9 w-9 shrink-0 items-center justify-center rounded-[12px] bg-[#f4f5f7]', row.empty && 'opacity-50')}>
            <Icon src={row.icon} />
          </span>
          <div className="font-body min-w-0">
            <p className={cn('truncate text-[14px]', row.empty ? 'font-normal text-[#a6abb2]' : 'font-semibold text-[#070b19]')}>{row.title}</p>
            {row.line && <p className="mt-0.5 truncate text-[12px] text-[#666666]">{row.line}</p>}
          </div>
        </div>
      ))}
      <div className="font-body flex items-center gap-3 bg-[#faffcc] px-[22px] py-4">
        <div className="min-w-0 flex-1">
          <p className="text-[13px] font-medium text-[#666666]">{totalLabel}</p>
          <p className="mt-0.5 text-[12px] text-[#666666] italic">{totalLine}</p>
        </div>
        <p className="text-[20px] font-semibold text-[#070b19]">{total}</p>
      </div>
      <div className="px-[22px] pt-4 pb-[22px]">{action}</div>
    </aside>
  );
}

/** phones: the summary and the next button, pinned to the bottom */
/** children go under the title in place of a line, for a second line that's a link */
export function BookingBar({ title, line, action, children }: { title: string; line?: string; action: ReactNode; children?: ReactNode }) {
  return (
    <div className="fixed inset-x-0 bottom-0 z-20 border-t border-[#e2e4e9] bg-white px-5 pt-4 pb-[calc(1rem+env(safe-area-inset-bottom))] lg:hidden">
      <div className="mx-auto flex max-w-[560px] items-center gap-3">
        <div className="font-body min-w-0 flex-1">
          <p className="truncate text-[14px] font-semibold text-[#070b19]">{title}</p>
          {line && <p className="mt-0.5 truncate text-[12px] text-[#666666] italic">{line}</p>}
          {children}
        </div>
        {action}
      </div>
    </div>
  );
}

/** a sheet from the bottom on phones, a centred pop-up on desktop. always open while shown */
export function BookingSheet({ title, onClose, children, className }: { title: string; onClose: () => void; children: ReactNode; className?: string }) {
  const titleId = useId();
  return (
    <dialog
      {...useDialog(true, onClose)}
      aria-labelledby={titleId}
      className={cn(
        'border-0 bg-white p-0 backdrop:bg-[#070b19]/32 motion-safe:backdrop:animate-backdrop-in',
        'mx-0 mt-auto mb-0 max-h-[92dvh] w-full max-w-none rounded-t-[24px] motion-safe:animate-sheet',
        'lg:m-auto lg:w-[480px] lg:rounded-[24px] lg:shadow-[0_16px_40px_rgba(5,13,31,0.22)] motion-safe:lg:animate-dialog-pop',
        className,
      )}
    >
      <div className="flex flex-col gap-4 px-5 pt-3 pb-[calc(2.125rem+env(safe-area-inset-bottom))] lg:p-7">
        <span aria-hidden="true" className="mx-auto h-[5px] w-10 shrink-0 rounded-[3px] bg-[#e2e4e9] lg:hidden" />
        <h2 id={titleId} className="sr-only">
          {title}
        </h2>
        {children}
      </div>
    </dialog>
  );
}

/** the design's 46-tall dark button with an icon */
export function DarkButton({ children, className, ...rest }: React.ComponentProps<typeof Button>) {
  return (
    <Button variant="outline" className={cn(bookingButton, className)} {...rest}>
      {children}
    </Button>
  );
}

type InputProps = InputHTMLAttributes<HTMLInputElement>;

/** a labelled input in the design's style: 54 tall, 16 round, an optional prefix like "NG  +234" */
export function Field({
  label,
  error,
  prefix,
  hint,
  children,
}: {
  label: ReactNode;
  error?: string;
  prefix?: string;
  /** a line under the box, replaced by the error */
  hint?: string;
  children: (props: InputProps) => ReactNode;
}) {
  const id = useId();
  const errorId = `${id}-error`;
  const hintId = `${id}-hint`;
  return (
    <div className="font-body flex flex-col gap-2">
      <label htmlFor={id} className="text-[13px] font-medium text-[#666666]">
        {label}
      </label>
      <div
        className={cn(
          'flex h-[54px] items-center gap-3 rounded-[16px] border bg-white px-4 transition-colors duration-200',
          'focus-within:border-[1.5px] focus-within:border-[#070b19]',
          error ? 'border-[1.5px] border-[#bf2626]' : 'border-[#e2e4e9]',
        )}
      >
        {prefix && (
          <>
            <span className="shrink-0 text-[15px] font-medium whitespace-pre text-[#666666]">{prefix}</span>
            <span aria-hidden="true" className="h-[22px] w-px shrink-0 bg-[#e2e4e9]" />
          </>
        )}
        {children({
          id,
          'aria-invalid': error ? true : undefined,
          'aria-describedby': error ? errorId : hint ? hintId : undefined,
          className: 'min-w-0 flex-1 bg-transparent text-[15px] font-medium text-[#070b19] outline-none placeholder:text-[#a6abb2]',
        })}
      </div>
      {error ? (
        <p id={errorId} className="text-[13px] text-[#bf2626]">
          {error}
        </p>
      ) : (
        hint && (
          <p id={hintId} className="text-[12px] text-[#666666] italic">
            {hint}
          </p>
        )
      )}
    </div>
  );
}
