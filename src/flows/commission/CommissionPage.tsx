import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router';
import { useAppData } from '@/components/app/AppShell';
import { BackLink } from '@/components/app/BackLink';
import { AuthHeading } from '@/components/auth/AuthHeading';
import { Button } from '@/components/ui/Button';
import { ButtonIcon } from '@/components/ui/ButtonIcon';
import { ListRowsSkeleton, SkeletonReveal } from '@/components/ui/Skeleton';
import { useToast } from '@/components/ui/Toast';
import { commissionCopy } from '@/data/commissionCopy';
import { cn } from '@/lib/cn';
import { requestErrorMessage } from '@/lib/requestErrorMessage';
import { commissionApi, type CommissionPerson, type CommissionSettings } from '@/services/commissionApi';
import { Avatar } from '../customers/CustomerParts';
import { LoadFailed } from '../customers/LoadFailed';
import { useLoad } from '../customers/useLoad';
import { formatRate, hasRate, rateKind, rateValue } from './commissionRules';
import { RateStepper } from './RateParts';
import arrowRight from '@/assets/icons/arrow-right.svg';
import eye from '@/assets/icons/eye.svg';
import lock from '@/assets/icons/lock.svg';

const copy = commissionCopy.list;
const SAVE_PAUSE_MS = 600;

// M-36.1, and 36.4 once a rate was saved. owner only
export function CommissionPage() {
  const { business } = useAppData();
  const { key } = useLocation();
  if (business.viewer.role === 'staff') return <Navigate to="/app/locked" replace />;
  // Undo comes back here while the page is open, and has to load again
  return <OwnerCommissionPage key={key} />;
}

function OwnerCommissionPage() {
  const navigate = useNavigate();
  const justSaved = Boolean((useLocation().state as { saved?: boolean } | null)?.saved);
  const { state, retry, showSkeleton, showContent } = useLoad<CommissionSettings>(() => commissionApi.getCommission());

  return (
    <div className="animate-step flex flex-col lg:pt-2">
      <BackLink label={copy.back} onClick={() => navigate('/app/team')} className="lg:mb-5" />
      <div className="mb-4 flex items-start justify-between gap-3 lg:mb-5 lg:grid lg:grid-cols-[auto_1fr] lg:gap-x-2.5 lg:gap-y-0">
        <AuthHeading title={copy.title} description={copy.description} mobileDescription={copy.descriptionPhone} className="mb-0 lg:contents lg:[&_h1]:text-[28px] [&>p]:mt-1 lg:[&>p]:col-span-2 lg:[&>p]:row-start-2 lg:[&>p]:text-[15px]" />
        {state.status === 'ready' && state.data.planName && (
          <span className="font-body mt-1 shrink-0 rounded-full lg:col-start-2 lg:row-start-1 lg:mt-0 lg:self-center lg:justify-self-start bg-[#f6ff99] px-2.5 py-[5px] text-[12px] font-semibold leading-[15px] text-[#070b19]">{copy.plan(state.data.planName)}</span>
        )}
      </div>
      {state.status === 'failed' ? (
        <LoadFailed message={copy.loadFailed} retryLabel={copy.retry} onRetry={retry} />
      ) : state.status === 'loading' || !showContent ? (
        showSkeleton && <ListRowsSkeleton rows={4} />
      ) : (
        <SkeletonReveal>
          <Content initial={state.data} justSaved={justSaved} />
        </SkeletonReveal>
      )}
    </div>
  );
}

