import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate, useParams } from 'react-router';
import { useAppData } from '@/components/app/AppShell';
import { BackLink } from '@/components/app/BackLink';
import { AuthHeading } from '@/components/auth/AuthHeading';
import { Button } from '@/components/ui/Button';
import { ButtonIcon } from '@/components/ui/ButtonIcon';
import { darkButtonClass } from '@/components/ui/buttonStyles';
import { Callout } from '@/components/ui/Callout';
import { ListRowsSkeleton, SkeletonReveal } from '@/components/ui/Skeleton';
import { useToast } from '@/components/ui/Toast';
import { commissionCopy } from '@/data/commissionCopy';
import { serviceCopy } from '@/data/serviceCopy';
import { cn } from '@/lib/cn';
import { requestErrorMessage } from '@/lib/requestErrorMessage';
import { commissionApi, type CommissionSettings } from '@/services/commissionApi';
import { serviceApi, type DepositMode, type Service, type ServiceChange } from '@/services/serviceApi';
import { formatMargin, formatRate, marginFor, rateKind, rateRange, serviceRate } from '../commission/commissionRules';
import { RateChips } from '../commission/RateParts';
import { LoadFailed } from '../customers/LoadFailed';
import { useLoad } from '../customers/useLoad';
import chevronRight from '@/assets/icons/solar-chevron-right.svg';
import infoMuted from '@/assets/icons/solar-info-muted.svg';
import pen from '@/assets/icons/solar-pen.svg';
import users from '@/assets/icons/solar-users.svg';
import wallet from '@/assets/icons/solar-wallet.svg';
import { TileRow } from '../commission/CommissionParts';
import type { ServiceHandoff } from './serviceHandoff';
import { DURATION_OPTIONS, formatNaira, MAX_PRICE, PRICE_STEP } from './serviceRules';
import { StepperRow } from './StepperRow';

const copy = commissionCopy.service;
const CARD = 'flex flex-col gap-4 rounded-[24px] bg-white p-[18px] lg:p-6';
const CARD_TITLE = 'font-body text-[15px] font-semibold leading-[18px] text-[#070b19]';
const LABEL = 'font-body text-[14px] text-[#4c5b73]';

interface Loaded {
  service: Service;
  /** null when the rates couldn't be read: the service can still be changed */
  commission: CommissionSettings | null;
}

// M-36.5: one service's costs and what the owner keeps per person, with its price, time and deposit (kept from M-10, the redesign doesn't draw them)
export function ServicePage() {
  const { business } = useAppData();
  if (business.viewer.role === 'staff') return <Navigate to="/app/locked" replace />;
  return <OwnerServicePage />;
}

function OwnerServicePage() {
  const { serviceId = '' } = useParams();
  const navigate = useNavigate();
  const { state, retry, showSkeleton, showContent } = useLoad<Loaded>(async () => {
    const [service, commission] = await Promise.all([serviceApi.getService(serviceId), commissionApi.getCommission().catch(() => null)]);
    return { service, commission };
  });

  return (
    <div className="animate-step flex flex-col lg:pt-2">
      <BackLink label={copy.back} onClick={() => navigate('/app/services')} className="lg:mb-5" />
      {state.status === 'failed' ? (
        <LoadFailed message={copy.loadFailed} retryLabel={serviceCopy.list.retry} onRetry={retry} />
      ) : state.status === 'loading' || !showContent ? (
        showSkeleton && <ListRowsSkeleton rows={4} withPill={false} />
      ) : (
        <SkeletonReveal>
          <Editor {...state.data} />
        </SkeletonReveal>
      )}
    </div>
  );
}

type Draft = Pick<Service, 'price' | 'minutes' | 'depositMode' | 'depositKind' | 'depositValue' | 'materials'>;
const START_DEPOSIT = 20;

