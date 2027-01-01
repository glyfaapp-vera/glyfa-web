import { Link, useLocation } from 'react-router';
import { starNavigate } from '@/components/effects/StarTransition';
import { Button } from '@/components/ui/Button';
import { GLYFA_WORDMARK_URL } from '@/data/assets';
import { footerCopy } from '@/data/landingCopy';
import starWhite from '@/assets/landing/footer-star-white.svg';
import starYellow from '@/assets/landing/footer-star-yellow.svg';
import { cn } from '@/lib/cn';
import { useIsDesktop } from '@/lib/useMediaQuery';

// sizes from "Footer" in the landing .fig (1440 x 820)

const STAR_PATHS = /^\/(sign(up|in)|contact)(\/|$)/;

const linkClass = 'text-[15px] leading-[18px] text-[#282828] transition-colors hover:text-[#007782]';

export interface FooterColumn {
  title: string;
  links: readonly { label: string; to: string | null; soon?: boolean }[];
}

export function FooterLink({ label, to, soon = false, className = linkClass }: { label: string; to: string | null; soon?: boolean; className?: string }) {
  const { pathname } = useLocation();
  if (soon) {
    return (
      <span className={cn(className, 'inline-flex items-center gap-1.5 whitespace-nowrap hover:text-inherit')}>
        {label}
        <span className="rounded-full bg-[#007782] px-1.5 text-[10px] leading-4 font-semibold text-white">
          <span aria-hidden="true">{footerCopy.soon}</span>
          <span className="sr-only">{footerCopy.soonLong}</span>
        </span>
      </span>
    );
  }
  // TODO(partners): partner enquiries has no page yet
  if (!to) return <span className={className}>{label}</span>;
  // section links glide on the landing page; from other pages they go back to it first
  if (to.startsWith('#') && pathname === '/') {
    return (
      <a href={to} className={className}>
        {label}
      </a>
    );
  }
  return (
    <Link
      to={to.startsWith('#') ? `/${to}` : to}
      className={className}
      onClick={(event) => {
        // sign-up, sign-in and contact get the star hand-off; new-tab clicks are left alone
        if (!STAR_PATHS.test(to) || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        starNavigate(to);
      }}
    >
      {label}
    </Link>
  );
}

function Columns({ columns, className }: { columns: readonly FooterColumn[]; className?: string }) {
  return (
    <nav aria-label="Footer" className={className}>
      {columns.map((column) => (
        <div key={column.title}>
          <h2 className="text-[16px] leading-5 font-semibold text-[#070b19]">{column.title}</h2>
          <ul className="mt-4 flex flex-col gap-4">
            {column.links.map((link) => (
              <li key={link.label} className="h-[18px]">
                <FooterLink {...link} />
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );
}

// phones and tablets: a lower slanted band with smaller stars, the card's contents stacked
function MobileFooter() {
  return (
    <footer className="relative overflow-hidden bg-[#f0fdff] pt-10">
      <div aria-hidden="true" className="absolute inset-x-3 top-10 bottom-3 bg-[#007782] [clip-path:polygon(4%_0,100%_14%,100%_100%,0_100%,0_6%)]" />
      <img src={starWhite} alt="" width={260} height={200} className="absolute top-[60px] left-6 w-[150px]" />
      <img src={starYellow} alt="" width={190} height={150} className="absolute top-[86px] right-8 w-[110px]" />

      <div className="font-montserrat relative mx-4 mt-[110px] mb-7 rounded-[24px] bg-white p-6 sm:mx-8 sm:p-10">
        <Link to="/" aria-label={footerCopy.home} className="block h-10 w-[104px] rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0b0f19]">
          <img src={GLYFA_WORDMARK_URL} alt="" className="size-full object-contain object-left" />
        </Link>
        <p className="mt-4 text-[20px] leading-[25px] font-semibold text-[#070b19]">{footerCopy.tagline}</p>
        <p className="mt-2 max-w-[320px] text-[16px] leading-6 font-light text-[#282828]">{footerCopy.description}</p>

        <Columns columns={footerCopy.columns} className="mt-8 grid grid-cols-2 gap-x-6 gap-y-8 sm:grid-cols-4" />

        <Button
          variant="outline"
          fullWidth
          className="font-montserrat mt-8 h-14 rounded-[14px] text-[18px] font-normal sm:w-[179px]"
          onClick={() => starNavigate('/contact')}
        >
          {footerCopy.contactUs}
        </Button>

        <div className="mt-8 flex flex-col gap-3 border-t border-[#dce2eb] pt-6 text-[14px] leading-5">
          <p className="flex items-start gap-2.5 text-[#282828]">
            <span aria-hidden="true" className="mt-[5px] size-2.5 shrink-0 rounded-full border border-[#070b19] bg-[#eeff00]" />
            {footerCopy.builtFor}
          </p>
          <p className="text-[#4c5b73]">{footerCopy.rights(new Date().getFullYear())}</p>
        </div>
      </div>
    </footer>
  );
}

/** the desktop footer. the waitlist page brings its own links and home */
export function DesktopFooter({ columns = footerCopy.columns, home = '/', gridClass = 'grid-cols-[137px_171px_178px_121px]' }: { columns?: readonly FooterColumn[]; home?: string; gridClass?: string }) {
  return (
    <footer className="overflow-hidden bg-[#f0fdff]">
      <div className="relative left-1/2 h-[820px] w-[1440px] -translate-x-1/2">
        {/* the slanted teal band behind the card, its points read off the file */}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[#007782]"
          style={{ clipPath: 'polygon(72px 60px, 1420px 210px, 1420px 800px, 20px 800px, 20px 230px)' }}
        />
        <img src={starWhite} alt="" width={260} height={200} className="absolute top-[150px] left-[110px] max-w-none" />
        <img src={starYellow} alt="" width={190} height={150} className="absolute top-[190px] left-[720px] max-w-none" />

        <div className="font-montserrat absolute top-[330px] left-[60px] h-[440px] w-[1320px] rounded-[32px] bg-white">
          <Link to={home} aria-label={footerCopy.home} className="absolute top-14 left-14 block h-[52px] w-[134px] rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0b0f19]">
            <img src={GLYFA_WORDMARK_URL} alt="" className="size-full object-contain object-left" />
          </Link>
          <p className="absolute top-[122px] left-14 text-[22px] leading-[27px] font-semibold text-[#070b19]">{footerCopy.tagline}</p>
          <p className="absolute top-[163px] left-14 w-[300px] text-[16px] leading-6 font-light text-[#282828]">{footerCopy.description}</p>

          <Columns columns={columns} className={cn('absolute top-14 left-[388px] grid', gridClass)} />

          <Button
            variant="outline"
            className="font-montserrat absolute top-14 left-[1085px] h-[63px] w-[179px] rounded-[14px] text-[20px] font-normal lg:h-[63px] lg:text-[20px]"
            onClick={() => starNavigate('/contact')}
          >
            {footerCopy.contactUs}
          </Button>

          <div className="absolute top-[353px] right-14 left-14 flex h-[43px] items-end justify-between border-t border-[#dce2eb] text-[15px] leading-[18px]">
            <p className="flex items-center gap-2.5 text-[#282828]">
              <span aria-hidden="true" className="size-2.5 rounded-full border border-[#070b19] bg-[#eeff00]" />
              {footerCopy.builtFor}
            </p>
            <p className="text-[#4c5b73]">{footerCopy.rights(new Date().getFullYear())}</p>
          </div>
        </div>
      </div>
    </footer>
  );
}

export function LandingFooter() {
  return useIsDesktop() ? <DesktopFooter /> : <MobileFooter />;
}