function Content({ initial, justSaved }: { initial: CommissionSettings; justSaved: boolean }) {
  const toast = useToast();
  const [defaultPercent, setDefaultPercent] = useState(initial.defaultPercent);
  const savedDefault = useRef(initial.defaultPercent);
  const unsaved = useRef<number | null>(null);

  const saveDefault = useCallback(() => {
    const percent = unsaved.current;
    if (percent === null) return;
    unsaved.current = null;
    commissionApi
      .setDefaultPercent(percent)
      .then(() => {
        savedDefault.current = percent;
      })
      .catch((error) => {
        toast({ tone: 'error', title: copy.saveFailed, description: requestErrorMessage(error) });
        setDefaultPercent(savedDefault.current);
      });
  }, [toast]);

  // saves once the owner stops pressing
  useEffect(() => {
    if (unsaved.current === null) return;
    const timer = window.setTimeout(saveDefault, SAVE_PAUSE_MS);
    return () => window.clearTimeout(timer);
  }, [defaultPercent, saveDefault]);

  // or right away when they leave before that
  useEffect(() => saveDefault, [saveDefault]);

  function changeDefault(percent: number) {
    unsaved.current = percent;
    setDefaultPercent(percent);
  }

  const margins = (
    <Link
      to="/app/commission/margins"
      className="font-body flex items-center gap-3 rounded-[16px] bg-[#e0f7e5] px-4 py-3.5 transition hover:bg-[#cdf0d5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#070b19] focus-visible:ring-offset-2"
    >
      <img src={eye} alt="" aria-hidden="true" className="h-[18px] w-[18px]" />
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-semibold leading-[18px] text-[#070b19]">{copy.margins}</span>
        <span className="mt-0.5 block text-[12px] leading-[15px] text-[#4c5b73]">{justSaved ? copy.marginsUpdated : copy.marginsBody}</span>
      </span>
      <img src={arrowRight} alt="" aria-hidden="true" className="h-4 w-4" />
    </Link>
  );

  return (
    <div className="grid items-start gap-3.5 lg:gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
      <section className="order-2 overflow-hidden lg:rounded-[20px] lg:border lg:border-[#dce2eb] lg:bg-white xl:order-1">
        <div aria-hidden="true" className={cn(COLUMNS, 'font-body hidden h-[39px] text-[12px] font-semibold text-[#4c5b73] lg:grid')}>
          <span>{copy.columns.person}</span>
          <span>{copy.columns.services}</span>
          <span>{copy.columns.rate}</span>
        </div>
        {/* TODO(design): the phone cards are white on white with no edge, so they get the border of the cards around them */}
        <ul className="max-lg:flex max-lg:flex-col max-lg:gap-2">
          {initial.people.map((person) => (
            <li key={person.memberId} className="border-[#dce2eb] max-lg:overflow-hidden max-lg:rounded-[16px] max-lg:border max-lg:bg-white lg:border-t">
              <PersonRow person={person} defaultPercent={defaultPercent} />
            </li>
          ))}
        </ul>
      </section>

      <div className="contents xl:order-2 xl:flex xl:flex-col xl:gap-4">
        {defaultPercent !== null && (
          <div className="order-1 flex items-center justify-between gap-3 rounded-[16px] border border-[#dce2eb] bg-white px-4 py-3.5 xl:flex-col xl:items-stretch xl:rounded-[20px] xl:p-5">
            <div className="font-body">
              <p className="text-[15px] font-semibold leading-[18px] text-[#070b19]">{copy.defaultTitle}</p>
              <p className="mt-0.5 text-[12px] leading-[15px] text-[#4c5b73] lg:text-[13px] lg:leading-4">
                <span className="lg:hidden">{copy.defaultBodyPhone}</span>
                <span className="hidden lg:inline">{copy.defaultBody}</span>
              </p>
            </div>
            <RateStepper size="md" label={copy.defaultTitle} value={defaultPercent} onChange={changeDefault} format={(value) => `${value}%`} step={5} max={100} />
          </div>
        )}
        <p className="font-body order-3 flex items-center gap-2.5 rounded-[14px] bg-[#edf1f6] px-3.5 py-3 text-[13px] font-medium leading-4 text-[#070b19]">
          <img src={lock} alt="" aria-hidden="true" className="h-[18px] w-[18px]" />
          {copy.onlyYou}
        </p>
        <div className="order-4">{margins}</div>
      </div>
    </div>
  );
}

const COLUMNS = 'grid-cols-[220px_minmax(0,1fr)_210px] items-center px-5';

function PersonRow({ person, defaultPercent }: { person: CommissionPerson; defaultPercent: number | null }) {
  const navigate = useNavigate();
  const owner = person.role === 'owner';
  const name = owner ? copy.you(person.name) : person.name;
  const role = owner ? copy.owner : (person.title ?? copy.staff);
  const own = Object.keys(person.serviceRates).length;
  const rate = owner || !hasRate(person, defaultPercent) ? copy.none : formatRate(rateKind(person), rateValue(person, defaultPercent));
  const note = owner ? copy.owner : own > 0 ? copy.differ(own) : defaultPercent === null ? null : person.value === null ? copy.isDefault : copy.own;
  const path = `/app/commission/person/${person.memberId}`;

  return (
    <div className={cn(COLUMNS, 'font-body relative min-h-[64px] py-3 max-lg:flex max-lg:items-center max-lg:gap-3 max-lg:px-3.5 lg:grid lg:min-h-[69px]', !owner && 'transition-colors hover:bg-[#fdffe3]')}>
      <span className="flex min-w-0 items-center gap-2.5 max-lg:flex-1 max-lg:gap-3">
        <Avatar name={person.name} className="h-10 w-10 text-[16px] lg:h-9 lg:w-9 lg:text-[14.4px]" />
        <span className="min-w-0">
          {owner ? (
            <span className="block truncate text-[15px] font-semibold leading-[18px] text-[#070b19] lg:text-[14px]">{name}</span>
          ) : (
            // covers the row on phones, where there's no Edit button
            <Link to={path} className="block truncate text-[15px] font-semibold leading-[18px] text-[#070b19] after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-[#070b19] lg:text-[14px]">
              {name}
            </Link>
          )}
          <span className="mt-0.5 block text-[12px] leading-[15px] text-[#4c5b73]">
            {role}
            {!owner && <span className="lg:hidden"> · {copy.services(person.services.length)}</span>}
          </span>
        </span>
      </span>
      <span className="hidden truncate pr-4 text-[13px] text-[#4c5b73] lg:block">{person.services.length ? person.services.map((service) => service.name).join(', ') : copy.noServices}</span>
      <span className="flex items-center gap-2.5 lg:justify-between">
        <span className="max-lg:text-right">
          <span className={cn('font-head block text-[17px] font-semibold leading-[26px]', owner ? 'text-[#4c5b73]' : 'text-[#070b19]')}>{rate}</span>
          {note && <span className="block text-[11px] font-medium leading-[13px] text-[#4c5b73]">{note}</span>}
        </span>
        {!owner && (
          <>
            <img src={arrowRight} alt="" aria-hidden="true" className="h-4 w-4 lg:hidden" />
            <Button variant="outline" aria-label={copy.editLabel(person.name)} className="z-10 hidden lg:inline-flex lg:h-10" onClick={() => navigate(path)}>
              <ButtonIcon name="edit" />
              {copy.edit}
            </Button>
          </>
        )}
      </span>
    </div>
  );
}
