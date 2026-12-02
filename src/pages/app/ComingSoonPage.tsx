// DESIGN-PENDING: placeholder for tabs and actions that aren't designed or built yet
// (Who owes, Stock, Record and Calendar are later stories; services, team, booking link and
// payout account have their own tickets)

import { Navigate, useNavigate } from 'react-router';
import { useAppData } from '@/components/app/AppShell';
import { GreetingBanner } from '@/components/app/GreetingBanner';
import { Button } from '@/components/ui/Button';
import { homeCopy } from '@/data/homeCopy';
import { usePageTitle } from './usePageTitle';

export function ComingSoonPage({ title, ownerOnly = false }: { title: string; ownerOnly?: boolean }) {
  const navigate = useNavigate();
  const { business } = useAppData();
  usePageTitle(title);
  if (ownerOnly && business.viewer.role === 'staff') return <Navigate to="/app/locked" replace />;
  return (
    <div className="animate-step flex flex-col">
      <GreetingBanner title={title} subtitle={homeCopy.comingSoon.description} />
      <Button variant="outline" fullWidth className="mt-6 lg:w-auto lg:self-start" onClick={() => navigate('/app')}>
        {homeCopy.comingSoon.back}
      </Button>
    </div>
  );
}
