import { beforeEach, describe, expect, it } from 'vitest';
import { maskPhoneForDisplay } from '@/lib/phone';
import { formatSignInWhen } from '@/lib/time';
import { mockAuthApi } from '@/services/mock/authMock';
import { mockBusinessControls } from '@/services/mock/businessMock';
import { MOCK_INVITE_ID, mockTeamApi } from '@/services/mock/teamMock';

const CHIOMA = '+2348031112233';

beforeEach(() => {
  window.localStorage.clear();
  mockBusinessControls.setRole('owner');
});

describe('staff sign-in helpers', () => {
  it('masks a number the way the staff code screen shows it', () => {
    expect(maskPhoneForDisplay('+2348054447788')).toBe('0805 *** 7788');
    expect(maskPhoneForDisplay('not a number')).toBe('not a number');
  });

  it('says when a phone was last used', () => {
    // vitest pins TZ to Africa/Lagos
    const now = new Date('2026-11-27T12:00:00Z');
    expect(formatSignInWhen('2026-11-27T08:12:00Z', now)).toBe('today at 09:12');
    expect(formatSignInWhen('2026-11-26T17:40:00Z', now)).toBe('yesterday at 18:40');
    expect(formatSignInWhen('2026-11-12T15:05:00Z', now)).toBe('12 Nov at 16:05');
  });
});

describe('joining from an invite (mock)', () => {
  it('opens the invite and refuses a link that does not exist', async () => {
    await expect(mockTeamApi.getInvite(MOCK_INVITE_ID)).resolves.toMatchObject({ staffName: 'Chioma', ownerName: 'Ngozi' });
    await expect(mockTeamApi.getInvite('nope')).rejects.toMatchObject({ code: 'not-found' });
  });

  it('only sends a code to the number the owner added', async () => {
    await expect(mockTeamApi.sendJoinCode({ invitationId: MOCK_INVITE_ID, phone: '+2348054447789' })).rejects.toMatchObject({ code: 'not-found' });
    await expect(mockTeamApi.sendJoinCode({ invitationId: MOCK_INVITE_ID, phone: CHIOMA })).resolves.toMatchObject({ channel: 'whatsapp' });
  });

  it('signs them in as staff with the right code, and counts down from 5 tries', async () => {
    await expect(mockTeamApi.joinWithCode({ invitationId: MOCK_INVITE_ID, phone: '+2348000000001', code: '9999' })).resolves.toEqual({
      status: 'wrong',
      attemptsRemaining: 4,
    });
    const joined = await mockTeamApi.joinWithCode({ invitationId: MOCK_INVITE_ID, phone: CHIOMA, code: '1234' });
    expect(joined).toMatchObject({ status: 'verified', value: { session: { user: { displayName: 'Chioma' } } } });
    expect(mockBusinessControls.getRole()).toBe('staff');
  });
});

describe('one phone at a time (mock)', () => {
  it('tells staff they are signed in on another phone', async () => {
    const result = await mockAuthApi.signInWithCode(CHIOMA, '1234');
    expect(result).toMatchObject({ status: 'verified', value: { otherPhone: { deviceName: 'Samsung Galaxy A14', ownerName: 'Ngozi' } } });
    expect(mockBusinessControls.getRole()).toBe('staff');
  });

  it('owners are not asked', async () => {
    const result = await mockAuthApi.signInWithCode('+2348012345678', '1234');
    expect(result.status === 'verified' && result.value.otherPhone).toBeFalsy();
    expect(mockBusinessControls.getRole()).toBe('owner');
  });

  it("lets the owner see and end a staff member's sign-in", async () => {
    const before = await mockTeamApi.getStaffSignIn('m2');
    expect(before.devices[0]).toMatchObject({ deviceName: 'iPhone 12', status: 'active', faceIdOn: true });
    expect(before.devices[1]).toMatchObject({ status: 'signed-out', movedTo: 'iPhone 12' });
    const after = await mockTeamApi.signStaffOut('m2');
    expect(after.devices.every((device) => device.status === 'signed-out')).toBe(true);
  });

  it('staff cannot see anyone’s sign-in', async () => {
    mockBusinessControls.setRole('staff');
    await expect(mockTeamApi.getStaffSignIn('m3')).rejects.toMatchObject({ code: 'forbidden' });
  });
});
