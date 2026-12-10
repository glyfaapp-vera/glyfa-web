
import { PROFILE_SAVED_ILLUSTRATION_URL } from '@/data/assets';

export function TickIllustration({ className = 'mb-5 h-[120px]' }: { className?: string }) {
  return <img src={PROFILE_SAVED_ILLUSTRATION_URL} alt="" className={`mx-auto w-auto ${className}`} />;
}
