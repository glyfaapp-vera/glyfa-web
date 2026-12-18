import { describe, expect, it } from 'vitest';
import { NO_FILTER, type ActivityEntry } from '@/services/activityTypes';
import { byDay, dayLabel, emptyLine, isFiltered, lineOf, paramsOf, periodChip, queryFromParams, subLineOf } from './activityRules';

const entry: ActivityEntry = { id: 'a', kind: 'change', summary: 'moved Tolu to Mon 11:00am', actorName: 'Chioma', actorRole: 'staff', at: new Date(2026, 11, 19, 10, 42).toISOString(), area: 'bookings' };
const now = new Date(2026, 11, 19, 12);

describe('activity lines', () => {
  it('names who did it, or says You', () => {
    expect(lineOf(entry, { viewer: 'Ngozi' })).toBe('Chioma moved Tolu to Mon 11:00am');
    expect(lineOf(entry, { viewer: 'Chioma' })).toBe('You moved Tolu to Mon 11:00am');
    expect(lineOf(entry, { viewer: 'Ngozi', nameless: true })).toBe('Moved Tolu to Mon 11:00am');
  });

  it('shows the area or label with the time, and why a refusal happened', () => {
    expect(subLineOf(entry)).toBe('Bookings · 10:42am');
    expect(subLineOf({ ...entry, label: 'Transfer' })).toBe('Transfer · 10:42am');
    expect(subLineOf({ ...entry, kind: 'refused', reason: 'staff can’t give discounts' })).toBe('Refused · staff can’t give discounts');
  });

  it('groups by day with friendly names', () => {
    const earlier = { ...entry, id: 'b', at: new Date(2026, 11, 16, 16, 45).toISOString() };
    expect(byDay([entry, earlier]).map(([key]) => dayLabel(key, now))).toEqual(['Today', 'Wed 16 Dec']);
    expect(dayLabel('2026-12-18', now)).toBe('Yesterday');
  });
});

describe('activity filters', () => {
  it('keeps the filters in the address and reads them back', () => {
    const query = { ...NO_FILTER, who: 'Chioma', area: 'money' as const, period: 'week' as const };
    expect(queryFromParams(paramsOf(query))).toEqual(query);
    expect(queryFromParams(new URLSearchParams('area=nope&when=never&from=bad'))).toEqual(NO_FILTER);
  });

  it('knows when the list is filtered beyond a tab', () => {
    expect(isFiltered({ ...NO_FILTER, area: 'money' })).toBe(false);
    expect(isFiltered({ ...NO_FILTER, who: 'Joy' })).toBe(true);
  });

  it('says what found nothing', () => {
    expect(emptyLine({ ...NO_FILTER, who: 'Joy', area: 'settings', period: 'week' })).toBe('Joy hasn’t changed any settings in the last 7 days.');
    expect(emptyLine({ ...NO_FILTER, refusedOnly: true, period: 'today' })).toBe('No one has been refused anything today.');
  });

  it('labels picked dates', () => {
    expect(periodChip({ ...NO_FILTER, period: 'dates', from: '2026-12-14', to: '2026-12-16' })).toBe('Mon 14 Dec – Wed 16 Dec');
    expect(periodChip({ ...NO_FILTER, period: 'week' })).toBe('7 days');
  });
});
