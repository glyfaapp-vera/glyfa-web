import type { ReactNode } from 'react';

interface AuthHeadingProps {
  title: string;
  description?: ReactNode;
  /** Different wording on phones, e.g. the welcome screen. Defaults to title/description. */
  mobileTitle?: string;
  mobileDescription?: ReactNode;
}

export function AuthHeading({ title, description, mobileTitle, mobileDescription }: AuthHeadingProps) {
  return (
    <div className="mb-5 lg:mb-6">
      <h1 className="font-head text-[24px] font-semibold leading-[1.25] tracking-[-0.01em] text-[#0b0f19] lg:text-[30px] lg:font-bold lg:leading-[1.2] lg:tracking-normal">
        <Responsive mobile={mobileTitle} desktop={title} />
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
