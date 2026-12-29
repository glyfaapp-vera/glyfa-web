// POST /payments/customer-payments: a cash, transfer or POS payment the business took, counted in the
// customer's spend. ready for finishing a job (M-05.1, "How did Ada pay?"), which has no endpoint yet:
// realJobApi.finishJob calls this once it can finish a real booking (2026-12-29)

import { apiRequest } from '../http';
import type { PaidBy } from '../jobTypes';

type Method = 'cash' | 'bank_transfer' | 'pos';

const METHODS: Record<Exclude<PaidBy, 'not-yet'>, Method> = { transfer: 'bank_transfer', cash: 'cash', pos: 'pos' };

export interface PaymentInput {
  customerId: string;
  bookingId: string | null;
  /** naira */
  amount: number;
  paidBy: PaidBy;
  note?: string;
}

/** the request body, or null when nothing was paid yet */
export function toPaymentBody({ customerId, bookingId, amount, paidBy, note }: PaymentInput) {
  if (paidBy === 'not-yet' || amount <= 0) return null;
  return {
    customerId,
    ...(bookingId ? { bookingId } : {}),
    amountKobo: Math.round(amount * 100),
    method: METHODS[paidBy],
    ...(note ? { note: note.slice(0, 500) } : {}),
  };
}

/** key: the same for retries of this one payment, so it's never counted twice */
export async function recordCustomerPayment(input: PaymentInput, key: string): Promise<void> {
  const body = toPaymentBody(input);
  if (!body) return;
  await apiRequest<unknown>('/payments/customer-payments', { method: 'POST', body, headers: { 'Idempotency-Key': key } });
}
