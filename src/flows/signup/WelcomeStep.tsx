import { AuthFootnote, AuthHeading } from '@/components/auth/AuthHeading';
import { Button } from '@/components/ui/Button';
import { heroCopy, signUpCopy } from '@/data/authCopy';
import { cn } from '@/lib/cn';

const copy = signUpCopy.welcome;

interface WelcomeStepProps {
  onCreateAccount: () => void;
  onSignIn: () => void;
}

export function WelcomeStep({ onCreateAccount, onSignIn }: WelcomeStepProps) {
  return (
    <div>
      {/* On phones there is no hero panel, so the heading carries the hero message instead. */}
      <AuthHeading
        title={copy.title}
        description={copy.description}
        mobileTitle={heroCopy.main.title}
        mobileDescription={heroCopy.main.description}
      />

      <FeatureCards />

      <div className="mt-6 flex flex-col gap-3">
        <Button fullWidth onClick={onCreateAccount}>
          {copy.createAccount}
        </Button>
        <Button variant="outline" fullWidth onClick={onSignIn}>
          {copy.haveAccount}
        </Button>
      </div>

      <AuthFootnote>{copy.footnote}</AuthFootnote>
    </div>
  );
}

// Tilted cards from the welcome design, built in CSS so the text stays real text.
const cardStyles = [
  '-rotate-[4deg] border-[#22d3ee]/50 bg-[#a5f3fc]',
  'relative z-10 rotate-0 border-[#1d2939]/70 bg-[#fefde8]',
  '-rotate-[4deg] border-[#22d3ee]/50 bg-[#a5f3fc]',
];

function FeatureCards() {
  return (
    <div className="relative mx-auto mt-6 w-full py-2 lg:mt-0 lg:w-[86%]">
      <ul className="flex flex-col gap-1">
        {copy.features.map((feature, index) => (
          <li
            key={feature.title}
            className={cn('rounded-[12px] border px-[15px] py-3 shadow-[0_2px_6px_rgba(16,24,40,0.08)] lg:px-4', cardStyles[index])}
          >
            <p className="font-body text-[15px] font-medium text-[#0b0f19] lg:text-[14px]">{feature.title}</p>
            <p className="font-body mt-1 text-[13px] text-[#3c4a5c] lg:mt-0.5 lg:text-[12px]">{feature.description}</p>
          </li>
        ))}
      </ul>

      <Sparkle className="absolute top-[30%] -left-4 z-20 h-11 w-11" />
      <Sparkle className="absolute top-[45%] -right-5 z-20 h-12 w-12" />
    </div>
  );
}

function Sparkle({ className }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 48 48" className={className}>
      <g stroke="#0e7c86" strokeWidth="6" strokeLinecap="round">
        <path d="M24 6v36" />
        <path d="M8.4 15l31.2 18" />
        <path d="M8.4 33l31.2-18" />
      </g>
    </svg>
  );
}
