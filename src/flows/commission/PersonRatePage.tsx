import { useRef, useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router';
import { useAppData } from '@/components/app/AppShell';
import { Button } from '@/components/ui/Button';
import { ListRowsSkeleton, SkeletonReveal } from '@/components/ui/Skeleton';
import { Switch } from '@/components/ui/Switch';
import { useToast } from '@/components/ui/Toast';
import { commissionCopy } from '@/data/commissionCopy';
import { cn } from '@/lib/cn';
import { requestErrorMessage } from '@/lib/requestErrorMessage';
import { useIsDesktop } from '@/lib/useMediaQuery';
import { commissionApi, type CommissionKind, type CommissionPerson, type CommissionRate, type CommissionSettings } from '@/services/commissionApi';
import { LoadFailed } from '../customers/LoadFailed';
import { useLoad } from '../customers/useLoad';
import { darkAction } from '../services/LifecycleDialogs';
import { formatNaira } from '../services/serviceRules';
import { CommissionPage } from './CommissionPage';
import { DarkChoices, Initial, SplitRing } from './CommissionParts';
import { cleanRate, earns, formatMargin, formatRate, marginFor, rateKind, rateValue, sameRate, serviceRate } from './commissionRules';
import { RateStepper } from './RateParts';
import checkCircle from '@/assets/icons/solar-check-circle.svg';
import chevronLeft from '@/assets/icons/solar-chevron-left.svg';
import close from '@/assets/icons/solar-close-circle.svg';
import infoMuted from '@/assets/icons/solar-info-muted.svg';
import restart from '@/assets/icons/solar-restart.svg';

const copy = commissionCopy.person;
const list = commissionCopy.list;
const QUICK: Record<CommissionKind, readonly number[]> = { percent: [10, 15, 20, 25], fixed: [500, 1000, 1500, 2000] };
const STEP: Record<CommissionKind, number> = { percent: 5, fixed: 500 };
const KINDS: readonly CommissionKind[] = ['percent', 'fixed'];

// M-36.2 and 36.3. phones get a page; desktop opens it beside the list (CommissionPage)
export function PersonRatePage() {
  const { business } = useAppData();
  const desktop = useIsDesktop();
  const { memberId = '' } = useParams();
  if (business.viewer.role === 'staff') return <Navigate to="/app/locked" replace />;
  if (desktop) return <CommissionPage selectedId={memberId} />;
  return <PhonePersonRate memberId={memberId} />;
}

function PhonePersonRate({ memberId }: { memberId: string }) {
  const navigate = useNavigate();
  const { state, retry, showSkeleton, showContent } = useLoad<CommissionSettings>(() => commissionApi.getCommission());
  const person = state.status === 'ready' ? state.data.people.find((item) => item.memberId === memberId) : undefined;
  // the owner earns none, and an old link can point at someone who left
  if (state.status === 'ready' && person?.role !== 'staff') return <Navigate to="/app/commission" replace />;

  return (
    <div className="animate-step flex flex-col gap-[22px] pb-28">
      <BackButton label={copy.back} onClick={() => navigate('/app/commission')} />
      {state.status === 'failed' ? (
        <LoadFailed message={list.loadFailed} retryLabel={list.retry} onRetry={retry} />
      ) : state.status === 'loading' || !showContent || !person ? (
        showSkeleton && <ListRowsSkeleton rows={4} withPill={false} />
      ) : (
        <SkeletonReveal>
          <PersonEditor key={memberId} person={person} defaultPercent={state.data.defaultPercent} />
        </SkeletonReveal>
      )}
    </div>
  );
}

export function BackButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="font-body inline-flex items-center gap-1.5 self-start rounded text-[15px] font-medium text-[#070b19] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#070b19]">
      <img src={chevronLeft} alt="" aria-hidden="true" className="h-[18px] w-[18px]" />
      {label}
    </button>
  );
}

