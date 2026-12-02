import { ProgressiveImage } from '@/components/effects/ProgressiveImage';
import { BlurText } from '@/components/effects/BlurText';
import { GREETING_BANNER_DESKTOP_URL, GREETING_BANNER_MOBILE_URL } from '@/data/assets';
import { cn } from '@/lib/cn';

interface GreetingBannerProps {
  title: string;
  subtitle?: string;
  /**
   * which part of the desktop art shows: 'star' centres the crystal star (Home, More),
   * 'shards' shows the shards rising above it (Account ready). phones always use Tobi's crop
   */
  focus?: 'star' | 'shards';
  className?: string;
}

// the yellow crystal banner from the Home designs. the art has no text, so greetings and dates
// can change freely
export function GreetingBanner({ title, subtitle, focus = 'star', className }: GreetingBannerProps) {
  return (
    <div
      className={cn(
        'relative overflow-hidden rounded-[14px] bg-linear-to-r from-[#fde047] via-[#fef9c3] to-[#7dd3fc] px-4 py-3.5 lg:px-6 lg:py-6',
        className,
      )}
    >
      <ProgressiveImage src={GREETING_BANNER_MOBILE_URL} alt="" className="lg:hidden" />
      <ProgressiveImage
        src={GREETING_BANNER_DESKTOP_URL}
        alt=""
        className="hidden lg:block"
        imageClassName={focus === 'shards' ? 'object-[center_8%]' : 'object-center'}
      />
      <div className="relative">
        <h1 className="font-head text-[20px] leading-[1.25] font-bold text-[#0b0f19] lg:text-[26px]">
          <BlurText text={title} />
        </h1>
        {subtitle && <p className="font-body mt-0.5 text-[13px] text-[#344054] lg:mt-1.5 lg:text-[15px]">{subtitle}</p>}
      </div>
    </div>
  );
}
