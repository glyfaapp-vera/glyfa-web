import { describe, expect, it } from 'vitest';
import type { Team } from '@/services/teamTypes';
import { atStaffLimit, inviteProblem, seatsUsed } from './teamRules';

const team: Team = {
  members: [
    { id: 'm1', name: 'Ngozi', phone: '+2348031112233', role: 'owner', joinedAt: '' },
    { id: 'm2', name: 'Chioma', phone: '+2348034445566', role: 'staff', joinedAt: '' },
  ],
  invites: [{ id: 'i1', name: 'Tunde', phone: '+2348129990011', sentAt: '' }],
  plan: { name: 'Team', staffLimit: 3 },
};

describe('staff seats', () => {
  it('counts staff and pending invites, not the owner', () => {
    expect(seatsUsed(team)).toBe(2);
    expect(atStaffLimit(team)).toBe(false);
  });

  it('a pending invite can fill the last seat', () => {
    const full = { ...team, invites: [...team.invites, { id: 'i2', name: 'Ada', phone: '+2348020000001', sentAt: '' }] };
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
