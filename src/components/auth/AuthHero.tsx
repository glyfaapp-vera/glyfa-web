import { LiquidRipple } from '@/components/effects/LiquidRipple';
import { ProgressiveImage } from '@/components/effects/ProgressiveImage';
export interface AuthHeroProps {
  title: string;
  description: string;
  /** Logo and copy are baked into the image, so title/description become the alt.
   * Without it we draw a gradient + text in code */
  imageUrl?: string;
}

// Locked to the image's 725×884 ratio so the baked-in text never crops, and capped
// so it's never taller than the viewport
const panelClasses =
  'relative hidden overflow-hidden rounded-[20px] lg:sticky lg:top-8 lg:flex lg:aspect-[725/884] lg:w-full lg:max-w-[calc((100vh_-_4rem)*725/884)] lg:flex-col lg:justify-between lg:self-start lg:justify-self-center';

export function AuthHero({ title, description, imageUrl }: AuthHeroProps) {
  if (imageUrl) {
    return (
      <aside className={`${panelClasses} bg-linear-to-br from-[#fde047] via-[#fef9c3] to-[#7dd3fc]`}>
        <ProgressiveImage src={imageUrl} alt={`glyfa. ${title}. ${description}`} priority />
        <LiquidRipple src={imageUrl} />
      </aside>
    );
  }

  return (
    <aside className={`${panelClasses} bg-linear-to-br from-[#fde047] via-[#fef9c3] to-[#7dd3fc]`}>
      <div className="relative p-6">
        <span className="font-head text-[18px] font-medium text-[#0b0f19]">✳ glyfa.</span>
      </div>

      <div className="relative p-6 pb-14">
        <h2 className="font-head max-w-[560px] text-[40px] font-bold leading-[1.1] text-[#0b0f19]">
          {title}
        </h2>
        <p className="font-body mt-4 max-w-[560px] text-[20px] leading-[1.5] text-[#475467]">
          {description}
        </p>
      </div>
    </aside>
  );
}
