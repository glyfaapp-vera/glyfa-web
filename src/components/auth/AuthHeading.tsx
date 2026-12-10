import { useEffect, useRef, type ReactNode } from 'react';
import { BlurText } from '@/components/effects/BlurText';
import { cn } from '@/lib/cn';

interface AuthHeadingProps {
  title: string;
  description?: ReactNode;
  /** phone-only wording, falls back to title/description */
  mobileTitle?: string;
  mobileDescription?: ReactNode;
  /** tab title if it differs from `title`, " · glyfa" gets appended */
  documentTitle?: string;
  /** for spacing, e.g. inside a card that already spaces its children */
  className?: string;
}

export function AuthHeading({ title, description, mobileTitle, mobileDescription, documentTitle, className }: AuthHeadingProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);

  // screen readers announce the tab title too
  useEffect(() => {
    document.title = `${documentTitle ?? title} · glyfa`;
  }, [title, documentTitle]);

  // focus the heading on each new screen, unless an input already autofocused
  useEffect(() => {
    const active = document.activeElement;
    if (!active || active === document.body) headingRef.current?.focus({ preventScroll: true });
  }, []);

  return (
    <div className={cn('mb-5 lg:mb-6', className)}>
      <h1
        ref={headingRef}
        tabIndex={-1}
        className="font-head outline-none text-[24px] font-semibold leading-[1.25] tracking-[-0.01em] text-[#0b0f19] lg:text-[30px] lg:font-bold lg:leading-[1.2] lg:tracking-normal"
      >
        <Responsive
          mobile={mobileTitle === undefined ? undefined : <BlurText text={mobileTitle} />}
          desktop={<BlurText text={title} />}
        />
      </h1>
      {(description || mobileDescription) && (
        <p className="font-body mt-2 text-[15px] leading-[1.5] text-[#5b6475] lg:text-[14.5px]">
          <Responsive mobile={mobileDescription} desktop={description} />
        </p>
      )}
    </div>
  );
}

/** swaps in `mobile` below lg when given */
function Responsive({ mobile, desktop }: { mobile?: ReactNode; desktop: ReactNode }) {
  if (mobile === undefined) return <>{desktop}</>;
  return (
    <>
      <span className="lg:hidden">{mobile}</span>
      <span className="hidden lg:inline">{desktop}</span>
    </>
  );
}

export function AuthFootnote({ children }: { children: ReactNode }) {
  return (
    <p className="font-body mt-6 text-center text-[11.5px] leading-[1.5] text-[#5b6475] lg:text-[11px]">
      {children}
    </p>
  );
}
