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
import arrowRight from '@/assets/icons/arrow-right.svg';
import type { ServiceHandoff } from './serviceHandoff';
import { DURATION_OPTIONS, formatNaira, MAX_PRICE, PRICE_STEP } from './serviceRules';
import { StepperRow } from './StepperRow';

const copy = commissionCopy.service;
const CARD = 'flex flex-col gap-4 rounded-[20px] border border-[#dce2eb] bg-white p-4 lg:p-5';
const CARD_TITLE = 'font-body text-[15px] font-semibold leading-[18px] text-[#070b19]';
const LABEL = 'font-body text-[14px] text-[#4c5b73]';

interface Loaded {
  service: Service;
  /** null when the rates couldn't be read: the service can still be changed */
  commission: CommissionSettings | null;
}

// M-36.6: one service's price, deposit and costs, with what the owner keeps per person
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

      <div className="grid items-start gap-4 lg:gap-5 xl:grid-cols-2">
        <section className={cn(CARD, 'max-xl:order-2')}>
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

        <section className="flex flex-col gap-3 lg:gap-4 lg:rounded-[20px] lg:border lg:border-[#dce2eb] lg:bg-white lg:p-5">
          <h2 className={cn(CARD_TITLE, 'max-lg:sr-only')}>{copy.costs}</h2>
          {/* phones: a card of its own, with the margin below it */}
          <div className="max-lg:divide-y max-lg:divide-[#dce2eb] max-lg:rounded-[16px] max-lg:border max-lg:border-[#dce2eb] max-lg:bg-white max-lg:px-4 max-lg:py-1 lg:contents">
            <div className="flex items-center justify-between gap-3 max-lg:py-3">
              <div className="font-body">
                <p className="text-[14px] font-semibold leading-[17px] text-[#070b19]">{copy.materials}</p>
                <p className="mt-0.5 text-[12px] leading-[15px] text-[#4c5b73]">{copy.perVisit}</p>
              </div>
              <StepperRow label={copy.materials} labelClassName="sr-only" value={draft.materials} onChange={(materials) => update({ materials })} step={PRICE_STEP} max={draft.price} format={formatNaira} valueWidth={104} editable />
            </div>
            <div className="flex items-center justify-between gap-3 max-lg:py-3">
              <div className="font-body min-w-0">
                <p className="text-[14px] font-semibold leading-[17px] text-[#070b19]">{copy.commission}</p>
                <p className="mt-0.5 text-[12px] leading-[15px] text-[#4c5b73]">
                  <span className="lg:hidden">{copy.setPerPersonPhone(range)}</span>
                  <span className="hidden lg:inline">{copy.setPerPerson(range)}</span>
                </p>
              </div>
              <Link to="/app/commission" aria-label={copy.editRates} className="font-body -mr-1 flex min-h-11 shrink-0 items-center gap-2.5 rounded px-1 text-[14px] font-semibold text-[#070b19] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#070b19] lg:hidden">
                {copy.editRatesPhone}
                <img src={arrowRight} alt="" aria-hidden="true" className="h-4 w-4" />
              </Link>
              <Button variant="outline" className="hidden shrink-0 text-[14px] lg:inline-flex lg:h-10" onClick={() => navigate('/app/commission')}>
                <ButtonIcon name="arrow-right" />
                {copy.editRates}
              </Button>
            </div>
          </div>
          {commission ? <MarginPerPerson commission={commission} service={{ id: service.id, name: service.name, price: draft.price, materials: draft.materials }} /> : <p className="font-body text-[13px] text-[#4c5b73]">{copy.ratesFailed}</p>}
        </section>
      </div>

      {saveButton('mt-5 text-[14px] lg:hidden')}
    </>
  );
}

function MarginPerPerson({ commission, service }: { commission: CommissionSettings; service: { id: string; name: string; price: number; materials: number } }) {
  const owner = commission.people.find((person) => person.role === 'owner');
  const people = [
    ...commission.people.filter((person) => person.role === 'staff' && person.services.some((item) => item.id === service.id)),
    // the owner does every service
    ...(owner ? [owner] : []),
  ];
  if (people.length === 0) return null;
  return (
    <>
      <div className="font-body rounded-[16px] bg-[#e0f7e5] p-4 lg:rounded-[14px]">
        <h3 className="text-[13px] font-semibold leading-4 text-[#147a3d]">{copy.marginOn(service.name)}</h3>
        <dl className="mt-2.5 flex flex-col gap-2.5">
          {people.map((person) => {
            const margin = marginFor(person, service, commission.defaultPercent);
            return (
              <div key={person.memberId} className="flex justify-between gap-3 text-[14px] leading-[18px] text-[#070b19]">
                <dt>{person.role === 'owner' ? copy.withYou(person.name) : copy.with(person.name, formatRate(rateKind(person), serviceRate(person, service.id, commission.defaultPercent)))}</dt>
                <dd className={cn('text-[15px] font-semibold', margin < 0 && 'text-[#bf2626]')}>{formatMargin(margin)}</dd>
              </div>
            );
          })}
        </dl>
      </div>
      <p className="font-body text-[13px] leading-4 text-[#4c5b73] lg:hidden">{copy.depends}</p>
    </>
  );
}

/** "30% deposit", "₦2,000 deposit", "No deposit" */
function serviceDeposit(service: Service): string {
  if (service.depositMode === 'none') return copy.modes.none;
  return `${service.depositKind === 'percent' ? `${service.depositValue}%` : formatNaira(service.depositValue)} ${copy.deposit.toLowerCase()}`;
}
