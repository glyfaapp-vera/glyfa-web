import { describe, expect, it } from 'vitest';
import { formatDateTime, formatDayTime, formatRelative, formatTime } from './time';

// vitest config pins TZ to Africa/Lagos (UTC+1)
const NOW = Date.parse('2026-11-27T12:00:00Z');
const ago = (seconds: number) => new Date(NOW - seconds * 1000).toISOString();

describe('formatRelative', () => {
  it.each([
    [10, 'just now'],
    [60, '1 minute ago'],
    [5 * 60, '5 minutes ago'],
    [60 * 60, '1 hour ago'],
    [3 * 60 * 60, '3 hours ago'],
    [24 * 60 * 60, 'yesterday'],
    [2 * 24 * 60 * 60, '2 days ago'],
    [6 * 24 * 60 * 60, '6 days ago'],
  ])('%i seconds ago reads "%s"', (seconds, expected) => {
    expect(formatRelative(ago(seconds), NOW)).toBe(expected);
  });

  it('shows the date after a week', () => {
    expect(formatRelative('2026-11-18T08:12:00Z', NOW)).toBe('18 Nov');
  });

  it('treats a time slightly in the future as just now', () => {
    expect(formatRelative(ago(-30), NOW)).toBe('just now');
  });
});

describe('formatDateTime and formatTime', () => {
  it('use the local time zone and lowercase am/pm', () => {
    expect(formatDateTime('2026-11-18T08:12:00Z')).toBe('18 Nov, 9:12 am');
    expect(formatTime('2026-11-18T15:41:00Z')).toBe('4:41 pm');
  });
});

describe('formatDayTime', () => {
  const now = new Date(NOW);

  it('says Today for changes made today', () => {
    expect(formatDayTime('2026-11-27T09:42:00Z', now)).toBe('Today, 10:42');
  });

  it('shows the date for older changes', () => {
    expect(formatDayTime('2026-11-12T15:05:00Z', now)).toBe('12 Nov, 16:05');
  });
});
