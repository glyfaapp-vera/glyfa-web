import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router';
import { AuthHeading } from '@/components/auth/AuthHeading';
import { AuthLayout } from '@/components/auth/AuthLayout';
import { Button } from '@/components/ui/Button';
import { ButtonIcon } from '@/components/ui/ButtonIcon';
import { darkButtonClass } from '@/components/ui/buttonStyles';
import { GLYFA_WORDMARK_URL, OWNER_ONLY_ILLUSTRATION_URL, STAFF_SIGNIN_HERO_IMAGE_URL } from '@/data/assets';
import { removeStaffCopy } from '@/data/removeStaffCopy';
import { staffHeroCopy, staffJoinCopy } from '@/data/staffSignInCopy';
import { StepActions, stepRootClass } from '@/flows/shared/StepActions';
import { formatClock24 } from '@/lib/time';
import { useIsDesktop } from '@/lib/useMediaQuery';
import { clearSignedOutReason, readSignedOutReason, type RemovedFromTeam, type SignedOutElsewhere } from '@/session/sessionStore';
import { usePageTitle } from './app/usePageTitle';

const copy = staffJoinCopy.signedOut;

export function SignedOutPage() {
  const navigate = useNavigate();
  const [reason] = useState(readSignedOutReason);
  if (!reason) return <Navigate to="/signin" replace />;
  const leave = () => {
    clearSignedOutReason();
    navigate('/signin', { replace: true });
  };
  return 'removedFrom' in reason ? <RemovedFromTeamScreen reason={reason} onLeave={leave} /> : <MovedScreen moved={reason} onLeave={leave} />;
}

// M-35.8: the owner removed them
function RemovedFromTeamScreen({ reason, onLeave }: { reason: RemovedFromTeam; onLeave: () => void }) {
  const text = removeStaffCopy.signedOut;
  const desktop = useIsDesktop();
  return (
    <div className="flex min-h-dvh flex-col bg-white lg:bg-[#f7f9fc]">
      <header className="flex h-16 items-center border-b border-[#eef1f5] bg-white px-4 lg:h-[72px] lg:px-8">
        <img src={GLYFA_WORDMARK_URL} alt="glyfa" className="h-6 w-auto lg:h-7" />
      </header>
      <main className="flex flex-1 flex-col px-5 pb-6 lg:items-center lg:justify-center lg:p-6">
        <div className="animate-step flex flex-1 flex-col pt-20 text-center lg:w-[520px] lg:flex-none lg:rounded-[24px] lg:border lg:border-[#dce2eb] lg:bg-white lg:px-10 lg:py-10">
          {/* TODO(design): the illustration is still a placeholder */}
          <img src={OWNER_ONLY_ILLUSTRATION_URL} alt="" className="mx-auto mb-4 h-[120px] w-auto" />
          <AuthHeading title={text.title} description={text.body(reason.ownerName, reason.removedFrom)} className="lg:mb-0 [&_h1]:text-[22px] lg:[&_h1]:text-[26px] lg:[&_h1]:font-semibold [&>p]:text-[14px] lg:[&>p]:text-[15px]" />
          <StepActions className="lg:mt-4">
            <Button variant={desktop ? 'outline' : 'primary'} fullWidth className={desktop ? `${darkButtonClass} lg:h-[42px]` : undefined} onClick={onLeave}>
              <ButtonIcon name="check" />
              {text.ok}
            </Button>
          </StepActions>
        </div>
      </main>
    </div>
  );
}

// M-32.8: the old phone, after the same person signed in on another one
function MovedScreen({ moved, onLeave }: { moved: SignedOutElsewhere; onLeave: () => void }) {
  usePageTitle(copy.title);

  return (
    <AuthLayout hero={{ ...staffHeroCopy, imageUrl: STAFF_SIGNIN_HERO_IMAGE_URL }} spacing="centered" pinActions>
      <div className={`${stepRootClass} animate-step text-center`}>
        <img src={OWNER_ONLY_ILLUSTRATION_URL} alt="" className="mx-auto mb-5 h-[120px] w-auto" />
        <AuthHeading title={copy.title} description={copy.body(moved.deviceName, formatClock24(moved.at), moved.ownerName)} />
        <StepActions>
          <Button fullWidth onClick={onLeave}>
            {copy.signInAgain}
          </Button>
        </StepActions>
      </div>
    </AuthLayout>
  );
}
