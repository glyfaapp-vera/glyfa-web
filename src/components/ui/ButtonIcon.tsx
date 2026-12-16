import arrowLeft from '@/assets/icons/arrow-left.svg';
import arrowLeftLink from '@/assets/icons/arrow-left-link.svg';
import arrowRight from '@/assets/icons/arrow-right.svg';
import arrowRightLink from '@/assets/icons/arrow-right-link.svg';
import block from '@/assets/icons/block.svg';
import blockDisabled from '@/assets/icons/block-disabled.svg';
import calendar from '@/assets/icons/calendar.svg';
import calendarLink from '@/assets/icons/calendar-link.svg';
import check from '@/assets/icons/check.svg';
import clock from '@/assets/icons/clock.svg';
import clockLink from '@/assets/icons/clock-link.svg';
import copy from '@/assets/icons/copy.svg';
import download from '@/assets/icons/download.svg';
import edit from '@/assets/icons/edit.svg';
import editLink from '@/assets/icons/edit-link.svg';
import eye from '@/assets/icons/eye.svg';
import eyeLink from '@/assets/icons/eye-link.svg';
import lock from '@/assets/icons/lock.svg';
import plus from '@/assets/icons/plus.svg';
import qrCode from '@/assets/icons/qr-code.svg';
import refresh from '@/assets/icons/refresh.svg';
import refreshLink from '@/assets/icons/refresh-link.svg';
import removePerson from '@/assets/icons/remove-person.svg';
import share from '@/assets/icons/share.svg';
import upload from '@/assets/icons/upload.svg';

// the leading icons of the design's Button/With icon. "-link" ones are teal for text links
const ICONS = {
  'arrow-left': arrowLeft,
  'arrow-left-link': arrowLeftLink,
  'arrow-right': arrowRight,
  'arrow-right-link': arrowRightLink,
  block,
  'block-disabled': blockDisabled,
  calendar,
  'calendar-link': calendarLink,
  check,
  clock,
  'clock-link': clockLink,
  copy,
  download,
  edit,
  'edit-link': editLink,
  eye,
  'eye-link': eyeLink,
  lock,
  plus,
  'qr-code': qrCode,
  refresh,
  'refresh-link': refreshLink,
  'remove-person': removePerson,
  share,
  upload,
} as const;

export type ButtonIconName = keyof typeof ICONS;

export function ButtonIcon({ name }: { name: ButtonIconName }) {
  return <img src={ICONS[name]} alt="" aria-hidden="true" width={20} height={20} className="h-5 w-5 shrink-0" />;
}
