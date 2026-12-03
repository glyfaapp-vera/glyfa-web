import { useNavigate } from 'react-router';
import { OwnerOnlyNotice } from '@/flows/shared/OwnerOnlyNotice';
import { staffCopy } from '@/data/teamCopy';
import { StaffLayout } from './StaffLayout';

// shown to staff for owner-only areas, including direct links
export function LockedPage() {
  const navigate = useNavigate();
  return (
    <StaffLayout centered>
      <OwnerOnlyNotice
        title={staffCopy.locked.title}
        description={staffCopy.locked.description}
        actionLabel={staffCopy.locked.back}
        onAction={() => navigate('/app', { replace: true })}
      />
    </StaffLayout>
  );
}
