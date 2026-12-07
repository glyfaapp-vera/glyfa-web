import { useEffect, useRef } from 'react';
import { GlassHeading } from '@/components/effects/GlassHeading';
import { OutlineCards } from '@/components/effects/OutlineCards';
import { Button } from '@/components/ui/Button';
import { lendersCopy } from '@/data/landingCopy';
import { cn } from '@/lib/cn';
import { useIsDesktop } from '@/lib/useMediaQuery';
import { RevealTag } from './RevealTag';
import consentIllustration from '@/assets/landing/lenders-consent.svg';
import evidenceIllustration from '@/assets/landing/lenders-evidence.svg';
import verifiedIllustration from '@/assets/landing/lenders-verified.svg';

const ILLUSTRATIONS = [verifiedIllustration, evidenceIllustration, consentIllustration];

// sizes from "Section 7 · For lenders and partners" in the landing .fig (1440 x 1313.4)

// the three segments at the top of each card mark which of the three it is
function Steps({ active }: { active: number }) {
  return (
    <div aria-hidden="true" className="flex gap-2">
      {[0, 1, 2].map((step) => (
        <span key={step} className={cn('h-[3px] flex-1 rounded-full', step === active ? 'bg-[#007782]' : 'bg-[#dce2eb]')} />
      ))}
    </div>
  );
}

function LenderCard({ index, className }: { index: number; className?: string }) {
  const card = lendersCopy.cards[index]!;
  return (
    <article data-outline-card className={cn('flex h-[566px] w-[424px] flex-col rounded-[28px] bg-white px-7 pt-6 pb-8', className)}>
      <Steps active={index} />
      {/* outer layer arrives, inner layer does the idle move, so the two never fight */}
      <div className="lender-illo mt-7 h-[260px]" data-illo={index}>
        <img src={ILLUSTRATIONS[index]} alt="" width={368} height={260} className="lender-illo-inner size-full object-contain" />
      </div>
      <h3 className="font-montserrat mt-7 text-[28px] leading-[34px] font-medium text-[#070b19]">{card.title}</h3>
      <p className="font-montserrat mt-3 text-[17px] leading-[21px] font-light text-[#282828]">{card.body}</p>
      <Button className="font-montserrat mt-auto h-[41px] w-fit self-start rounded-[12px] border-0 px-6 text-[14px] shadow-none lg:h-[41px] lg:text-[14px]">
        {card.action}
      </Button>
    </article>
  );
}

// phones and tablets: cards stacked, each playing its illustration as it comes on screen
function MobileLenders() {
  const rootRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const cards = rootRef.current?.querySelectorAll<HTMLElement>('.lender-cards');
    if (!cards?.length) return;
    const observer = new IntersectionObserver(
      (entries) => entries.forEach((entry) => entry.target.toggleAttribute('data-in', entry.isIntersecting)),
      { threshold: 0.4 },
    );
    cards.forEach((card) => observer.observe(card));
    return () => observer.disconnect();
  }, []);

  return (
    <section ref={rootRef} id="for-lenders" aria-labelledby="lenders-title" className="scroll-mt-24 bg-[#070b19] px-5 pt-14 pb-14 sm:px-8">
      <div className="mx-auto max-w-[650px]">
        <RevealTag className="font-montserrat w-fit rotate-[-6deg] bg-[#eeff00] px-4 py-1 text-[16px] font-medium text-[#070b19]">{lendersCopy.tag}</RevealTag>
        <GlassHeading id="lenders-title" className="font-serif mt-8 text-[40px] leading-[44px] tracking-[-1px] text-white sm:text-[60px] sm:leading-[62px]">
          {lendersCopy.titleStart} <span className="text-[#00f0ff]">{lendersCopy.titleAccent}</span> {lendersCopy.titleEnd}
        </GlassHeading>
        <p className="font-montserrat mt-5 text-[19px] leading-[26px] tracking-[-0.5px] text-[#c2cbd9]">{lendersCopy.intro}</p>
        <div className="mt-10 flex flex-col gap-5">
          {lendersCopy.cards.map((card, index) => (
            <div key={card.title} className="lender-cards">
              <LenderCard index={index} className="mx-auto h-auto w-full max-w-[424px] [&_button]:mt-7" />
            </div>
          ))}
        </div>
        <p className="font-montserrat mt-10 flex items-start gap-4 rounded-[20px] border border-white/[0.18] p-5 text-[16px] leading-[22px] text-[#c2cbd9]">
          <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-full bg-[#00f0ff] text-[16px] font-bold text-[#070b19]">
            i
          </span>
          {lendersCopy.note}
        </p>
        <Button fullWidth className="mt-6 h-14 rounded-[11.2px] text-[15.68px] lg:h-14">
          {lendersCopy.partnersButton}
        </Button>
      </div>
    </section>
  );
}

