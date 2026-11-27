import { useEffect, useRef, type ReactNode } from 'react';
import { BlurText } from '@/components/effects/BlurText';

interface AuthHeadingProps {
  title: string;
  description?: ReactNode;
  /** Different wording on phones, e.g. the welcome screen. Defaults to title/description. */
  mobileTitle?: string;
  mobileDescription?: ReactNode;
  /** Browser tab title, if different from `title`. " · glyfa" is added. */
  documentTitle?: string;
}

export function AuthHeading({ title, description, mobileTitle, mobileDescription, documentTitle }: AuthHeadingProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);

  // Each screen gets its own tab title, which screen readers also announce.
  useEffect(() => {
    document.title = `${documentTitle ?? title} · glyfa`;
  }, [title, documentTitle]);

  // When a new screen appears, move keyboard and screen-reader focus to its heading,
  // unless a field on the screen already took focus (autoFocus) for typing.
  useEffect(() => {
    const active = document.activeElement;
    if (!active || active === document.body) headingRef.current?.focus({ preventScroll: true });
  }, []);

  return (
    <div className="mb-5 lg:mb-6">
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

/** Renders `desktop` everywhere, or swaps in `mobile` below the lg breakpoint when given. */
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