function Editor({ service: saved, commission }: Loaded) {
  const navigate = useNavigate();
  const toast = useToast();
  // back from the overlap screen with the edits still in place
  const returned = (useLocation().state as { change?: ServiceChange } | null)?.change;
  const [service, setService] = useState(saved);
  const [draft, setDraft] = useState<Draft>(() => {
    const { price, minutes, depositMode, depositKind, depositValue, materials } = { ...saved, ...returned };
    return { price, minutes, depositMode, depositKind, depositValue, materials };
  });
  const [saving, setSaving] = useState(false);
  const [editingMaterials, setEditingMaterials] = useState(false);
  const update = (patch: Partial<Draft>) => setDraft((previous) => ({ ...previous, ...patch }));

  const percent = draft.depositKind === 'percent';
  const depositText = percent ? `${draft.depositValue}%` : formatNaira(draft.depositValue);
  const depositChanged = draft.depositMode !== service.depositMode || (draft.depositMode !== 'none' && (draft.depositKind !== service.depositKind || draft.depositValue !== service.depositValue));
  const bookingChanged = draft.price !== service.price || draft.minutes !== service.minutes;
  const change: ServiceChange = {
    ...(draft.price === service.price ? {} : { price: draft.price }),
    ...(draft.minutes === service.minutes ? {} : { minutes: draft.minutes }),
    ...(draft.materials === service.materials ? {} : { materials: draft.materials }),
    ...(depositChanged ? { depositMode: draft.depositMode, depositKind: draft.depositKind, depositValue: draft.depositValue } : {}),
  };
  const changed = Object.keys(change).length > 0;
  const depositOk = draft.depositMode === 'none' || draft.depositValue > 0;

  function pickDeposit(mode: DepositMode) {
    // a deposit of nothing isn't a deposit
    update({ depositMode: mode, ...(mode !== 'none' && draft.depositValue <= 0 ? { depositKind: 'percent' as const, depositValue: START_DEPOSIT } : {}) });
  }

  async function save() {
    setSaving(true);
    try {
      if (bookingChanged) {
        const check = await serviceApi.checkChange(service.id, { price: draft.price, minutes: draft.minutes });
        if (check.overlaps.length > 0) {
          // the M-10 overlap screen: clashes are never settled silently
          navigate('/app/services/overlap', { state: { kind: 'overlap', service, change, check } satisfies ServiceHandoff });
          return;
        }
      }
      const result = await serviceApi.updateService(service.id, change);
      if (bookingChanged) {
        navigate('/app/services/updated', { state: { kind: 'updated', result, before: service } satisfies ServiceHandoff });
        return;
      }
      setService(result.service);
      toast({ title: copy.saved });
    } catch (error) {
      toast({ tone: 'error', title: copy.failed, description: requestErrorMessage(error) });
    }
    setSaving(false);
  }

  const durations = DURATION_OPTIONS.includes(draft.minutes as (typeof DURATION_OPTIONS)[number]) ? DURATION_OPTIONS : [...DURATION_OPTIONS, draft.minutes].sort((a, b) => a - b);
  const range = commission && rateRange(commission.people, service.id, commission.defaultPercent);
  const saveButton = (className: string) => (
    <Button variant="outline" loading={saving} disabled={!changed || !depositOk} className={cn(darkButtonClass, className)} onClick={() => void save()}>
      <ButtonIcon name="check" />
      {copy.save}
    </Button>
  );

  return (
    <>
      <div className="mb-4 flex items-center justify-between gap-4 lg:mb-5">
        <AuthHeading
          title={service.name}
          description={copy.summary(formatNaira(service.price), service.minutes, serviceDeposit(service))}
          className="mb-0 lg:mb-0 lg:[&_h1]:text-[28px] [&>p]:mt-1 lg:[&>p]:text-[15px]"
        />
        {saveButton('hidden lg:inline-flex lg:h-10')}
      </div>

      <div className="grid items-start gap-[22px] lg:gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-[22px] lg:gap-5">
          {/* M-36.5: what it costs, then who does it */}
          <ul className="font-body overflow-hidden rounded-[24px] bg-white">
            <li className="flex flex-col">
              <div className="flex min-h-[77px] items-center gap-3 p-[18px]">
                <TileRow
                  icon={wallet}
                  title={copy.materials}
                  text={copy.perVisit}
                  trailing={
                    <>
                      <span className="text-[15px] font-semibold text-[#070b19]">{formatNaira(draft.materials)}</span>
                      <button type="button" aria-label={copy.editMaterials} aria-expanded={editingMaterials} onClick={() => setEditingMaterials((open) => !open)} className="-mr-1 rounded-[10px] p-1.5 transition hover:bg-[#f4f6fa] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#070b19]">
                        <img src={pen} alt="" aria-hidden="true" className="h-4 w-4" />
                      </button>
                    </>
                  }
                />
              </div>
              {editingMaterials && (
                <div className="flex justify-end px-[18px] pb-4 motion-safe:animate-step">
                  <StepperRow label={copy.materials} labelClassName="sr-only" value={draft.materials} onChange={(materials) => update({ materials })} step={PRICE_STEP} max={draft.price} format={formatNaira} valueWidth={104} editable />
                </div>
              )}
            </li>
            <li>
              <Link to="/app/commission" className="flex min-h-[76px] items-center gap-3 p-[18px] transition-colors hover:bg-[#fdffe3] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#070b19]">
                <TileRow icon={users} title={copy.commission} text={copy.setPerPersonPhone(range)} trailing={<img src={chevronRight} alt="" aria-hidden="true" className="h-4 w-4" />} />
              </Link>
            </li>
          </ul>
          <p className="font-body -mt-2 flex gap-2.5 text-[13px] italic leading-4 text-[#666666]">
            <img src={infoMuted} alt="" aria-hidden="true" className="h-4 w-4 shrink-0" />
            {copy.depends}
          </p>
        </div>
        <div className="min-w-0 xl:col-start-2 xl:row-span-2 xl:row-start-1">
          {commission ? <MarginPerPerson commission={commission} service={{ id: service.id, name: service.name, price: draft.price, materials: draft.materials }} /> : <p className="font-body text-[13px] text-[#666666]">{copy.ratesFailed}</p>}
        </div>
        {/* ours, kept from M-10: the redesign doesn't draw price, time and deposit */}
        <div className="min-w-0 xl:col-start-1">
          <section className={CARD}>
            <h2 className={CARD_TITLE}>{copy.priceAndTime}</h2>
            <StepperRow label={copy.price} labelClassName="font-body font-normal text-[14px] lg:text-[14px] text-[#4c5b73]" value={draft.price} onChange={(price) => update({ price })} min={PRICE_STEP} step={PRICE_STEP} max={MAX_PRICE} format={formatNaira} valueWidth={104} editable />
            <div className="flex flex-col gap-3">
              <p className={LABEL}>{copy.time}</p>
              <RateChips label={copy.time} options={durations} value={draft.minutes} format={copy.minutes} onChange={(minutes) => update({ minutes })} />
            </div>
            <div className="flex flex-col gap-3">
              <p className={LABEL}>{copy.deposit}</p>
              <RateChips
                label={copy.deposit}
                options={['required', 'optional', 'none'] as const}
                value={draft.depositMode}
                format={(mode) => (mode !== 'none' && mode === draft.depositMode ? `${copy.modes[mode]} · ${depositText}` : copy.modes[mode])}
                onChange={pickDeposit}
              />
            </div>
            {bookingChanged && (
              <Callout tone="notice" title={serviceCopy.edit.keepTitle(formatNaira(service.price))}>
                {serviceCopy.edit.keepBody}
              </Callout>
            )}
          </section>
        </div>
      </div>

      {saveButton('mt-5 text-[14px] lg:hidden')}
    </>
  );
}

