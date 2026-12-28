import { describe, expect, it } from 'vitest';
import { toAttempt, toBusiness, toNextStep, toOpenTime, toService } from './customerBookingReal';

// shapes from staging on 2026-12-28
const business = {
  businessName: 'Acetekh',
  slug: 'acetekh',
  logo: 'https://res.cloudinary.com/x/logo.png',
  trade: { id: 't1', name: 'Pest Control', slug: 'pest-control' },
  alternateTrade: null,
  location: { state: 'Lagos', country: 'Nigeria' },
  openingHours: {
    monday: { enabled: true, openingTime: '1970-01-01T09:00:00.000Z', closingTime: '1970-01-01T18:00:00.000Z' },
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
});
