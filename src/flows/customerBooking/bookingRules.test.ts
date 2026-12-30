import { describe, expect, it } from 'vitest';
import type { BookableService } from '@/services/customerBookingTypes';
import { aboutLength, checkDetails, depositPill, earliestFree, firstName, formatPhoneTyping, groupTimes, includedLines, payLine } from './bookingRules';

const service = (need: BookableService['deposit']['need'], amount = 0): BookableService => ({
  id: 's',
  name: 'Weave',
  description: null,
  imageUrl: null,
  price: 10000,
  minutes: 150,
  deposit: { need, amount },
});

describe('booking rules', () => {
  it('says roughly how long a service takes', () => {
    expect(aboutLength(45)).toBe('45 minutes');
    expect(aboutLength(60)).toBe('1 hour');
    expect(aboutLength(75)).toBe('1¼ hours');
    expect(aboutLength(150)).toBe('2½ hours');
    expect(aboutLength(180)).toBe('3 hours');
    expect(aboutLength(170)).toBe('2¾ hours');
  });

  it('checks an email only when one is given', () => {
    expect(checkDetails('Amaka', '806 221 7730').errors.email).toBeUndefined();
    expect(checkDetails('Amaka', '806 221 7730', 'amaka@').errors.email).toBeDefined();
    expect(checkDetails('Amaka', '806 221 7730', ' amaka@mail.com ').errors.email).toBeUndefined();
  });

  it('labels the deposit pill', () => {
    expect(depositPill(service('required', 2000))).toEqual({ label: 'Deposit ₦2,000', due: true });
    expect(depositPill(service('optional', 900))).toEqual({ label: 'Deposit optional', due: false });
    expect(depositPill(service('none'))).toEqual({ label: 'No deposit', due: false });
  });

  it('says when the money is paid, without naming a kind of business', () => {
    expect(payLine(service('none'))).toBe('Pay after your visit');
    expect(payLine(service('required', 2000))).toBe('₦2,000 deposit now, the rest after your visit');
  });

  it('splits what is included into lines', () => {
    expect(includedLines('Wash and blow-dry\nCut and style')).toEqual({ lines: ['Wash and blow-dry', 'Cut and style'], paragraph: null });
    expect(includedLines('A full service for your car.')).toEqual({ lines: [], paragraph: 'A full service for your car.' });
    expect(includedLines(null)).toEqual({ lines: [], paragraph: null });
  });

  it('groups times into morning and afternoon in Lagos', () => {
    const times = [
      { startsAt: '2026-12-22T08:00:00.000Z', available: true }, // 9:00 am
      { startsAt: '2026-12-22T10:30:00.000Z', available: true }, // 11:30 am
      { startsAt: '2026-12-22T11:00:00.000Z', available: false }, // 12:00 pm
    ];
    const { morning, afternoon } = groupTimes(times);
    expect(morning).toHaveLength(2);
    expect(afternoon).toHaveLength(1);
  });

  it('finds the soonest free person', () => {
    const people = [
      { id: 'a', name: 'Joy', role: 'staff' as const, photoUrl: null, nextFreeAt: '2026-12-23T09:00:00.000Z' },
      { id: 'b', name: 'Chioma', role: 'staff' as const, photoUrl: null, nextFreeAt: '2026-12-22T14:00:00.000Z' },
      { id: 'c', name: 'Ngozi', role: 'owner' as const, photoUrl: null, nextFreeAt: null },
    ];
    expect(earliestFree(people)).toBe('2026-12-22T14:00:00.000Z');
    expect(earliestFree([])).toBeNull();
  });

  it('checks the name and a Nigerian number', () => {
    expect(checkDetails('Amaka Eze', '806 221 7730')).toEqual({ errors: {}, e164: '+2348062217730' });
    expect(checkDetails(' ', '806').errors).toEqual({ name: 'Add your name so they know who’s coming.', phone: 'That number looks too short.' });
  });

  it('spaces the number as it is typed', () => {
    expect(formatPhoneTyping('08062217730')).toBe('806 221 7730');
    expect(formatPhoneTyping('+234 806')).toBe('806');
  });

  it('uses the first name', () => {
    expect(firstName('  Amaka Eze ')).toBe('Amaka');
  });
});
