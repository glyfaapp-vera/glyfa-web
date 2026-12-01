import { useState } from 'react';
import { useNavigate } from 'react-router';
import { AuthHeading } from '@/components/auth/AuthHeading';
import { AuthLayout } from '@/components/auth/AuthLayout';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/components/ui/Toast';
import { AUTH_HERO_IMAGE_URL } from '@/data/assets';
import { heroCopy, pageCopy, toastCopy } from '@/data/authCopy';
import { mockBusinessControls } from '@/services/businessApi';
import { useSession } from '@/session/SessionProvider';

const copy = pageCopy.app;

// placeholder dashboard until there's a design, handy for testing sign-in/out
export function AppHomePage() {
  const navigate = useNavigate();
  const { session, signOut } = useSession();
  const toast = useToast();
  const [signingOut, setSigningOut] = useState(false);

  return (
    <AuthLayout hero={{ ...heroCopy.main, imageUrl: AUTH_HERO_IMAGE_URL }}>
      <AuthHeading title={copy.title(session?.user.displayName ?? '')} description={copy.description} />
      <div className="flex flex-col gap-3">
        <Button variant="outline" fullWidth onClick={() => navigate('/app/profile')}>
          {copy.profile}
        </Button>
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

      {mockBusinessControls && (
        <div className="mt-8 rounded-[12px] border border-dashed border-[#98a2b3] p-3">
          <p className="font-body mb-2 text-[12px] text-[#5b6475]">{copy.devOnly}</p>
          <div className="flex gap-2">
            {(['owner', 'staff'] as const).map((role) => (
              <Button
                key={role}
                variant="outline"
                className="h-9 flex-1 text-[13px] lg:h-9"
                onClick={() => {
                  mockBusinessControls?.setRole(role);
                  navigate('/app/profile');
                }}
              >
                {role === 'owner' ? 'Owner' : 'Staff'}
              </Button>
            ))}
          </div>
        </div>
      )}
    </AuthLayout>
  );
}