function MarginPerPerson({ commission, service }: { commission: CommissionSettings; service: { id: string; name: string; price: number; materials: number } }) {
  const people = commission.people
    .filter((person) => person.role === 'owner' || person.services.some((item) => item.id === service.id))
    .map((person) => ({ person, margin: marginFor(person, service, commission.defaultPercent) }))
    .sort((a, b) => b.margin - a.margin);
  if (people.length === 0) return null;
  const lowest = people.length > 1 ? people[people.length - 1]!.margin : null;
  return (
    <div className="font-body flex flex-col gap-3">
      <h2 className="text-[13px] font-medium text-[#666666]">{copy.byWho}</h2>
      <ul className="flex flex-col gap-4 rounded-[24px] bg-white p-[18px] lg:p-6">
        {people.map(({ person, margin }) => (
          <li key={person.memberId}>
            <p className="flex items-baseline justify-between gap-3">
              <span className="text-[13px] font-medium text-[#666666]">{person.role === 'owner' ? commissionCopy.list.you(person.name) : `${person.name} · ${formatRate(rateKind(person), serviceRate(person, service.id, commission.defaultPercent))}`}</span>
              <span className={cn('text-[14px] font-semibold', margin < 0 ? 'text-[#bf2626]' : 'text-[#070b19]')}>{formatMargin(margin)}</span>
            </p>
            {/* against the price, so a full bar would mean keeping all of it */}
            <span aria-hidden="true" className="mt-2 block h-2.5 overflow-hidden rounded-full bg-[#f1f2f5]">
              <span className={cn('block h-full rounded-full transition-[width] duration-500 ease-out motion-reduce:transition-none', margin === lowest ? 'bg-[#eeff00]' : 'bg-[#070b19]')} style={{ width: `${Math.max(0, Math.min(100, (margin / Math.max(1, service.price)) * 100))}%` }} />
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** "30% deposit", "₦2,000 deposit", "No deposit" */
function serviceDeposit(service: Service): string {
  if (service.depositMode === 'none') return copy.modes.none;
  return `${service.depositKind === 'percent' ? `${service.depositValue}%` : formatNaira(service.depositValue)} ${copy.deposit.toLowerCase()}`;
}
