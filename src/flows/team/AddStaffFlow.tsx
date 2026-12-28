import { useEffect, useId, useState, type ReactNode } from 'react';
import { Navigate, useLocation, useNavigate, useParams } from 'react-router';
import { BackLink } from '@/components/app/BackLink';
import { ConfettiCannon } from '@/components/effects/ConfettiCannon';
import { AdaptiveStepper } from '@/components/ui/AdaptiveStepper';
import { Button } from '@/components/ui/Button';
import { ListRowsSkeleton } from '@/components/ui/Skeleton';
import { useToast } from '@/components/ui/Toast';
import { useDialog } from '@/components/ui/useDialog';
import { addStaffCopy as copy } from '@/data/teamCopy';
import { usePersistentState } from '@/hooks/usePersistentState';
import { cn } from '@/lib/cn';
import { formatClockMinutes } from '@/lib/lagosTime';
import { checkNigerianPhone, formatPhoneForDisplay } from '@/lib/phone';
import { requestErrorMessage } from '@/lib/requestErrorMessage';
import { useIsDesktop } from '@/lib/useMediaQuery';
import { TeamPage } from '@/pages/app/TeamPage';
import { AuthApiError } from '@/services/authTypes';
import { businessApi } from '@/services/businessApi';
import { WEEKDAYS, type Weekday } from '@/services/businessTypes';
import { commissionApi } from '@/services/commissionApi';
import { serviceApi } from '@/services/serviceApi';
import { teamApi, type Team, type TeamInvite, type TeamMember } from '@/services/teamApi';
import { BookingBar, BookingSheet, DarkButton, Field, Icon } from '../customerBooking/BookingParts';
import { formatPhoneTyping } from '../customerBooking/bookingRules';
import { PersonAvatar } from '../customerBooking/PersonAvatar';
import { LoadFailed } from '../customers/LoadFailed';
import { useLoad } from '../customers/useLoad';
import { WEEKDAY_SHORT } from '../profile/profileRules';
import { daysLine, firstNameOf, shortLink } from './teamRules';
import arrowLeft from '@/assets/icons/solar-chevron-left.svg';
import arrowRight from '@/assets/icons/solar-arrow-right.svg';
import chat from '@/assets/icons/solar-chat-round-dots.svg';
import checkCircle from '@/assets/icons/solar-check-circle.svg';
import chevronRight from '@/assets/icons/solar-chevron-right.svg';
import clock from '@/assets/icons/solar-clock-circle.svg';
import close from '@/assets/icons/solar-close-circle.svg';
import copyIcon from '@/assets/icons/solar-copy.svg';
import link from '@/assets/icons/solar-link.svg';
import lock from '@/assets/icons/solar-lock.svg';
import plus from '@/assets/icons/solar-add-circle.svg';
import share from '@/assets/icons/solar-share.svg';
import wallet from '@/assets/icons/solar-wallet.svg';
import sentArt from '@/assets/illustrations/invite-sent.svg';

type Step = 'details' | 'setup' | 'invite' | 'sent';
const STEPS: readonly Step[] = ['details', 'setup', 'invite', 'sent'];
const BASE = '/app/team/add';

interface Draft {
  name: string;
  /** as typed, "803 555 4412" */
  phone: string;
  title: string;
  serviceIds: string[];
  days: Weekday[];
  start: string;
  end: string;
  /** null = the business default */
  commission: number | null;
  /** set once the invite is created (step 3 onward) */
  invite: TeamInvite | null;
  /** editing an invite from Team, its id */
  editing: string | null;
}

const DRAFT_KEY = 'glyfa.addStaff';
const empty = (days: Weekday[] = [], start = '09:00', end = '18:00'): Draft => ({ name: '', phone: '', title: '', serviceIds: [], days, start, end, commission: null, invite: null, editing: null });

interface Context {
  team: Team;
  services: { id: string; name: string }[];
  owner: string;
  business: string;
  defaultPercent: number | null;
  defaults: { days: Weekday[]; start: string; end: string };
}

