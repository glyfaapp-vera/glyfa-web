import { useState } from 'react';
import { AuthHeading } from '@/components/auth/AuthHeading';
import { Button } from '@/components/ui/Button';
import { Callout } from '@/components/ui/Callout';
import { ListRow } from '@/components/ui/ListRow';
import { Switch } from '@/components/ui/Switch';
import { TextLink } from '@/components/ui/TextLink';
import { useToast } from '@/components/ui/Toast';
import { staffJoinCopy } from '@/data/staffSignInCopy';
import { cn } from '@/lib/cn';
import { securityApi } from '@/services/securityApi';
import { setPasskeyOnHere } from '@/session/lockStore';
import { StepActions, stepRootClass } from '../shared/StepActions';
import { usePasskeyAvailable } from '../security/usePasskeyAvailable';

const copy = staffJoinCopy.faceId;

// M-32.4, after a staff member's first code. it stands in for the owner's "Make sign-in quick"
// screen, so either button marks that as seen
export function FaceIdStep({ onDone }: { onDone: () => void }) {
  const toast = useToast();
  const available = usePasskeyAvailable();
  const [wanted, setWanted] = useState(true);
  const [busy, setBusy] = useState(false);
  const on = wanted && available === true;

  async function finish(turnOn: boolean) {
    setBusy(true);
    try {
      if (turnOn) {
        try {
          const next = await securityApi.setShortcut('passkey', true);
          setPasskeyOnHere(next.shortcuts.passkey);
        } catch {
          toast({ tone: 'error', title: copy.failed });
        }
      }
      await securityApi.markSetupSeen().catch(() => undefined);
      onDone();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={stepRootClass}>
      <AuthHeading title={copy.title} description={copy.description} />
      <ListRow
        title={copy.rowTitle}
        description={available === false ? copy.unavailable : copy.rowBody}
        className={cn('transition-colors duration-200', on && 'border-[#e8e2a8] bg-[#fefde8]')}
        trailing={
          <Switch checked={on} disabled={available !== true || busy} label={copy.turnOn} onChange={setWanted} />
        }
      />
      <Callout tone="info" title={copy.tiedTitle} className="mt-4">
        {copy.tiedBody}
      </Callout>
      <StepActions>
        <Button fullWidth loading={busy} disabled={available === null} onClick={() => void finish(on)}>
          {on ? copy.turnOn : copy.continue}
        </Button>
        <TextLink className="mt-1" disabled={busy} onClick={() => void finish(false)}>
          {copy.notNow}
        </TextLink>
      </StepActions>
    </div>
  );
}
