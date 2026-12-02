// DESIGN-PENDING: placeholder for tabs and actions that aren't designed or built yet
// (Who owes, Stock, Record and Calendar are later stories; services, team, booking link and
// payout account have their own tickets)

import { useNavigate } from 'react-router';
import { GreetingBanner } from '@/components/app/GreetingBanner';
import { Button } from '@/components/ui/Button';
import { homeCopy } from '@/data/homeCopy';
import { usePageTitle } from './usePageTitle';

export function ComingSoonPage({ title }: { title: string }) {
  const navigate = useNavigate();
  usePageTitle(title);
  return (
    <div className="animate-step flex flex-col">
      <GreetingBanner title={title} subtitle={homeCopy.comingSoon.description} />
      <Button variant="outline" fullWidth className="mt-6 lg:w-auto lg:self-start" onClick={() => navigate('/app')}>
        {homeCopy.comingSoon.back}
      </Button>
    </div>
  );
}
