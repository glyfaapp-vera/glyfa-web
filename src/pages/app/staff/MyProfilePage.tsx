import type { ReactNode } from 'react';
import { Link, Navigate, useNavigate } from 'react-router';
import { useAppData } from '@/components/app/AppShell';
import { BackLink } from '@/components/app/BackLink';
import { AuthHeading } from '@/components/auth/AuthHeading';
import { ListRowsSkeleton, SkeletonReveal } from '@/components/ui/Skeleton';
import { staffCopy } from '@/data/teamCopy';
import { Avatar } from '@/flows/customers/CustomerParts';
import { LoadFailed } from '@/flows/customers/LoadFailed';
import { useLoad } from '@/flows/customers/useLoad';
import { teamApi, type MyProfile } from '@/services/teamApi';
import arrowRight from '@/assets/icons/arrow-right.svg';
import calendar from '@/assets/icons/calendar.svg';
import check from '@/assets/icons/check.svg';
import clock from '@/assets/icons/clock.svg';
import lock from '@/assets/icons/lock.svg';

const copy = staffCopy.profile;

// M-36.7. no rates and no margins here, the locked row says why
export function MyProfilePage() {
  const navigate = useNavigate();
  const { business } = useAppData();
  const { state, retry, showSkeleton, showContent } = useLoad<MyProfile>(() => teamApi.getMyProfile());
  // the owner's own details are in the business profile
  if (business.viewer.role === 'owner') return <Navigate to="/app/profile" replace />;

  return (
    <div className="animate-step flex flex-col lg:pt-2">
      <BackLink label={copy.back} onClick={() => navigate('/app/more')} className="lg:mb-5" />
      {state.status === 'failed' ? (
        <LoadFailed message={copy.loadFailed} retryLabel={copy.retry} onRetry={retry} />
      ) : state.status === 'loading' || !showContent ? (
        showSkeleton && <ListRowsSkeleton rows={3} withPill={false} />
      ) : (
        <SkeletonReveal>
          <Profile me={state.data} ownerName={business.ownerName} />
        </SkeletonReveal>
      )}
    </div>
  );
}

function Profile({ me, ownerName }: { me: MyProfile; ownerName: string }) {
  return (
    <div className="flex flex-col gap-4 lg:gap-5">
      <div className="flex items-center gap-3.5 lg:gap-4">
        <Avatar name={me.name} className="h-16 w-16 text-[25.6px] lg:h-[72px] lg:w-[72px] lg:text-[28.8px]" />
        <AuthHeading title={me.name} description={copy.at(me.title ?? copy.staff, me.businessName)} className="mb-0 lg:mb-0 lg:[&_h1]:text-[28px] [&>p]:mt-0.5 lg:[&>p]:text-[15px]" />
      </div>
      <div className="grid items-start gap-4 lg:gap-5 xl:grid-cols-[minmax(0,1fr)_380px]">
        <ul className="rounded-[20px] border border-[#dce2eb] bg-white px-4 py-1 lg:px-5">
          {/* TODO(design): the arrow has no screen to open yet */}
          <Row icon={check} title={copy.services} text={me.services.length ? me.services.join(', ') : copy.noServices} />
          <Row icon={clock} title={copy.hours} text={copy.setBy(ownerName)} to="/app/calendar/hours" />
          <Row icon={calendar} title={copy.bookings} text={copy.today(me.bookingsToday)} to="/app" />
        </ul>
        <div className="font-body flex items-center gap-3 rounded-[14px] bg-[#edf1f6] px-4 py-3.5 lg:rounded-[20px] lg:p-5">
          <img src={lock} alt="" aria-hidden="true" className="h-[18px] w-[18px] lg:h-5 lg:w-5" />
          <div>
            <p className="text-[14px] font-semibold leading-[17px] text-[#070b19] lg:text-[15px]">{copy.lockedTitle}</p>
            <p className="mt-0.5 text-[12px] leading-[15px] text-[#4c5b73] lg:text-[13px]">{copy.lockedBody(ownerName)}</p>
          </div>
        </div>
      </div>
    </div>
  );
}

function Row({ icon, title, text, to }: { icon: string; title: string; text: string; to?: string }) {
  const content: ReactNode = (
    <>
      <img src={icon} alt="" aria-hidden="true" className="h-[18px] w-[18px] lg:h-5 lg:w-5" />
      <span className="min-w-0 flex-1">
        <span className="block text-[14px] font-semibold leading-[17px] text-[#070b19] lg:text-[15px]">{title}</span>
        <span className="mt-0.5 block text-[12px] leading-[15px] text-[#4c5b73] lg:text-[13px]">{text}</span>
      </span>
      <img src={arrowRight} alt="" aria-hidden="true" className="h-4 w-4" />
    </>
  );
  const className = 'font-body flex min-h-[58px] items-center gap-3 py-3 lg:min-h-[67px]';
  return (
    <li className="border-t border-[#dce2eb] first:border-t-0">
      {to ? (
        <Link to={to} className={`${className} -mx-2 rounded-[10px] px-2 transition-colors hover:bg-[#fdffe3] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#070b19]`}>
          {content}
        </Link>
      ) : (
        <div className={className}>{content}</div>
      )}
    </li>
  );
}
