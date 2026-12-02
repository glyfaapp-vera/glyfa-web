import { Link } from 'react-router';
import { GLYFA_WORDMARK_URL } from '@/data/assets';
import { navCopy } from '@/data/homeCopy';
import { LogoBadge } from '@/flows/profile/LogoBadge';
import { BellIcon } from './NavIcons';

interface AppHeaderProps {
  /** null while loading */
  businessName: string | null;
  /** the logo from the business profile; initials when there's none */
  logoUrl: string | null;
}

// logo left; business logo and notifications right. the business logo is the one added in the
// profile's "Add your logo" step (decided 2 Dec), initials until there is one
export function AppHeader({ businessName, logoUrl }: AppHeaderProps) {
  return (
    <header className="sticky top-0 z-40 flex h-16 items-center justify-between border-b border-[#eef1f5] bg-white/90 px-4 backdrop-blur-md lg:h-[72px] lg:px-8">
      <Link
        to="/app"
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
        {/* TODO(design): notifications aren't designed yet */}
        <button
          type="button"
          aria-label={navCopy.notifications}
          className="flex h-8 w-8 items-center justify-center rounded-full border border-[#e4e7ec] text-[#344054] transition hover:bg-[#f2f4f7] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0b0f19] focus-visible:ring-offset-2"
        >
          <BellIcon />
        </button>
      </div>
    </header>
  );
}
