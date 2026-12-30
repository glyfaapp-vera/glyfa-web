import { useCallback, useEffect, useMemo, type ReactNode } from 'react';
import { Navigate, useNavigate, useParams, useSearchParams } from 'react-router';
import { ListRowsSkeleton } from '@/components/ui/Skeleton';
import { customerBookingCopy as copy } from '@/data/customerBookingCopy';
import { metaCopy } from '@/data/metaCopy';
import { usePersistentState } from '@/hooks/usePersistentState';
import { cn } from '@/lib/cn';
import { usePageDescription } from '@/lib/pageMeta';
import { useIsDesktop } from '@/lib/useMediaQuery';
import { NotFoundPage } from '@/pages/NotFoundPage';
import { AuthApiError } from '@/services/authTypes';
import { customerBookingApi } from '@/services/customerBookingApi';
import type { BookableService, BookingBusiness, NextStep } from '@/services/customerBookingTypes';
import { LoadFailed } from '../customers/LoadFailed';
import { BookedStep } from './BookedStep';
import { BOOKING_STEPS, BookingContext, DRAFT_KEY, emptyDraft, useBooking, type BookingDraft, type BookingStep } from './bookingDraft';
import { checkDetails } from './bookingRules';
import { DesktopTopBar, PhoneHeader } from './BookingParts';
import { CodeStep } from './CodeStep';
import { DepositStep, PaidStep, type DepositNext } from './DepositStep';
import { WaitlistCodeStep, WaitlistDetailsStep } from './WaitlistSteps';
import { ReturningStep } from './ReturningStep';
import { DetailsStep } from './DetailsStep';
import { ReviewStep, TakenSheet } from './ReviewStep';
import { ServicesStep } from './ServicesStep';
import { TimeStep } from './TimeStep';
import { useProviders, useRemote } from './useBookingData';
import { WhoStep } from './WhoStep';

interface Loaded {
  business: BookingBusiness;
  services: BookableService[];
}

// C-01 to C-07: /book/:slug/services → who → time → details → review → code → booked.
// no sign-in; the phone is checked with a code. the profile card (M-17.11) is /book/:slug
export function CustomerBookingFlow() {
  const { slug = '', step: segment = '' } = useParams();
  const step = (BOOKING_STEPS as readonly string[]).includes(segment) ? (segment as BookingStep) : null;
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const isDesktop = useIsDesktop();
  const [stored, setStored] = usePersistentState<BookingDraft>(DRAFT_KEY, emptyDraft(slug));
  // a draft saved before a field was added gets its default
  const draft = useMemo(() => (stored.slug === slug ? { ...emptyDraft(slug), ...stored } : emptyDraft(slug)), [stored, slug]);
  const update = useCallback((change: Partial<BookingDraft>) => setStored((current) => ({ ...(current.slug === slug ? current : emptyDraft(slug)), ...change })), [slug, setStored]);
  const go = useCallback((target: BookingStep, options: { replace?: boolean } = {}) => navigate(`/book/${slug}/${target}`, options), [navigate, slug]);

  const load = useRemote<Loaded | null>(slug, async () => {
    try {
      const [business, services] = await Promise.all([customerBookingApi.getBusiness(slug), customerBookingApi.listServices(slug)]);
      return { business, services };
    } catch (error) {
      // an unknown link isn't a failure to retry
      if (error instanceof AuthApiError && error.code === 'not-found') return null;
      throw error;
    }
  });
  const loaded = load.state.status === 'ready' ? load.state.data : null;

  // a service picked on the profile card (or an old /book/:slug/:serviceId link) comes in as ?service=
  const preset = params.get('service');
  useEffect(() => {
    if (preset && loaded?.services.some((service) => service.id === preset) && draft.serviceId !== preset) {
      update({ serviceId: preset, memberId: null, date: null, startsAt: null });
    }
  }, [preset, loaded, draft.serviceId, update]);

  const value = useMemo(() => (loaded ? { business: loaded.business, services: loaded.services, draft, update, go, isDesktop } : null), [loaded, draft, update, go, isDesktop]);
  const title = loaded ? `${metaCopy.booking.title(loaded.business.name)} · glyfa` : null;
  useEffect(() => {
    if (title) document.title = title;
  }, [title]);
  usePageDescription(metaCopy.booking.description(loaded?.business.name ?? ''));

  if (!step || (load.state.status === 'ready' && load.state.data === null)) return <NotFoundPage />;
  // an old link name forwards to the new one (M-17b)
  if (loaded && loaded.business.slug !== slug) return <Navigate to={`/book/${loaded.business.slug}/${step}${params.size ? `?${params}` : ''}`} replace />;

  if (!value) {
    return (
      <Page>
        <div className="mx-auto w-full max-w-[560px] px-5 pt-8 lg:max-w-[1160px]">
          {load.state.status === 'failed' ? <LoadFailed message={copy.loadFailed} retryLabel={copy.retry} onRetry={load.retry} /> : load.showSkeleton && <ListRowsSkeleton rows={4} withPill={false} />}
        </div>
      </Page>
    );
  }

  return (
    <BookingContext.Provider value={value}>
      <Steps step={step} reference={params.get('reference')} />
    </BookingContext.Provider>
  );
}

