import { AuthHeading } from '@/components/auth/AuthHeading';
import { ConfettiCannon } from '@/components/effects/ConfettiCannon';
import { Button } from '@/components/ui/Button';
import { Callout } from '@/components/ui/Callout';
import { PROFILE_SAVED_ILLUSTRATION_URL } from '@/data/assets';
import { businessCopy } from '@/data/businessCopy';
import { formatDayTime } from '@/lib/time';
import type { SavedProfile } from '@/services/businessTypes';
import { StepActions, stepRootClass } from '../shared/StepActions';

const copy = businessCopy.saved;

interface SavedStepProps {
  saved: SavedProfile;
  bookingPageUrl: string | null;
  onBackToProfile: () => void;
}

export function SavedStep({ saved, bookingPageUrl, onBackToProfile }: SavedStepProps) {
  return (
    <div className={`${stepRootClass} text-center`}>
      <ConfettiCannon fireOnMount />
      {PROFILE_SAVED_ILLUSTRATION_URL ? (
        <img src={PROFILE_SAVED_ILLUSTRATION_URL} alt="" className="mx-auto mb-5 h-[120px] w-auto" />
      ) : (
        <span
          aria-hidden="true"
          className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-full border-2 border-[#0b0f19] bg-[#eeff00] shadow-[0_4px_0_#0b0f19]"
        >
          <svg viewBox="0 0 24 24" className="h-7 w-7 text-[#0b0f19]" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
            <path d="m5 12.5 4.5 4.5L19 7.5" />
          </svg>
        </span>
      )}
      <AuthHeading title={copy.title} description={copy.description} />

      <Callout tone="success" title={copy.savedBy} className="text-left">
        {businessCopy.actor(saved.savedBy.name, saved.savedBy.role)} · {formatDayTime(saved.savedAt)}
      </Callout>

      <StepActions>
        {bookingPageUrl && (
          <Button fullWidth onClick={() => window.open(bookingPageUrl, '_blank', 'noopener')}>
            {copy.viewBookingPage}
          </Button>
        )}
        <Button variant={bookingPageUrl ? 'outline' : 'primary'} fullWidth onClick={onBackToProfile}>
          {copy.backToProfile}
        </Button>
      </StepActions>
    </div>
  );
}
