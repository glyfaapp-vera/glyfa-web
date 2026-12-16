// TODO(backend): proposed paths, see README. all anonymous, the customer has no account

import { apiRequest } from '../http';
import type { BookingPage, HoldResult, PayResult, PublicBookingApi } from '../publicBookingTypes';
import { call } from './authReal';

const base = (slug: string) => `/public/booking/${encodeURIComponent(slug)}`;

export const realPublicBookingApi: PublicBookingApi = {
  getBookingPage: (slug, serviceId, staffId) =>
    call(() => apiRequest<BookingPage>(`${base(slug)}/services/${encodeURIComponent(serviceId)}/staff/${encodeURIComponent(staffId)}`, { anonymous: true })),

  getOpenDays: (slug, serviceId, staffId, from, to) =>
    call(() => apiRequest<string[]>(`${base(slug)}/open-days?${new URLSearchParams({ serviceId, staffId, from, to })}`, { anonymous: true })),

  getTimes: (slug, serviceId, staffId, date) =>
    call(() => apiRequest<string[]>(`${base(slug)}/times?${new URLSearchParams({ serviceId, staffId, date })}`, { anonymous: true })),

  holdSlot: (slug, request) => call(() => apiRequest<HoldResult>(`${base(slug)}/holds`, { method: 'POST', body: request, anonymous: true })),

  releaseHold: (slug, holdId) =>
    call(() => apiRequest<void>(`${base(slug)}/holds/${encodeURIComponent(holdId)}`, { method: 'DELETE', anonymous: true })),

  // requestId doubles as the idempotency key, so a repeat comes back as already-paid
  payDeposit: (slug, holdId, requestId) =>
    call(() =>
      apiRequest<PayResult>(`${base(slug)}/holds/${encodeURIComponent(holdId)}/pay`, { method: 'POST', body: { requestId }, anonymous: true }),
    ),

  bookWithoutDeposit: (slug, holdId, requestId) =>
    call(() =>
      apiRequest<PayResult>(`${base(slug)}/holds/${encodeURIComponent(holdId)}/confirm`, { method: 'POST', body: { requestId }, anonymous: true }),
    ),
};
