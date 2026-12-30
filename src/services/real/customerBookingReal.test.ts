import { beforeEach, describe, expect, it, vi } from 'vitest';
import { paidUrl, realCustomerBookingApi, toAttempt, toPaymentStatus, toBusiness, toNextStep, toOpenTime, toService } from './customerBookingReal';

// shapes from staging on 2026-12-28
const business = {
  businessName: 'Acetekh',
  slug: 'acetekh',
  logo: 'https://res.cloudinary.com/x/logo.png',
  trade: { id: 't1', name: 'Pest Control', slug: 'pest-control' },
  alternateTrade: null,
  location: { state: 'Lagos', country: 'Nigeria' },
  openingHours: {
    // UTC, as the backend keeps it: 08:00Z is 9am in Lagos
    monday: { enabled: true, openingTime: '1970-01-01T08:00:00.000Z', closingTime: '1970-01-01T17:00:00.000Z' },
    sunday: { enabled: false, openingTime: null, closingTime: null },
  },
};

describe('customer booking real', () => {
  it('reads the public business, today in Lagos', () => {
    // a Monday morning in Lagos
    const monday = new Date('2026-12-28T08:00:00.000Z');
    expect(toBusiness(business, monday)).toEqual({
      slug: 'acetekh',
      name: 'Acetekh',
      logoUrl: 'https://res.cloudinary.com/x/logo.png',
      trade: 'Pest Control',
      area: 'Lagos',
      verified: false,
      today: { opens: '09:00', closes: '18:00' },
    });
    expect(toBusiness(business, new Date('2026-12-27T08:00:00.000Z')).today).toBeNull();
  });

  it('turns a percentage deposit into naira', () => {
    const service = toService({ id: 's', name: 'uiux', description: null, image: null, price: 7500, durationInMinutes: 30, depositRequirement: 'required', depositType: 'percentage', depositAmount: 30 });
    expect(service.deposit).toEqual({ need: 'required', amount: 2250 });
    expect(service.minutes).toBe(30);
  });

  it('treats a zero deposit as none', () => {
    const service = toService({ id: 's', name: 'x', description: null, image: null, price: 3000, durationInMinutes: 45, depositRequirement: 'optional', depositType: 'fixed', depositAmount: 0 });
    expect(service.deposit).toEqual({ need: 'none', amount: 0 });
  });

  it('shows the cover photo and the included lines on a service card', () => {
    const base = { id: 's', name: 'x', description: 'Protective braiding', image: null, price: 3000, durationInMinutes: 45, depositRequirement: 'none' as const, depositType: null, depositAmount: null };
    const service = toService({ ...base, images: [{ id: 'i1', url: 'https://cdn.example/1.jpg' }, { id: 'i2', url: 'https://cdn.example/2.jpg' }], coverImage: { id: 'i2', url: 'https://cdn.example/2.jpg' }, includedItems: ['Wash', 'Braiding hair'] });
    expect(service).toMatchObject({ imageUrl: 'https://cdn.example/2.jpg', description: 'Wash\nBraiding hair' });
    expect(toService({ ...base, images: [], includedItems: [] })).toMatchObject({ imageUrl: null, description: 'Protective braiding' });
  });

  it('reads slots as strings or objects', () => {
    expect(toOpenTime('2026-12-29T09:00:00.000Z')).toEqual({ startsAt: '2026-12-29T09:00:00.000Z', available: true });
    expect(toOpenTime({ startsAt: '2026-12-29T09:30:00.000Z', available: false })).toEqual({ startsAt: '2026-12-29T09:30:00.000Z', available: false });
    expect(toOpenTime({})).toBeNull();
  });

  it('needs an id and a token to carry on an attempt', () => {
    const attempt = toAttempt({ attemptId: 'a1', bookingToken: 't1', expiresAt: '2026-12-29T09:15:00.000Z', deliveryMode: 'whatsapp' });
    expect(attempt).toMatchObject({ id: 'a1', token: 't1', expiresAt: '2026-12-29T09:15:00.000Z', channel: 'whatsapp' });
    expect(() => toAttempt({ attemptId: 'a1' })).toThrow('The booking could not be started');
  });

  it('maps each next action', () => {
    expect(toNextStep({ nextAction: 'deposit_choice', depositAmount: 2000 })).toEqual({ kind: 'deposit-choice', amount: 2000 });
    expect(toNextStep({ nextAction: 'email_required', depositAmount: 2000 })).toEqual({ kind: 'email-required', amount: 2000 });
    expect(toNextStep({ nextAction: 'payment_required', checkoutUrl: 'https://checkout.paystack.com/x', depositAmount: 2000 })).toEqual({ kind: 'payment-required', checkoutUrl: 'https://checkout.paystack.com/x', amount: 2000 });
    expect(toNextStep({ nextAction: 'select_time', alternatives: ['2026-12-29T10:00:00.000Z'], member: { name: 'Chioma' } })).toEqual({ kind: 'select-time', alternatives: ['2026-12-29T10:00:00.000Z'], memberName: 'Chioma' });
    const booked = toNextStep({ nextAction: 'booked', booking: { bookingCode: 'GLY-4821', startsAt: 'a', endsAt: 'b', service: { name: 'Weave', price: 10000 }, member: { name: 'Chioma' } } });
    expect(booked).toMatchObject({ kind: 'booked', booking: { code: 'GLY-4821', serviceName: 'Weave', memberName: 'Chioma', price: 10000 } });
  });

  // exact responses from staging on 2026-12-28
  const attempt = {
    attemptId: '6b32456648f4a78a8b6669f0',
    status: 'awaiting_otp',
    expiresAt: '2026-12-28T11:32:59.005Z',
    memberId: '6b142d2ff2fb9f7739b7fe8f',
    startsAt: '2026-12-29T11:00:00.000Z',
    endsAt: '2026-12-29T11:30:00.000Z',
    serviceName: 'uiux',
    priceKobo: 750000,
    currency: 'NGN',
    depositRequirement: 'required',
    depositKobo: 225000,
    attemptToken: '0bb51d77',
    nextAction: 'verify_otp',
  };

  it('reads a live attempt', () => {
    expect(toAttempt(attempt)).toMatchObject({ id: '6b32456648f4a78a8b6669f0', token: '0bb51d77', expiresAt: '2026-12-28T11:32:59.005Z', channel: 'whatsapp' });
  });

  it('reads live next steps, with money in kobo', () => {
    expect(toNextStep({ ...attempt, status: 'verified', nextAction: 'email_required' })).toEqual({ kind: 'email-required', amount: 2250 });
    expect(
      toNextStep({
        ...attempt,
        status: 'awaiting_payment',
        nextAction: 'payment_required',
        payment: { id: 'p1', reference: 'glyfa_f1ee', checkoutUrl: 'https://checkout.paystack.com/plhnq2n5p7k26mv' },
      }),
    ).toEqual({ kind: 'payment-required', checkoutUrl: 'https://checkout.paystack.com/plhnq2n5p7k26mv', amount: 2250 });
    expect(toNextStep({ ...attempt, status: 'booked', nextAction: 'booked' })).toMatchObject({
      kind: 'booked',
      booking: { serviceName: 'uiux', memberId: '6b142d2ff2fb9f7739b7fe8f', price: 7500, startsAt: '2026-12-29T11:00:00.000Z' },
    });
  });

  it('reads a live booked attempt', () => {
    const step = toNextStep({
      ...attempt,
      status: 'completed',
      depositRequirement: 'off',
      depositKobo: 0,
      nextAction: 'booked',
      booking: {
        id: '6b3249f548f4a78a8b666a2d',
        code: 'GLY-6D26D2F0848A40ED',
        startsAt: '2026-12-30T11:00:00.000Z',
        endsAt: '2026-12-30T11:30:00.000Z',
        serviceName: 'Consultation',
        businessName: 'Acetekh',
        businessSlug: 'acetekh',
        location: { state: 'Lagos', country: 'Nigeria' },
        memberName: 'philip bobby clement',
        priceKobo: 500000,
        depositPaidKobo: 0,
        currency: 'NGN',
      },
    });
    expect(step).toEqual({
      kind: 'booked',
      booking: {
        code: 'GLY-6D26D2F0848A40ED',
        startsAt: '2026-12-30T11:00:00.000Z',
        endsAt: '2026-12-30T11:30:00.000Z',
        serviceName: 'Consultation',
        memberId: null,
        memberName: 'philip bobby clement',
        price: 5000,
        depositPaid: 0,
        address: null,
        visitToken: null,
      },
    });
  });

  it('keeps a manage key if the confirm response carries one', () => {
    expect(toNextStep({ nextAction: 'booked', booking: { bookingCode: 'GLY-1', manageToken: 'tok-1' } })).toMatchObject({ kind: 'booked', booking: { visitToken: 'tok-1' } });
  });
});

