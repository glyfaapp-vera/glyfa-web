import { useState } from 'react';
import { AuthFootnote, AuthHeading } from '@/components/auth/AuthHeading';
import { Button } from '@/components/ui/Button';
import { Callout } from '@/components/ui/Callout';
import { TextLink } from '@/components/ui/TextLink';
import { businessCopy } from '@/data/businessCopy';
import { requestErrorMessage } from '@/lib/requestErrorMessage';
import type { BusinessProfile } from '@/services/businessTypes';
import { LogoBadge } from './LogoBadge';
import { todaysHours } from './profileRules';
import { StepActions, stepRootClass } from '../shared/StepActions';

const copy = businessCopy.review;

interface ReviewStepProps {
  /** complete: every field set */
  draft: BusinessProfile;
  /** should throw on failure */
  onPublish: () => Promise<void>;
  onKeepEditing: () => void;
}

export function ReviewStep({ draft, onPublish, onKeepEditing }: ReviewStepProps) {
  const [publishing, setPublishing] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);

  async function publish() {
    if (publishing) return;
    setPublishing(true);
    setFailed(null);
    try {
      await onPublish();
    } catch (error) {
      setFailed(requestErrorMessage(error));
      setPublishing(false);
    }
  }

  return (
    <div className={stepRootClass}>
      <AuthHeading title={copy.title} description={copy.description} />
      <BookingPagePreview profile={draft} />

      {failed && (
        <Callout tone="error" live className="mt-5">
          {failed}
        </Callout>
      )}

      <StepActions>
        <p className="font-body mb-1 text-center text-[11.5px] leading-[1.5] text-[#5b6475] lg:hidden">{copy.footnote}</p>
        <Button fullWidth loading={publishing} onClick={() => void publish()}>
          {copy.submit}
        </Button>
        <TextLink onClick={onKeepEditing} disabled={publishing} className="mt-1">
          {copy.keepEditing}
        </TextLink>
        <div className="hidden lg:block">
          <AuthFootnote>{copy.footnote}</AuthFootnote>
        </div>
      </StepActions>
    </div>
  );
}

/** the top of the public booking page, as customers will see it */
export function BookingPagePreview({ profile }: { profile: BusinessProfile }) {
  const name = profile.name ?? '';
  const logoUrl = profile.logo?.kind === 'photo' ? profile.logo.url : null;

  return (
    <div className="rounded-[16px] border border-[#e4e7ec] bg-white p-4 shadow-[0_4px_14px_rgba(16,24,40,0.06)]">
      <div className="flex items-center gap-3">
        <LogoBadge name={name} src={logoUrl} size="lg" className="h-14 w-14 rounded-[14px] text-[20px]" />
        <div className="min-w-0">
          <p className="font-head truncate text-[17px] font-semibold text-[#0b0f19] lg:text-[15px]">{name}</p>
          {profile.trade && <p className="font-body text-[13px] text-[#5b6475] lg:text-[12px]">{profile.trade}</p>}
        </div>
      </div>
      <ul className="font-body mt-4 flex flex-col gap-2 text-[14px] text-[#344054] lg:text-[13px]">
        {profile.location && (
          <li className="flex items-start gap-2">
            <PinIcon />
            <span>
              {profile.location.area}
              {profile.location.landmark && <span className="text-[#5b6475]"> · {profile.location.landmark}</span>}
            </span>
          </li>
        )}
        {profile.hours && (
          <li className="flex items-center gap-2">
            <ClockIcon />
            <span>{todaysHours(profile.hours)}</span>
          </li>
        )}
      </ul>
    </div>
  );
}

function PinIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="mt-0.5 h-4 w-4 shrink-0 text-[#0e7c86]" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z" />
      <circle cx="12" cy="9.5" r="2.5" />
    </svg>
  );
}

function ClockIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4 shrink-0 text-[#0e7c86]" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </svg>
  );
}
