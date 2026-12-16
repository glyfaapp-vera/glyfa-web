import { useState } from 'react';
import { useNavigate } from 'react-router';
import { AuthHeading } from '@/components/auth/AuthHeading';
import { Button } from '@/components/ui/Button';
import { ButtonIcon } from '@/components/ui/ButtonIcon';
import { gooeyLabel, GooeyPill } from '@/components/ui/GooeyPill';
import { ListRowsSkeleton, SkeletonReveal } from '@/components/ui/Skeleton';
import { useToast } from '@/components/ui/Toast';
import { publicProfileCopy } from '@/data/shareCopy';
import { cn } from '@/lib/cn';
import { requestErrorMessage } from '@/lib/requestErrorMessage';
import { formatLength } from '@/lib/slots';
import { NotFoundPage } from '@/pages/NotFoundPage';
import { AuthApiError } from '@/services/authTypes';
import { publicProfileApi, type PublicProfile, type PublicStaff } from '@/services/publicProfileApi';
import { LoadFailed } from '../customers/LoadFailed';
import { useLoad } from '../customers/useLoad';
import { formatNaira } from '../services/serviceRules';
import { StepActions } from '../shared/StepActions';
import { BookingLayout, BusinessCard } from './BookingLayout';

const copy = publicProfileCopy.who;
const ANY = 'any';

// M-11.5: only people ticked for the service. the owner's "Preview as a customer" opens here too
export function WhoStep({ slug, serviceId }: { slug: string; serviceId: string }) {
  const { state, retry, showSkeleton, showContent } = useLoad<{ profile: PublicProfile; staff: PublicStaff[] } | null>(async () => {
    try {
      const [profile, staff] = await Promise.all([publicProfileApi.getProfile(slug), publicProfileApi.listStaff(slug, serviceId)]);
      return { profile, staff };
    } catch (error) {
      // an unknown link or service isn't a failure to retry
      if (error instanceof AuthApiError && error.code === 'not-found') return null;
      throw error;
    }
  });
  const data = state.status === 'ready' ? state.data : null;
  const service = data?.profile.services.find((item) => item.id === serviceId);
  if (state.status === 'ready' && !service) return <NotFoundPage />;

  return (
    <BookingLayout>
      {state.status === 'failed' ? (
        <LoadFailed message={copy.loadFailed} retryLabel={publicProfileCopy.retry} onRetry={retry} />
      ) : data && service && showContent ? (
        <SkeletonReveal className="flex flex-col gap-4 max-lg:min-h-[calc(100dvh-6.5rem)]">
          <BusinessCard business={{ name: data.profile.name, area: data.profile.area ?? '' }} className="max-lg:hidden" />
          <AuthHeading title={copy.title} description={copy.line(service.name, formatNaira(service.price), formatLength(service.minutes))} className="mb-0 lg:mb-0" />
          <People slug={slug} serviceId={serviceId} serviceName={service.name} staff={data.staff} />
        </SkeletonReveal>
      ) : (
        showSkeleton && <ListRowsSkeleton rows={4} withPill={false} />
      )}
    </BookingLayout>
  );
}

function People({ slug, serviceId, serviceName, staff }: { slug: string; serviceId: string; serviceName: string; staff: PublicStaff[] }) {
  const navigate = useNavigate();
  const toast = useToast();
  const [picked, setPicked] = useState(ANY);
  const [finding, setFinding] = useState(false);
  const options = [
    { id: ANY, name: copy.any, line: copy.anyBody },
    ...staff.map((person) => ({ id: person.id, name: person.name, line: person.role === 'owner' ? copy.owner : (person.title ?? copy.staff) })),
  ];

  async function next() {
    setFinding(true);
    try {
      const staffId = picked === ANY ? await publicProfileApi.findStaff(slug, serviceId) : picked;
      if (staffId) {
        navigate(`/book/${slug}/${serviceId}/${staffId}`);
        return;
      }
      toast({ tone: 'info', title: copy.full(serviceName), description: copy.fullBody, topic: 'no-times' });
    } catch (error) {
      toast({ tone: 'error', title: copy.failed, description: requestErrorMessage(error) });
    }
    setFinding(false);
  }

  return (
    <>
      <div role="group" aria-label={copy.people} className="relative flex flex-col gap-2.5">
        <GooeyPill activeKey={picked} fill="bg-[#fcffe5]" outline="bg-[#34415a]" radius={14} />
        {options.map((option) => (
          <button
            key={option.id}
            type="button"
            aria-pressed={option.id === picked}
            data-goo-active={option.id === picked}
            onClick={() => setPicked(option.id)}
            className="group min-h-[72px] rounded-[14px] border border-[#dce2eb] bg-white px-4 py-3 text-left transition-colors hover:border-[#34415a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#070b19] focus-visible:ring-offset-2"
          >
            <span className={cn(gooeyLabel, 'flex flex-col items-start gap-1')}>
              <span className="font-head text-[15px] font-semibold text-[#070b19]">{option.name}</span>
              <span className="font-body text-[13px] text-[#4c5b73]">{option.line}</span>
            </span>
          </button>
        ))}
      </div>
      <StepActions className="lg:mt-0">
        <Button fullWidth loading={finding} onClick={() => void next()}>
          <ButtonIcon name="arrow-right" />
          {copy.next}
        </Button>
      </StepActions>
    </>
  );
}
