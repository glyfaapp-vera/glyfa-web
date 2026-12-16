// what was marked on visits, and the team activity it left. kept in localStorage, so a mark made as
// staff is there after switching to the owner. marks carry the visit's date: tomorrow's demo starts clean

import type { ActivityEntry } from '../activityTypes';
import type { VisitMarks } from '../homeTypes';

const MARKS_KEY = 'glyfa.mock.visitMarks';
const ACTIVITY_KEY = 'glyfa.mock.teamActivity';
const KEEP = 60;

function read<T>(key: string, fallback: T): T {
  try {
    return (JSON.parse(window.localStorage.getItem(key) ?? 'null') as T | null) ?? fallback;
  } catch {
    return fallback;
  }
}

function write(key: string, value: unknown) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // it just won't survive a reload
  }
}

interface Visit {
  id: string;
  startsAt: string;
}

const keyOf = ({ id, startsAt }: Visit) => `${id}|${startsAt}`;

export const marksOf = (visit: Visit): VisitMarks | undefined => read<Record<string, VisitMarks>>(MARKS_KEY, {})[keyOf(visit)];

export function setMarks(visit: Visit, marks: VisitMarks | null) {
  const { [keyOf(visit)]: _before, ...rest } = read<Record<string, VisitMarks>>(MARKS_KEY, {});
  write(MARKS_KEY, marks ? { ...rest, [keyOf(visit)]: marks } : rest);
}

export const withMarks = <T extends Visit>(visit: T): T & { marks?: VisitMarks } => {
  const marks = marksOf(visit);
  return marks ? { ...visit, marks } : visit;
};

export const readTeamActivity = () => read<ActivityEntry[]>(ACTIVITY_KEY, []);

export function logTeamActivity(entry: Omit<ActivityEntry, 'id' | 'at'>) {
  const list = readTeamActivity();
  const now = Date.now();
  const last = list[0];
  // a retry or a double render isn't a second attempt
  if (last && last.kind === 'refused' && last.summary === entry.summary && now - Date.parse(last.at) < 5000) return;
  write(ACTIVITY_KEY, [{ ...entry, id: `t${now}-${list.length}`, at: new Date(now).toISOString() }, ...list].slice(0, KEEP));
}
