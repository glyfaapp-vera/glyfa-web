import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { useAppData } from '@/components/app/AppShell';
import { GreetingBanner } from '@/components/app/GreetingBanner';
import { Button } from '@/components/ui/Button';
import { ActionRow } from '@/components/ui/ListRow';
import { Switch } from '@/components/ui/Switch';
import { TextLink } from '@/components/ui/TextLink';
import { useToast } from '@/components/ui/Toast';
import { homeCopy } from '@/data/homeCopy';
import { toastCopy } from '@/data/authCopy';
import { backupOwnerApi } from '@/services/backupOwnerApi';
import { mockBusinessControls } from '@/services/businessApi';
import { mockHomeControls } from '@/services/homeApi';
import { useSession } from '@/session/SessionProvider';
import { notifySessionExpired } from '@/session/sessionStore';
import { usePageTitle } from './usePageTitle';

const copy = homeCopy.more;

const OWNER_ROWS = [
  { key: 'profile', to: '/app/profile' },
  { key: 'services', to: '/app/services' },
  { key: 'team', to: '/app/team' },
  { key: 'bookingLink', to: '/app/booking-link' },
  { key: 'customers', to: '/app/customers' },
  { key: 'messages', to: '/app/messages' },
  { key: 'hours', to: '/app/calendar/hours' },
  { key: 'blockTime', to: '/app/calendar/block' },
  { key: 'activity', to: '/app/activity' },
  { key: 'backupOwner', to: '/app/backup-owner' },
  { key: 'payout', to: '/app/payout' },
  { key: 'security', to: '/security' },
] as const;

// TODO(design): no staff More yet
const STAFF_ROWS = [
  { key: 'me', to: '/app/me' },
  { key: 'myActivity', to: '/app/activity' },
  // breaks are only here until the hours designs have a place for them. time off is on My hours
  { key: 'hours', to: '/app/calendar/hours' },
  { key: 'security', to: '/security' },
] as const;

export function MorePage() {
  const navigate = useNavigate();
  const { business, reload } = useAppData();
  const { signOut } = useSession();
  const toast = useToast();
  const [signingOut, setSigningOut] = useState(false);
  usePageTitle(copy.title);
  const staff = business.viewer.role === 'staff';
  const [isBackup, setIsBackup] = useState(false);
  // the backup owner gets a way to ask to take over (X-04.4)
  useEffect(() => {
    if (!staff) return;
    let current = true;
    backupOwnerApi.getMyBackupRole().then(
      (role) => current && setIsBackup(role.isBackup || Boolean(role.request)),
      () => undefined,
    );
    return () => {
      current = false;
    };
  }, [staff]);
  const rows: readonly { key: keyof typeof copy.rows; to: string }[] = staff ? [...STAFF_ROWS, ...(isBackup ? [{ key: 'takeOver' as const, to: '/app/take-over' }] : [])] : OWNER_ROWS;

  return (
    <div className="animate-step flex flex-col">
      <GreetingBanner title={copy.title} subtitle={business.profile.name ?? ''} />

      <ul className="mt-4 grid gap-2.5 lg:grid-cols-2">
        {rows.map((row) => (
          <li key={row.key}>
            <ActionRow
              title={copy.rows[row.key].title}
              description={copy.rows[row.key].description}
              onClick={() => navigate(row.to)}
              className="h-full"
            />
          </li>
        ))}
      </ul>

      <TextLink
        className="mt-6"
        disabled={signingOut}
        onClick={async () => {
          setSigningOut(true);
          await signOut();
          toast({ tone: 'success', ...toastCopy.signedOut });
          navigate('/signin', { replace: true });
        }}
      >
        {copy.signOut}
      </TextLink>

      {(mockBusinessControls || mockHomeControls) && (
        <div className="mt-8 rounded-[12px] border border-dashed border-[#98a2b3] p-3">
          <p className="font-body mb-2 text-[12px] text-[#5b6475]">{copy.devOnly}</p>
          <div className="flex items-center gap-2">
            <span className="font-body text-[12px] text-[#5b6475]">{copy.devRole}</span>
            {(['owner', 'staff'] as const).map((role) => (
              <Button
                key={role}
                variant="outline"
                className="h-9 flex-1 text-[13px] lg:h-9"
                onClick={async () => {
                  mockBusinessControls?.setRole(role);
                  await reload();
                  navigate('/app');
                }}
              >
                {role === 'owner' ? 'Owner' : 'Staff'}
              </Button>
            ))}
          </div>
          {/* shows what the old phone sees after a sign-in moves (M-32.8) */}
          <Button
            variant="outline"
            fullWidth
            className="mt-3 h-9 text-[13px] lg:h-9"
            onClick={() =>
              notifySessionExpired({ deviceName: 'iPhone 12', at: new Date().toISOString(), ownerName: staff ? 'Ngozi' : null })
            }
          >
            {copy.devMoved}
          </Button>
          {!staff && mockHomeControls && (
            <SetupToggle
              onChange={async (finished) => {
                mockHomeControls?.setSetupFinished(finished);
                await reload();
              }}
            />
          )}
        </div>
      )}
    </div>
  );
}

function SetupToggle({ onChange }: { onChange: (finished: boolean) => Promise<void> }) {
  const [finished, setFinished] = useState(() => mockHomeControls?.getSetupFinished() ?? false);
  return (
    <div className="mt-3 flex items-center justify-between">
      <span className="font-body text-[12px] text-[#5b6475]">{copy.devSetup}</span>
      <Switch
        checked={finished}
        label={copy.devSetup}
        onChange={(next) => {
          setFinished(next);
          void onChange(next);
        }}
      />
    </div>
  );
}
