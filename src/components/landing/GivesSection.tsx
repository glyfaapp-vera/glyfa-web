import { useEffect, useRef } from 'react';
import { GlassHeading } from '@/components/effects/GlassHeading';
import { OutlineCards } from '@/components/effects/OutlineCards';
import arrowUpRight from '@/assets/landing/arrow-up-right.svg';
import { LANDING_TRADE_BEAUTY_URL, LANDING_TRADE_BUILDING_URL, LANDING_TRADE_FASHION_URL, LANDING_TRADE_VEHICLE_URL } from '@/data/assets';
import { givesCopy } from '@/data/landingCopy';
import { cn } from '@/lib/cn';
import { useIsDesktop } from '@/lib/useMediaQuery';

// two card styles alternate: pale cyan with the photo at the bottom, yellow with it on top.
// offsets are the Figma's, which differ a little card to card
const CARDS = [
  { image: LANDING_TRADE_BEAUTY_URL, style: 'photo-bottom', titleWidth: 242.416, bodySize: 12.779 },
  { image: LANDING_TRADE_VEHICLE_URL, style: 'photo-top', titleTop: 280.4, bodyTop: 325.5, arrowTop: 280.4 },
  { image: LANDING_TRADE_FASHION_URL, style: 'photo-bottom', titleWidth: 251.812, bodySize: 12.779 },
  { image: LANDING_TRADE_BUILDING_URL, style: 'photo-top', titleTop: 288.03, bodyTop: 327.5, arrowTop: 289.4 },
] as const;

function Arrow({ onYellow, top }: { onYellow: boolean; top: number }) {
  return (
    <span
      aria-hidden="true"
      className={cn('absolute left-[266.85px] flex size-[35.705px] items-center justify-center rounded-full', onYellow ? 'bg-white' : 'bg-[#00f0ff]')}
      style={{ top }}
    >
      <img src={arrowUpRight} alt="" className="size-[18.792px]" />
    </span>
  );
}

const titleClass = 'absolute left-[24.43px] text-[19.168px] leading-[24.43px] font-bold tracking-[-0.575px] text-[#070b19]';
const bodyClass = 'absolute left-[24.43px] leading-[16.913px] text-[#4c5b73]';

function TradeCard({ index }: { index: number }) {
  const card = CARDS[index]!;
  const copy = givesCopy.cards[index]!;

  if (card.style === 'photo-bottom') {
    return (
      <article data-outline-card className="relative h-[375.839px] w-[326.98px] shrink-0 overflow-hidden rounded-[18.792px] bg-[#e8fdff]">
        <h3 className={cn(titleClass, 'top-[30.07px]')} style={{ width: card.titleWidth }}>
          {copy.title}
        </h3>
        <p className={cn(bodyClass, 'top-[65.77px] w-[274.362px] tracking-[-0.3834px]')} style={{ fontSize: card.bodySize }}>
          {copy.body}
        </p>
        <Arrow onYellow={false} top={24.43} />
        <img
          src={card.image}
          alt={copy.imageAlt}
          width={278}
          height={224}
          loading="lazy"
          decoding="async"
          className="absolute top-[152.21px] left-[24.43px] h-[223.624px] w-[278.121px] rounded-t-[18.792px] object-cover"
        />
      </article>
    );
  }

  return (
    <article data-outline-card className="relative h-[375.839px] w-[326.98px] shrink-0 overflow-hidden rounded-[18.792px] bg-[#eeff00]">
      <img
        src={card.image}
        alt={copy.imageAlt}
        width={278}
        height={241}
        loading="lazy"
        decoding="async"
        className="absolute top-0 left-[24.43px] h-[240.537px] w-[278.121px] rounded-b-[18.792px] object-cover"
      />
      <h3 className={cn(titleClass, 'w-[244.295px]')} style={{ top: card.titleTop }}>
        {copy.title}
      </h3>
      <p className={cn(bodyClass, 'w-[278.121px] text-[12.215px] tracking-[-0.3664px]')} style={{ top: card.bodyTop }}>
        {copy.body}
      </p>
      <Arrow onYellow top={card.arrowTop} />
    </article>
  );
}

// phones and tablets: the cards in a row you swipe through, each snapping into place.
// the row's edges soften on whichever side has more cards to swipe to
function MobileGives() {
  const rowRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const row = rowRef.current;
    if (!row) return;
    const update = () => {
      row.toggleAttribute('data-more-left', row.scrollLeft > 4);
      row.toggleAttribute('data-more-right', row.scrollLeft + row.clientWidth < row.scrollWidth - 4);
    };
    update();
    row.addEventListener('scroll', update, { passive: true });
    const observer = new ResizeObserver(update);
    observer.observe(row);
    return () => {
      row.removeEventListener('scroll', update);
      observer.disconnect();
    };
  }, []);

  return (
    <section id="who-its-for" aria-labelledby="gives-title" className="scroll-mt-24 pt-12 pb-6">
      <div className="mx-auto max-w-[650px] px-5 text-center sm:px-8">
        <GlassHeading id="gives-title" className="font-serif text-[40px] leading-[44px] tracking-[-1px] text-[#070b19] sm:text-[60px] sm:leading-[62px]">
          {givesCopy.titleStart} <span className="text-[#007782]">{givesCopy.titleBrand}</span> {givesCopy.titleEnd}
        </GlassHeading>
        <p className="font-montserrat mt-5 text-[18px] leading-[24px] tracking-[-0.5px] text-[#8b8b8b] sm:text-[21px] sm:leading-7">{givesCopy.subtitle}</p>
      </div>
      <div
        ref={rowRef}
        className="swipe-fade mt-8 flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-smooth px-5 pb-2 [scrollbar-width:none] sm:px-8 [&::-webkit-scrollbar]:hidden"
      >
        {givesCopy.cards.map((card, index) => (
          <div key={card.title} className="snap-center">
            <TradeCard index={index} />
          </div>
        ))}
      </div>
    </section>
  );
}

export function GivesSection() {
  const desktop = useIsDesktop();
  if (!desktop) return <MobileGives />;
  return (
    <section id="who-its-for" aria-labelledby="gives-title" className="scroll-mt-24 px-[20.671px] pt-[28.2px] pb-[28.2px]">
      <div className="mx-auto flex w-[1370px] max-w-full flex-col items-center gap-[26px] text-center tracking-[-1.5px]">
        <GlassHeading id="gives-title" glassSize={150} className="font-serif text-[82px] leading-[83px] whitespace-nowrap text-[#070b19]">
          {givesCopy.titleStart} <span className="text-[#007782]">{givesCopy.titleBrand}</span> {givesCopy.titleEnd}
        </GlassHeading>
        <p className="font-montserrat w-[800px] max-w-full text-[25px] leading-[normal] text-[#8b8b8b]">{givesCopy.subtitle}</p>
      </div>

      <OutlineCards className="mx-auto mt-[30px] flex w-fit items-center gap-[25px]" radius={30.792} offset={12}>
        {givesCopy.cards.map((card, index) => (
          <TradeCard key={card.title} index={index} />
        ))}
      </OutlineCards>
    </section>
  );
}
