// the customer booking endpoints (/customer-booking, /business/public, /payments). all anonymous.
// the docs list requests only; responses were checked against staging on 2026-12-28 up to the
// payment page (attemptId, attemptToken, nextAction, priceKobo/depositKobo, payment.checkoutUrl).
// the booked response wasn't seen yet (every test service needs a deposit), so it's read loosely

import { HttpError, apiRequest } from '../http';
import { AuthApiError } from '../authTypes';
import type {
  BookableService,
  BookingAttempt,
  BookingBusiness,
  BookingDay,
  CodeChannel,
  ConfirmedBooking,
  CustomerBookingApi,
  DayStatus,
  DayTimes,
  DepositNeed,
  NextStep,
  OpenTime,
  PayChannel,
  PaymentStatus,
  Provider,
  VerifyResult,
} from '../customerBookingTypes';
import { call } from './authReal';
import { rememberBooking } from './customerSession';
import { photosOf, type PhotoSource } from './serviceReal';
import { lagosClockFromUtc } from '@/lib/lagosTime';

type Json = Record<string, unknown>;

const anonymous = { anonymous: true } as const;
const enc = encodeURIComponent;
const base = (slug: string) => `/customer-booking/${enc(slug)}`;
const asJson = (value: unknown): Json => (value && typeof value === 'object' ? (value as Json) : {});
const text = (value: unknown): string | null => (typeof value === 'string' && value ? value : null);
const num = (value: unknown): number | null => (typeof value === 'number' && Number.isFinite(value) ? value : null);
/** attempts send money in kobo */
const naira = (kobo: unknown): number | null => (num(kobo) === null ? null : Math.round(num(kobo)! / 100));
/** the first of several names a field might have */
const pick = (source: Json, ...keys: string[]) => keys.map((key) => source[key]).find((value) => value !== undefined && value !== null);
const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);
const WEEKDAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
const RESEND_FALLBACK_MS = 30_000;

// --- business and services

export interface ApiPublicBusiness {
  businessName: string;
  slug: string;
  logo: string | null;
  trade: { name: string } | null;
  alternateTrade: string | null;
  location: { state?: string | null; area?: string | null; city?: string | null } | null;
  verified?: boolean;
  openingHours: Record<string, { enabled: boolean; openingTime: string | null; closingTime: string | null }> | null;
}

interface ApiService {
  id: string;
  name: string;
  description: string | null;
  image: string | null;
  coverImage?: PhotoSource | null;
  images?: PhotoSource[] | null;
  includedItems?: string[] | null;
  price: number;
  durationInMinutes: number;
  depositRequirement: 'required' | 'optional' | 'none' | null;
  depositType: 'percentage' | 'fixed' | null;
  depositAmount: number | null;
}

interface ApiMember {
  id: string;
  name: string;
  role: string;
  profilePicture: string | null;
  nextFreeAt: string | null;
}

/** the business's weekday, wherever the customer is */
function lagosWeekday(now = new Date()) {
  const name = new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Lagos', weekday: 'long' }).format(now).toLowerCase();
  return WEEKDAYS.includes(name) ? name : 'monday';
}

export function toBusiness(api: ApiPublicBusiness, now = new Date()): BookingBusiness {
  const day = api.openingHours?.[lagosWeekday(now)];
  // the booking page shows Lagos time, whatever the customer's phone is set to
  const opens = lagosClockFromUtc(day?.openingTime);
  const closes = lagosClockFromUtc(day?.closingTime);
  const location = api.location;
  return {
    slug: api.slug,
    name: api.businessName,
    logoUrl: api.logo,
    trade: api.trade?.name ?? api.alternateTrade ?? null,
    area: [location?.area ?? location?.city, location?.state].filter(Boolean).join(', ') || null,
    verified: api.verified ?? false,
    today: day?.enabled && opens && closes ? { opens, closes } : null,
  };
}

export function toService(api: ApiService): BookableService {
  const need: DepositNeed = api.depositRequirement === 'required' || api.depositRequirement === 'optional' ? api.depositRequirement : 'none';
  const value = api.depositAmount ?? 0;
  // percentages are of the price, rounded to the naira
  const amount = need === 'none' ? 0 : api.depositType === 'percentage' ? Math.round((api.price * value) / 100) : value;
  return {
    id: api.id,
    name: api.name,
    // M-10.2b's included lines first, like the owner's preview, else the description
    description: api.includedItems?.length ? api.includedItems.join('\n') : api.description,
    imageUrl: photosOf(api)[0]?.url ?? null,
    price: api.price,
    minutes: api.durationInMinutes,
    deposit: { need: amount > 0 ? need : 'none', amount: amount > 0 ? amount : 0 },
  };
}

