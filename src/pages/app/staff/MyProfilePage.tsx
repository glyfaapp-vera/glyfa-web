import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { AuthHeading } from '@/components/auth/AuthHeading';
import { Button } from '@/components/ui/Button';
import { Callout } from '@/components/ui/Callout';
import { ListRow } from '@/components/ui/ListRow';
import { ListRowsSkeleton, SkeletonReveal, useSkeletonTiming } from '@/components/ui/Skeleton';
import { staffCopy } from '@/data/teamCopy';
import { formatPhoneForDisplay } from '@/lib/phone';
import { teamApi, type MyProfile } from '@/services/teamApi';
import { StaffLayout } from './StaffLayout';

const copy = staffCopy.profile;

type Load = { status: 'loading' } | { status: 'failed' } | { status: 'ready'; me: MyProfile };

// staff profile. one role per business, set by the owner
export function MyProfilePage() {
  const navigate = useNavigate();
  const [load, setLoad] = useState<Load>({ status: 'loading' });
  const { showSkeleton, showContent } = useSkeletonTiming(load.status === 'loading');

  const fetchProfile = useCallback(async (isCancelled: () => boolean = () => false) => {
    setLoad({ status: 'loading' });
    try {
      const me = await teamApi.getMyProfile();
      if (!isCancelled()) setLoad({ status: 'ready', me });
    } catch {
      if (!isCancelled()) setLoad({ status: 'failed' });
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    void fetchProfile(() => cancelled);
    return () => {
      cancelled = true;
    };
  }, [fetchProfile]);

  let body;
  if (load.status === 'failed') {
    body = (
      <div className="animate-step">
        <Callout tone="error" live>
          {copy.loadFailed}
        </Callout>
        <Button variant="outline" fullWidth className="mt-4 lg:w-auto" onClick={() => void fetchProfile()}>
          {copy.retry}
        </Button>
      </div>
    );
  } else if (load.status === 'loading' || !showContent) {
    body = showSkeleton ? <ListRowsSkeleton rows={3} withPill={false} /> : null;
  } else {
    const { me } = load;
    body = (
      <SkeletonReveal>
        <AuthHeading title={copy.title} description={copy.subtitle(me.name, me.businessName)} />
        <ul className="flex flex-col gap-2.5">
          <li>
            <ListRow title={copy.role} description={copy.roleValue[me.role]} className="border-[#e8e2a8] bg-[#fefde8]" />
          </li>
          <li>
            <ListRow title={copy.mobile} description={formatPhoneForDisplay(me.phone)} />
          </li>
          <li>
            <ListRow title={copy.business} description={me.businessName} />
          </li>
        </ul>
        {me.role === 'staff' && (
          <Callout tone="notice" title={copy.setByOwnerTitle} className="mt-4">
            {copy.setByOwnerBody}
          </Callout>
        )}
      </SkeletonReveal>
    );
  }

  return (
    <StaffLayout onBack={() => navigate('/app')} backLabel={copy.back}>
      {body}
    </StaffLayout>
  );
}
