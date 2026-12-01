import { useCallback, useEffect, useState } from 'react';
import { Navigate, useNavigate } from 'react-router';
import { AuthHeading } from '@/components/auth/AuthHeading';
import { AuthLayout } from '@/components/auth/AuthLayout';
import { Button } from '@/components/ui/Button';
import { Callout } from '@/components/ui/Callout';
import { ListRowsSkeleton, useSkeletonTiming } from '@/components/ui/Skeleton';
import { BUSINESS_HERO_IMAGE_URL, OWNER_ONLY_HERO_IMAGE_URL, OWNER_ONLY_ILLUSTRATION_URL, PROFILE_SAVED_HERO_IMAGE_URL } from '@/data/assets';
import { businessCopy, businessHeroCopy } from '@/data/businessCopy';
import { usePersistentState } from '@/hooks/usePersistentState';
import { NotFoundPage } from '@/pages/NotFoundPage';
import { businessApi, type BusinessProfile, type BusinessProfileState, type SavedProfile } from '@/services/businessApi';
import { useFlowStep } from '../useFlowStep';
import { HistoryStep } from './HistoryStep';
import { HoursStep } from './HoursStep';
import { LocationStep } from './LocationStep';
import { LogoStep } from './LogoStep';
import { NameStep } from './NameStep';
import { OverviewStep } from './OverviewStep';
import { firstUnfinished, profilesEqual, type ProfileField } from './profileRules';
import { ReviewStep } from './ReviewStep';
import { SavedStep } from './SavedStep';
import { TradeStep } from './TradeStep';
import { StepActions, stepRootClass } from './StepActions';

type ProfileStep = 'overview' | ProfileField | 'review' | 'saved' | 'history';

const SLUGS: Record<ProfileStep, string> = {
  overview: '',
  name: 'name',
  trade: 'trade',
  location: 'location',
  hours: 'hours',
  logo: 'logo',
  review: 'review',
  saved: 'saved',
  history: 'history',
};

const DRAFT_KEY = 'glyfa.profile.draft';

