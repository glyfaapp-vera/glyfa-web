import { describe, expect, it } from 'vitest';
import { checkNigerianPhone, formatCountdown, formatPhoneForDisplay, maskPhone } from './phone';

describe('checkNigerianPhone', () => {
  it.each([
    '08012345678',
    '0801 234 5678',
    '8012345678',
    '+234 801 234 5678',
    '2348012345678',
    '+234-801-234-5678',
  ])('accepts %s and converts it to +2348012345678', (input) => {
    expect(checkNigerianPhone(input)).toEqual({ ok: true, e164: '+2348012345678' });
  });

  it.each(['0701 234 5678', '0901 234 5678', '0811 234 5678', '0911 234 5678'])(
    'accepts the other mobile prefixes (%s)',
    (input) => {
      expect(checkNigerianPhone(input).ok).toBe(true);
    },
  );

  it('says too short when digits are missing', () => {
    expect(checkNigerianPhone('0801 234')).toEqual({ ok: false, reason: 'too-short' });
    expect(checkNigerianPhone('')).toEqual({ ok: false, reason: 'too-short' });
  });

  it('rejects numbers that are not Nigerian mobile numbers', () => {
    expect(checkNigerianPhone('0601 234 5678')).toEqual({ ok: false, reason: 'invalid' });
    expect(checkNigerianPhone('0821 234 5678')).toEqual({ ok: false, reason: 'invalid' });
    expect(checkNigerianPhone('080123456789')).toEqual({ ok: false, reason: 'invalid' });
  });
});

describe('formatPhoneForDisplay', () => {
  it('shows a number the way the designs do', () => {
    expect(formatPhoneForDisplay('+2348012345678')).toBe('0801 234 5678');
  });

  it('leaves anything else unchanged', () => {
    expect(formatPhoneForDisplay('+447700900123')).toBe('+447700900123');
  });
});

describe('maskPhone', () => {
  it('hides the middle digits', () => {
    expect(maskPhone('+2348012345678')).toBe('0801 ••• ••78');
  });

  it('leaves anything else unchanged', () => {
    expect(maskPhone('12345')).toBe('12345');
  });
});

describe('formatCountdown', () => {
  it('shows minutes and seconds', () => {
    expect(formatCountdown(45)).toBe('0:45');
    expect(formatCountdown(60)).toBe('1:00');
    expect(formatCountdown(892)).toBe('14:52');
  });

  it('rounds part seconds up and never goes below zero', () => {
    expect(formatCountdown(44.2)).toBe('0:45');
    expect(formatCountdown(-3)).toBe('0:00');
  });
});
