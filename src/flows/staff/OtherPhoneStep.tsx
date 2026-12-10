import { useState } from 'react';
import { AuthHeading } from '@/components/auth/AuthHeading';
import { Button } from '@/components/ui/Button';
import { Callout } from '@/components/ui/Callout';
import { ListRow, Pill } from '@/components/ui/ListRow';
import { TextLink } from '@/components/ui/TextLink';
import { staffJoinCopy } from '@/data/staffSignInCopy';
import { formatSignInWhen } from '@/lib/time';
import type { OtherPhone } from '@/services/authApi';
import { StepActions, stepRootClass } from '../shared/StepActions';

const copy = staffJoinCopy.otherPhone;

interface OtherPhoneStepProps {
  otherPhone: OtherPhone;
  /** signs the other phone out and carries on here */
  onConfirm: () => void | Promise<void>;
  onCancel: () => void;
}

// M-32.7: staff are signed in on one phone at a time, so a new phone asks before taking over
export function OtherPhoneStep({ otherPhone, onConfirm, onCancel }: OtherPhoneStepProps) {
  const [confirming, setConfirming] = useState(false);

  return (
    <div className={stepRootClass}>
      <AuthHeading title={copy.title} description={copy.description} />
      <ListRow
        title={otherPhone.deviceName}
        description={copy.used(formatSignInWhen(otherPhone.lastActiveAt))}
        trailing={<Pill tone="success">{copy.active}</Pill>}
      />
      <Callout tone="notice" title={copy.noticeTitle} className="mt-4">
        {copy.noticeBody(otherPhone.ownerName)}
      </Callout>
      <StepActions>
        <Button
          fullWidth
          loading={confirming}
          onClick={async () => {
            setConfirming(true);
            try {
              await onConfirm();
            } finally {
              setConfirming(false);
            }
          }}
        >
          {copy.submit}
        </Button>
        <TextLink className="mt-1" disabled={confirming} onClick={onCancel}>
          {copy.cancel}
        </TextLink>
      </StepActions>
    </div>
  );
}
