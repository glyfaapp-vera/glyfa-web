import type { CSSProperties, ReactNode } from 'react';
import { Link } from 'react-router';
import { AUTH_HERO_IMAGE_URL, AUTH_HERO_MOBILE_IMAGE_URL, GLYFA_WORDMARK_URL } from '@/data/assets';
import { ProgressiveImage } from '@/components/effects/ProgressiveImage';
import { cn } from '@/lib/cn';
import { LANDING_STATE } from '@/lib/landingLink';
import { AuthHero, type AuthHeroProps } from './AuthHero';
import { AuthProgress, type AuthProgressProps } from './AuthProgress';
import { LanguagePicker } from './LanguagePicker';

export interface AuthLayoutProps {
  hero: AuthHeroProps;
  /** shows the Back link */
  onBack?: () => void;
  backLabel?: string;
  progress?: AuthProgressProps;
  /** desktop spacing above the heading. 'centered' centres short screens against the hero */
  spacing?: 'auth' | 'compact' | 'centered';
  /** phones: pin StepActions to the bottom */
  pinActions?: boolean;
  children: ReactNode;
}

const contentTopClasses = {
  auth: 'lg:pt-[110px]',
  compact: 'lg:pt-5',
  centered: 'lg:pt-0',
} as const;

const mobileHeroUrl = AUTH_HERO_MOBILE_IMAGE_URL || AUTH_HERO_IMAGE_URL;


// frosted card over the header image, the tint fades to white further down
const mobileCardStyle: CSSProperties = {
  background: [
    'linear-gradient(to bottom, rgba(255,255,255,.3) 0, rgba(255,255,255,.45) 110px, #fff 300px)',
    'linear-gradient(90deg, rgba(243,234,182,.7) 0%, rgba(241,227,154,.7) 26%, rgba(206,227,182,.7) 50%, rgba(156,221,219,.7) 76%, rgba(201,240,244,.7) 100%)',
  ].join(', '),
  backdropFilter: 'blur(18px) saturate(140%)',
  WebkitBackdropFilter: 'blur(18px) saturate(140%)',
};

export function AuthLayout({ hero, onBack, backLabel = 'Back', progress, spacing = 'auth', pinActions = false, children }: AuthLayoutProps) {
  return (
    <div className="relative min-h-screen bg-white pt-[172px] lg:grid lg:grid-cols-[minmax(0,725fr)_minmax(0,650fr)] lg:gap-8 lg:p-8">
      <AuthHero {...hero} />

      <div
        aria-hidden="true"
        className="absolute inset-x-0 top-0 h-[230px] bg-linear-to-br from-[#fde047] via-[#fef9c3] to-[#7dd3fc] lg:hidden"
      >
        {mobileHeroUrl && <ProgressiveImage src={mobileHeroUrl} alt="" />}
      </div>

      {/* phone header bar: logo and language picker share one line. no picker on desktop yet */}
      <div className="absolute inset-x-0 top-0 z-30 flex h-[60px] items-center justify-between pr-5 pl-[27px] lg:hidden">
        <Link
          to="/"
          state={LANDING_STATE}
          className="rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0b0f19] focus-visible:ring-offset-2"
        >
          <img src={GLYFA_WORDMARK_URL} alt="glyfa" className="h-[25px] w-auto" />
        </Link>
        <LanguagePicker />
      </div>

      <main
        className={cn(
          'relative flex min-h-[calc(100vh-172px)] justify-center lg:min-h-0',
          spacing === 'centered' && 'lg:items-center',
        )}
      >
        <div
          aria-hidden="true"
          className="absolute inset-0 rounded-t-[40px] border-t border-white/70 shadow-[0_-8px_24px_rgba(16,24,40,0.06)] lg:hidden"
          style={mobileCardStyle}
        />

        <div
          className={cn(
            'relative w-full max-w-[400px] px-[38px] pt-[22px] pb-[34px] lg:px-0',
            pinActions && 'max-lg:flex max-lg:flex-col',
            spacing === 'auth' ? 'lg:pt-12 lg:pb-12' : 'lg:pt-6 lg:pb-6',
          )}
        >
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
                {backLabel}
              </button>
            )}
            {progress && <AuthProgress {...progress} />}
          </div>

          <div className={cn('pt-2', contentTopClasses[spacing], pinActions && 'max-lg:flex max-lg:flex-1 max-lg:flex-col')}>
            {children}
          </div>
        </div>
      </main>
    </div>
  );
}
