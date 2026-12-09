import { describe, expect, it } from 'vitest';
import { matchesSearch, pageOf } from './paging';

const numbers = Array.from({ length: 23 }, (_, index) => index + 1);

describe('pageOf', () => {
  it('cuts the list into pages of ten', () => {
    expect(pageOf(numbers, 1)).toEqual({ items: numbers.slice(0, 10), page: 1, totalPages: 3, total: 23 });
    expect(pageOf(numbers, 3)).toEqual({ items: [21, 22, 23], page: 3, totalPages: 3, total: 23 });
  });

  it('keeps the page between the first and the last', () => {
    expect(pageOf(numbers, 9).page).toBe(3);
    expect(pageOf(numbers, 0).page).toBe(1);
    expect(pageOf(numbers, Number.NaN).page).toBe(1);
  });

  it('gives an empty list one empty page', () => {
    expect(pageOf([], 1)).toEqual({ items: [], page: 1, totalPages: 1, total: 0 });
  });
});

describe('matchesSearch', () => {
  it('matches any field, ignoring case and spaces', () => {
    expect(matchesSearch('  wig  ', ['Wig install', 'Funke'])).toBe(true);
    expect(matchesSearch('funke', ['Wig install', 'Funke'])).toBe(true);
    expect(matchesSearch('braids', ['Wig install', null])).toBe(false);
  });

  it('matches everything when nothing is typed', () => {
    expect(matchesSearch('   ', ['anything'])).toBe(true);
  });

  it('finds a phone number however it was typed', () => {
    const phone = ['Ada', '+2348031112233'];
    expect(matchesSearch('0803 111', phone)).toBe(true);
    expect(matchesSearch('+234 803', phone)).toBe(true);
    expect(matchesSearch('2233', phone)).toBe(true);
    expect(matchesSearch('0905', phone)).toBe(false);
  });

  it('does not treat short numbers in a word search as a phone search', () => {
    expect(matchesSearch('room 2', ['+2348031112233'])).toBe(false);
  });
});
