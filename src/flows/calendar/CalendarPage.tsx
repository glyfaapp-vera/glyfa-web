import { useIsDesktop } from '@/lib/useMediaQuery';
import { DesktopCalendar } from './desktop/DesktopCalendar';
import { MobileCalendar } from './mobile/MobileCalendar';

// M-14: the phone and desktop layouts share useCalendar
export function CalendarPage() {
  return useIsDesktop() ? <DesktopCalendar /> : <MobileCalendar />;
}
