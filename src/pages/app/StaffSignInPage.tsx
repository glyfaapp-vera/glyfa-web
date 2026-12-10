import { useCallback, useEffect, useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router';
import { useAppData } from '@/components/app/AppShell';
import { BackLink } from '@/components/app/BackLink';
import { AuthHeading } from '@/components/auth/AuthHeading';
import { Button } from '@/components/ui/Button';
import { Callout } from '@/components/ui/Callout';
import { ListRow, Pill } from '@/components/ui/ListRow';
import { ListRowsSkeleton, SkeletonReveal, useSkeletonTiming } from '@/components/ui/Skeleton';
import { useToast } from '@/components/ui/Toast';
import { staffSignInCopy as copy } from '@/data/staffSignInCopy';
import { formatPhoneForDisplay } from '@/lib/phone';
import { requestErrorMessage } from '@/lib/requestErrorMessage';
import { formatDayTime } from '@/lib/time';
import { NotFoundPage } from '@/pages/NotFoundPage';
import { AuthApiError } from '@/services/authTypes';
import { teamApi, type StaffDevice, type StaffSignIn } from '@/services/teamApi';
import { usePageTitle } from './usePageTitle';

type Load = { status: 'loading' } | { status: 'ready'; signIn: StaffSignIn } | { status: 'not-found' } | { status: 'failed' };

// "today, 10:42" / "12 Nov, 16:05"
const when = (iso: string) => formatDayTime(iso).replace(/^Today/, 'today');

function deviceLine(device: StaffDevice) {
  return device.status === 'active' ? copy.signedInAt(when(device.at), device.faceIdOn) : copy.signedOutAt(when(device.at), device.movedTo);
}

// M-32.9: the owner's view of one staff member's sign-in. owner only
export function StaffSignInPage() {
  const { business } = useAppData();
  if (business.viewer.role === 'staff') return <Navigate to="/app/locked" replace />;
  return <OwnerView />;
}

function OwnerView() {
  const navigate = useNavigate();
  const toast = useToast();
  const { memberId = '' } = useParams();
  const [load, setLoad] = useState<Load>({ status: 'loading' });
  const [signingOut, setSigningOut] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const { showSkeleton, showContent } = useSkeletonTiming(load.status === 'loading');
  const name = load.status === 'ready' ? load.signIn.member.name : '';
  usePageTitle(name || copy.heading);

  const fetchSignIn = useCallback(async () => {
    setLoad({ status: 'loading' });
    try {
      setLoad({ status: 'ready', signIn: await teamApi.getStaffSignIn(memberId) });
    } catch (error) {
      setLoad({ status: error instanceof AuthApiError && error.code === 'not-found' ? 'not-found' : 'failed' });
    }
  }, [memberId]);

  useEffect(() => {
    void fetchSignIn();
  }, [fetchSignIn]);

  if (load.status === 'not-found') return <NotFoundPage />;

  const back = <BackLink label={copy.back} onClick={() => navigate('/app/team')} />;

  if (load.status === 'failed') {
    return (
      <div className="animate-step flex flex-col">
        {back}
        <Callout tone="error" live>
          {copy.loadFailed}
        </Callout>
        <Button variant="outline" fullWidth className="mt-4 lg:w-auto lg:self-start" onClick={() => void fetchSignIn()}>
          {copy.retry}
        </Button>
      </div>
    );
  }

  if (load.status !== 'ready') {
    return (
      <div className="flex flex-col">
        {back}
        {showSkeleton && <ListRowsSkeleton rows={2} />}
      </div>
    );
  }
  if (!showContent) return null;

  const { member, devices } = load.signIn;
  const anyActive = devices.some((device) => device.status === 'active');

  async function signOut() {
    setSigningOut(true);
    setActionError(null);
    try {
      const signIn = await teamApi.signStaffOut(member.id);
      setLoad({ status: 'ready', signIn });
      toast({ tone: 'success', title: copy.signedOutToast(member.name) });
    } catch (error) {
      setActionError(requestErrorMessage(error));
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <SkeletonReveal>
      <div className="flex flex-col lg:max-w-[720px]">
        {back}
        <AuthHeading title={member.name} description={copy.line(member.title, formatPhoneForDisplay(member.phone))} />
        {/* the design puts this in a card on desktop and runs it flat on phones */}
        <div className="flex flex-col lg:rounded-[24px] lg:border lg:border-[#dce2eb] lg:bg-white lg:p-8">
          <h2 className="font-head mb-2.5 text-[15px] font-semibold text-[#0b0f19] lg:mb-3 lg:text-[15px]">{copy.heading}</h2>
          {devices.length === 0 ? (
            <p className="font-body text-[13px] text-[#5b6475]">{copy.none}</p>
          ) : (
            <ul className="flex flex-col gap-2.5">
              {devices.map((device) => (
                <li key={device.id}>
                  <ListRow
                    title={device.deviceName}
                    description={deviceLine(device)}
                    trailing={
                      <Pill tone={device.status === 'active' ? 'success' : 'neutral'}>
                        {device.status === 'active' ? copy.active : copy.signedOut}
                      </Pill>
                    }
                  />
                </li>
              ))}
            </ul>
          )}
          <Callout tone="notice" title={copy.noticeTitle} className="mt-4">
            {copy.noticeBody(member.name)}
          </Callout>
          {actionError && (
            <Callout tone="error" live className="mt-4">
              {actionError}
            </Callout>
          )}
          {/* phones keep the tab bar, so the button follows the notice instead of pinning to the bottom */}
          <div className="mt-6 flex flex-col lg:mt-4">
            <Button
              variant="outline"
              fullWidth
              className="lg:w-[260px]"
              loading={signingOut}
              disabled={!anyActive}
              onClick={() => void signOut()}
            >
              {copy.signOut(member.name)}
            </Button>
          </div>
        </div>
      </div>
    </SkeletonReveal>
  );
}
