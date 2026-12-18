// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { BackupOwnerApi } from '../backupOwnerTypes';
import { daysLeft } from '@/flows/backupOwner/TakeoverAlert';
import { timeWith } from '@/flows/backupOwner/BackupOwnerPage';

let api: BackupOwnerApi;
let setRole: (role: 'owner' | 'staff') => void;

beforeEach(async () => {
  window.localStorage.clear();
  vi.resetModules();
  ({ mockBackupOwnerApi: api } = await import('./backupOwnerMock'));
  ({ setRole } = (await import('./businessMock')).mockBusinessControls);
  setRole('owner');
  return () => vi.useRealTimers();
});

const proof = [new File(['x'], 'letter.pdf')];

describe('backup owner', { timeout: 15_000 }, () => {
  it('starts with none, and a team member accepts', async () => {
    expect(await api.getBackupOwner()).toBeNull();
    const owner = await api.chooseBackupOwner({ memberId: 'm2' });
    expect(owner).toMatchObject({ name: 'Chioma', status: 'accepted' });
    expect(await api.getBackupOwner()).toEqual(owner);
  });

  it('waits for someone picked by phone number', async () => {
    expect(await api.chooseBackupOwner({ phone: '+2348091234567' })).toMatchObject({ status: 'invited', memberId: null });
  });

  it('lets only the backup owner ask, and tells the owner', async () => {
    setRole('staff');
    await expect(api.requestTakeover({ reason: 'unreachable', details: 'Gone', proof })).rejects.toMatchObject({ code: 'forbidden' });
    setRole('owner');
    await api.chooseBackupOwner({ memberId: 'm2' });
    setRole('staff');
    expect((await api.getMyBackupRole()).isBackup).toBe(true);
    const request = await api.requestTakeover({ reason: 'unreachable', details: ' Number off since October ', proof });
    expect(request).toMatchObject({ status: 'waiting', details: 'Number off since October', proofCount: 1 });
    setRole('owner');
    expect(await api.getPendingTakeover()).toMatchObject({ id: request.id });
    expect(daysLeft(request)).toBe(7);
  });

  it('stops when the owner says so', async () => {
    await api.chooseBackupOwner({ memberId: 'm2' });
    setRole('staff');
    const request = await api.requestTakeover({ reason: 'left', details: 'Left', proof });
    setRole('owner');
    await api.stopTakeover(request.id);
    expect(await api.getPendingTakeover()).toBeNull();
    setRole('staff');
    expect((await api.getMyBackupRole()).request?.status).toBe('stopped');
  });

  it('goes to glyfa after 7 days without a reply', async () => {
    await api.chooseBackupOwner({ memberId: 'm2' });
    setRole('staff');
    await api.requestTakeover({ reason: 'unreachable', details: 'Gone', proof });
    vi.useFakeTimers({ toFake: ['Date'], now: Date.now() + 8 * 86_400_000 });
    expect((await api.getMyBackupRole()).request?.status).toBe('reviewing');
  });
});

describe('time with the business', () => {
  it('reads in months, then years', () => {
    const now = new Date(2026, 11, 18);
    expect(timeWith(new Date(2026, 11, 6).toISOString(), now)).toBeNull();
    expect(timeWith(new Date(2026, 6, 18).toISOString(), now)).toBe('5 months');
    expect(timeWith(new Date(2024, 10, 1).toISOString(), now)).toBe('2 years');
  });
});
