// M-18 and M-19 on the backend. a visit opens from the calendar's own reading of it
// (GET /business/calendar), with the customer's visits and usual gap from the customer list and the
// service's price now
//
// TODO(backend): no single-booking route, and moving, cancelling, marking whether someone came, the
// job and offering a next visit aren't in the API yet. support.manage leaves their buttons out
// and the calls say so if reached

import { AuthApiError } from '../authTypes';
import { isLive } from '../backendLive';
import { HttpError, apiRequest } from '../http';
import type { OwnerVisit, VisitApi, VisitCustomer } from '../visitTypes';
import { call } from './authReal';
import { findEvent, type ApiCalendarEvent } from './calendarEvents';

const notYet = (what: string) => () => Promise.reject(new AuthApiError('server', `${what} is not available yet`));

interface ApiCustomer {
  id: string;
  name: string;
  phoneNumber: string;
  visitCount?: number | null;
  summary?: { visitCount?: number | null; averageGapDays?: number | null } | null;
}

const digits = (phone: string) => phone.replace(/\D/g, '');

/** the saved customer with this number, if there is one. extras only: a failure leaves them out */
async function customerFor(name: string, phone: string | null): Promise<VisitCustomer> {
  const unknown: VisitCustomer = { id: null, name, phone, visits: null, missed: null, usualGapDays: null };
  if (!phone) return unknown;
  try {
    const { customers } = await apiRequest<{ customers: ApiCustomer[] }>(`/business/customers?${new URLSearchParams({ page: '1', limit: '10', search: phone })}`);
    const match = customers.find((customer) => digits(customer.phoneNumber) === digits(phone));
    if (!match) return unknown;
    const one = await apiRequest<ApiCustomer>(`/business/customers/${encodeURIComponent(match.id)}`);
    return {
      ...unknown,
      id: one.id,
      name: name || one.name,
      visits: one.summary?.visitCount ?? one.visitCount ?? null,
      usualGapDays: one.summary?.averageGapDays ?? null,
    };
  } catch {
    return unknown;
  }
}

/** the service's price now. null when it's gone or can't be read */
async function priceOf(serviceId: string | undefined): Promise<number | null> {
  if (!serviceId) return null;
  try {
    const service = await apiRequest<{ price: number; archivedAt?: string | null }>(`/business/services/${encodeURIComponent(serviceId)}`);
    return service.archivedAt ? null : service.price;
  } catch {
    return null;
  }
}

export async function toOwnerVisit(event: ApiCalendarEvent & { bookingId: string; startsAt: string; endsAt: string }): Promise<OwnerVisit> {
  const phone = event.customerPhoneNumber ?? null;
  const [customer, price] = await Promise.all([customerFor(event.customerName?.trim() ?? '', phone), priceOf(event.serviceId)]);
  const done = event.status === 'completed';
  return {
    id: event.bookingId,
    startsAt: event.startsAt,
    endsAt: event.endsAt,
    service: event.serviceName ?? '',
    price,
    minutes: Math.round((Date.parse(event.endsAt) - Date.parse(event.startsAt)) / 60_000),
    staffId: event.memberId,
    staffName: event.memberName,
    customer,
    bookedVia: null,
    // only scheduled and completed bookings come back
    status: 'confirmed',
    marks: done ? { arrivedAt: null, doneAt: event.endsAt, noShowAt: null } : null,
    move: null,
    waiting: null,
    cancelled: null,
    job: null,
  };
}

export const realVisitApi: VisitApi = {
  // what was sent about a visit is still on the mock while booking messages are
  support: { manage: false, messages: isLive('messages') },

  getVisit: (id) =>
    call(async () => {
      const event = await findEvent(id);
      if (!event?.bookingId || !event.startsAt || !event.endsAt) throw new HttpError(404, 'Visit not found');
      return toOwnerVisit({ ...event, bookingId: event.bookingId, startsAt: event.startsAt, endsAt: event.endsAt });
    }),
  freeTimes: notYet('Free times'),
  proposeMove: notYet('Moving a visit'),
  remindMove: notYet('Reminding the customer'),
  withdrawMove: notYet('Taking back a new time'),
  cancelVisit: notYet('Cancelling a visit'),
  markCame: notYet('Marking a visit'),
  markNoShow: notYet('Marking a visit'),
  offerNext: notYet('Booking a next visit'),
  remindWaiting: notYet('Reminding the customer'),
  freeWaiting: notYet('Freeing a time'),
};
