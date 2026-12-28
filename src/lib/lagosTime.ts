// the customer booking pages show times in the business's time ("Times shown in Lagos time"),
// whatever the phone is set to. every business is in Nigeria for now

export const BUSINESS_TIME_ZONE = 'Africa/Lagos';

const partsOf = (date: Date, options: Intl.DateTimeFormatOptions) =>
  Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: BUSINESS_TIME_ZONE, ...options }).formatToParts(date).map((part) => [part.type, part.value]));

/** "2026-12-22" for that moment in Lagos */
export function lagosDateKey(value: string | Date): string {
  const date = typeof value === 'string' ? new Date(value) : value;
  const { year, month, day } = partsOf(date, { year: 'numeric', month: '2-digit', day: '2-digit' });
  return `${year}-${month}-${day}`;
}

/** minutes since midnight in Lagos */
export function lagosMinutes(iso: string): number {
  const { hour, minute } = partsOf(new Date(iso), { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  return Number(hour) * 60 + Number(minute);
}

/** "10:30 am" */
export function formatLagosTime(iso: string): string {
  const total = lagosMinutes(iso);
  return formatClockMinutes(total);
}

/** 630 -> "10:30 am" */
export function formatClockMinutes(total: number): string {
  const hours = Math.floor(total / 60) % 24;
  const hour12 = hours % 12 === 0 ? 12 : hours % 12;
  return `${hour12}:${String(total % 60).padStart(2, '0')} ${hours < 12 ? 'am' : 'pm'}`;
}

/** "09:00" -> "9am", "18:30" -> "6:30pm", for opening hours in a line of text */
export function formatHourShort(hhmm: string): string {
  const [h = 0, m = 0] = hhmm.split(':').map(Number);
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}${m ? `:${String(m).padStart(2, '0')}` : ''}${h < 12 ? 'am' : 'pm'}`;
}

// date keys are plain calendar dates: read them at noon UTC so no time zone moves the day
const noon = (key: string) => new Date(`${key}T12:00:00Z`);
const keyFormat = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', ...options });
const weekdayShort = keyFormat({ weekday: 'short' });
const monthShort = keyFormat({ month: 'short' });
const monthYear = keyFormat({ month: 'long', year: 'numeric' });

/** "Tue" */
export const weekdayOf = (key: string) => weekdayShort.format(noon(key));
/** 22 */
export const dayOfMonth = (key: string) => noon(key).getUTCDate();
/** "December 2026" */
export const monthOf = (key: string) => monthYear.format(noon(key));
/** "Tue 22 Dec" */
export const formatDayKey = (key: string) => `${weekdayOf(key)} ${dayOfMonth(key)} ${monthShort.format(noon(key))}`;
/** "Wed 23" */
export const formatDayShortKey = (key: string) => `${weekdayOf(key)} ${dayOfMonth(key)}`;

export function addDaysToKey(key: string, days: number): string {
  const date = noon(key);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/** "Tue 22 Dec, 10:30 am" */
export const formatLagosDayTime = (iso: string) => `${formatDayKey(lagosDateKey(iso))}, ${formatLagosTime(iso)}`;

/** "today, 3:00 pm", "tomorrow, 10:30 am", "Thu, 9:00 am" within the week, else "Thu 24 Dec, 9:00 am" */
export function formatSoon(iso: string, now: Date = new Date()): string {
  const key = lagosDateKey(iso);
  const today = lagosDateKey(now);
  const time = formatLagosTime(iso);
  if (key === today) return `today, ${time}`;
  if (key === addDaysToKey(today, 1)) return `tomorrow, ${time}`;
  if (key < addDaysToKey(today, 7)) return `${weekdayOf(key)}, ${time}`;
  return `${formatDayKey(key)}, ${time}`;
}

/** "2026-12-22" + "10:30" in Lagos -> its ISO time. Lagos is UTC+1 all year, no summer time */
export function lagosIso(key: string, hhmm: string): string {
  const [year, month, day] = key.split('-').map(Number);
  const [hours = 0, minutes = 0] = hhmm.split(':').map(Number);
  return new Date(Date.UTC(year!, month! - 1, day!, hours - 1, minutes)).toISOString();
}

/** a UTC time of day from the backend ("1970-01-01T08:00:00.000Z") as Lagos wall time, "09:00" */
export function lagosClockFromUtc(value: string | null | undefined): string | null {
  if (!value) return null;
  const stored = new Date(value);
  if (Number.isNaN(stored.getTime())) return null;
  const total = (stored.getUTCHours() * 60 + stored.getUTCMinutes() + 60) % (24 * 60);
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}