describe('Paystack return address', () => {
  it('sends the customer back to the business’s paid page', () => {
    expect(paidUrl('ngozi-s-hair-studio', 'https://staging.glyfaapp.com')).toBe('https://staging.glyfaapp.com/book/ngozi-s-hair-studio/paid');
  });
});

describe('payment status', () => {
  it('reads what the verify endpoint says', () => {
    expect(toPaymentStatus('succeeded')).toBe('paid');
    expect(toPaymentStatus('paid_needs_review')).toBe('review');
    expect(toPaymentStatus('abandoned')).toBe('failed');
    expect(toPaymentStatus('pending')).toBe('pending');
  });
});

// staging on 2026-12-30: a required deposit answers the code with pay_deposit, and paying takes the channel
describe('booking steps since 30 December', () => {
  const jsonResponse = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
  const ok = (data: unknown) => jsonResponse(200, { success: true, message: 'ok', data });
  const attempt = { id: 'a1', token: 'tok', expiresAt: '2026-12-30T12:19:44.579Z', resendAt: 0, channel: 'whatsapp' as const, slug: 'acetekh' };
  const base = { attemptId: 'a1', status: 'verified', serviceName: 'uiux', priceKobo: 750000, depositRequirement: 'required', depositKobo: 225000, paymentMethod: null };
  let fetchMock: ReturnType<typeof vi.fn>;
  beforeEach(() => {
    fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
  });
  const sent = (index: number) => {
    const [url, init] = fetchMock.mock.calls.at(index) as [string, RequestInit];
    return { url, body: init.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : null };
  };

  it('opens the deposit for pay_deposit and never calls an unknown step booked', () => {
    expect(toNextStep({ ...base, nextAction: 'pay_deposit' })).toEqual({ kind: 'deposit-choice', amount: 2250 });
    expect(() => toNextStep({ ...base, nextAction: 'something_new' })).toThrow('Something went wrong with this booking');
  });

  it('sends the code alone, then the deposit with the channel and where Paystack sends them back', async () => {
    fetchMock.mockResolvedValueOnce(ok({ ...base, nextAction: 'pay_deposit' }));
    await expect(realCustomerBookingApi.verifyCode(attempt, '555555')).resolves.toEqual({ status: 'ok', next: { kind: 'deposit-choice', amount: 2250 } });
    expect(sent(0).body).toEqual({ code: '555555' });

    fetchMock.mockResolvedValueOnce(ok({ ...base, status: 'awaiting_payment', paymentMethod: 'bank_transfer', nextAction: 'payment_required', payment: { checkoutUrl: 'https://checkout.paystack.com/x' } }));
    await expect(realCustomerBookingApi.chooseDeposit(attempt, true, null, 'transfer')).resolves.toMatchObject({ kind: 'payment-required', checkoutUrl: 'https://checkout.paystack.com/x' });
    expect(sent(1).body).toEqual({ payDeposit: true, paymentMethod: 'bank_transfer', callbackUrl: paidUrl('acetekh') });

    fetchMock.mockResolvedValueOnce(ok({ ...base, depositRequirement: 'optional', nextAction: 'booked', booking: { code: 'GLY-1', startsAt: 'a', endsAt: 'b', serviceName: 'uiux', priceKobo: 750000 } }));
    await realCustomerBookingApi.chooseDeposit(attempt, false, null, null);
    expect(sent(2).body).toEqual({ payDeposit: false });
  });

  it('confirms with the attempt’s time when the backend asks to, then goes by its answer', async () => {
    fetchMock
      .mockResolvedValueOnce(ok({ ...base, depositRequirement: 'off', depositKobo: 0, startsAt: '2027-01-20T11:00:00.000Z', memberId: 'm2', nextAction: 'confirm' }))
      .mockResolvedValueOnce(ok({ ...base, status: 'completed', nextAction: 'booked', booking: { code: 'GLY-2', startsAt: 'a', endsAt: 'b', serviceName: 'uiux', priceKobo: 750000 } }));
    await expect(realCustomerBookingApi.verifyCode(attempt, '555555')).resolves.toMatchObject({ status: 'ok', next: { kind: 'booked', booking: { code: 'GLY-2' } } });
    expect(sent(1).url).toContain('/customer-booking/attempts/a1/confirm');
    expect(sent(1).body).toEqual({ startsAt: '2027-01-20T11:00:00.000Z', memberId: 'm2' });
  });

  it('reads the attempt back to resume it, with its time', async () => {
    fetchMock
      .mockResolvedValueOnce(ok({ ...base, status: 'awaiting_payment', startsAt: '2027-01-20T11:00:00.000Z', memberId: null, nextAction: 'payment_required', payment: { checkoutUrl: 'https://checkout.paystack.com/x' } }))
      .mockResolvedValueOnce(ok({ ...base, status: 'awaiting_payment', nextAction: 'payment_required', payment: { checkoutUrl: 'https://checkout.paystack.com/x' } }));
    await expect(realCustomerBookingApi.resume(attempt)).resolves.toMatchObject({ kind: 'payment-required' });
    expect(sent(0).url).toMatch(/\/customer-booking\/attempts\/a1$/);
    expect(sent(1).body).toEqual({ startsAt: '2027-01-20T11:00:00.000Z' });
  });

  it('treats an expired attempt as a hold that ran out', async () => {
    fetchMock.mockResolvedValueOnce(ok({ ...base, status: 'expired', nextAction: 'expired' }));
    await expect(realCustomerBookingApi.verifyCode(attempt, '555555')).resolves.toEqual({ status: 'expired' });
    fetchMock.mockResolvedValueOnce(ok({ ...base, status: 'expired', nextAction: 'expired' }));
    await expect(realCustomerBookingApi.chooseDeposit(attempt, false, null, null)).rejects.toMatchObject({ code: 'conflict' });
  });
});
