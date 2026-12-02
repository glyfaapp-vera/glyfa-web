import { AuthHeading } from '@/components/auth/AuthHeading';
import { Button } from '@/components/ui/Button';
import { OWNER_ONLY_ILLUSTRATION_URL } from '@/data/assets';
import { StepActions, stepRootClass } from './StepActions';

interface OwnerOnlyNoticeProps {
  title: string;
  description: string;
  actionLabel: string;
  onAction: () => void;
}

/** what staff see when they open an owner-only screen, including by direct link */
export function OwnerOnlyNotice({ title, description, actionLabel, onAction }: OwnerOnlyNoticeProps) {
  return (
    <div className={`${stepRootClass} text-center`}>
      {OWNER_ONLY_ILLUSTRATION_URL ? (
        <img src={OWNER_ONLY_ILLUSTRATION_URL} alt="" className="mx-auto mb-5 h-[120px] w-auto" />
      ) : (
        <span
          aria-hidden="true"
          className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-[18px] border-2 border-[#0b0f19] bg-[#eeff00] shadow-[0_4px_0_#0b0f19]"
        >
          <svg viewBox="0 0 24 24" className="h-7 w-7 text-[#0b0f19]" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
            <rect x="5" y="10.5" width="14" height="10" rx="2" />
            <path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" />
          </svg>
        </span>
      )}
      <AuthHeading title={title} description={description} />
      <StepActions>
        <Button fullWidth onClick={onAction}>
          {actionLabel}
        </Button>
      </StepActions>
    </div>
  );
}
