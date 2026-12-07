import { Link, useNavigate } from 'react-router';
import { GlassHeading } from '@/components/effects/GlassHeading';
import { Button } from '@/components/ui/Button';
import { finalCtaCopy } from '@/data/landingCopy';
import ctaStar from '@/assets/landing/cta-star.svg';
import { useIsDesktop } from '@/lib/useMediaQuery';
import { Reveal } from './RevealTag';

// sizes from "Section 9 · Final call to action" in the landing .fig (1440 x 800).
// the card's three glows are Figma's radial gradients, centres and radii read off the file
const CARD_BACKGROUND = [
  'radial-gradient(528px 232px at 5% 5%, rgba(0,119,130,0.1), rgba(0,119,130,0))',
  'radial-gradient(660px 290px at 70% 95%, rgba(0,240,255,0.35), rgba(0,240,255,0))',
  'radial-gradient(726px 319px at 92% 15%, rgba(238,255,0,0.55), rgba(238,255,0,0))',
  '#f0fdff',
].join(', ');

// tilted 4deg about its top-left corner, like Figma
function JobCard() {
  return (
    <div className="flex h-[76px] w-[285px] origin-top-left rotate-[-4deg] items-center gap-3.5 rounded-[20px] bg-white px-4 shadow-[0_18px_40px_rgba(7,11,25,0.14)]">
      <span aria-hidden="true" className="grid size-11 shrink-0 place-items-center rounded-full bg-[#007782] text-[20px] leading-6 font-semibold text-white">
        ✓
      </span>
      <div>
        <p className="text-[15px] leading-[18px] font-semibold text-[#070b19]">{finalCtaCopy.jobTitle}</p>
        <p className="mt-[3px] text-[13px] leading-4 text-[#4c5b73]">{finalCtaCopy.jobDetail}</p>
      </div>
    </div>
  );
}

function SignInLine({ className }: { className?: string }) {
  return (
    <p className={className}>
      {finalCtaCopy.haveAccount}{' '}
      <Link to="/signin" className="font-semibold text-[#007782] underline underline-offset-2 hover:text-[#005c65]">
        {finalCtaCopy.signIn}
      </Link>
    </p>
  );
}

// phones and tablets: the words on top, the star and its confirmed job under them
function MobileFinalCta() {
  const navigate = useNavigate();
  return (
    <section aria-labelledby="final-cta-title" className="bg-white px-4 pt-6 pb-14 sm:px-8">
      <div className="relative mx-auto max-w-[650px] overflow-hidden rounded-[28px] border border-[rgba(0,119,130,0.12)] px-6 pt-10 sm:px-10" style={{ background: CARD_BACKGROUND }}>
        <GlassHeading id="final-cta-title" className="font-serif text-[40px] leading-[44px] tracking-[-1px] text-[#070b19] sm:text-[56px] sm:leading-[60px]">
          {finalCtaCopy.titleStart} <span className="text-[#007782]">{finalCtaCopy.titleAccent}</span> {finalCtaCopy.titleEnd}
        </GlassHeading>
        <p className="font-montserrat mt-5 text-[17px] leading-6 tracking-[-0.5px] text-[#4c5b73]">{finalCtaCopy.body}</p>
        <Button fullWidth className="mt-7 h-14 rounded-[11.2px] text-[15.68px] sm:w-[285px]" onClick={() => navigate('/signup')}>
          {finalCtaCopy.button}
        </Button>
        <SignInLine className="font-montserrat mt-4 text-[15px] text-[#282828]" />
        <div className="relative mx-auto mt-6 h-[290px] w-[300px]">
          <img src={ctaStar} alt="" width={380} height={380} className="absolute top-0 left-[30px] size-[270px] max-w-none" />
          <Reveal className="absolute top-[150px] -left-2 origin-top-left scale-[0.85]">
            <JobCard />
          </Reveal>
        </div>
      </div>
    </section>
  );
}

export function FinalCtaSection() {
  const navigate = useNavigate();
  const desktop = useIsDesktop();
  if (!desktop) return <MobileFinalCta />;
  return (
    <section aria-labelledby="final-cta-title" className="relative left-1/2 h-[800px] w-[1440px] -translate-x-1/2 bg-white">
      <div
        className="absolute top-20 left-[60px] h-[580px] w-[1320px] overflow-hidden rounded-[40px] border border-[rgba(0,119,130,0.12)]"
        style={{ background: CARD_BACKGROUND }}
      >
        <div className="absolute top-[89px] left-[97px] w-[600px]">
          <GlassHeading id="final-cta-title" glassSize={140} className="font-serif text-[72px] leading-[83px] tracking-[-1.5px] text-[#070b19]">
            {finalCtaCopy.titleStart} <span className="text-[#007782]">{finalCtaCopy.titleAccent}</span> {finalCtaCopy.titleEnd}
          </GlassHeading>
          <p className="font-montserrat mt-7 w-[560px] text-[21px] leading-[26px] tracking-[-1.5px] text-[#4c5b73]">{finalCtaCopy.body}</p>
          <Button className="mt-9 h-14 w-[285.1px] rounded-[11.2px] text-[15.68px] lg:h-14 lg:text-[15.68px]" onClick={() => navigate('/signup')}>
            {finalCtaCopy.button}
          </Button>
          <SignInLine className="font-montserrat mt-[18px] text-[16px] leading-5 text-[#282828]" />
        </div>

        <img src={ctaStar} alt="" width={380} height={380} className="absolute top-[100px] left-[847px] size-[380px] max-w-none" />
        <Reveal className="absolute top-[340px] left-[757px]">
          <JobCard />
        </Reveal>
      </div>
    </section>
  );
}
