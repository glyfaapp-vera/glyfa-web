import { describe, expect, it } from 'vitest';
import { amountText, clockText, durationText, parseNaira, progressOf, stockLine, timeLeftLine, totalOf } from './jobRules';

const pack = { unit: 'pack', units: 'packs' };
const tub = { unit: 'tub', units: 'tubs' };

describe('job rules', () => {
  it('adds the extras to the price', () => {
    expect(totalOf({ price: 8000, extras: [{ id: 'x', name: 'Hair beads', price: 500 }] })).toBe(8500);
    expect(totalOf({ price: 8000, extras: [] })).toBe(8000);
  });

  it('writes stock amounts the way the design does', () => {
    expect(amountText({ amount: 2, ...pack })).toBe('2 packs');
    expect(amountText({ amount: 1, ...pack })).toBe('1 pack');
    expect(amountText({ amount: 0.25, ...tub })).toBe('¼ tub');
    expect(amountText({ amount: 1.5, ...tub })).toBe('1½ tubs');
    expect(stockLine([{ id: 'a', amount: 2, step: 1, name: 'Hair', ...pack }, { id: 'b', amount: 0.25, step: 0.25, name: 'Gel', ...tub }])).toBe('2 packs, ¼ tub');
  });

  it('runs the timer as h:mm:ss', () => {
    expect(clockText(4360)).toBe('1:12:40');
    expect(clockText(249)).toBe('0:04:09');
  });

  it('says durations in hours and minutes', () => {
    expect(durationText(180)).toBe('3 hrs');
    expect(durationText(60)).toBe('1 hr');
    expect(durationText(108)).toBe('1 hr 48 min');
    expect(durationText(45)).toBe('45 min');
  });

  it('says how long is left, or how far over', () => {
    expect(timeLeftLine(4360, 180)).toBe('About 1 hr 48 min left of 3 hrs');
    expect(timeLeftLine(180 * 60 + 20 * 60, 180)).toBe('20 min over 3 hrs');
    expect(timeLeftLine(180 * 60, 180)).toBe('Almost at 3 hrs');
    expect(progressOf(5400, 180)).toBe(0.5);
    expect(progressOf(99_999, 180)).toBe(1);
  });

  it('reads a naira amount', () => {
    expect(parseNaira('₦1,500')).toBe(1500);
    expect(parseNaira('500')).toBe(500);
    expect(parseNaira('')).toBeNull();
    expect(parseNaira('abc')).toBeNull();
  });
});
