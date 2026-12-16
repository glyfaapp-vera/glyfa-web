import { Link } from 'react-router';
import { GLYFA_WORDMARK_URL } from '@/data/assets';
import { navCopy } from '@/data/homeCopy';
import { cn } from '@/lib/cn';
import { LANDING_STATE } from '@/lib/landingLink';
import { LogoBadge } from '@/flows/profile/LogoBadge';
import { BellIcon } from './NavIcons';

interface AppHeaderProps {
  /** null while loading */
  businessName: string | null;
  /** business logo, initials when there's none */
  logoUrl: string | null;
  className?: string;
}

export function AppHeader({ businessName, logoUrl, className }: AppHeaderProps) {
  return (
    <header className={cn('sticky top-0 z-40 flex h-16 items-center justify-between border-b border-[#eef1f5] bg-white/90 px-4 backdrop-blur-md lg:h-[72px] lg:px-8', className)}>
      <Link
        to="/"
        state={LANDING_STATE}
        className="rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0b0f19] focus-visible:ring-offset-2"
      >
        <img src={GLYFA_WORDMARK_URL} alt="glyfa" className="h-6 w-auto lg:h-7" />
      </Link>

      <div className="flex items-center gap-2.5">
        {businessName !== null && (
          <LogoBadge
            name={businessName}
            src={logoUrl}
            className="h-8 w-8 rounded-full border-[1.5px] text-[11px]"
          />
        )}
        {/* TODO(design): notifications */}
        <button
          type="button"
          aria-label={navCopy.notifications}
          className="flex h-8 w-8 items-center justify-center rounded-full border border-[#e4e7ec] text-[#344054] transition hover:border-[#0b0f19] hover:bg-[#fdffe3] hover:text-[#0b0f19] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0b0f19] focus-visible:ring-offset-2"
        >
          <BellIcon />
        </button>
      </div>
    </header>
  );
}
