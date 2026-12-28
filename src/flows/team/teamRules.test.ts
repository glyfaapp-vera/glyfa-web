import { describe, expect, it } from 'vitest';
import type { Team } from '@/services/teamTypes';
import { atStaffLimit, daysAgo, daysLeft, daysLine, firstNameOf, inviteExpired, inviteProblem, seatsUsed, shortLink } from './teamRules';

const team: Team = {
  members: [
    { id: 'm1', name: 'Ngozi', phone: '+2348031112233', role: 'owner', joinedAt: '' },
    { id: 'm2', name: 'Chioma', phone: '+2348034445566', role: 'staff', joinedAt: '' },
  ],
  invites: [{ id: 'i1', name: 'Tunde', phone: '+2348129990011', sentAt: '', expiresAt: null, link: null, setup: null }],
  plan: { name: 'Team', staffLimit: 3 },
};

describe('staff seats', () => {
  it('counts staff and pending invites, not the owner', () => {
    expect(seatsUsed(team)).toBe(2);
    expect(atStaffLimit(team)).toBe(false);
  });

  it('a pending invite can fill the last seat', () => {
    const full = { ...team, invites: [...team.invites, { id: 'i2', name: 'Ada', phone: '+2348020000001', sentAt: '', expiresAt: null, link: null, setup: null }] };
    expect(atStaffLimit(full)).toBe(true);
  });
});

describe('inviting', () => {
  it('needs a name', () => {
    expect(inviteProblem(team, '  ', '+2348020000001')).toBe('name-empty');
  });

  it('refuses numbers already on the team or already invited, including the owner', () => {
    expect(inviteProblem(team, 'Ada', '+2348034445566')).toBe('phone-taken');
    expect(inviteProblem(team, 'Ada', '+2348129990011')).toBe('phone-taken');
    expect(inviteProblem(team, 'Ada', '+2348031112233')).toBe('phone-taken');
  });

  it('accepts a new number', () => {
    expect(inviteProblem(team, 'Ada', '+2348020000001')).toBeNull();
  });
});

describe('invite timing', () => {
  const now = new Date(2026, 11, 28, 12, 0);
  it('says how long ago an invite went', () => {
    expect(daysAgo(new Date(2026, 11, 28, 8, 0).toISOString(), now)).toBe('today');
    expect(daysAgo(new Date(2026, 11, 27, 20, 0).toISOString(), now)).toBe('yesterday');
    expect(daysAgo(new Date(2026, 11, 26, 9, 0).toISOString(), now)).toBe('2 days ago');
  });

  it('knows when a link has run out, and how long it has left', () => {
    expect(inviteExpired({ expiresAt: new Date(2026, 11, 27).toISOString() }, now)).toBe(true);
    expect(inviteExpired({ expiresAt: new Date(2027, 0, 2).toISOString() }, now)).toBe(false);
    expect(inviteExpired({ expiresAt: null }, now)).toBe(false);
    expect(daysLeft(new Date(2027, 0, 2, 12, 0).toISOString(), now)).toBe(5);
    expect(daysLeft(null, now)).toBeNull();
  });
});

describe('days line', () => {
  it('joins runs of days the way the design does', () => {
    expect(daysLine(['tue', 'wed', 'thu', 'fri', 'sat'])).toBe('Tue to Sat');
    expect(daysLine(['mon', 'wed'])).toBe('Mon, Wed');
    expect(daysLine(['sun', 'mon', 'tue', 'wed', 'thu', 'fri'])).toBe('Mon to Fri, Sun');
    expect(daysLine([])).toBe('');
  });

  it('shortens links and names', () => {
    expect(shortLink('https://glyfaapp.com/join/abc')).toBe('glyfaapp.com/join/abc');
    expect(firstNameOf('Tunde Bello')).toBe('Tunde');
  });
});
