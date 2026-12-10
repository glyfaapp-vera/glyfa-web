import { describe, expect, it } from 'vitest';
import { icsFor } from './ics';

describe('icsFor', () => {
  const text = icsFor(
    {
      uid: 'w1',
      title: 'Braids with Chioma · Ngozi’s Hair Studio',
      location: 'Ngozi’s Hair Studio, Lekki, Lagos',
      startsAt: '2026-11-17T13:00:00.000Z',
      endsAt: '2026-11-17T16:00:00.000Z',
    },
    new Date('2026-11-16T09:00:00.000Z'),
  );

  it('writes one event in UTC', () => {
    expect(text).toContain('BEGIN:VEVENT');
    expect(text).toContain('DTSTART:20261117T130000Z');
    expect(text).toContain('DTEND:20261117T160000Z');
    expect(text).toContain('UID:w1@glyfaapp.com');
  });

  it('escapes commas and ends lines with CRLF', () => {
    expect(text).toContain('LOCATION:Ngozi’s Hair Studio\\, Lekki\\, Lagos');
    expect(text.split('\r\n')[0]).toBe('BEGIN:VCALENDAR');
  });
});