const toProvider = (api: ApiMember): Provider => ({
  id: api.id,
  name: api.name,
  role: api.role?.toLowerCase() === 'owner' ? 'owner' : 'staff',
  photoUrl: api.profilePicture,
  nextFreeAt: api.nextFreeAt,
});

const toStatus = (value: unknown): DayStatus => (value === 'full' || value === 'closed' ? value : 'available');

/** a slot may come as an ISO string or an object, with or without an available flag */
export function toOpenTime(value: unknown): OpenTime | null {
  if (typeof value === 'string') return { startsAt: value, available: true };
  const slot = asJson(value);
  const startsAt = text(pick(slot, 'startsAt', 'start', 'time'));
  if (!startsAt) return null;
  const available = pick(slot, 'available', 'isAvailable');
  return { startsAt, available: available === undefined ? true : Boolean(available) };
}

// --- attempts

export function toAttempt(raw: unknown, fallbackId?: string): BookingAttempt {
  const source = asJson(raw);
  const inner = asJson(pick(source, 'attempt', 'bookingAttempt')) ?? {};
  const field = (...keys: string[]) => pick(source, ...keys) ?? pick(inner, ...keys);
  const id = text(field('attemptId', 'id', '_id')) ?? fallbackId;
  const token = text(field('bookingToken', 'token', 'attemptToken', 'credential'));
  if (!id || !token) throw new AuthApiError('server', 'The booking could not be started');
  const resend = Date.parse(text(field('resendAvailableAt', 'otpResendAvailableAt')) ?? '');
  const channel = field('deliveryMode', 'channel') === 'sms' ? 'sms' : 'whatsapp';
  return {
    id,
    token,
    expiresAt: text(field('expiresAt', 'holdExpiresAt', 'reservationExpiresAt')) ?? new Date(Date.now() + 15 * 60_000).toISOString(),
    resendAt: Number.isNaN(resend) ? Date.now() + RESEND_FALLBACK_MS : resend,
    channel,
  };
}

export function toBooking(raw: unknown, fallback: Partial<ConfirmedBooking> = {}): ConfirmedBooking {
  const source = asJson(raw);
  const service = asJson(source.service ?? source.offering);
  const member = asJson(source.member ?? source.provider ?? source.staff);
  return {
    code: text(pick(source, 'bookingCode', 'code', 'reference')) ?? fallback.code ?? '',
    startsAt: text(pick(source, 'startsAt', 'startTime')) ?? fallback.startsAt ?? '',
    endsAt: text(pick(source, 'endsAt', 'endTime')) ?? fallback.endsAt ?? '',
    serviceName: text(pick(source, 'serviceName')) ?? text(service.name) ?? fallback.serviceName ?? '',
    memberId: text(pick(source, 'memberId')) ?? text(member.id) ?? fallback.memberId ?? null,
    memberName: text(pick(source, 'memberName', 'providerName')) ?? text(member.name) ?? fallback.memberName ?? '',
    price: naira(source.priceKobo) ?? num(pick(source, 'price', 'totalAmount')) ?? num(service.price) ?? fallback.price ?? 0,
    depositPaid: naira(pick(source, 'depositPaidKobo', 'amountPaidKobo')) ?? num(pick(source, 'depositPaid', 'amountPaid')) ?? fallback.depositPaid ?? 0,
    address: text(pick(source, 'address', 'businessAddress')) ?? fallback.address ?? null,
    // not in the docs yet: the manage link's key, if a confirm response starts carrying one
    visitToken: text(pick(source, 'manageToken', 'visitToken', 'customerToken')) ?? fallback.visitToken ?? null,
  };
}

/** what the backend's nextAction means for the customer */
export function toNextStep(raw: unknown): NextStep {
  const source = asJson(raw);
  const action = text(pick(source, 'nextAction', 'status'));
  const deposit = asJson(source.deposit);
  const amount = naira(source.depositKobo) ?? num(pick(source, 'depositAmount', 'amount')) ?? num(deposit.amount) ?? 0;
  switch (action) {
    case 'select_time': {
      const slots = list(pick(source, 'alternatives', 'alternativeSlots', 'slots')).map(toOpenTime).filter((slot): slot is OpenTime => slot !== null);
      const member = asJson(source.member);
      return { kind: 'select-time', alternatives: slots.map((slot) => slot.startsAt), memberName: text(member.name) ?? text(source.memberName) };
    }
    case 'deposit_choice':
      return { kind: 'deposit-choice', amount };
    case 'email_required':
      return { kind: 'email-required', amount };
    case 'payment_required': {
      const checkout = asJson(source.checkout ?? source.payment);
      const url = text(pick(source, 'checkoutUrl', 'authorizationUrl')) ?? text(pick(checkout, 'checkoutUrl', 'authorizationUrl', 'url'));
      if (!url) throw new AuthApiError('server', 'The payment page could not be opened');
      return { kind: 'payment-required', checkoutUrl: url, amount: amount || (num(checkout.amount) ?? 0) };
    }
    // the hold ran out on the backend (since 2026-12-30): the flow starts again from a time
    case 'expired':
      throw new AuthApiError('conflict', 'Your time ran out. Pick a time again.');
    // a required deposit since 2026-12-30: the same screen, without the skip
    case 'pay_deposit':
      return { kind: 'deposit-choice', amount };
    case 'booked':
    case 'completed':
      return { kind: 'booked', booking: toBooking(source.booking ?? source) };
    default:
      // never tell someone they're booked on a step we don't know
      throw new AuthApiError('server', 'Something went wrong with this booking');
  }
}

