import { describe, expect, it } from 'vitest';
import { toPaymentBody } from './paymentReal';

describe('recording a payment', () => {
  it('sends kobo and the backend’s method names', () => {
    expect(toPaymentBody({ customerId: 'c1', bookingId: 'b1', amount: 8500, paidBy: 'transfer' })).toEqual({ customerId: 'c1', bookingId: 'b1', amountKobo: 850000, method: 'bank_transfer' });
    expect(toPaymentBody({ customerId: 'c1', bookingId: null, amount: 3000, paidBy: 'pos' })).toEqual({ customerId: 'c1', amountKobo: 300000, method: 'pos' });
  });

  it('sends nothing when they haven’t paid yet', () => {
    expect(toPaymentBody({ customerId: 'c1', bookingId: 'b1', amount: 8500, paidBy: 'not-yet' })).toBeNull();
  });
});