// TODO(pm): open question whether each row's Save publishes straight away or the
// "Review and save" step publishes everything. built as a draft + one publish for now,
// switching means calling saveProfile in saveField and dropping the review step
export function BusinessProfileFlow() {
  const navigate = useNavigate();
  const { step, goTo } = useFlowStep('/app/profile', SLUGS);
  const [state, setState] = useState<BusinessProfileState | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  // unpublished edits survive a refresh (sessionStorage, this tab only)
  const [draft, setDraft, clearDraft] = usePersistentState<BusinessProfile | null>(DRAFT_KEY, null);
  const [lastSaved, setLastSaved] = useState<SavedProfile | null>(null);
  const { showSkeleton } = useSkeletonTiming(state === null && !loadFailed);

  const load = useCallback(async () => {
    setLoadFailed(false);
    try {
      setState(await businessApi.getProfile());
    } catch {
      setLoadFailed(true);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (step === null) return <NotFoundPage />;

  const isStaff = state?.viewer.role === 'staff';
  const hero = isStaff
    ? { ...businessHeroCopy.staff, imageUrl: OWNER_ONLY_HERO_IMAGE_URL }
    : step === 'saved'
      ? { ...businessHeroCopy.saved, imageUrl: PROFILE_SAVED_HERO_IMAGE_URL }
      : { ...businessHeroCopy.owner, imageUrl: BUSINESS_HERO_IMAGE_URL };

  if (!state) {
    return (
      <AuthLayout hero={hero} onBack={() => navigate('/app')} spacing="compact">
        <AuthHeading title={businessCopy.overview.title} />
        {loadFailed ? (
          <>
            <Callout tone="error" live>
              {businessCopy.overview.loadFailed}
            </Callout>
            <Button variant="outline" fullWidth className="mt-4" onClick={() => void load()}>
              {businessCopy.overview.retry}
            </Button>
          </>
        ) : (
          showSkeleton && <ListRowsSkeleton rows={5} />
        )}
      </AuthLayout>
    );
  }

  // design: staff can't open or change profile settings, they're sent back to their bookings
  // TODO(pm): Annabelle said read-only for staff on 1 Dec, the design blocks them. waiting on a decision
  if (isStaff) {
    return (
      <AuthLayout hero={hero} spacing="centered" pinActions>
        <OwnerOnlyNotice ownerName={state.ownerName} onGoToBookings={() => navigate('/app')} />
      </AuthLayout>
    );
  }

  const published = state.profile;
  const current = draft ?? published;
  const setupComplete = firstUnfinished(published) === null;
  const hasUnsavedChanges = !profilesEqual(current, published);

  // steps that need data: review needs every field, saved needs a save this visit
  if (step === 'review' && firstUnfinished(current) !== null) return <Navigate to="/app/profile" replace />;
  if (step === 'saved' && !lastSaved) return <Navigate to="/app/profile" replace />;

  const toOverview = () => goTo('overview');

  function saveField<F extends ProfileField>(field: F, value: BusinessProfile[F]) {
    const next = { ...current, [field]: value };
    setDraft(next);
    if (setupComplete) {
      toOverview();
      return;
    }
    // setup: walk on to the next unfinished row, then review
    const nextField = firstUnfinished(next, field);
    goTo(nextField ?? 'review');
  }

  async function publish() {
    const saved = await businessApi.saveProfile(current);
    setState((previous) => (previous ? { ...previous, profile: saved.profile } : previous));
    setLastSaved(saved);
    clearDraft();
    goTo('saved', { replace: true });
  }

  function renderStep(currentStep: ProfileStep) {
    switch (currentStep) {
      case 'overview':
        return (
          <OverviewStep
            draft={current}
            setupComplete={setupComplete}
            hasUnsavedChanges={hasUnsavedChanges}
            bookingPageUrl={state!.bookingPageUrl}
            onOpenField={(field) => goTo(field)}
            onContinueSetup={() => goTo(firstUnfinished(current) ?? 'review')}
            onReview={() => goTo('review')}
            onHistory={() => goTo('history')}
          />
        );
      case 'name':
        return <NameStep initialValue={current.name ?? ''} onSave={(value) => saveField('name', value)} onCancel={toOverview} />;
      case 'trade':
        return <TradeStep initialValue={current.trade} onSave={(value) => saveField('trade', value)} onCancel={toOverview} />;
      case 'location':
        return (
          <LocationStep initialValue={current.location} onSave={(value) => saveField('location', value)} onCancel={toOverview} />
        );
      case 'hours':
        return <HoursStep initialValue={current.hours} onSave={(value) => saveField('hours', value)} />;
      case 'logo':
        return <LogoStep businessName={current.name ?? ''} onSave={(value) => saveField('logo', value)} />;
      case 'review':
        return <ReviewStep draft={current} onPublish={publish} onKeepEditing={toOverview} />;
      case 'saved':
        return <SavedStep saved={lastSaved!} bookingPageUrl={state!.bookingPageUrl} onBackToProfile={toOverview} />;
      case 'history':
        return <HistoryStep />;
      default: {
        const unhandled: never = currentStep;
        return unhandled;
      }
    }
  }

  const onBack =
    step === 'saved'
      ? undefined
      : step === 'overview'
        ? () => navigate('/app')
        : toOverview;

  return (
    <AuthLayout hero={hero} onBack={onBack} spacing={step === 'saved' ? 'centered' : 'compact'} pinActions>
      <div key={step} className="animate-step max-lg:flex max-lg:flex-1 max-lg:flex-col">
        {renderStep(step)}
      </div>
    </AuthLayout>
  );
}

function OwnerOnlyNotice({ ownerName, onGoToBookings }: { ownerName: string; onGoToBookings: () => void }) {
  const copy = businessCopy.ownerOnly;
  return (
    <div className={`${stepRootClass} text-center`}>
      {OWNER_ONLY_ILLUSTRATION_URL ? (
        <img src={OWNER_ONLY_ILLUSTRATION_URL} alt="" className="mx-auto mb-5 h-[120px] w-auto" />
      ) : (
        <span
          aria-hidden="true"
          className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-[18px] border-2 border-[#0b0f19] bg-[#eeff00] shadow-[0_4px_0_#0b0f19]"
        >
          <svg viewBox="0 0 24 24" className="h-7 w-7 text-[#0b0f19]" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
            <rect x="5" y="10.5" width="14" height="10" rx="2" />
            <path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" />
          </svg>
        </span>
      )}
      <AuthHeading title={copy.title} description={copy.description(ownerName)} />
      <StepActions>
        <Button fullWidth onClick={onGoToBookings}>
          {copy.goToBookings}
        </Button>
      </StepActions>
    </div>
  );
}