async function loadContext(): Promise<Context> {
  const [team, listed, profile, commission] = await Promise.all([
    teamApi.getTeam(),
    serviceApi.listServices(),
    businessApi.getProfile(),
    commissionApi.getCommission().catch(() => null),
  ]);
  const hours = profile.profile.hours;
  const open = hours ? WEEKDAYS.filter((day) => hours[day].open) : (['mon', 'tue', 'wed', 'thu', 'fri', 'sat'] as Weekday[]);
  const first = hours && open[0] ? hours[open[0]] : null;
  return {
    team,
    services: listed.filter((service) => !service.pause).map((service) => ({ id: service.id, name: service.name })),
    owner: firstNameOf(profile.viewer.displayName),
    business: profile.profile.name ?? '',
    defaultPercent: commission?.defaultPercent ?? null,
    defaults: { days: open, start: first?.opens ?? '09:00', end: first?.closes ?? '18:00' },
  };
}

const toMinutes = (hhmm: string) => {
  const [h = 0, m = 0] = hhmm.split(':').map(Number);
  return h * 60 + m;
};
const toHhmm = (minutes: number) => `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
const toClock = (hhmm: string) => formatClockMinutes(toMinutes(hhmm));

// M-31.2–31.5, 31.7: three steps to add someone. full pages on phones, a drawer over Team on desktop
export function AddStaffFlow() {
  const { step: segment = 'details' } = useParams();
  const step = (STEPS as readonly string[]).includes(segment) ? (segment as Step) : null;
  const navigate = useNavigate();
  const location = useLocation();
  const desktop = useIsDesktop();
  const { state, retry, showSkeleton } = useLoad(loadContext);
  const [draft, setDraft] = usePersistentState<Draft>(DRAFT_KEY, empty());
  const update = (change: Partial<Draft>) => setDraft((current) => ({ ...current, ...change }));
  const go = (target: Step, replace = false) => navigate(target === 'details' ? BASE : `${BASE}/${target}`, { replace });
  const ctx = state.status === 'ready' ? state.data : null;

  // "Edit details" on an invite brings it in; a fresh visit starts from the business's days and hours
  const editing = (location.state as { edit?: TeamInvite } | null)?.edit ?? null;
  useEffect(() => {
    if (!ctx) return;
    if (editing && draft.editing !== editing.id) {
      const setup = editing.setup;
      setDraft({
        ...empty(ctx.defaults.days, ctx.defaults.start, ctx.defaults.end),
        name: editing.name,
        phone: formatPhoneTyping(editing.phone),
        title: editing.title ?? '',
        ...(setup ? { serviceIds: setup.serviceIds, days: setup.days, start: setup.start, end: setup.end, commission: setup.commission } : {}),
        editing: editing.id,
      });
    } else if (!editing && step === 'details' && (draft.invite || (!draft.name && !draft.phone && draft.days.length === 0))) {
      // a finished invite from last time, or nothing yet: start fresh
      setDraft(empty(ctx.defaults.days, ctx.defaults.start, ctx.defaults.end));
    }
    // only when the context arrives or a new invite is opened for editing
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ctx, editing?.id]);

  if (!step) return <Navigate to={BASE} replace />;
  // steps past the first need what came before
  if ((step === 'invite' || step === 'sent') && !draft.invite) return <Navigate to={BASE} replace />;

  // the draft is kept until the next visit: clearing it here would trip the guard above before Team opens
  const finish = () => navigate('/app/team', { replace: true });

  let content: ReactNode;
  if (!ctx) {
    content = state.status === 'failed' ? <LoadFailed message={copy.invite.failed} retryLabel="Try again" onRetry={retry} /> : showSkeleton ? <ListRowsSkeleton rows={4} withPill={false} /> : null;
  } else {
    const props = { ctx, draft, update, go, desktop };
    content =
      step === 'details' ? (
        <DetailsStep {...props} />
      ) : step === 'setup' ? (
        <SetupStep {...props} />
      ) : step === 'invite' ? (
        <InviteStep {...props} />
      ) : (
        <SentStep
          {...props}
          onAnother={() => {
            setDraft(empty(ctx.defaults.days, ctx.defaults.start, ctx.defaults.end));
            go('details', true);
          }}
          onDone={finish}
        />
      );
  }

  if (desktop) {
    return (
      <>
        <TeamPage />
        <Drawer step={step} onClose={finish}>
          {content}
        </Drawer>
      </>
    );
  }
  return <div className="animate-step flex flex-col gap-[22px] pb-32">{content}</div>;
}

interface StepProps {
  ctx: Context;
  draft: Draft;
  update: (change: Partial<Draft>) => void;
  go: (step: Step, replace?: boolean) => void;
  desktop: boolean;
}

const STEP_NUMBER: Record<Step, 1 | 2 | 3> = { details: 1, setup: 2, invite: 3, sent: 3 };

// desktop: the steps in a panel from the right (M-31.2–31.4 desktop)
function Drawer({ step, onClose, children }: { step: Step; onClose: () => void; children: ReactNode }) {
  const titleId = useId();
  const number = STEP_NUMBER[step];
  return (
    <dialog
      {...useDialog(true, onClose)}
      aria-labelledby={titleId}
      className="font-body my-0 mr-0 ml-auto h-dvh max-h-none w-[520px] max-w-full border-0 bg-white p-0 shadow-[0_0_40px_rgba(5,13,31,0.18)] backdrop:bg-[#070b19]/32 motion-safe:animate-drawer"
    >
      <div className="flex min-h-full flex-col">
        <div className="flex flex-1 flex-col gap-6 px-10 pt-8 pb-32">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 id={titleId} className="font-head text-[24px] leading-9 font-semibold text-[#070b19]">
                {copy.drawerTitle}
              </h2>
              {step !== 'sent' && <p className="mt-1 text-[14px] text-[#666666]">{copy.stepOf(number)}</p>}
            </div>
            <button type="button" aria-label={copy.close} title={copy.close} onClick={onClose} className="flex h-10 w-10 items-center justify-center rounded-full border border-[#e2e4e9] transition-colors hover:border-[#070b19] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#070b19]">
              <Icon src={close} className="h-5 w-5" />
            </button>
          </div>
          {step !== 'sent' && <Stepper current={number} />}
          {children}
        </div>
      </div>
    </dialog>
  );
}

function Stepper({ current }: { current: 1 | 2 | 3 }) {
  return (
    <ol className="flex items-center gap-2.5" aria-label={copy.stepOf(current)}>
      {copy.steps.map((label, index) => {
        const number = index + 1;
        const done = number < current;
        const now = number === current;
        return (
          <li key={label} className="flex items-center gap-2.5 [&:not(:last-child)]:flex-1" aria-current={now ? 'step' : undefined}>
            <span className={cn('flex h-[26px] w-[26px] shrink-0 items-center justify-center rounded-full text-[13px] font-semibold', done ? 'bg-[#eeff00]' : now ? 'bg-[#070b19] text-white' : 'border border-[#e2e4e9] text-[#666666]')}>
              {done ? <Icon src={checkCircle} className="h-4 w-4" /> : number}
            </span>
            <span className={cn('shrink-0 text-[13px] whitespace-nowrap', now ? 'font-semibold text-[#070b19]' : done ? 'font-medium text-[#070b19]' : 'font-medium text-[#666666]')}>{label}</span>
            {number < 3 && <span aria-hidden="true" className="h-px min-w-4 flex-1 bg-[#e2e4e9]" />}
          </li>
        );
      })}
    </ol>
  );
}

/** the bottom: a bar on phones, the drawer's footer on desktop */
function Footer({ desktop, step, line, left, right }: { desktop: boolean; step: Step; line: string; left?: ReactNode; right: ReactNode }) {
  if (desktop) {
    return (
      <div className="fixed right-0 bottom-0 flex w-[520px] max-w-full items-center justify-end gap-3 border-t border-[#e2e4e9] bg-white px-10 pt-5 pb-7">
        {left}
        {right}
      </div>
    );
  }
  if (left) {
    return (
      <div className="fixed inset-x-0 bottom-0 z-20 flex gap-2.5 border-t border-[#e2e4e9] bg-white px-5 pt-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
        {left}
        {right}
      </div>
    );
  }
  return <BookingBar title={copy.stepOf(STEP_NUMBER[step])} line={line} action={right} />;
}

const outline = 'h-[46px] rounded-[16px] border border-[#e2e4e9] px-5 text-[15px] lg:h-[46px] lg:text-[15px]';

function Heading({ title, line }: { title?: string; line: string }) {
  return (
    <div>
      {title && <h1 tabIndex={-1} className="font-head text-[26px] leading-[34px] font-semibold text-[#070b19] outline-none">{title}</h1>}
      <p className={cn('font-body text-[14px] leading-5 text-[#666666]', title && 'mt-1.5')}>{line}</p>
    </div>
  );
}

// M-31.2 / 31.7
function DetailsStep({ ctx, draft, update, go, desktop }: StepProps) {
  const navigate = useNavigate();
  const [tried, setTried] = useState(false);
  const checked = checkNigerianPhone(draft.phone);
  const taken: TeamMember | undefined = checked.ok ? ctx.team.members.find((member) => member.phone === checked.e164) : undefined;
  const nameError = tried && !draft.name.trim() ? copy.details.errors.name : undefined;
  const phoneError = taken ? copy.details.errors.taken(taken.name) : tried && !checked.ok ? (checked.reason === 'too-short' ? copy.details.errors.phoneShort : copy.details.errors.phoneInvalid) : undefined;
  const first = firstNameOf(draft.name) || 'they';

  function next() {
    setTried(true);
    if (!draft.name.trim() || !checked.ok || taken) return;
    go('setup');
  }

  const continueButton = (
    <DarkButton disabled={Boolean(taken)} onClick={next}>
      {copy.continue}
      <Icon src={arrowRight} />
    </DarkButton>
  );

  return (
    <form
      noValidate
      className="font-body flex flex-col gap-5"
      onSubmit={(event) => {
        event.preventDefault();
        next();
      }}
    >
      {!desktop && <BackLink label={copy.back} onClick={() => navigate('/app/team')} />}
      {desktop ? <Heading line={copy.details.line} /> : <Heading title={copy.details.title} line={copy.details.line} />}
      <Field label={copy.details.name} error={nameError}>
        {(props) => <input {...props} autoComplete="off" maxLength={120} value={draft.name} onChange={(event) => update({ name: event.target.value })} />}
      </Field>
      <div className="flex flex-col gap-2">
        <Field label={copy.details.phone} error={phoneError} prefix={copy.details.country}>
          {(props) => <input {...props} type="tel" inputMode="tel" autoComplete="off" value={draft.phone} onChange={(event) => update({ phone: formatPhoneTyping(event.target.value) })} />}
        </Field>
        {taken && (
          <button type="button" onClick={() => navigate(`/app/staff/${taken.id}`)} className="flex items-center gap-2 self-start rounded text-[14px] font-semibold text-[#070b19] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#070b19]">
            {copy.details.view(firstNameOf(taken.name))}
            <Icon src={arrowRight} className="h-4 w-4" />
          </button>
        )}
      </div>
      <Field label={copy.details.title2}>
        {(props) => <input {...props} autoComplete="off" maxLength={120} placeholder={copy.details.titlePlaceholder} value={draft.title} onChange={(event) => update({ title: event.target.value })} />}
      </Field>
      {!taken && (
        <div className="rounded-[20px] bg-[#f4f5f7] px-[18px] py-4">
          <p className="text-[14px] font-semibold text-[#070b19]">{copy.details.can(first)}</p>
          <ul className="mt-2.5 flex flex-col gap-2.5 text-[14px]">
            {copy.details.canDo.map((line) => (
              <li key={line} className="flex items-center gap-2.5 text-[#070b19]">
                <Icon src={checkCircle} className="h-4 w-4" />
                {line}
              </li>
            ))}
            <li className="flex items-center gap-2.5 text-[#666666]">
              <Icon src={lock} className="h-4 w-4 opacity-60" />
              <span>
                <span className="sr-only">Can’t: </span>
                {copy.details.cannot}
              </span>
            </li>
          </ul>
        </div>
      )}
      <button type="submit" className="sr-only" tabIndex={-1}>
        {copy.continue}
      </button>
      {taken && !desktop && (
        <p className="sr-only" role="alert">
          {copy.details.fixPhone}
        </p>
      )}
      <Footer
        desktop={desktop}
        step="details"
        line={taken ? copy.details.fixPhone : copy.steps[0]}
        left={
          desktop ? (
            <Button variant="outline" className={outline} onClick={() => navigate('/app/team')}>
              {copy.cancel}
            </Button>
          ) : undefined
        }
        right={continueButton}
      />
    </form>
  );
}

// M-31.3
function SetupStep({ ctx, draft, update, go, desktop }: StepProps) {
  const toast = useToast();
  const [sheet, setSheet] = useState<'hours' | 'commission' | null>(null);
  const [saving, setSaving] = useState(false);
  const first = firstNameOf(draft.name);
  const commissionLine =
    draft.commission !== null ? copy.setup.commissionOwn(draft.commission) : ctx.defaultPercent !== null ? copy.setup.commissionDefault(ctx.defaultPercent) : copy.setup.commissionNone;
  const needsService = ctx.services.length > 0 && draft.serviceIds.length === 0;
  const blocked = needsService || draft.days.length === 0;

  const toggleService = (id: string) => update({ serviceIds: draft.serviceIds.includes(id) ? draft.serviceIds.filter((item) => item !== id) : [...draft.serviceIds, id] });
  const toggleDay = (day: Weekday) => update({ days: draft.days.includes(day) ? draft.days.filter((item) => item !== day) : WEEKDAYS.filter((item) => item === day || draft.days.includes(item)) });

  // the invite is made here, so step 3 can show its link
  async function next() {
    if (blocked) return;
    const checked = checkNigerianPhone(draft.phone);
    if (!checked.ok) {
      go('details', true);
      return;
    }
    setSaving(true);
    try {
      const names = ctx.services.filter((service) => draft.serviceIds.includes(service.id)).map((service) => service.name);
      const invite = await teamApi.inviteStaff({
        name: draft.name.trim(),
        phone: checked.e164,
        title: draft.title.trim() || undefined,
        setup: { serviceIds: draft.serviceIds, serviceNames: names, days: draft.days, start: draft.start, end: draft.end, commission: draft.commission },
      });
      update({ invite });
      go('invite');
    } catch (error) {
      if (error instanceof AuthApiError && error.code === 'already-registered') {
        go('details', true);
        return;
      }
      toast({ tone: 'error', title: copy.invite.failed, description: requestErrorMessage(error) });
    }
    setSaving(false);
  }

  return (
    <div className="font-body flex flex-col gap-[22px]">
      {!desktop && <BackLink label={copy.drawerTitle} onClick={() => go('details')} />}
      {desktop ? <Heading line={copy.setup.lineDesktop(first)} /> : <Heading title={copy.setup.title(first)} line={copy.setup.line} />}

      <section className="flex flex-col gap-3">
        <div className="flex justify-between text-[13px] font-medium text-[#666666]">
          <h2>{copy.setup.services}</h2>
          {ctx.services.length > 0 && <span>{copy.setup.selected(draft.serviceIds.length)}</span>}
        </div>
        {ctx.services.length === 0 ? (
          <p className="text-[14px] text-[#666666]">{copy.setup.noServices}</p>
        ) : (
          <div role="group" aria-label={copy.setup.services} className="flex flex-wrap gap-2">
            {ctx.services.map((service) => {
              const on = draft.serviceIds.includes(service.id);
              return (
                <button
                  key={service.id}
                  type="button"
                  aria-pressed={on}
                  onClick={() => toggleService(service.id)}
                  className={cn(
                    'flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[13px] transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#070b19] focus-visible:ring-offset-2',
                    on ? 'bg-[#070b19] font-semibold text-white' : 'border border-[#e2e4e9] font-medium text-[#666666] hover:border-[#070b19]',
                  )}
                >
                  {on && <img src={checkCircle} alt="" aria-hidden="true" className="h-4 w-4 invert" />}
                  {service.name}
                </button>
              );
            })}
          </div>
        )}
      </section>

      <section className="flex flex-col gap-3">
        <div className="flex justify-between text-[13px] font-medium text-[#666666]">
          <h2>{copy.setup.days}</h2>
          <span>{daysLine(draft.days) || copy.setup.noDays}</span>
        </div>
        <div role="group" aria-label={copy.setup.days} className="flex justify-between gap-2 lg:justify-start">
          {WEEKDAYS.map((day) => {
            const on = draft.days.includes(day);
            return (
              <button
                key={day}
                type="button"
                aria-pressed={on}
                aria-label={WEEKDAY_SHORT[day]}
                onClick={() => toggleDay(day)}
                className={cn(
                  'flex h-10 w-10 items-center justify-center rounded-full text-[14px] font-semibold transition-colors duration-200 lg:w-[52px] lg:rounded-[14px] lg:text-[13px]',
                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#070b19] focus-visible:ring-offset-2',
                  on ? 'bg-[#070b19] text-white' : 'border border-[#e2e4e9] text-[#666666] hover:border-[#070b19]',
                )}
              >
                <span className="lg:hidden">{WEEKDAY_SHORT[day].charAt(0)}</span>
                <span className="hidden lg:inline">{WEEKDAY_SHORT[day]}</span>
              </button>
            );
          })}
        </div>
      </section>

      <div className="overflow-hidden rounded-[24px] bg-white shadow-[0_6px_20px_rgba(0,26,51,0.06)] lg:border lg:border-[#e2e4e9] lg:shadow-none">
        <SettingRow icon={clock} title={copy.setup.hours} line={copy.setup.hoursLine(toClock(draft.start), toClock(draft.end))} onClick={() => setSheet('hours')} />
        <SettingRow icon={wallet} title={copy.setup.commission} line={commissionLine} onClick={() => setSheet('commission')} divided />
      </div>

      <Footer
        desktop={desktop}
        step="setup"
        line={needsService ? copy.setup.pickService : draft.days.length === 0 ? copy.setup.pickDay : copy.steps[1]}
        left={
          desktop ? (
            <Button variant="outline" className={outline} onClick={() => go('details')}>
              <Icon src={arrowLeft} />
              {copy.backStep}
            </Button>
          ) : undefined
        }
        right={
          <DarkButton disabled={blocked} loading={saving} onClick={() => void next()}>
            {copy.continue}
            <Icon src={arrowRight} />
          </DarkButton>
        }
      />

      {sheet === 'hours' && <HoursSheet start={draft.start} end={draft.end} onDone={(start, end) => (update({ start, end }), setSheet(null))} onClose={() => setSheet(null)} />}
      {sheet === 'commission' && (
        <CommissionSheet value={draft.commission} fallback={ctx.defaultPercent} onDone={(commission) => (update({ commission }), setSheet(null))} onClose={() => setSheet(null)} />
      )}
    </div>
  );
}

function SettingRow({ icon, title, line, onClick, divided = false }: { icon: string; title: string; line: string; onClick: () => void; divided?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn('flex w-full items-center gap-3 px-[18px] py-3.5 text-left transition-colors hover:bg-[#f9fafb] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#070b19] focus-visible:ring-inset', divided && 'border-t border-[#e2e4e9]')}
    >
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[14px] bg-[#f4f5f7]">
        <Icon src={icon} className="h-5 w-5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-semibold text-[#070b19]">{title}</span>
        <span className="mt-[3px] block text-[13px] text-[#666666]">{line}</span>
      </span>
      <Icon src={chevronRight} />
    </button>
  );
}

// TODO(design): M-31.3 has Hours and Commission rows but doesn't draw what they open
function HoursSheet({ start, end, onDone, onClose }: { start: string; end: string; onDone: (start: string, end: string) => void; onClose: () => void }) {
  // half-hour steps, in minutes from midnight
  const [from, setFrom] = useState(toMinutes(start));
  const [to, setTo] = useState(toMinutes(end));
  const wrong = from >= to;
  return (
    <BookingSheet title={copy.setup.hoursSheet} onClose={onClose}>
      <p className="font-head mt-1 text-[22px] leading-[33px] font-semibold text-[#070b19]">{copy.setup.hoursSheet}</p>
      {(
        [
          [copy.setup.starts, from, setFrom],
          [copy.setup.ends, to, setTo],
        ] as const
      ).map(([label, value, set]) => (
        <div key={label} className="flex items-center justify-between gap-4">
          <span className="font-body text-[14px] text-[#666666]">{label}</span>
          <AdaptiveStepper label={label} value={value} min={0} max={23 * 60 + 30} step={30} valueWidth={110} format={formatClockMinutes} onChange={set} />
        </div>
      ))}
      {wrong && (
        <p role="alert" className="font-body text-[13px] text-[#bf2626]">
          {copy.setup.endsBeforeStart}
        </p>
      )}
      <DarkButton fullWidth disabled={wrong} onClick={() => onDone(toHhmm(from), toHhmm(to))}>
        <Icon src={checkCircle} />
        {copy.setup.done}
      </DarkButton>
    </BookingSheet>
  );
}

function CommissionSheet({ value, fallback, onDone, onClose }: { value: number | null; fallback: number | null; onDone: (value: number | null) => void; onClose: () => void }) {
  const [percent, setPercent] = useState(value ?? fallback ?? 0);
  return (
    <BookingSheet title={copy.setup.commissionSheet} onClose={onClose}>
      <p className="font-head mt-1 text-[22px] leading-[33px] font-semibold text-[#070b19]">{copy.setup.commissionSheet}</p>
      <div className="flex items-center justify-between gap-4">
        <span className="font-body text-[14px] text-[#666666]">{copy.setup.commissionLabel}</span>
        <AdaptiveStepper label={copy.setup.commissionLabel} value={percent} min={0} max={100} onChange={setPercent} format={(n) => `${n}%`} />
      </div>
      {fallback !== null && (
        <button type="button" onClick={() => onDone(null)} className="font-body self-start rounded text-[14px] font-semibold text-[#070b19] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#070b19]">
          {copy.setup.useDefault(fallback)}
        </button>
      )}
      <DarkButton fullWidth onClick={() => onDone(fallback !== null && percent === fallback ? null : percent)}>
        <Icon src={checkCircle} />
        {copy.setup.done}
      </DarkButton>
    </BookingSheet>
  );
}

// M-31.4: the link, and sending it on WhatsApp or by text
function InviteStep({ ctx, draft, go, desktop }: StepProps) {
  const toast = useToast();
  const invite = draft.invite!;
  const first = firstNameOf(invite.name);
  const linkText = invite.link ?? '';
  const message = copy.invite.message(first, ctx.owner, ctx.business, linkText);
  const phone = formatPhoneForDisplay(invite.phone);

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(linkText);
      toast({ tone: 'success', title: copy.invite.copied });
    } catch {
      // no clipboard: the link is on screen to copy by hand
    }
  }

  function send(channel: 'whatsapp' | 'sms') {
    const digits = invite.phone.replace(/\D/g, '');
    if (channel === 'whatsapp') window.open(`https://wa.me/${digits}?text=${encodeURIComponent(message)}`, '_blank', 'noopener');
    else window.location.href = `sms:${invite.phone}?body=${encodeURIComponent(message)}`;
    go('sent', true);
  }

  return (
    <div className="font-body flex flex-col gap-[22px]">
      {!desktop && <BackLink label={copy.steps[1]} onClick={() => go('setup')} />}
      {desktop ? <Heading line={copy.invite.lineDesktop(first)} /> : <Heading title={copy.invite.title(first)} line={copy.invite.line} />}
      <section className="flex flex-col gap-3">
        <h2 className="text-[13px] font-medium text-[#666666]">{copy.invite.preview}</h2>
        <div className="flex flex-col gap-3.5 rounded-[22px] bg-[#f4f5f7] p-4">
          <p className="rounded-[18px] bg-white px-4 py-3.5 text-[14px] leading-5 text-[#070b19]">{message}</p>
          {linkText && (
            <div className="flex items-center gap-2.5">
              <Icon src={link} className="h-[18px] w-[18px] opacity-60" />
              <span className="min-w-0 flex-1 truncate text-[14px] font-medium text-[#666666]">{shortLink(linkText)}</span>
              <Button variant="outline" className="h-8 shrink-0 rounded-[12px] border border-[#e2e4e9] px-3 text-[13px] lg:h-8" onClick={() => void copyLink()}>
                <Icon src={copyIcon} className="h-4 w-4" />
                {copy.invite.copy}
              </Button>
            </div>
          )}
        </div>
      </section>
      <section className="flex flex-col gap-3">
        <h2 className="text-[13px] font-medium text-[#666666]">{copy.invite.next}</h2>
        <ol className="rounded-[24px] bg-white shadow-[0_6px_20px_rgba(0,26,51,0.06)] lg:border lg:border-[#e2e4e9] lg:shadow-none">
          {copy.invite.steps(first, phone).map((row, index) => (
            <li key={row.title} className={cn('flex items-center gap-3 px-4 py-3', index > 0 && 'border-t border-[#e2e4e9]')}>
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#eeff00] text-[13px] font-semibold text-[#070b19]">{index + 1}</span>
              <span>
                <span className="block text-[14px] font-semibold text-[#070b19]">{row.title}</span>
                <span className="mt-0.5 block text-[13px] text-[#666666]">{row.line}</span>
              </span>
            </li>
          ))}
        </ol>
      </section>
      <Footer
        desktop={desktop}
        step="invite"
        line={copy.steps[2]}
        left={
          <Button variant="outline" className={cn(outline, 'max-lg:px-4')} onClick={() => send('sms')}>
            <Icon src={chat} />
            <span className="lg:hidden">{copy.invite.sms}</span>
            <span className="hidden lg:inline">{copy.invite.smsDesktop}</span>
          </Button>
        }
        right={
          <DarkButton className="max-lg:flex-1" onClick={() => send('whatsapp')}>
            <Icon src={share} />
            {copy.invite.whatsApp}
          </DarkButton>
        }
      />
    </div>
  );
}

