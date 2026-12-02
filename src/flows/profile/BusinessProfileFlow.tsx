import { useCallback, useEffect, useState } from 'react';
import { Navigate, useNavigate } from 'react-router';
import { AuthHeading } from '@/components/auth/AuthHeading';
import { AuthLayout } from '@/components/auth/AuthLayout';
import { Button } from '@/components/ui/Button';
import { Callout } from '@/components/ui/Callout';
import { ListRowsSkeleton, useSkeletonTiming } from '@/components/ui/Skeleton';
import { BUSINESS_HERO_IMAGE_URL, OWNER_ONLY_HERO_IMAGE_URL, PROFILE_SAVED_HERO_IMAGE_URL } from '@/data/assets';
import { businessCopy, businessHeroCopy, businessToastCopy } from '@/data/businessCopy';
import { useToast } from '@/components/ui/Toast';
import { usePersistentState } from '@/hooks/usePersistentState';
import { NotFoundPage } from '@/pages/NotFoundPage';
import { businessApi, type BusinessProfile, type BusinessProfileState, type SavedProfile } from '@/services/businessApi';
import { OwnerOnlyNotice } from '../shared/OwnerOnlyNotice';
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
  const toast = useToast();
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

  // design (M-02 "Owner only"): staff can't open or change profile settings and are sent back
  // to their bookings. same screen on every profile address, so direct links are refused too
  if (isStaff) {
    return (
      <AuthLayout hero={hero} spacing="centered" pinActions>
        <OwnerOnlyNotice
          title={businessCopy.ownerOnly.title}
          description={businessCopy.ownerOnly.description(state.ownerName)}
          actionLabel={businessCopy.ownerOnly.goToBookings}
          onAction={() => navigate('/app')}
        />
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

    // nothing is live until "Save and publish", so the wording never says "saved".
    // during setup the next screen opens straight away, so just confirm it was added
    const label = businessCopy.overview.rows[field].title;
    if (JSON.stringify(current[field]) !== JSON.stringify(value)) {
      toast(
        current[field] === null
          ? businessToastCopy.fieldAdded(label)
          : { tone: 'info', ...businessToastCopy.fieldUpdated(label, setupComplete) },
      );
    }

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
