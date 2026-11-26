import { Button } from '@/components/ui/Button';

interface WelcomeStepProps {
  onStart: () => void;
  /** Shows the "Sign in" link when provided. */
  onSignIn?: () => void;
}

// TODO: move the text into data/copy.ts
export function WelcomeStep({ onStart, onSignIn }: WelcomeStepProps) {
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-head text-[26px] font-bold leading-tight text-[#0b0f19]">
          Run your business from one place
        </h1>
        <p className="font-body mt-2 text-[15px] leading-[1.5] text-[#5b6475]">
          Create your Glyfa account with your phone number. It takes about three minutes.
        </p>
      </div>

      <Button fullWidth onClick={onStart}>
        Get started
      </Button>

      {onSignIn && (
        <p className="font-body text-center text-[14px] text-[#5b6475]">
          Already have an account?{' '}
          <button
            type="button"
            onClick={onSignIn}
            className="font-semibold text-[#0b0f19] underline underline-offset-2 hover:no-underline focus-visible:rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0b0f19]"
          >
            Sign in
          </button>
        </p>
      )}
    </div>
  );
}