import type { ReactNode } from 'react';
import { AuthLayout } from '@/components/auth/AuthLayout';
import { STAFF_BOOKINGS_HERO_IMAGE_URL, TEAM_HERO_IMAGE_URL } from '@/data/assets';
import { teamHeroCopy } from '@/data/teamCopy';

// staff screens (M-45): "Your own bookings" panel on the left, screen on the right
export function StaffLayout({
  onBack,
  backLabel,
  centered = false,
  owner = false,
  children,
}: {
  onBack?: () => void;
  backLabel?: string;
  centered?: boolean;
  /** owners opening a booking get the "Your team, your rules" panel */
  owner?: boolean;
  children: ReactNode;
}) {
  return (
    <AuthLayout
      hero={owner ? { ...teamHeroCopy.owner, imageUrl: TEAM_HERO_IMAGE_URL } : { ...teamHeroCopy.staff, imageUrl: STAFF_BOOKINGS_HERO_IMAGE_URL }}
      onBack={onBack}
      backLabel={backLabel}
      spacing={centered ? 'centered' : 'compact'}
      pinActions
    >
      <div className="animate-step max-lg:flex max-lg:flex-1 max-lg:flex-col">{children}</div>
    </AuthLayout>
  );
}
