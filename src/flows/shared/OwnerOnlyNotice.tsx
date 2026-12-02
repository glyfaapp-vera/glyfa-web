import { AuthHeading } from '@/components/auth/AuthHeading';
import { Button } from '@/components/ui/Button';
import { Callout } from '@/components/ui/Callout';
import { OWNER_ONLY_ILLUSTRATION_URL } from '@/data/assets';
import { StepActions, stepRootClass } from './StepActions';

interface OwnerOnlyNoticeProps {
  title: string;
  description: string;
  actionLabel: string;
  onAction: () => void;
  /** e.g. "Access refused" under the text */
  callout?: { title: string; body: string };
  /** the padlock, unless the screen isn't about access (e.g. "We can't find this booking") */
  showLock?: boolean;
}

/** what staff see when they open an owner-only screen, including by direct link */
export function OwnerOnlyNotice({ title, description, actionLabel, onAction, callout, showLock = true }: OwnerOnlyNoticeProps) {
  return (
    <div className={`${stepRootClass} text-center`}>
      {showLock && <Padlock />}
      <AuthHeading title={title} description={description} />
      {callout && (
        <Callout tone="error" title={callout.title} className="text-left">
          {callout.body}
        </Callout>
      )}
      <StepActions>
        <Button fullWidth onClick={onAction}>
          {actionLabel}
        </Button>
      </StepActions>
    </div>
  );
}

/** the 3D padlock, also used on "The check did not pass" */
export function Padlock() {
  if (OWNER_ONLY_ILLUSTRATION_URL) {
    return <img src={OWNER_ONLY_ILLUSTRATION_URL} alt="" className="mx-auto mb-5 h-[120px] w-auto" />;
  }
  return (
    <span
      aria-hidden="true"
      className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-[18px] border-2 border-[#0b0f19] bg-[#eeff00] shadow-[0_4px_0_#0b0f19]"
    >
      <svg viewBox="0 0 24 24" className="h-7 w-7 text-[#0b0f19]" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
        <rect x="5" y="10.5" width="14" height="10" rx="2" />
        <path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" />
      </svg>
    </span>
  );
}
