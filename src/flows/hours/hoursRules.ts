import { teamHoursCopy } from '@/data/teamHoursCopy';
import { addDays, parseDateKey } from '@/lib/availability';
import type { WeeklyHours } from '@/services/availabilityTypes';
import { WEEKDAYS, type Weekday } from '@/services/businessTypes';
import type { HoursChange, HoursSaved, PersonHours, SortedBooking, TimeOff } from '@/services/teamHoursTypes';
import { formatDays, formatDaySpan, formatRange, summarizeWeekly, WEEKDAY_LONG } from '../calendar/calendarRules';

/** "09:00" -> "9", "09:30" -> "9:30" */
const compactClock = (time: string) => time.replace(/^0/, '').replace(/:00$/, '');
/** "9–18", for the table cells */
export const compactRange = (start: string, end: string) => `${compactClock(start)}–${compactClock(end)}`;

const openDays = (weekly: WeeklyHours) => WEEKDAYS.filter((day) => weekly[day].open);

/** "Tue–Sat" */
export const workingDays = (weekly: WeeklyHours) => formatDays(openDays(weekly)) || teamHoursCopy.person.closed;

/** "Tuesday to Friday", "Tuesday, Thursday and Friday". null when they don't work at all */
export function workingDaysLong(weekly: WeeklyHours): string | null {
  const days = openDays(weekly);
  if (days.length === 0) return null;
  const first = WEEKDAYS.indexOf(days[0]!);
  const inARow = days.every((day, index) => WEEKDAYS.indexOf(day) === first + index);
  if (inARow && days.length > 2) return `${WEEKDAY_LONG[days[0]!]} to ${WEEKDAY_LONG[days[days.length - 1]!]}`;
  return joinWords(days.map((day) => WEEKDAY_LONG[day]));
}

export function joinWords(words: readonly string[]): string {
  return words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`;
}

/** "Chioma now works Tuesday to Friday, 10:00–19:00." */
export function worksLine(name: string, weekly: WeeklyHours): string {
  const copy = teamHoursCopy.saved;
  const days = workingDaysLong(weekly);
  if (!days) return copy.noDays(name);
  const ranges = new Set(openDays(weekly).map((day) => `${weekly[day].start}|${weekly[day].end}`));
  if (ranges.size > 1) return copy.worksMixed(name, summarizeWeekly(weekly));
  const [start = '', end = ''] = [...ranges][0]!.split('|');
  return copy.works(name, days, formatRange(start, end).replaceAll(' ', ''));
}

const dayNumber = new Intl.DateTimeFormat('en-GB', { day: 'numeric' });
const dayMonth = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' });
const weekdayNumber = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric' });

/** "24–28 Nov", "30 Nov–2 Dec" */
export function shortSpan(from: string, to: string): string {
  const a = parseDateKey(from);
  const b = parseDateKey(to);
  return `${(a.getMonth() === b.getMonth() ? dayNumber : dayMonth).format(a)}–${dayMonth.format(b)}`;
}

/** "Fri 20", for the tags */
export const shortDay = (key: string) => weekdayNumber.format(parseDateKey(key)).replace(',', '');

/** more than one day in a row is leave, a single day (or part of one) is time off */
export const isLeave = (item: TimeOff) => item.from !== item.to;

const SOON_DAYS = 30;

/** what the team list shows beside someone: the next time off that's agreed and not far away */
export function nextTimeOff(person: PersonHours, today: string): TimeOff | null {
  const limit = addDays(today, SOON_DAYS);
  return person.timeOff.find((item) => item.status === 'blocked' && item.to >= today && item.from <= limit) ?? null;
}

export interface WeekChange {
  closed: Weekday[];
  opened: Weekday[];
  /** still open, at other times */
  moved: Weekday[];
}

export function weekChange(before: WeeklyHours, after: WeeklyHours): WeekChange {
  const both = (day: Weekday) => before[day].open && after[day].open;
  return {
    closed: WEEKDAYS.filter((day) => before[day].open && !after[day].open),
    opened: WEEKDAYS.filter((day) => !before[day].open && after[day].open),
    moved: WEEKDAYS.filter((day) => both(day) && (before[day].start !== after[day].start || before[day].end !== after[day].end)),
  };
}

/** the line beside Save on desktop. null when nothing changed */
export function describeChange(name: string, before: HoursChange, after: HoursChange): { title: string; note: string } | null {
  const copy = teamHoursCopy.change;
  const { closed, opened, moved } = weekChange(before.weekly, after.weekly);
  const breaksChanged = JSON.stringify(before.breaks) !== JSON.stringify(after.breaks);
  const days = closed.length + opened.length + moved.length;
  if (days === 0 && !breaksChanged) {
    if (before.canBlockOwnTime === after.canBlockOwnTime) return null;
    return { title: copy.permission, note: copy.permissionNote(name, after.canBlockOwnTime) };
  }
  if (days === 1 && !breaksChanged) {
    const day = WEEKDAY_LONG[(closed[0] ?? opened[0] ?? moved[0])!];
    if (closed.length) return { title: copy.off(day), note: copy.offNote(name, day) };
    if (opened.length) return { title: copy.on(day), note: copy.onNote(name, day) };
    return { title: copy.times(day), note: copy.manyNote(name) };
  }
  return { title: copy.many, note: copy.manyNote(name) };
}

/** the day to blame for the clashes, when one closed day is the whole change */
export function clashDay(before: WeeklyHours, after: WeeklyHours): string | null {
  const { closed, opened, moved } = weekChange(before, after);
  return closed.length === 1 && opened.length + moved.length === 0 ? WEEKDAY_LONG[closed[0]!] : null;
}

/** "2 bookings moved" / "Tola now has Joy and Funke has you. Both got a WhatsApp message." */
export function sortedSummary(sorted: readonly SortedBooking[]): { title: string; body: string } | null {
  if (sorted.length === 0) return null;
  const copy = teamHoursCopy.saved;
  const given = sorted.filter((item) => item.takenBy);
  const asked = sorted.filter((item) => !item.takenBy);
  const taker = (item: SortedBooking) => (item.takenBy!.role === 'owner' ? copy.you : item.takenBy!.name);
  const lines = [
    ...given.map((item, index) => (index === 0 ? copy.has : copy.alsoHas)(item.customerFirstName, taker(item))),
    ...asked.map((item) => copy.willRebook(item.customerFirstName)),
  ];
  const title = asked.length === 0 ? copy.moved(given.length) : given.length === 0 ? copy.asked(asked.length) : copy.sorted(sorted.length);
  const customers = new Set(sorted.map((item) => item.customerFirstName)).size;
  return { title, body: `${joinWords(lines)}. ${copy.messages(customers)}` };
}

/** bookings the new hours left out, when nobody could be asked to take them */
export function keptSummary({ person, keptOutside }: Pick<HoursSaved, 'person' | 'keptOutside'>): { title: string; body: string } | null {
  if (keptOutside === 0) return null;
  const copy = teamHoursCopy.saved;
  return { title: copy.keptTitle(keptOutside), body: person.role === 'owner' ? copy.keptOwn(keptOutside) : copy.kept(person.name, keptOutside) };
}

/** "all day" or "10:00 – 12:00" */
export const timeOffWhen = (item: Pick<TimeOff, 'start' | 'end'>) => (item.start && item.end ? formatRange(item.start, item.end) : teamHoursCopy.mine.allDay);

/** "Fri 20 Nov", "Tue 24 to Sat 28 Nov" */
export const timeOffDay = (item: Pick<TimeOff, 'from' | 'to'>) => formatDaySpan(item.from, item.to);
