// shapes from Swagger and staging on 2026-12-30: GET /business/backup-owner, assignments, takeovers

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { writeStoredSession } from '@/session/sessionStore';
import { realBackupOwnerApi, toTakeover } from './backupOwnerReal';

function jsonResponse(status: number, body: unknown) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}
const ok = (data: unknown) => jsonResponse(200, { success: true, message: 'ok', data });
const fail = (statusCode: number, message: string) => jsonResponse(statusCode, { success: false, statusCode, error: 'Error', message });
const page = (key: string, items: unknown[]) => ok({ [key]: items, pagination: { page: 1, limit: 100, total: items.length, totalPages: items.length ? 1 : 0 } });
const chioma = { memberId: 'm2', name: 'Chioma', roleInBusiness: 'Stylist', profilePicture: null, acceptedAt: '2027-01-20T10:00:00.000Z' };

let fetchMock: ReturnType<typeof vi.fn>;
beforeEach(() => {
  fetchMock = vi.fn();
  vi.stubGlobal('fetch', fetchMock);
  writeStoredSession({ token: 'access', refreshToken: 'refresh', user: { displayName: 'Amina' } });
});
const call = (index: number) => {
  const [url, init] = fetchMock.mock.calls.at(index) as [string, RequestInit];
  return { url, method: init.method ?? 'GET', body: init.body };
};

describe('backup owner', () => {
  it('reads no backup owner, then one still to accept', async () => {
    fetchMock.mockResolvedValueOnce(ok({ backupOwner: null }));
    await expect(realBackupOwnerApi.getBackupOwner()).resolves.toBeNull();
    fetchMock.mockResolvedValueOnce(ok({ backupOwner: { ...chioma, acceptedAt: null } }));
    await expect(realBackupOwnerApi.getBackupOwner()).resolves.toMatchObject({ memberId: 'm2', name: 'Chioma', status: 'invited', acceptedAt: null });
  });

  it('offers active staff only and assigns by member id', async () => {
    fetchMock.mockResolvedValueOnce(
      ok({
        staffMembers: [
          { id: 'o1', name: 'Amina', role: 'OWNER', status: 'ACTIVE', joinedAt: null, createdAt: '2026-01-01' },
          { id: 'm2', name: 'Chioma', role: 'STAFF', roleInBusiness: 'Stylist', status: 'ACTIVE', joinedAt: '2026-03-01', createdAt: '2026-02-01' },
          { id: 'm3', name: 'Tunde', role: 'STAFF', status: 'PENDING', joinedAt: null, createdAt: '2026-04-01' },
        ],
      }),
    );
    await expect(realBackupOwnerApi.listCandidates()).resolves.toEqual([{ memberId: 'm2', name: 'Chioma', title: 'Stylist', joinedAt: '2026-03-01' }]);

    fetchMock.mockResolvedValueOnce(ok({})).mockResolvedValueOnce(ok({ backupOwner: chioma }));
    await expect(realBackupOwnerApi.chooseBackupOwner({ memberId: 'm2' })).resolves.toMatchObject({ status: 'accepted' });
    expect(call(1)).toMatchObject({ method: 'PUT', body: JSON.stringify({ memberId: 'm2' }) });

    fetchMock.mockResolvedValueOnce(fail(409, 'The selected person already owns a business'));
    await expect(realBackupOwnerApi.chooseBackupOwner({ memberId: 'm2' })).rejects.toMatchObject({ code: 'conflict' });
    await expect(realBackupOwnerApi.chooseBackupOwner({ phone: '+2348031112233' })).rejects.toBeTruthy();
  });

  it('reads takeover statuses, and drops one glyfa turned down', () => {
    const item = { id: 't1', reason: 'owner_unreachable' as const, otherReason: 'No reply for weeks', createdAt: '2027-01-20T10:00:00.000Z', ownerResponseDeadlineAt: '2027-01-27T10:00:00.000Z' };
    expect(toTakeover({ ...item, status: 'owner_response_window' }, 'Chioma')).toMatchObject({ status: 'waiting', reason: 'unreachable', details: 'No reply for weeks', byName: 'Chioma', proofCount: 1, stopBy: item.ownerResponseDeadlineAt });
    expect(toTakeover({ ...item, status: 'pending_admin_review' })?.status).toBe('reviewing');
    expect(toTakeover({ ...item, status: 'declined' })?.status).toBe('stopped');
    expect(toTakeover({ ...item, status: 'rejected' })).toBeNull();
  });

  it('finds a pending request for the owner and declines it', async () => {
    fetchMock.mockResolvedValueOnce(page('requests', [{ id: 't1', status: 'owner_response_window', ownerResponseDeadlineAt: '2027-01-27T10:00:00.000Z' }])).mockResolvedValueOnce(ok({ backupOwner: chioma }));
    await expect(realBackupOwnerApi.getPendingTakeover()).resolves.toMatchObject({ id: 't1', byName: 'Chioma', sentAt: '2027-01-20T10:00:00.000Z' });
    expect(call(0).url).toContain('status=owner_response_window');

    fetchMock.mockResolvedValueOnce(ok({}));
    await realBackupOwnerApi.stopTakeover('t1');
    expect(call(2)).toMatchObject({ method: 'POST' });
    expect(call(2).url).toContain('/business/takeovers/t1/decline');
  });

  it('a staff member is the backup owner once they have accepted, and asks with one proof file', async () => {
    const assignment = { businessId: 'b1', businessName: 'Acetekh', ownerName: 'Amina', acceptedAt: '2027-01-20T10:00:00.000Z' };
    fetchMock.mockImplementation((url: string) => Promise.resolve(url.includes('/assignments') ? page('assignments', [assignment]) : page('requests', [])));
    await expect(realBackupOwnerApi.getMyBackupRole()).resolves.toEqual({ isBackup: true, ownerName: 'Amina', businessName: 'Acetekh', request: null });

    fetchMock.mockReset();
    fetchMock
      .mockResolvedValueOnce(page('assignments', [assignment]))
      .mockResolvedValueOnce(jsonResponse(201, { success: true, message: 'sent', data: { id: 't9', status: 'owner_response_window', ownerResponseDeadlineAt: '2027-01-27T10:00:00.000Z' } }));
    const proof = new File(['x'], 'letter.pdf', { type: 'application/pdf' });
    await expect(realBackupOwnerApi.requestTakeover({ reason: 'left', details: ' Moved abroad ', proof: [proof] })).resolves.toMatchObject({ id: 't9', status: 'waiting', reason: 'left', details: 'Moved abroad' });
    const sent = call(1);
    expect(sent.url).toContain('/business/b1/takeovers');
    const form = sent.body as FormData;
    expect(form.get('reason')).toBe('owner_left_business');
    expect(form.get('otherReason')).toBe('Moved abroad');
    expect((form.get('proof') as File).name).toBe('letter.pdf');
  });

  it('is not the backup owner before accepting', async () => {
    fetchMock.mockImplementation((url: string) => Promise.resolve(url.includes('/assignments') ? page('assignments', [{ businessId: 'b1', businessName: 'Acetekh', ownerName: 'Amina', acceptedAt: null }]) : page('requests', [])));
    await expect(realBackupOwnerApi.getMyBackupRole()).resolves.toMatchObject({ isBackup: false });
  });
});
