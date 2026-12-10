import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router';
import { AuthHeading } from '@/components/auth/AuthHeading';
import { AuthLayout } from '@/components/auth/AuthLayout';
import { Button } from '@/components/ui/Button';
import { OWNER_ONLY_ILLUSTRATION_URL, STAFF_SIGNIN_HERO_IMAGE_URL } from '@/data/assets';
import { staffHeroCopy, staffJoinCopy } from '@/data/staffSignInCopy';
import { StepActions, stepRootClass } from '@/flows/shared/StepActions';
import { formatClock24 } from '@/lib/time';
import { clearSignedOutElsewhere, readSignedOutElsewhere } from '@/session/sessionStore';
import { usePageTitle } from './app/usePageTitle';

const copy = staffJoinCopy.signedOut;

// M-32.8: the old phone, after the same person signed in on another one
export function SignedOutPage() {
  const navigate = useNavigate();
  const [moved] = useState(readSignedOutElsewhere);
  usePageTitle(copy.title);
  if (!moved) return <Navigate to="/signin" replace />;

  return (
    <AuthLayout hero={{ ...staffHeroCopy, imageUrl: STAFF_SIGNIN_HERO_IMAGE_URL }} spacing="centered" pinActions>
      <div className={`${stepRootClass} animate-step text-center`}>
        <img src={OWNER_ONLY_ILLUSTRATION_URL} alt="" className="mx-auto mb-5 h-[120px] w-auto" />
        <AuthHeading title={copy.title} description={copy.body(moved.deviceName, formatClock24(moved.at), moved.ownerName)} />
        <StepActions>
          <Button
            fullWidth
            onClick={() => {
              clearSignedOutElsewhere();
              navigate('/signin', { replace: true });
            }}
          >
            {copy.signInAgain}
          </Button>
        </StepActions>
      </div>
    </AuthLayout>
  );
}
