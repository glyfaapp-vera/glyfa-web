import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { AuthHeading } from '@/components/auth/AuthHeading';
import { Callout } from '@/components/ui/Callout';
import { ListRow } from '@/components/ui/ListRow';
import { ListRowsSkeleton } from '@/components/ui/Skeleton';
import { staffCopy } from '@/data/teamCopy';
import { formatPhoneForDisplay } from '@/lib/phone';
import { teamApi, type MyProfile } from '@/services/teamApi';
import { StaffLayout } from './StaffLayout';

const copy = staffCopy.profile;

// "Your profile" (M-45): one role per business, set by the owner
export function MyProfilePage() {
  const navigate = useNavigate();
  const [me, setMe] = useState<MyProfile | null>(null);

  useEffect(() => {
    let cancelled = false;
    teamApi
      .getMyProfile()
      .then((result) => {
        if (!cancelled) setMe(result);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <StaffLayout onBack={() => navigate('/app')} backLabel={copy.back}>
      {me ? (
        <div>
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
        </div>
      ) : (
        <ListRowsSkeleton rows={3} withPill={false} />
      )}
    </StaffLayout>
  );
}