function Page({ children, grey = false }: { children: ReactNode; grey?: boolean }) {
  return <div className={cn('min-h-dvh lg:bg-[#f4f5f7]', grey ? 'bg-[#f4f5f7]' : 'bg-white')}>{children}</div>;
}

/** the step before, for the phone's back button */
const BACK: Partial<Record<BookingStep, BookingStep | 'profile'>> = {
  services: 'profile',
  who: 'services',
  time: 'who',
  details: 'time',
  review: 'details',
  code: 'review',
  again: 'services',
  waitlist: 'time',
  'waitlist-code': 'waitlist',
};

function Steps({ step, reference }: { step: BookingStep; reference: string | null }) {
  const { business, services, draft, go, isDesktop } = useBooking();
  const navigate = useNavigate();
  const service = services.find((item) => item.id === draft.serviceId) ?? null;
  const providers = useProviders(service?.id ?? '');
  const personName = draft.memberId && providers.state.status === 'ready' ? (providers.state.data.find((person) => person.id === draft.memberId)?.name ?? null) : null;
  const waitlistPerson = draft.waitlist?.memberId && providers.state.status === 'ready' ? (providers.state.data.find((person) => person.id === draft.waitlist?.memberId)?.name ?? null) : null;
  const detailsOk = checkDetails(draft.name, draft.phone).e164 !== null && draft.name.trim() !== '';

  // a new step starts at the top, with its heading read out
  useEffect(() => {
    window.scrollTo(0, 0);
    document.querySelector<HTMLElement>('main h1')?.focus({ preventScroll: true });
  }, [step]);

  // each step needs what came before it; anything missing goes back to the first gap
  let redirect: BookingStep | null = null;
  if (draft.booking && step !== 'booked') redirect = step === 'services' || step === 'again' ? null : 'booked';
  else if (step === 'booked' && !draft.booking) redirect = 'services';
  else if (step !== 'services' && step !== 'paid' && step !== 'again' && !service) redirect = 'services';
  else if (step === 'who' && isDesktop) redirect = 'time';
  else if ((step === 'details' || step === 'review') && !draft.startsAt) redirect = 'time';
  else if (step === 'review' && !detailsOk) redirect = 'details';
  else if (step === 'review' && isDesktop && draft.next?.kind !== 'select-time') redirect = 'details';
  else if (step === 'code' && !draft.attempt) redirect = draft.startsAt ? 'details' : 'time';
  else if (step === 'deposit' && !isDepositNext(draft.next)) redirect = draft.attempt ? 'code' : 'time';
  else if ((step === 'waitlist' || step === 'waitlist-code') && !draft.waitlist) redirect = 'time';
  else if (step === 'waitlist-code' && !draft.waitlistCheck) redirect = 'waitlist';
  if (redirect && redirect !== step) return <Navigate to={`/book/${business.slug}/${redirect}`} replace />;

  // starting again after a finished booking
  if (draft.booking && step === 'services') return <StartOver />;

  const back = BACK[step];
  const onBack = back ? () => (back === 'profile' ? navigate(`/book/${business.slug}`) : back === 'who' && isDesktop ? go('services') : go(back)) : undefined;

  let content: ReactNode;
  switch (step) {
    case 'services':
      content = <ServicesStep />;
      break;
    case 'who':
      content = <WhoStep service={service!} />;
      break;
    case 'time':
      content = <TimeStep service={service!} />;
      break;
    case 'details':
      content = <DetailsStep service={service!} personName={personName} />;
      break;
    case 'review':
      content = <ReviewStep service={service!} personName={personName} />;
      break;
    case 'code':
      content = <CodeStep service={service!} personName={personName} />;
      break;
    case 'deposit':
      content = isDepositNext(draft.next) ? <DepositStep service={service!} personName={personName} step={draft.next} /> : null;
      break;
    case 'paid':
      content = <PaidStep reference={reference} service={service} personName={personName} />;
      break;
    case 'again':
      content = <ReturningStep />;
      break;
    case 'waitlist':
      content = <WaitlistDetailsStep service={service!} choice={draft.waitlist!} personName={waitlistPerson} />;
      break;
    case 'waitlist-code':
      content = <WaitlistCodeStep service={service!} choice={draft.waitlist!} personName={waitlistPerson} />;
      break;
    case 'booked':
      return (
        <Page grey>
          <DesktopTopBar business={business} />
          <BookedStep booking={draft.booking!} />
        </Page>
      );
  }

  return (
    <Page>
      <DesktopTopBar business={business} />
      <PhoneHeader business={business} onBack={onBack} />
      <main className="mx-auto flex w-full max-w-[560px] gap-10 px-5 pt-4 pb-[calc(8rem+env(safe-area-inset-bottom))] lg:max-w-[1160px] lg:px-6 lg:pt-9 lg:pb-16 xl:px-0">{content}</main>
      {draft.next?.kind === 'select-time' && (step === 'review' || step === 'details') && <TakenSheet step={draft.next} />}
    </Page>
  );
}

const isDepositNext = (next: NextStep | null): next is DepositNext => next?.kind === 'deposit-choice' || next?.kind === 'email-required' || next?.kind === 'payment-required';

/** back on the first step after booking: the old booking is done, so start a fresh draft */
function StartOver() {
  const { business, update } = useBooking();
  useEffect(() => {
    update({ ...emptyDraft(business.slug) });
  }, [business.slug, update]);
  return null;
}
