import type { CSSProperties, ReactNode } from 'react';
import { AUTH_HERO_IMAGE_URL, AUTH_HERO_MOBILE_IMAGE_URL } from '@/data/assets';
import { AuthHero, type AuthHeroProps } from './AuthHero';
import { AuthProgress, type AuthProgressProps } from './AuthProgress';
import { LanguagePicker } from './LanguagePicker';

export interface AuthLayoutProps {
  hero: AuthHeroProps;
  /** Shows "‹ Back" at the top-left when provided. */
  onBack?: () => void;
  /** Shows the dashed progress bar when provided. */
  progress?: AuthProgressProps;
  children: ReactNode;
}

const mobileHeroUrl = AUTH_HERO_MOBILE_IMAGE_URL || AUTH_HERO_IMAGE_URL;

// Mobile header strip: the hero image, or a matching gradient until the URL is set.
const mobileHeaderStyle: CSSProperties = mobileHeroUrl
  ? { backgroundImage: `url(${mobileHeroUrl})` }
  : { backgroundImage: 'linear-gradient(120deg, #fde047 0%, #fef9c3 45%, #7dd3fc 100%)' };

// Mobile card: frosted glass from its top edge, so the progress bar and Back link sit on
// glass over the header image. A translucent yellow-to-cyan wash (from the HTML mockup)
// shows the image through it, then fades to solid white further down.
const mobileCardStyle: CSSProperties = {
  background: [
    'linear-gradient(to bottom, rgba(255,255,255,.3) 0, rgba(255,255,255,.45) 110px, #fff 300px)',
    'linear-gradient(90deg, rgba(243,234,182,.7) 0%, rgba(241,227,154,.7) 26%, rgba(206,227,182,.7) 50%, rgba(156,221,219,.7) 76%, rgba(201,240,244,.7) 100%)',
  ].join(', '),
  backdropFilter: 'blur(18px) saturate(140%)',
  WebkitBackdropFilter: 'blur(18px) saturate(140%)',
};

/**
 * Responsive auth layout.
 *  - Desktop (lg and up): hero image on the left, form on the right.
 *  - Mobile: hero image as a header strip, form in a rounded card that overlaps it.
 */
export function AuthLayout({ hero, onBack, progress, children }: AuthLayoutProps) {
  return (
    <div className="relative min-h-screen bg-white pt-[172px] lg:grid lg:grid-cols-[minmax(0,725fr)_minmax(0,650fr)] lg:gap-8 lg:p-8">
      <AuthHero {...hero} />

      {/* Mobile header strip */}
      <div
        aria-hidden="true"
        className="absolute inset-x-0 top-0 h-[230px] bg-cover bg-center lg:hidden"
        style={mobileHeaderStyle}
      />

      {/* Mobile only: the design has no language picker on desktop yet. */}
      <LanguagePicker className="absolute top-3 right-4 z-30 lg:hidden" />

      <main className="relative flex min-h-[calc(100vh-172px)] justify-center lg:min-h-0">
        {/* Mobile card background */}
        <div
          aria-hidden="true"
          className="absolute inset-0 rounded-t-[40px] border-t border-white/70 shadow-[0_-8px_24px_rgba(16,24,40,0.06)] lg:hidden"
          style={mobileCardStyle}
        />

        <div className="relative w-full max-w-[400px] px-[38px] pt-[22px] pb-[34px] lg:px-0 lg:pt-12 lg:pb-12">
          {/* Top row: back on the left, progress centred */}
          <div className="relative flex h-[30px] items-center justify-center lg:h-6">
            {onBack && (
              <button
                type="button"
                onClick={onBack}
                className="font-head absolute left-0 inline-flex items-center gap-1.5 rounded text-[15px] font-semibold text-[#0b0f19] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0b0f19] lg:gap-1 lg:text-[13px]"
              >
                <svg aria-hidden="true" viewBox="0 0 16 16" className="h-3.5 w-3.5">
                  <path d="M10 3 5 8l5 5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                Back
              </button>
            )}
            {progress && <AuthProgress {...progress} />}
          </div>

          <div className="pt-2 lg:pt-[110px]">{children}</div>
        </div>
      </main>
    </div>
  );
}
