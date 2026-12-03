import { AuthHeading } from '@/components/auth/AuthHeading';
import { Button } from '@/components/ui/Button';
import { Callout } from '@/components/ui/Callout';
import { DeviceIcon } from '@/components/ui/DeviceIcon';
import { ListRow, Pill } from '@/components/ui/ListRow';
import { detectDevice } from '@/lib/device';
import { signInCopy } from '@/data/authCopy';
import { formatDateTime } from '@/lib/time';
import type { SignInSummary } from '@/services/authApi';

const copy = signInCopy.signedIn;

interface SignedInStepProps {
  summary: SignInSummary;
  onOpenBusiness: () => void;
  onSeeDevices: () => void;
}

/** Shown after every sign-in, so the owner can spot a sign-in they did not make. */
export function SignedInStep({ summary, onOpenBusiness, onSeeDevices }: SignedInStepProps) {
  const thisDevice = detectDevice();
  const description =
    summary.previousSignIn === undefined
      ? copy.noRecord
      : summary.previousSignIn
        ? copy.lastSignIn(formatDateTime(summary.previousSignIn.at), summary.previousSignIn.deviceName)
        : copy.firstSignIn;

  return (
    <div>
      <AuthHeading title={copy.title(summary.displayName)} description={description} />

      <div className="flex flex-col gap-3">
        <ListRow
          title={copy.thisDevice.title(thisDevice.type)}
          description={copy.thisDevice.description}
          leading={<DeviceIcon type={thisDevice.type} />}
          trailing={<Pill tone="success">{copy.thisDevice.pill}</Pill>}
        />
        <Callout tone="info" title={copy.notYou.title}>
          {copy.notYou.body}
        </Callout>
      </div>

      <div className="mt-6 flex flex-col gap-3">
        <Button fullWidth onClick={onOpenBusiness}>
          {copy.open}
        </Button>
        <Button variant="outline" fullWidth onClick={onSeeDevices}>
          {copy.seeDevices}
        </Button>
      </div>
    </div>
  );
}