/** `inline`: inside the desktop panel, with a close button and the save row at its foot */
export function PersonEditor({ person, defaultPercent, inline = false, onClose }: { person: CommissionPerson; defaultPercent: number | null; inline?: boolean; onClose?: () => void }) {
  const navigate = useNavigate();
  const toast = useToast();
  const before: CommissionRate = { kind: person.kind, value: person.value, serviceRates: person.serviceRates };
  const [draft, setDraft] = useState<CommissionRate>(before);
  const [different, setDifferent] = useState(Object.keys(person.serviceRates).length > 0);
  // switching "different" off and on again brings the rates back
  const parked = useRef<Record<string, number>>({});
  const [saving, setSaving] = useState(false);

  const kind = rateKind(draft);
  const base = rateValue(draft, defaultPercent);
  const baseText = formatRate(kind, base);
  const next = cleanRate(draft, defaultPercent);
  const changed = !sameRate(next, cleanRate(before, defaultPercent));
  const ownCount = Object.keys(next.serviceRates).length;
  const { services } = person;
  const example = services[0];
  const highest = Math.max(0, ...services.map((service) => service.price));
  const set = (value: number) => setDraft((previous) => ({ ...previous, kind, value }));

  function pickKind(to: CommissionKind) {
    if (to === kind) return;
    // a percent and an amount don't compare, so start from about the same money
    const value = to === 'percent' ? (defaultPercent ?? 0) : Math.max(STEP.fixed, Math.round(earns('percent', base, example?.price ?? 0) / STEP.fixed) * STEP.fixed);
    parked.current = {};
    setDraft({ kind: to, value, serviceRates: {} });
  }

  function toggleDifferent(on: boolean) {
    setDifferent(on);
    if (on) setDraft((previous) => ({ ...previous, serviceRates: parked.current }));
    else {
      parked.current = draft.serviceRates;
      setDraft((previous) => ({ ...previous, serviceRates: {} }));
    }
  }

  async function save() {
    setSaving(true);
    try {
      await commissionApi.setPersonRate(person.memberId, next);
      toast({
        title: copy.saved(person.name),
        topic: `commission-${person.memberId}`,
        action: {
          label: copy.undo,
          onClick: () =>
            void commissionApi
              .setPersonRate(person.memberId, before)
              .then(() => {
                // a new key reloads the list. anywhere else, stay: they may be editing someone else by now
                const open = window.location.pathname.replace(/\/$/, '');
                if (['/app/commission', '/app/commission/margins', `/app/commission/person/${person.memberId}`].includes(open)) navigate('/app/commission', { replace: true, state: { undone: Date.now() } });
              })
              .catch((error) => toast({ tone: 'error', title: copy.failed, description: requestErrorMessage(error) })),
        },
      });
      navigate('/app/commission', { state: { saved: true } });
    } catch (error) {
      toast({ tone: 'error', title: copy.failed, description: requestErrorMessage(error) });
      setSaving(false);
    }
  }

  const beforeText = formatRate(rateKind(before), rateValue(before, defaultPercent));
  const onDefault = before.value === null && defaultPercent !== null;
  const summary = different && ownCount > 0 ? copy.changed(ownCount) : changed ? copy.was(beforeText, onDefault) : copy.now(beforeText, onDefault);
  const canSave = changed && (services.length > 0 || defaultPercent !== null);

  const header = (
    <div className="flex items-start gap-3.5">
      <Initial name={person.name} yellow className="h-12 w-12 text-[18px]" />
      <div className="min-w-0 flex-1">
        <h1 className="font-head text-[20px] font-semibold leading-[30px] text-[#070b19]">{!inline && different ? copy.perServiceTitle(person.name) : copy.title(person.name)}</h1>
        <p className="font-body mt-0.5 text-[13px] leading-4 text-[#666666]">{different ? copy.unlessShort(baseText) : services.map((service) => service.name).join(', ') || list.noServices}</p>
      </div>
      {inline && onClose && (
        <button type="button" aria-label={copy.close} onClick={onClose} className="-mr-1 rounded-full p-1 transition hover:bg-[#f4f6fa] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#070b19]">
          <img src={close} alt="" aria-hidden="true" className="h-6 w-6" />
        </button>
      )}
    </div>
  );

  const differentSwitch = services.length > 0 && (
    <div className="font-body flex items-center gap-3 rounded-[20px] bg-white px-[18px] py-4 shadow-[inset_0_0_0_1px_#eef0f3]">
      <div className="min-w-0 flex-1">
        <p className="text-[15px] font-semibold leading-[18px] text-[#070b19]">{copy.differentTitle}</p>
        <p className="mt-0.5 text-[13px] leading-4 text-[#666666]">{different ? copy.differentOn(ownCount) : copy.differentOff(baseText)}</p>
      </div>
      <Switch size="lg" checked={different} disabled={saving} label={copy.differentTitle} onChange={toggleDifferent} />
    </div>
  );

  const body = different ? (
    <>
      {differentSwitch}
      <ul className="font-body overflow-hidden rounded-[24px] bg-white">
        {services.map((service) => {
          const rate = serviceRate(draft, service.id, defaultPercent);
          const own = rate !== base;
          const margin = marginFor({ ...draft, role: 'staff' }, service, defaultPercent);
          return (
            <li key={service.id} className={cn('flex min-h-[70px] items-center gap-3 px-[18px] py-4 transition-colors', own && 'bg-[#f6ff99]')}>
              <div className="min-w-0 flex-1">
                <p className="text-[15px] font-semibold leading-[18px] text-[#070b19]">{service.name}</p>
                <p className="mt-1 text-[13px] leading-4 text-[#666666]">{copy.line(formatNaira(service.price), formatMargin(margin))}</p>
              </div>
              <RateStepper label={service.name} value={rate} disabled={saving} onChange={(value) => setDraft((previous) => ({ ...previous, serviceRates: { ...previous.serviceRates, [service.id]: value } }))} format={(value) => formatRate(kind, value)} step={STEP[kind]} max={kind === 'percent' ? 100 : service.price} />
            </li>
          );
        })}
      </ul>
      {ownCount > 0 && (
        <button type="button" onClick={() => setDraft((previous) => ({ ...previous, serviceRates: {} }))} className="font-body -mt-2 flex items-center gap-1.5 self-start rounded text-[13px] font-semibold text-[#007782] underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#070b19]">
          <img src={restart} alt="" aria-hidden="true" className="h-4 w-4 [filter:invert(29%)_sepia(80%)_saturate(1200%)_hue-rotate(155deg)]" />
          {copy.reset(baseText)}
        </button>
      )}
      <p className="font-body -mt-1 flex gap-2.5 text-[13px] italic leading-4 text-[#666666]">
        <img src={infoMuted} alt="" aria-hidden="true" className="h-4 w-4 shrink-0" />
        {copy.highlighted}
      </p>
    </>
  ) : (
    <>
      {commissionApi.hasFixedRates && <DarkChoices label={copy.kindLabel} options={KINDS} value={kind} format={(option) => copy.kinds[option]} onChange={pickKind} disabled={saving} className="grid grid-cols-2" itemClassName="h-9 w-full" />}
      <div className={cn('flex justify-center', kind === 'fixed' && '[&_.font-head]:text-[26px]')}>
        <RateStepper size="lg" label={copy.rate} value={base} disabled={saving} onChange={set} format={(value) => formatRate(kind, value)} step={STEP[kind]} max={kind === 'percent' ? 100 : highest} />
      </div>
      <DarkChoices label={copy.quick} options={QUICK[kind]} value={base} format={(value) => formatRate(kind, value)} onChange={set} disabled={saving} className="justify-center" />
      {example && (
        <div className="flex flex-col gap-3">
          <p className="font-body text-[13px] font-medium text-[#666666]">{copy.split(formatNaira(example.price), example.name)}</p>
          <SplitRing
            total={example.price}
            caption={example.name}
            className={inline ? 'p-0 lg:p-0' : undefined}
            materials={{ label: copy.materials, amount: example.materials }}
            commission={{ label: copy.theirs(person.name, formatRate(kind, serviceRate(draft, example.id, defaultPercent))), amount: earns(kind, serviceRate(draft, example.id, defaultPercent), example.price) }}
            margin={{ label: copy.yourMargin, amount: marginFor({ ...draft, role: 'staff' }, example, defaultPercent) }}
          />
        </div>
      )}
      {/* not drawn in the redesign, but it's the way to 36.3 */}
      {differentSwitch}
      {services.length === 0 && <p className="font-body text-[13px] text-[#666666]">{copy.noServices(person.name)}</p>}
    </>
  );

  const footer = (
    <footer className={cn('font-body flex items-center gap-3', inline ? 'pt-1' : 'fixed inset-x-0 bottom-0 z-30 border-t border-[#e2e4e9] bg-white px-5 pt-4 pb-[calc(2.125rem+env(safe-area-inset-bottom))]')}>
      <div className="min-w-0 flex-1">
        <p className="text-[14px] font-semibold leading-[17px] text-[#070b19]">{summary}</p>
        <p className="mt-0.5 text-[12px] italic leading-[15px] text-[#666666]">{copy.appliesShort}</p>
      </div>
      <Button variant="outline" loading={saving} disabled={!canSave} className={cn(darkAction, 'h-[46px] rounded-[16px] px-[22px] lg:h-[46px] lg:rounded-[16px]')} onClick={() => void save()}>
        <img src={checkCircle} alt="" aria-hidden="true" className="h-[18px] w-[18px]" />
        {copy.save}
      </Button>
    </footer>
  );

  return (
    <section className={cn('flex min-w-0 flex-col gap-[22px]', inline && 'rounded-[24px] bg-white p-6')}>
      {header}
      {body}
      {footer}
    </section>
  );
}