/** 'confirm': the backend wants the booking confirmed before it says what comes next */
const needsConfirm = (raw: unknown) => text(pick(asJson(raw), 'nextAction')) === 'confirm';

const API_CHANNEL: Record<PayChannel, string> = { card: 'card', transfer: 'bank_transfer', ussd: 'ussd' };

const tokenHeader = (attempt: BookingAttempt) => ({ ...anonymous, headers: { 'X-Booking-Token': attempt.token } });
/**
 * where Paystack sends the customer after a deposit: our paid page, which reads the ?reference= Paystack
 * adds. the backend takes it with the deposit choice (callbackUrl)
 */
export function paidUrl(slug: string, origin: string = window.location.origin): string {
  return `${origin}${import.meta.env.BASE_URL.replace(/\/$/, '')}/book/${encodeURIComponent(slug)}/paid`;
}
/** the verify endpoint's status as the paid page needs it */
export function toPaymentStatus(raw: unknown): PaymentStatus {
  const status = String(raw ?? '').toLowerCase();
  // staging said 'paid_needs_review' for a payment after the visit's start (2026-12-29); the docs' success is 'succeeded'
  if (status.includes('review')) return 'review';
  if (['succeeded', 'success', 'successful', 'paid', 'completed'].includes(status)) return 'paid';
  if (['failed', 'abandoned', 'reversed', 'cancelled'].includes(status)) return 'failed';
  return 'pending';
}

const callback = (attempt: BookingAttempt) => (attempt.slug ? { callbackUrl: paidUrl(attempt.slug) } : {});
const attemptPath = (attempt: BookingAttempt, step: string) => `/customer-booking/attempts/${enc(attempt.id)}/${step}`;

/**
 * the confirm route takes the attempt's time (and person) since 2026-12-30. they come from the answer
 * that asked for it, or are read back from the attempt when resuming
 */
async function confirm(attempt: BookingAttempt, from?: unknown): Promise<unknown> {
  let source = asJson(from ?? {});
  if (!text(pick(source, 'startsAt'))) source = asJson(await apiRequest<unknown>(`/customer-booking/attempts/${enc(attempt.id)}`, tokenHeader(attempt)));
  const startsAt = text(pick(source, 'startsAt'));
  if (!startsAt) throw new AuthApiError('server', 'The booking could not be confirmed');
  const memberId = text(pick(source, 'memberId'));
  return apiRequest<unknown>(attemptPath(attempt, 'confirm'), { method: 'POST', body: { startsAt, ...(memberId ? { memberId } : {}) }, ...tokenHeader(attempt) });
}

/** the next step, confirming first when the backend asks to (once: the confirm route answers with the step after) */
async function settle(attempt: BookingAttempt, response: unknown): Promise<NextStep> {
  const answer = needsConfirm(response) ? await confirm(attempt, response) : response;
  const step = toNextStep(answer);
  // booked: keep the customer's sign-in for this business, for their contact choices (X-05.1)
  if (step.kind === 'booked' && attempt.slug) return { ...step, booking: rememberBooking(attempt.slug, answer, step.booking, attempt.customerName ?? '') };
  return step;
}

/** 409 on an attempt: it ran out or moved on */
const attemptCall = <T>(request: () => Promise<T>) => call(request, { 409: 'conflict' });

