import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { GLYFA_WORDMARK_URL } from '@/data/assets';
import { cn } from '@/lib/cn';
import { LANDING_STATE } from '@/lib/landingLink';
import type { BookingPage } from '@/services/publicBookingTypes';

/** the booking steps: a card on desktop, flat on phones */
export function BookingLayout({ children }: { children: ReactNode }) {
  return (
    // the design's light grey page behind white cards on desktop
    <div className="min-h-screen bg-white lg:bg-[#f7f9fc]">
      <header className="flex h-16 items-center border-b border-[#eef1f5] bg-white px-4 lg:h-[72px] lg:px-8">
        <Link to="/" state={LANDING_STATE} className="rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0b0f19] focus-visible:ring-offset-2">
          <img src={GLYFA_WORDMARK_URL} alt="glyfa" className="h-6 w-auto lg:h-7" />
        </Link>
      </header>
      <main className="px-4 py-5 lg:px-8 lg:pt-8">
        {/* the design puts this in a card on desktop and runs it flat on phones */}
        <div className="mx-auto flex w-full max-w-[540px] flex-col gap-4 lg:rounded-[24px] lg:border lg:border-[#dce2eb] lg:bg-white lg:p-8">{children}</div>
      </main>
    </div>
  );
}

/** null while it loads */
export function BusinessCard({ business, className }: { business: BookingPage['business'] | null; className?: string }) {
  return (
    <div className={cn('flex min-h-[78px] flex-col justify-center gap-1 rounded-[20px] bg-[#070b19] px-[18px] py-4', className)}>
      {business && (
        <>
          <p className="font-head text-[17px] font-semibold text-white">{business.name}</p>
          <p className="font-body text-[13px] text-white/70">{business.area}</p>
        </>
      )}
    </div>
  );
}
