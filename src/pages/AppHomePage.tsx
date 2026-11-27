import { useState } from 'react';
import { useNavigate } from 'react-router';
import { AuthHeading } from '@/components/auth/AuthHeading';
import { AuthLayout } from '@/components/auth/AuthLayout';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/components/ui/Toast';
import { AUTH_HERO_IMAGE_URL } from '@/data/assets';
import { heroCopy, pageCopy, toastCopy } from '@/data/authCopy';
import { useSession } from '@/session/SessionProvider';

const copy = pageCopy.app;

/** PLACEHOLDER for the dashboard (no design yet). Lets you check sign-in and sign-out. */
export function AppHomePage() {
  const navigate = useNavigate();
  const { session, signOut } = useSession();
  const toast = useToast();
  const [signingOut, setSigningOut] = useState(false);

  return (
    <AuthLayout hero={{ ...heroCopy.main, imageUrl: AUTH_HERO_IMAGE_URL }}>
      <AuthHeading title={copy.title(session?.user.displayName ?? '')} description={copy.description} />
      <div className="flex flex-col gap-3">
        <Button variant="outline" fullWidth onClick={() => navigate('/signin/devices')}>
          {copy.devices}
        </Button>
        <Button
          fullWidth
          loading={signingOut}
          onClick={async () => {
            setSigningOut(true);
            await signOut();
            toast({ tone: 'info', ...toastCopy.signedOut });
            navigate('/signin', { replace: true });
          }}
        >
          {copy.signOut}
        </Button>
      </div>
    </AuthLayout>
  );
}
