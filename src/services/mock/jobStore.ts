// jobs on visits (M-20, M-05, C-12), kept in localStorage like the visit marks, so a job finished
// in the owner's tab shows on the customer's confirm page in another. keyed by the visit and its date

import type { Job, StockUse } from '../jobTypes';

const KEY = 'glyfa.mock.jobs';
const HOURS_48 = 48 * 3_600_000;

interface Visit {
  id: string;
  startsAt: string;
}

const keyOf = ({ id, startsAt }: Visit) => `${id}|${startsAt}`;

function readAll(): Record<string, Job> {
  try {
    return (JSON.parse(window.localStorage.getItem(KEY) ?? 'null') as Record<string, Job> | null) ?? {};
  } catch {
    return {};
  }
}

function writeAll(jobs: Record<string, Job>) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(jobs));
  } catch {
    // it just won't survive a reload
  }
}

/** no answer 48 hours after it was sent: it counts as confirmed */
export function settle(job: Job, now: number = Date.now()): Job {
  if (job.sentAt && !job.confirmedAt && !job.issue && now - Date.parse(job.sentAt) >= HOURS_48) {
    return { ...job, confirmedAt: new Date(Date.parse(job.sentAt) + HOURS_48).toISOString(), confirmedBy: 'timeout' };
  }
  return job;
}

export function jobOf(visit: Visit): Job | null {
  const job = readAll()[keyOf(visit)];
  return job ? settle(job) : null;
}

export function saveJob(visit: Visit, job: Job | null) {
  const { [keyOf(visit)]: _before, ...rest } = readAll();
  writeAll(job ? { ...rest, [keyOf(visit)]: job } : rest);
}

/** what each sample service takes from stock until M-12 sets it per service */
const STOCK: Record<string, Omit<StockUse, 'id'>[]> = {
  Braids: [
    { name: 'Braiding hair', amount: 2, unit: 'pack', units: 'packs', step: 1 },
    { name: 'Edge control', amount: 0.25, unit: 'tub', units: 'tubs', step: 0.25 },
  ],
  'Wig install': [
    { name: 'Wig glue', amount: 0.5, unit: 'bottle', units: 'bottles', step: 0.25 },
    { name: 'Wig cap', amount: 1, unit: 'cap', units: 'caps', step: 1 },
  ],
  'Relaxer and trim': [{ name: 'Relaxer', amount: 0.5, unit: 'tub', units: 'tubs', step: 0.25 }],
};

export const stockFor = (service: string): StockUse[] => (STOCK[service] ?? []).map((item, index) => ({ ...item, id: `st${index + 1}` }));
