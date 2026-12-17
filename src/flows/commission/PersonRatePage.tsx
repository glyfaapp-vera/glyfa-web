import { useRef, useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router';
import { useAppData } from '@/components/app/AppShell';
import { BackLink } from '@/components/app/BackLink';
import { AuthHeading } from '@/components/auth/AuthHeading';
import { TweenNumber } from '@/components/effects/TweenNumber';
import { Button } from '@/components/ui/Button';
import { ButtonIcon } from '@/components/ui/ButtonIcon';
import { gooeyLabel, GooeyPill } from '@/components/ui/GooeyPill';
import { darkButtonClass } from '@/components/ui/buttonStyles';
import { ListRowsSkeleton, SkeletonReveal } from '@/components/ui/Skeleton';
import { useToast } from '@/components/ui/Toast';
import { commissionCopy } from '@/data/commissionCopy';
import { cn } from '@/lib/cn';
import { requestErrorMessage } from '@/lib/requestErrorMessage';
import { commissionApi, type CommissionKind, type CommissionPerson, type CommissionRate, type CommissionSettings } from '@/services/commissionApi';
import { Avatar, SwitchRow } from '../customers/CustomerParts';
import { LoadFailed } from '../customers/LoadFailed';
import { useLoad } from '../customers/useLoad';
import { formatNaira } from '../services/serviceRules';
import { cleanRate, earns, formatMargin, formatRate, hasRate, marginFor, rateKind, rateValue, sameRate, serviceRate } from './commissionRules';
import { RateChips, RateStepper } from './RateParts';
import edit from '@/assets/icons/edit.svg';
import eye from '@/assets/icons/eye.svg';

const copy = commissionCopy.person;
const list = commissionCopy.list;
const QUICK: Record<CommissionKind, readonly number[]> = { percent: [10, 15, 20, 25], fixed: [500, 1000, 1500, 2000] };
const STEP: Record<CommissionKind, number> = { percent: 5, fixed: 500 };

const marginColor = (amount: number) => (amount < 0 ? 'text-[#bf2626]' : 'text-[#147a3d]');

// M-36.2 and 36.3. owner only
export function PersonRatePage() {
  const { business } = useAppData();
  if (business.viewer.role === 'staff') return <Navigate to="/app/locked" replace />;
  return <OwnerPersonRatePage />;
}

function OwnerPersonRatePage() {
  const { memberId = '' } = useParams();
  const navigate = useNavigate();
  const { state, retry, showSkeleton, showContent } = useLoad<CommissionSettings>(() => commissionApi.getCommission());

  const person = state.status === 'ready' ? state.data.people.find((item) => item.memberId === memberId) : undefined;
  // the owner earns none, and an old link can point at someone who left
  if (state.status === 'ready' && person?.role !== 'staff') return <Navigate to="/app/commission" replace />;

  return (
    <div className="animate-step flex flex-col max-lg:pb-24 lg:pt-2">
      <BackLink label={copy.back} onClick={() => navigate('/app/commission')} className="lg:mb-5" />
      {state.status === 'failed' ? (
        <LoadFailed message={list.loadFailed} retryLabel={list.retry} onRetry={retry} />
      ) : state.status === 'loading' || !showContent || !person ? (
        showSkeleton && <ListRowsSkeleton rows={4} withPill={false} />
      ) : (
        <SkeletonReveal>
          <div className="grid items-start gap-5 xl:grid-cols-[320px_minmax(0,1fr)]">
            <PeopleList settings={state.data} selectedId={memberId} />
            <Editor key={memberId} person={person} defaultPercent={state.data.defaultPercent} />
          </div>
        </SkeletonReveal>
      )}
    </div>
  );
}

function PeopleList({ settings, selectedId }: { settings: CommissionSettings; selectedId: string }) {
  return (
    <ul className="hidden flex-col gap-1.5 rounded-[20px] border border-[#dce2eb] bg-white p-3 xl:flex">
      {settings.people.map((person) => {
        const owner = person.role === 'owner';
        const row = (
          <>
            <Avatar name={person.name} className="h-[34px] w-[34px] text-[13.6px]" />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[14px] font-semibold leading-[17px] text-[#070b19]">{owner ? list.you(person.name) : person.name}</span>
              <span className="mt-px block text-[12px] leading-[15px] text-[#4c5b73]">{owner ? list.owner : (person.title ?? list.staff)}</span>
            </span>
            <span className={cn('font-head text-[15px] font-semibold', owner ? 'text-[#4c5b73]' : 'text-[#070b19]')}>
              {owner ? list.none : hasRate(person, settings.defaultPercent) ? formatRate(rateKind(person), rateValue(person, settings.defaultPercent)) : list.none}
            </span>
          </>
        );
        const rowClass = 'font-body flex min-h-[54px] items-center gap-2.5 rounded-[12px] px-2.5 py-2';
        return (
          <li key={person.memberId}>
            {owner ? (
              <div className={rowClass}>{row}</div>
            ) : (
              <Link
                to={`/app/commission/person/${person.memberId}`}
                replace
                aria-current={person.memberId === selectedId ? 'true' : undefined}
                className={cn(rowClass, 'transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#070b19]', person.memberId === selectedId ? 'bg-[#f6ff99]' : 'hover:bg-[#fdffe3]')}
              >
                {row}
              </Link>
            )}
          </li>
        );
      })}
    </ul>
  );
}

function Editor({ person, defaultPercent }: { person: CommissionPerson; defaultPercent: number | null }) {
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
  const maxOf = (price: number) => (kind === 'percent' ? 100 : price);
  const highest = Math.max(0, ...services.map((service) => service.price));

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
  const onDefault = before.value === null;
  const summary = different && ownCount > 0 ? copy.changed(ownCount) : changed ? copy.was(beforeText, onDefault) : copy.now(beforeText, onDefault);

  return (
    <section className="flex min-w-0 flex-col gap-3 lg:gap-[18px] lg:rounded-[20px] lg:border lg:border-[#dce2eb] lg:bg-white lg:p-7">
      <div className="flex items-center gap-3">
        <Avatar name={person.name} className="h-12 w-12 text-[19px] lg:h-[52px] lg:w-[52px] lg:text-[20.8px]" />
        <AuthHeading
          title={copy.title(person.name)}
          description={different ? copy.unless(baseText) : services.map((service) => service.name).join(', ') || list.noServices}
          className="mb-0 min-w-0 lg:mb-0 [&_h1]:text-[20px] lg:[&_h1]:text-[22px] [&>p]:mt-0.5 [&>p]:text-[13px]"
        />
      </div>

      {different ? (
        <>
          <SwitchRow title={copy.differentTitle} description={copy.differentOn(ownCount)} checked disabled={saving} onChange={toggleDifferent} />
          <div className="lg:overflow-hidden lg:rounded-[16px] lg:border lg:border-[#dce2eb]">
            <div aria-hidden="true" className="font-body hidden h-[35px] grid-cols-[minmax(0,1.6fr)_1fr_1fr_160px] items-center px-[18px] text-[12px] font-semibold text-[#4c5b73] lg:grid">
              <span>{copy.columns.service}</span>
              <span>{copy.columns.price}</span>
              <span>{copy.columns.margin}</span>
              <span className="text-right">{copy.columns.rate}</span>
            </div>
            <ul className="max-lg:flex max-lg:flex-col max-lg:gap-2">
              {services.map((service) => {
                const rate = serviceRate(draft, service.id, defaultPercent);
                const own = rate !== base;
                const margin = marginFor({ ...draft, role: 'staff' }, service, defaultPercent);
                return (
                  <li
                    key={service.id}
                    className={cn(
                      'font-body flex min-h-[59px] items-center gap-3 border-[#dce2eb] px-3.5 py-2.5 text-[14px] transition-colors max-lg:rounded-[16px] max-lg:border lg:grid lg:min-h-[55px] lg:grid-cols-[minmax(0,1.6fr)_1fr_1fr_160px] lg:gap-0 lg:border-t lg:px-[18px]',
                      own && 'bg-[#f6ff99]',
                    )}
                  >
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span className="text-[15px] font-semibold leading-[18px] text-[#070b19] lg:text-[14px]">{service.name}</span>
                        {own && <span className="hidden rounded-full bg-white px-2 py-0.5 text-[11px] font-semibold leading-[13px] text-[#070b19] lg:inline">{copy.own}</span>}
                      </span>
                      <span className="mt-0.5 block text-[12px] leading-[15px] text-[#4c5b73] lg:hidden">{copy.line(formatNaira(service.price), formatMargin(margin))}</span>
                    </span>
                    <span className="hidden text-[#4c5b73] lg:block">{formatNaira(service.price)}</span>
                    <span className={cn('hidden font-semibold lg:block', marginColor(margin))}>{formatMargin(margin)}</span>
                    <span className="flex justify-end">
                      <RateStepper
                        label={service.name}
                        value={rate}
                        disabled={saving}
                        onChange={(value) => setDraft((previous) => ({ ...previous, serviceRates: { ...previous.serviceRates, [service.id]: value } }))}
                        format={(value) => formatRate(kind, value)}
                        step={STEP[kind]}
                        max={maxOf(service.price)}
                      />
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
          {ownCount > 0 && (
            <button
              type="button"
              onClick={() => setDraft((previous) => ({ ...previous, serviceRates: {} }))}
              className="font-body flex items-center gap-1.5 self-start rounded text-[13px] font-semibold text-[#070b19] underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#070b19] focus-visible:ring-offset-2"
            >
              <img src={edit} alt="" aria-hidden="true" className="h-3.5 w-3.5" />
              {copy.reset(baseText)}
            </button>
          )}
          <p className="font-body flex items-center gap-2.5 rounded-[14px] bg-[#edf1f6] px-3.5 py-3 text-[13px] font-medium leading-4 text-[#070b19] lg:hidden">
            <img src={eye} alt="" aria-hidden="true" className="h-[18px] w-[18px]" />
            {copy.highlighted}
          </p>
        </>
      ) : (
        <div className="grid items-start gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,300px)] lg:gap-6">
          <div className="flex flex-col gap-3 lg:gap-4">
            {commissionApi.hasFixedRates && (
              <div role="group" aria-label={copy.kindLabel} className="relative grid grid-cols-2 gap-1 rounded-full bg-[#edf1f6] p-1 lg:bg-[#f7f9fc]">
                <GooeyPill activeKey={kind} fill="bg-white" className="drop-shadow-[0_2px_3px_rgba(5,13,31,0.12)]" />
                {(['percent', 'fixed'] as const).map((option) => (
                  <button
                    key={option}
                    type="button"
                    aria-pressed={kind === option}
                    data-goo-active={kind === option}
                    disabled={saving}
                    onClick={() => pickKind(option)}
                    className={cn(
                      'group font-body h-[37px] rounded-full text-[14px] transition-colors duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#070b19]',
                      kind === option ? 'font-semibold text-[#070b19]' : 'font-medium text-[#4c5b73] hover:text-[#070b19]',
                    )}
                  >
                    <span className={gooeyLabel}>{copy.kinds[option]}</span>
                  </button>
                ))}
              </div>
            )}
            <div className="py-1">
              {/* fixed amounts are longer, so they get a smaller figure */}
              <div className={cn('flex justify-center', kind === 'fixed' && '[&_.font-head]:text-[26px]')}>
                <RateStepper size="lg" label={copy.rate} value={base} disabled={saving} onChange={(value) => setDraft((previous) => ({ ...previous, kind, value }))} format={(value) => formatRate(kind, value)} step={STEP[kind]} max={kind === 'percent' ? 100 : highest} />
              </div>
            </div>
            <RateChips label={copy.quick} options={QUICK[kind]} value={base} format={(value) => formatRate(kind, value)} onChange={(value) => setDraft((previous) => ({ ...previous, kind, value }))} />
          </div>
          {example && <Example person={person} draft={draft} defaultPercent={defaultPercent} rateText={baseText} service={example} />}
          {services.length > 0 ? (
            <div className="lg:col-start-1">
              <SwitchRow title={copy.differentTitle} description={copy.differentOff(baseText)} checked={false} disabled={saving} onChange={toggleDifferent} />
            </div>
          ) : (
            <p className="font-body text-[13px] text-[#4c5b73]">{copy.noServices(person.name)}</p>
          )}
        </div>
      )}

      <footer className="max-lg:fixed max-lg:inset-x-0 max-lg:bottom-0 max-lg:z-30 max-lg:border-t max-lg:bg-white max-lg:px-5 max-lg:pt-3.5 max-lg:pb-[calc(1.25rem+env(safe-area-inset-bottom))] flex items-center gap-2.5 border-[#dce2eb] lg:border-t lg:pt-4">
        <div className="font-body min-w-0 flex-1">
          <p className="text-[15px] font-semibold leading-[18px] text-[#070b19] lg:text-[14px]">{summary}</p>
          <p className="mt-0.5 text-[12px] leading-[15px] text-[#4c5b73]">
            <span className="lg:hidden">{copy.appliesShort}</span>
            <span className="hidden lg:inline">{copy.applies}</span>
          </p>
        </div>
        <Button variant="outline" className="hidden lg:inline-flex lg:h-[42px]" disabled={saving} onClick={() => navigate('/app/commission')}>
          {copy.cancel}
        </Button>
        <Button variant="outline" loading={saving} disabled={!changed || (services.length === 0 && defaultPercent === null)} className={cn(darkButtonClass, 'h-11 text-[14px] lg:h-[42px]')} onClick={() => void save()}>
          <ButtonIcon name="check" />
          {copy.save}
        </Button>
      </footer>
    </section>
  );
}

function Example({ person, draft, defaultPercent, rateText, service }: { person: CommissionPerson; draft: CommissionRate; defaultPercent: number | null; rateText: string; service: CommissionPerson['services'][number] }) {
  const margin = marginFor({ ...draft, role: 'staff' }, service, defaultPercent);
  const rows = [
    { label: copy.price, value: formatNaira(service.price) },
    { label: copy.materials, value: `− ${formatNaira(service.materials)}` },
    { label: copy.theirs(person.name, rateText), value: `− ${formatNaira(earns(rateKind(draft), rateValue(draft, defaultPercent), service.price))}` },
  ];
  return (
    <div className="font-body rounded-[16px] bg-white px-4 py-2 text-[14px] max-lg:border max-lg:border-[#dce2eb] lg:row-span-2">
      <div className="flex justify-between gap-3 py-2 text-[13px] text-[#4c5b73]">
        <span className="font-semibold">{copy.example(service.name)}</span>
        <span>{copy.perVisit}</span>
      </div>
      <dl>
        {rows.map((row) => (
          <div key={row.label} className="flex justify-between gap-3 py-[7px] lg:py-[9px]">
            <dt className="text-[#4c5b73]">{row.label}</dt>
            <dd className="font-semibold text-[#070b19]">{row.value}</dd>
          </div>
        ))}
        <div className="mt-0.5 flex items-center justify-between gap-3 border-t border-[#dce2eb] py-2.5">
          <dt className="font-semibold text-[#070b19]">{copy.margin}</dt>
          <dd className={cn('text-[16px] font-semibold lg:text-[18px]', marginColor(margin))}>
            <TweenNumber value={margin} format={formatMargin} duration={320} />
          </dd>
        </div>
      </dl>
    </div>
  );
}
