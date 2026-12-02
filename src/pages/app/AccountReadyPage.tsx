import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { AppHeader } from '@/components/app/AppHeader';
import { GreetingBanner } from '@/components/app/GreetingBanner';
import { ConfettiCannon } from '@/components/effects/ConfettiCannon';
import { Button } from '@/components/ui/Button';
import { Callout } from '@/components/ui/Callout';
import { homeCopy } from '@/data/homeCopy';
import { businessApi } from '@/services/businessApi';
import { useSession } from '@/session/SessionProvider';
import { usePageTitle } from './usePageTitle';

const copy = homeCopy.ready;

// after sign-up: the account exists, everything else is finished from Home (design note)
export function AccountReadyPage() {
  const navigate = useNavigate();
  const { session } = useSession();
  const [businessName, setBusinessName] = useState<string | null>(null);
  usePageTitle(copy.title);

  useEffect(() => {
    let cancelled = false;
    businessApi
      .getProfile()
      .then((state) => {
        if (!cancelled) setBusinessName(state.profile.name ?? '');
      })
      .catch(() => {
        // the banner still works without the name
        if (!cancelled) setBusinessName('');
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const subtitle = businessName ? copy.subtitle(businessName) : session?.user.displayName ?? '';

  return (
    <div className="flex min-h-screen flex-col bg-white">
      <AppHeader businessName={businessName} logoUrl={null} />
      <ConfettiCannon fireOnMount />

      {/* phones: content on top, button at the bottom. desktop: one centred card */}
      <main className="flex flex-1 flex-col px-4 pt-4 pb-6 lg:items-center lg:justify-center lg:pb-16">
        <div className="animate-step flex flex-1 flex-col lg:w-[520px] lg:flex-none lg:rounded-[16px] lg:border lg:border-[#eef1f5] lg:p-7 lg:shadow-[0_8px_24px_rgba(16,24,40,0.06)]">
          <GreetingBanner title={copy.title} subtitle={subtitle} focus="shards" />
          <Callout tone="success" title={copy.nextTitle} className="mt-5">
            {copy.nextBody}
          </Callout>
          <Button fullWidth className="mt-auto lg:mt-16" onClick={() => navigate('/app', { replace: true })}>
            {copy.goHome}
          </Button>
        </div>
      </main>
    </div>
  );
}
