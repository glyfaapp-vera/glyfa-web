import type { ReactNode } from 'react';
import { CountUp } from '@/components/effects/CountUp';
import { publicProfileCopy as copy } from '@/data/shareCopy';
import { cn } from '@/lib/cn';
import type { PublicProfile } from '@/services/publicProfileTypes';
import { initialsFor } from '../profile/profileRules';
import { formatNaira } from '../services/serviceRules';
import { depositLine, jobsLabel, lowestPrice, nextFreeLine, todayLine } from './profileFacts';
import calendar from '@/assets/icons/calendar.svg';
import clock from '@/assets/icons/clock.svg';
import lock from '@/assets/icons/lock.svg';
import verifiedTeal from '@/assets/icons/verified.svg';
import verifiedYellow from '@/assets/icons/verified-yellow.svg';

/** the design's glow: teal top left, cyan at the bottom, yellow top right. goes over a background colour */
export const GLOW =
  'radial-gradient(40% 40% at 5% 5%, rgba(0,119,130,0.1), rgba(0,119,130,0)), ' +
  'radial-gradient(50% 50% at 70% 95%, rgba(0,240,255,0.35), rgba(0,240,255,0)), ' +
  'radial-gradient(55% 55% at 92% 15%, rgba(238,255,0,0.55), rgba(238,255,0,0))';

/** round, with initials until there's a photo. size and border come from className */
export function ProfilePhoto({ profile, className }: { profile: Pick<PublicProfile, 'name' | 'logoUrl'>; className?: string }) {
  const shape = 'shrink-0 rounded-full border-white';
  if (profile.logoUrl) return <img src={profile.logoUrl} alt="" className={cn(shape, 'object-cover', className)} />;
  return (
    <span aria-hidden="true" className={cn(shape, 'font-head inline-flex items-center justify-center bg-[#eeff00] font-bold text-[#070b19]', className)}>
      {initialsFor(profile.name)}
    </span>
  );
}

export function VerifiedBadge({ tone = 'teal', className }: { tone?: 'teal' | 'yellow'; className?: string }) {
  return <img src={tone === 'teal' ? verifiedTeal : verifiedYellow} alt={copy.verified} title={copy.verified} className={cn('h-5 w-5 shrink-0', className)} />;
}

/** "Hairdresser · Lekki, Lagos" */
export const placeLine = ({ trade, area }: Pick<PublicProfile, 'trade' | 'area'>) => [trade, area].filter(Boolean).join(' · ');

/** "Braids, wig installs… Book in a minute, no account needed." */
export const aboutLine = ({ about }: Pick<PublicProfile, 'about'>) => [about, copy.bookInAMinute].filter(Boolean).join(' ');

export function ProfileStats({ profile, divided = false }: { profile: PublicProfile; divided?: boolean }) {
  const price = lowestPrice(profile.services);
  return (
    <dl className="grid grid-cols-3 text-center">
      <Stat value={<CountUp value={profile.jobsDone} format={jobsLabel} duration={1200} />} label={copy.jobsDone} />
      <Stat value={<CountUp value={profile.services.length} format={String} duration={900} />} label={copy.services(profile.services.length)} className={divided ? 'max-lg:border-x max-lg:border-[#eeeeee]' : undefined} />
      <Stat value={price === null ? '–' : <CountUp value={price} format={formatNaira} duration={1200} />} label={copy.from} />
    </dl>
  );
}

function Stat({ value, label, className }: { value: ReactNode; label: string; className?: string }) {
  return (
    <div className={cn('flex flex-col-reverse gap-0.5', className)}>
      <dt className="font-body text-[12px] leading-[15px] text-[#4c5b73] lg:text-[13px] lg:leading-4">{label}</dt>
      <dd className="font-head text-[17px] font-semibold leading-[26px] text-[#070b19] lg:text-[20px] lg:leading-[30px]">{value}</dd>
    </div>
  );
}

/** open today, next free time, deposit */
export function ProfileInfo({ profile }: { profile: PublicProfile }) {
  return (
    <dl className="font-body text-[14px] leading-[17px]">
      <InfoRow icon={clock} label={profile.today ? copy.openToday : copy.closedToday}>
        {todayLine(profile.today)}
      </InfoRow>
      <InfoRow icon={calendar} label={copy.nextFree}>
        {nextFreeLine(profile.nextFree)}
      </InfoRow>
      <InfoRow icon={lock} label={copy.deposit}>
        {depositLine(profile.services)}
      </InfoRow>
    </dl>
  );
}

function InfoRow({ icon, label, children }: { icon: string; label: string; children: ReactNode }) {
  return (
    <div className="flex min-h-[38px] items-center gap-3 lg:min-h-[42px]">
      <img src={icon} alt="" aria-hidden="true" className="h-[18px] w-[18px]" />
      <dt className="flex-1 text-[#4c5b73]">{label}</dt>
      <dd className="text-right font-semibold text-[#070b19]">{children}</dd>
    </div>
  );
}
