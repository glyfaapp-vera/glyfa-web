import { removeStaffCopy } from '@/data/removeStaffCopy';
import type { TeamPerson, WeeklyHours } from '@/services/availabilityTypes';
import { WEEKDAYS } from '@/services/businessTypes';
import type { Removal, RemovalDecisions, RemovalOutcome } from '@/services/removeStaffTypes';
import type { BookingToSort } from '@/services/teamHoursTypes';
import { dateKey } from '@/lib/availability';
import { formatDay, formatDays, formatShortTime } from '../calendar/calendarRules';

/** "Fri 20 Nov, 10am" */
export const visitWhen = ({ startsAt }: { startsAt: string }) => removeStaffCopy.sort.when(formatDay(dateKey(new Date(startsAt))), formatShortTime(startsAt));

/** "Tue to Sat", "Mon, Wed to Fri" */
export const workingDaysText = (weekly: WeeklyHours) => formatDays(WEEKDAYS.filter((day) => weekly[day].open)).replaceAll('–', ' to ');

/** staff who could take at least one, for "give all I can to". the owner isn't offered, like the design */
export function quickTakers(bookings: readonly BookingToSort[]): TeamPerson[] {
  const found = new Map<string, TeamPerson>();
  for (const { takers } of bookings) for (const person of takers) if (person.role === 'staff') found.set(person.id, person);
  return [...found.values()];
}

/** everything that person can take goes to them, the rest keeps its decision */
export function giveAllTo(memberId: string, bookings: readonly BookingToSort[], decisions: RemovalDecisions): RemovalDecisions {
  const theirs = bookings.filter(({ takers }) => takers.some((person) => person.id === memberId));
  return { ...decisions, ...Object.fromEntries(theirs.map(({ booking }) => [booking.id, { kind: 'give' as const, memberId }])) };
}

/** "Tola → Joy, Funke → Ngozi, Ada asked to rebook" */
export function outcomesLine(outcomes: readonly RemovalOutcome[]): string {
  const copy = removeStaffCopy.removing;
  const line = ({ kind, customerFirstName, takenBy }: RemovalOutcome) => (kind === 'give' && takenBy ? copy.gave(customerFirstName, takenBy.name) : kind === 'cancel' ? copy.cancelled(customerFirstName) : copy.asked(customerFirstName));
  const order = ['give', 'rebook', 'cancel'];
  return [...outcomes].sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind)).map(line).join(', ');
}

const unique = (items: readonly string[]) => [...new Set(items)];

/** the lines of "Blessing removed" that depend on what was decided */
export function outcomeSummary({ outcomes }: Pick<Removal, 'outcomes'>): { moved: string | null; asked: string | null; cancelled: string | null } {
  const copy = removeStaffCopy.removed;
  const of = (kind: RemovalOutcome['kind']) => outcomes.filter((item) => item.kind === kind);
  const [given, asked, cancelled] = [of('give'), of('rebook'), of('cancel')];
  return {
    moved: given.length ? copy.moved(given.length, unique(given.map((item) => item.takenBy!.name))) : null,
    asked: asked.length ? copy.asked(unique(asked.map((item) => item.customerFirstName))) : null,
    cancelled: cancelled.length ? copy.cancelled(cancelled.map((item) => item.customerFirstName)) : null,
  };
}
