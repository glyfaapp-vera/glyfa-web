import arrowLeft from '@/assets/icons/arrow-left.svg';
import arrowRight from '@/assets/icons/arrow-right.svg';
import block from '@/assets/icons/block.svg';
import blockDisabled from '@/assets/icons/block-disabled.svg';
import calendar from '@/assets/icons/calendar.svg';
import calendarLink from '@/assets/icons/calendar-link.svg';
import check from '@/assets/icons/check.svg';
import clockLink from '@/assets/icons/clock-link.svg';
import lock from '@/assets/icons/lock.svg';
import plus from '@/assets/icons/plus.svg';

// the leading icons of the design's Button/With icon. "-link" ones are teal for text links
const ICONS = {
  'arrow-left': arrowLeft,
  'arrow-right': arrowRight,
  block,
  'block-disabled': blockDisabled,
  calendar,
  'calendar-link': calendarLink,
  check,
  'clock-link': clockLink,
  lock,
  plus,
} as const;

export type ButtonIconName = keyof typeof ICONS;

export function ButtonIcon({ name }: { name: ButtonIconName }) {
  return <img src={ICONS[name]} alt="" aria-hidden="true" width={20} height={20} className="h-5 w-5 shrink-0" />;
}
