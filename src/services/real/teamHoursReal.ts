// /business/calendar/members/{memberId} and /business/staff/{id}/permissions on staging Swagger
//
// TODO(backend): not in the API yet
//   bookings an hours change leaves outside: it saves without looking at them, and nothing can
//   hand them over or ask the customer to rebook. they're counted and shown after saving
//   time off for part of a day: only whole days
//   time off requests from staff: none come back
//   a staff member's own hours: the /me routes need their business id, and nothing gives staff that

import { dateKey, findClashes } from '@/lib/availability';
import { AuthApiError } from '../authTypes';
import { apiRequest } from '../http';
import type { HoursChange, PersonHours, TeamHoursApi } from '../teamHoursTypes';
import type { TeamPerson } from '../availabilityTypes';
import { call } from './authReal';
import { getCalendar, realAvailabilityApi, toApiWeek, toAvailability, type ApiCalendar } from './availabilityReal';
import { readStaffServices } from './serviceReal';
import { upcomingOf } from './upcomingBookings';

function toPersonHours(person: TeamPerson, calendar: ApiCalendar): PersonHours {
  const { weekly, breaks, daysOff } = toAvailability(calendar);
  const today = dateKey(new Date());
  return {
    ...person,
    weekly,
    breaks,
    timeOff: daysOff
      .filter((item) => item.to >= today)
      .sort((a, b) => a.from.localeCompare(b.from))
      .map((item) => ({ ...item, status: 'blocked' })),
    canBlockOwnTime: person.role === 'owner' || calendar.permissions.canSetDaysOff,
  };
}

const putWeek = (memberId: string, { weekly, breaks }: Pick<HoursChange, 'weekly' | 'breaks'>) =>
  apiRequest<unknown>(`/business/calendar/members/${encodeURIComponent(memberId)}/weekly-hours`, { method: 'PUT', body: toApiWeek(weekly, breaks) });

const putPermission = (memberId: string, canSetDaysOff: boolean) => apiRequest<unknown>(`/business/staff/${encodeURIComponent(memberId)}/permissions`, { method: 'PATCH', body: { canSetDaysOff } });

/** two calls that belong together: when the second fails the first is put back */
async function write(memberId: string, before: PersonHours, after: HoursChange) {
  await putWeek(memberId, after);
  if (before.role === 'owner' || before.canBlockOwnTime === after.canBlockOwnTime) return;
  try {
    await putPermission(memberId, after.canBlockOwnTime);
  } catch (error) {
    await putWeek(memberId, before);
    throw error;
  }
}

/** the same hours, whatever ids the backend gave the breaks. closed days keep no times worth comparing */
const fingerprint = ({ weekly, breaks, canBlockOwnTime }: HoursChange) => JSON.stringify([toApiWeek(weekly, [...breaks].sort((a, b) => `${a.start}${a.label}`.localeCompare(`${b.start}${b.label}`))), canBlockOwnTime]);

// for Undo, while the page is open
const undo = new Map<string, { before: PersonHours; after: PersonHours }>();
let nextUndo = 1;

const notYet = (what: string) => () => Promise.reject(new AuthApiError('server', `${what} is not available yet`));

const CHANGED = { 409: 'conflict' } as const;

export const realTeamHoursApi: TeamHoursApi = {
  canBlockHours: false,

  getTeamHours: () =>
    call(async () => {
      const people = await realAvailabilityApi.listPeople();
      return Promise.all(people.map(async (person) => toPersonHours(person, await getCalendar(person.id))));
    }),

  // nothing could be done with a decision, see above
  checkHours: async () => [],

  saveHours: (memberId, change) =>
    call(async () => {
      const [people, calendar, services] = await Promise.all([realAvailabilityApi.listPeople(), getCalendar(memberId), readStaffServices(memberId)]);
      const person = people.find((item) => item.id === memberId);
      if (!person) throw new AuthApiError('not-found', 'Team member not found');
      const before = toPersonHours(person, calendar);
      await write(memberId, before, change);
      const saved = await getCalendar(memberId);
      const after = toPersonHours(person, saved);
      const undoId = `u${nextUndo++}`;
      undo.set(undoId, { before, after });
      return {
        person: after,
        sorted: [],
        keptOutside: findClashes(toAvailability(calendar), toAvailability(saved), upcomingOf(services).map(({ booking }) => booking)).length,
        undoId,
      };
    }, CHANGED),

  undoHours: (undoId) =>
    call(async () => {
      const change = undo.get(undoId);
      if (!change) throw new AuthApiError('not-found', 'This can no longer be undone');
      const { before, after } = change;
      const now = toPersonHours(after, await getCalendar(after.id));
      // someone saved over it since, maybe on another phone
      if (fingerprint(now) !== fingerprint(after)) throw new AuthApiError('conflict', 'The hours changed since');
      await write(after.id, after, before);
      undo.delete(undoId);
    }, CHANGED),

  getRequests: async () => [],
  getMyHours: notYet('Your hours'),
  blockMyTime: notYet('Blocking your time'),
  requestTimeOff: notYet('Asking for time off'),
  acceptRequest: notYet('Time off requests'),
  declineRequest: notYet('Time off requests'),
};