// TODO(partners): the card buttons and "Learn about glyfa for partners" need the partner
// pages, which aren't built yet
export function LendersSection() {
  const desktop = useIsDesktop();
  const cardsRef = useRef<HTMLDivElement>(null);

  // the illustrations play in once the cards are mostly on screen, and again on the way back
  useEffect(() => {
    const cards = cardsRef.current;
    if (!cards) return;
    const observer = new IntersectionObserver(([entry]) => cards.toggleAttribute('data-in', Boolean(entry?.isIntersecting)), { threshold: 0.45 });
    observer.observe(cards);
    return () => observer.disconnect();
  }, [desktop]);

  if (!desktop) return <MobileLenders />;

  return (
    <section id="for-lenders" aria-labelledby="lenders-title" className="relative h-[1313.4px] scroll-mt-24 overflow-hidden bg-[#070b19]">
      <div className="absolute inset-y-0 left-1/2 w-[1440px] -translate-x-1/2">
        <div className="absolute top-[185.9px] left-[60px] origin-top-left rotate-[-9.43deg]">
          <RevealTag className="font-montserrat flex h-[34px] w-[402px] items-center justify-center bg-[#eeff00] text-[20px] font-medium text-[#070b19]">
            {lendersCopy.tag}
          </RevealTag>
        </div>
        <div className="absolute top-[247.4px] left-[60px] w-[720px]">
          <GlassHeading id="lenders-title" glassSize={150} className="font-serif text-[82px] leading-[83px] tracking-[-1.5px] text-white">
            {lendersCopy.titleStart} <span className="text-[#00f0ff]">{lendersCopy.titleAccent}</span> {lendersCopy.titleEnd}
          </GlassHeading>
        </div>
        <p className="font-montserrat absolute top-[323.4px] left-[940px] w-[440px] text-[25px] leading-[30px] tracking-[-1.5px] text-[#c2cbd9]">{lendersCopy.intro}</p>

        <div ref={cardsRef} className="lender-cards absolute top-[477.4px] left-[60px]">
          <OutlineCards className="flex gap-6" color="#ffffff" invertRing radius={40} offset={12}>
            {lendersCopy.cards.map((card, index) => (
              <LenderCard key={card.title} index={index} />
            ))}
          </OutlineCards>
        </div>

        <p className="font-montserrat absolute top-[1107.4px] left-[60px] flex h-[86px] w-[858px] items-center gap-4 rounded-[20px] border border-white/[0.18] pr-[25px] pl-[25px] text-[18px] leading-[22px] text-[#c2cbd9]">
          <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-full bg-[#00f0ff] text-[16px] font-bold text-[#070b19]">
            i
          </span>
          {lendersCopy.note}
        </p>
        <Button className="absolute top-[1122.4px] left-[1027.9px] h-14 w-[352.1px] rounded-[11.2px] text-[15.68px] lg:h-14 lg:text-[15.68px]">
          {lendersCopy.partnersButton}
        </Button>
      </div>
    </section>
  );
}
