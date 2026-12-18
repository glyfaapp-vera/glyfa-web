import type { ReactNode } from 'react';
import { Link, Navigate, useNavigate } from 'react-router';
import { useAppData } from '@/components/app/AppShell';
import { ListRowsSkeleton, SkeletonReveal } from '@/components/ui/Skeleton';
import { staffCopy } from '@/data/teamCopy';
import { Initial, TileRow } from '@/flows/commission/CommissionParts';
import { BackButton } from '@/flows/commission/PersonRatePage';
import { LoadFailed } from '@/flows/customers/LoadFailed';
import { useLoad } from '@/flows/customers/useLoad';
import { teamApi, type MyProfile } from '@/services/teamApi';
import calendar from '@/assets/icons/solar-calendar.svg';
import checkCircle from '@/assets/icons/solar-check-circle.svg';
import chevronRight from '@/assets/icons/solar-chevron-right.svg';
import clock from '@/assets/icons/solar-clock-circle.svg';
import lock from '@/assets/icons/solar-lock.svg';

const copy = staffCopy.profile;

// M-36.7 (17 December redesign). no rates and no margins here, the locked row says why
export function MyProfilePage() {
  const navigate = useNavigate();
  const { business } = useAppData();
  const { state, retry, showSkeleton, showContent } = useLoad<MyProfile>(() => teamApi.getMyProfile());
  // the owner's own details are in the business profile
  if (business.viewer.role === 'owner') return <Navigate to="/app/profile" replace />;

  return (
    <div className="animate-step flex flex-col gap-[22px] lg:pt-2">
      <BackButton label={copy.back} onClick={() => navigate('/app/more')} />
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
    <div className="flex flex-col gap-[22px]">
      <div className="flex items-center gap-3.5 lg:gap-4">
        <Initial name={me.name} yellow className="h-14 w-14 text-[21px] lg:h-16 lg:w-16 lg:text-[24px]" />
        <div className="min-w-0">
          <h1 className="font-head text-[22px] font-semibold leading-[33px] text-[#070b19] lg:text-[28px] lg:leading-[42px]">{me.name}</h1>
          <p className="font-body mt-0.5 text-[13px] leading-4 text-[#666666] lg:text-[15px] lg:leading-[18px]">{copy.at(me.title ?? copy.staff, me.businessName)}</p>
        </div>
      </div>
      <div className="grid items-start gap-[22px] lg:gap-5 xl:grid-cols-[minmax(0,1fr)_380px]">
        <ul className="font-body overflow-hidden rounded-[24px] bg-white">
          {/* TODO(design): the arrow has no screen to open yet */}
          <Row icon={checkCircle} title={copy.services} text={me.services.length ? me.services.join(', ') : copy.noServices} />
          <Row icon={clock} title={copy.hours} text={copy.setBy(ownerName)} to="/app/my-hours" />
          <Row icon={calendar} title={copy.bookings} text={copy.today(me.bookingsToday)} to="/app" />
        </ul>
        <div className="font-body flex min-h-[78px] items-center gap-3.5 rounded-[20px] p-[18px] shadow-[inset_0_0_0_1px_#e2e4e9]">
          <TileRow icon={lock} title={copy.lockedTitle} text={copy.lockedBody(ownerName)} muted />
        </div>
      </div>
    </div>
  );
}

function Row({ icon, title, text, to }: { icon: string; title: string; text: string; to?: string }) {
  const content: ReactNode = <TileRow icon={icon} title={title} text={text} trailing={<img src={chevronRight} alt="" aria-hidden="true" className="h-4 w-4" />} />;
  const className = 'flex min-h-[77px] items-center gap-3.5 p-[18px]';
  return (
    <li>
      {to ? (
        <Link to={to} className={`${className} transition-colors hover:bg-[#fdffe3] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#070b19]`}>
          {content}
        </Link>
      ) : (
        <div className={className}>{content}</div>
      )}
    </li>
  );
}
