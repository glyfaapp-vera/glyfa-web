// jobs on the calendar's mock bookings. the owner can run any job; staff (Chioma in the mock) only their own

import { AuthApiError } from '../authTypes';
import type { CalendarBooking } from '../availabilityTypes';
import type { Job, JobApi } from '../jobTypes';
import { MOCK_CALENDAR_BOOKINGS, MOCK_PEOPLE } from './availabilityMock';
import { mockBusinessControls } from './businessMock';
import { jobOf, saveJob, stockFor } from './jobStore';
import { mockTakeStock } from './stockMock';
import { mockServiceCatalog } from './serviceMock';
import { marksOf } from './visitStore';

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));
/** a job can start this long before its time */
export const EARLY_START_MS = 15 * 60_000;

/** the sample staff member the mock signs in as */
const STAFF_NAME = 'Chioma';

function find(id: string): CalendarBooking {
  const found = MOCK_CALENDAR_BOOKINGS.find((item) => item.id === id);
  if (!found) throw new AuthApiError('not-found', 'Visit not found');
  if (mockBusinessControls.getRole() === 'staff' && found.staffId !== MOCK_PEOPLE.find((person) => person.name === STAFF_NAME)?.id) {
    throw new AuthApiError('forbidden', 'Staff can only run their own jobs');
  }
  return found;
}

/** the price the owner charges for it now, by name, as the calendar only knows the name */
export const mockPriceOf = (service: string): number | null => mockServiceCatalog().find((item) => item.name === service)?.price ?? null;

function current(booking: CalendarBooking): Job {
  const job = jobOf(booking);
  if (!job) throw new AuthApiError('conflict', 'The job hasn’t started');
  return job;
}

function open(booking: CalendarBooking): Job {
  const job = current(booking);
  if (job.finishedAt) throw new AuthApiError('conflict', 'The job is already finished');
  return job;
}

function save(booking: CalendarBooking, job: Job): Job {
  saveJob(booking, job);
  return structuredClone(job);
}

export const mockJobApi: JobApi = {
  async startJob(visitId) {
    await wait(450);
    const booking = find(visitId);
    if (booking.status !== 'confirmed') throw new AuthApiError('conflict', 'Only a confirmed visit can start');
    if (marksOf(booking)?.noShowAt) throw new AuthApiError('conflict', 'This visit was marked as didn’t come');
    if (Date.now() < Date.parse(booking.startsAt) - EARLY_START_MS) throw new AuthApiError('conflict', 'It’s too early to start this job');
    const existing = jobOf(booking);
    if (existing) return structuredClone(existing);
    return save(booking, {
      startedAt: new Date().toISOString(),
      price: mockPriceOf(booking.service) ?? 0,
      extras: [],
      stock: stockFor(booking.service),
      finishedAt: null,
      paidBy: null,
      sentAt: null,
      remindedAt: null,
      confirmedAt: null,
      confirmedBy: null,
      issue: null,
    });
  },

  async setStock(visitId, stock) {
    await wait(350);
    const booking = find(visitId);
    return save(booking, { ...open(booking), stock: stock.filter((item) => item.amount > 0) });
  },

  async addExtra(visitId, extra) {
    await wait(350);
    const booking = find(visitId);
    const job = open(booking);
    if (!extra.name.trim()) throw new AuthApiError('server', 'Say what the extra is');
    if (!Number.isFinite(extra.price) || extra.price < 0) throw new AuthApiError('server', 'Enter a price');
    return save(booking, { ...job, extras: [...job.extras, { id: `x${Date.now()}`, name: extra.name.trim(), price: Math.round(extra.price) }] });
  },

  async removeExtra(visitId, extraId) {
    await wait(300);
    const booking = find(visitId);
    const job = open(booking);
    return save(booking, { ...job, extras: job.extras.filter((item) => item.id !== extraId) });
  },

  async finishJob(visitId, { paidBy, askToConfirm }) {
    await wait(600);
    const booking = find(visitId);
    const job = open(booking);
    const now = new Date().toISOString();
    // M-07: what the job used comes out of stock
    mockTakeStock(job.stock, { service: booking.service, customer: booking.customerFirstName, by: booking.staffName });
    return save(booking, { ...job, finishedAt: now, paidBy, sentAt: askToConfirm && booking.customerPhone ? now : null });
  },

  async askToConfirm(visitId) {
    await wait(400);
    const booking = find(visitId);
    const job = current(booking);
    if (!job.finishedAt) throw new AuthApiError('conflict', 'Finish the job first');
    if (job.sentAt) return structuredClone(job);
    if (!booking.customerPhone) throw new AuthApiError('server', 'There’s no phone number for this customer');
    return save(booking, { ...job, sentAt: new Date().toISOString() });
  },

  async remind(visitId) {
    await wait(400);
    const booking = find(visitId);
    const job = current(booking);
    if (!job.sentAt || job.confirmedAt) throw new AuthApiError('conflict', 'Nothing to remind about');
    if (job.remindedAt) throw new AuthApiError('too-many', 'They were already reminded once');
    return save(booking, { ...job, remindedAt: new Date().toISOString() });
  },
};