// M-31.5. TODO(design): drawn for phones only; desktop shows it in the drawer
function SentStep({ draft, desktop, onAnother, onDone }: StepProps & { onAnother: () => void; onDone: () => void }) {
  const invite = draft.invite!;
  const first = firstNameOf(invite.name);
  const setup = invite.setup;
  const line = [setup?.serviceNames.join(', '), setup ? daysLine(setup.days) : null].filter(Boolean).join(' · ');
  return (
    <div className="font-body flex flex-col items-center gap-5 pt-6 text-center lg:pt-2">
      <ConfettiCannon fireOnMount />
      <img src={sentArt} alt="" className="h-40 w-[220px]" />
      <div>
        <h1 tabIndex={-1} className="font-head text-[26px] leading-[34px] font-semibold text-[#070b19] outline-none">
          {copy.sent.title(first)}
        </h1>
        <p className="mt-2 text-[14px] leading-5 text-[#666666]">{copy.sent.line}</p>
      </div>
      <div className="flex w-full items-center gap-3 rounded-[24px] bg-white px-[18px] py-3.5 text-left shadow-[0_6px_20px_rgba(0,26,51,0.06)] lg:border lg:border-[#e2e4e9] lg:shadow-none">
        <PersonAvatar person={{ name: invite.name, photoUrl: null }} className="h-10 w-10 border border-[#666666] text-[14px]" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[15px] font-semibold text-[#070b19]">{invite.name}</p>
          {line && <p className="mt-[3px] truncate text-[13px] text-[#666666]">{line}</p>}
        </div>
        <span className="rounded-full bg-[#eeff00] px-2.5 py-1 text-[12px] leading-[15px] font-semibold text-[#070b19]">Invited</span>
      </div>
      <p className="flex gap-2.5 self-start text-left text-[13px] leading-[18px] text-[#666666] italic">
        <Icon src={clock} className="mt-px h-4 w-4 opacity-70" />
        {copy.sent.note}
      </p>
      <Footer
        desktop={desktop}
        step="sent"
        line=""
        left={
          <Button variant="outline" className={cn(outline, 'max-lg:flex-1')} onClick={onAnother}>
            <Icon src={plus} />
            {copy.sent.another}
          </Button>
        }
        right={
          <DarkButton className="max-lg:flex-1" onClick={onDone}>
            <Icon src={checkCircle} />
            {copy.sent.done}
          </DarkButton>
        }
      />
    </div>
  );
}