export const realCustomerBookingApi: CustomerBookingApi = {
  getBusiness: (slug) => call(async () => toBusiness(await apiRequest<ApiPublicBusiness>(`/business/public/${enc(slug)}`, anonymous))),

  listServices: (slug) =>
    call(async () => {
      const response = await apiRequest<{ services: ApiService[] }>(`${base(slug)}/services?limit=100`, anonymous);
      return response.services.map(toService);
    }),

  listProviders: (slug, serviceId) =>
    call(async () => {
      const response = await apiRequest<{ members: ApiMember[] }>(`${base(slug)}/members?offeringId=${enc(serviceId)}&limit=100`, anonymous);
      // the owner last, like the design
      return response.members.map(toProvider).sort((a, b) => Number(a.role === 'owner') - Number(b.role === 'owner'));
    }),

  getDays: (slug, serviceId, memberId, from, to) =>
    call(async () => {
      const query = new URLSearchParams({ offeringId: serviceId, from, to, ...(memberId ? { memberId } : {}) });
      const response = await apiRequest<{ days: { date: string; status: string; nextFreeAt: string | null }[] }>(`${base(slug)}/fully-booked-days?${query}`, anonymous);
      return response.days.map((day): BookingDay => ({ date: day.date, status: toStatus(day.status), nextFreeAt: day.nextFreeAt }));
    }),

  getTimes: (slug, serviceId, memberId, date) =>
    call(async () => {
      const query = new URLSearchParams({ offeringId: serviceId, date, ...(memberId ? { memberId } : {}) });
      const response = await apiRequest<{ status?: string; slots?: unknown[] }>(`${base(slug)}/slots?${query}`, anonymous);
      const times = list(response.slots).map(toOpenTime).filter((slot): slot is OpenTime => slot !== null);
      const status = response.status ? toStatus(response.status) : times.some((time) => time.available) ? 'available' : 'full';
      return { status, times } satisfies DayTimes;
    }),

  startAttempt: (slug, request, key) =>
    call(async () => {
      const body = {
        offeringId: request.serviceId,
        ...(request.memberId ? { memberId: request.memberId } : {}),
        startsAt: request.startsAt,
        customerName: request.name,
        phoneNumber: request.phone,
        ...(request.note ? { notes: request.note } : {}),
        whatsappReminders: request.reminders,
      };
      const response = await apiRequest<unknown>(`${base(slug)}/attempts`, { method: 'POST', body, anonymous: true, headers: { 'Idempotency-Key': key } });
      return { ...toAttempt(response), slug, customerName: request.name };
    }, { 409: 'conflict' }),

  resendCode: (attempt, channel) =>
    attemptCall(async () => {
      const response = asJson(await apiRequest<unknown>(attemptPath(attempt, 'otp/resend'), { method: 'POST', body: { deliveryMode: channel }, ...tokenHeader(attempt) }));
      const resend = Date.parse(text(pick(response, 'resendAvailableAt')) ?? '');
      const sent: CodeChannel = pick(response, 'deliveryMode', 'channel') === 'sms' ? 'sms' : channel;
      return { channel: sent, resendAt: Number.isNaN(resend) ? Date.now() + RESEND_FALLBACK_MS : resend };
    }),

  async verifyCode(attempt, code): Promise<VerifyResult> {
    let response: unknown;
    try {
      response = await apiRequest<unknown>(attemptPath(attempt, 'otp/verify'), { method: 'POST', body: { code }, ...tokenHeader(attempt) });
    } catch (error) {
      // a wrong code is a 400, a hold that ran out a 409
      if (error instanceof HttpError && error.status === 400) {
        const details = asJson(error.details);
        return { status: 'wrong', triesLeft: num(pick(details, 'attemptsLeft', 'attemptsRemaining', 'remainingAttempts')) };
      }
      if (error instanceof HttpError && error.status === 409) return { status: 'expired' };
      return call(() => Promise.reject(error));
    }
    // the code was right: what comes next is read apart, so a later step's 400 isn't taken for a wrong code
    try {
      return { status: 'ok', next: await attemptCall(() => settle(attempt, response)) };
    } catch (error) {
      if (error instanceof AuthApiError && error.code === 'conflict') return { status: 'expired' };
      throw error;
    }
  },

  chooseTime: (attempt, startsAt, memberId) =>
    attemptCall(async () =>
      settle(attempt, await apiRequest<unknown>(attemptPath(attempt, 'time'), { method: 'POST', body: { startsAt, ...(memberId ? { memberId } : {}) }, ...tokenHeader(attempt) })),
    ),

  chooseDeposit: (attempt, pay, email, channel) =>
    attemptCall(async () => {
      const body = pay ? { payDeposit: true, paymentMethod: API_CHANNEL[channel ?? 'card'], ...(email ? { email } : {}), ...callback(attempt) } : { payDeposit: false };
      return settle(attempt, await apiRequest<unknown>(attemptPath(attempt, 'deposit'), { method: 'POST', body, ...tokenHeader(attempt) }));
    }),

  resume: (attempt) => attemptCall(async () => toNextStep(await confirm(attempt))),

  checkPayment: (reference) =>
    call(async (): Promise<PaymentStatus> => {
      const response = asJson(await apiRequest<unknown>(`/payments/transactions/${enc(reference)}/verify`, anonymous));
      return toPaymentStatus(pick(response, 'status', 'paymentStatus'));
    }),
};
