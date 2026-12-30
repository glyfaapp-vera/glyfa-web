// the customer's own sign-in on this device (C-14, X-05): a phone-wide one from Booked here before?
// (past bookings, booking again), and one per business from booking there (contact choices). access
// keys last 15 minutes and are renewed with the refresh key (30 days). kept apart from the owner's

import type { ConfirmedBooking } from '../customerBookingTypes';
import { HttpError, apiRequest, type RequestOptions } from '../http';

const KEY = 'glyfa.customerSession';
const REFRESH = '/customer-booking/customer-session/refresh';

interface Keys {
  accessToken: string;
  refreshToken: string;
  /** ms epoch */
  expiresAt: number;
}

/** what the visit pages need about a booking made here, while the backend has no route to read it */
export interface VisitRecord {
  slug: string;
  bookingId: string;
  customerName: string;
  serviceName: string;
  memberName: string | null;
  startsAt: string;
  endsAt: string;
  price: number;
  code: string;
}

interface Stored {
  phone: (Keys & { phoneNumber: string }) | null;
  business: Record<string, Keys>;
  visits: Record<string, VisitRecord>;
}

export type Scope = { kind: 'phone' } | { kind: 'business'; slug: string };

function read(): Stored {
  try {
    const saved = JSON.parse(window.localStorage.getItem(KEY) ?? 'null') as Partial<Stored> | null;
    return { phone: saved?.phone ?? null, business: saved?.business ?? {}, visits: saved?.visits ?? {} };
  } catch {
    return { phone: null, business: {}, visits: {} };
  }
}
const write = (next: Stored) => window.localStorage.setItem(KEY, JSON.stringify(next));

/** the session block the backend sends back after a code or a booking */
export interface ApiCustomerSession {
  accessToken?: string;
  refreshToken?: string;
  expiresIn?: number;
  scope?: 'phone' | 'business' | string;
}

const toKeys = (session: ApiCustomerSession): Keys | null =>
  session.accessToken && session.refreshToken ? { accessToken: session.accessToken, refreshToken: session.refreshToken, expiresAt: Date.now() + (session.expiresIn ?? 900) * 1000 } : null;

export function savePhoneSession(phoneNumber: string, session: ApiCustomerSession) {
  const keys = toKeys(session);
  if (keys) write({ ...read(), phone: { ...keys, phoneNumber } });
}

export function saveBusinessSession(slug: string, session: ApiCustomerSession | null | undefined) {
  const keys = session ? toKeys(session) : null;
  if (!keys) return;
  const stored = read();
  write({ ...stored, business: { ...stored.business, [slug]: keys } });
}

export const hasSession = (scope: Scope) => Boolean(scope.kind === 'phone' ? read().phone : read().business[scope.slug]);

export function rememberVisit(token: string, record: VisitRecord) {
  const stored = read();
  write({ ...stored, visits: { ...stored.visits, [token]: record } });
}

export const visitRecord = (token: string): VisitRecord | null => read().visits[token] ?? null;

function keysFor(scope: Scope): Keys | null {
  const stored = read();
  return scope.kind === 'phone' ? stored.phone : (stored.business[scope.slug] ?? null);
}

function saveKeys(scope: Scope, keys: Keys) {
  const stored = read();
  if (scope.kind === 'phone') write({ ...stored, phone: stored.phone ? { ...stored.phone, ...keys } : null });
  else write({ ...stored, business: { ...stored.business, [scope.slug]: keys } });
}

async function renew(scope: Scope, keys: Keys): Promise<Keys | null> {
  try {
    const next = toKeys(await apiRequest<ApiCustomerSession>(REFRESH, { method: 'POST', body: { refreshToken: keys.refreshToken }, anonymous: true }));
    if (next) saveKeys(scope, next);
    return next;
  } catch {
    return null;
  }
}

/** a call made as the customer. 'unauthorized' when there's no sign-in, or it ran out for good */
export async function customerRequest<T>(scope: Scope, path: string, options: RequestOptions = {}): Promise<T> {
  let keys = keysFor(scope);
  if (!keys) throw new HttpError(401, 'Sign in with your number again');
  if (keys.expiresAt - 30_000 < Date.now()) keys = (await renew(scope, keys)) ?? keys;
  const send = (access: string) => apiRequest<T>(path, { ...options, anonymous: true, headers: { ...options.headers, Authorization: `Bearer ${access}` } });
  try {
    return await send(keys.accessToken);
  } catch (error) {
    if (!(error instanceof HttpError) || error.status !== 401) throw error;
    const renewed = await renew(scope, keys);
    if (!renewed) throw error;
    return send(renewed.accessToken);
  }
}

/** a booking that went through: its sign-in for the business, and what its pages need */
export function rememberBooking(slug: string, answer: unknown, booking: ConfirmedBooking, customerName: string): ConfirmedBooking {
  const source = (answer ?? {}) as { customerSession?: ApiCustomerSession | null; booking?: { id?: string } | null };
  const id = source.booking?.id;
  if (!source.customerSession || !id) return booking;
  saveBusinessSession(slug, source.customerSession);
  rememberVisit(id, { slug, bookingId: id, customerName, serviceName: booking.serviceName, memberName: booking.memberName || null, startsAt: booking.startsAt, endsAt: booking.endsAt, price: booking.price, code: booking.code });
  return { ...booking, visitToken: booking.visitToken ?? id };
}
