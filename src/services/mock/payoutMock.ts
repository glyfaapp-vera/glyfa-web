// code 1234 works. account numbers ending 0000 fail the name check.
// "fail" in a proof filename fails the upload. review approves on the second status check

import { NIGERIAN_BANKS } from '@/data/banks';
import { AuthApiError } from '../authTypes';
import type { PayoutAccount, PayoutApi, StepUpMethod, StepUpToken } from '../payoutTypes';
import { mockAuthApi } from './authMock';
import { mockBusinessApi, mockBusinessControls } from './businessMock';
import { mockSecurityApi } from './securityMock';

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

let account: PayoutAccount = {
  bankName: 'GTBank',
  accountLast4: '1234',
  accountName: 'NGOZI OKAFOR',
  verified: true,
  maskedPhone: '0803 *** 2233',
};

const issued = new Set<string>();
const reviews = new Map<string, number>();

function token(method: StepUpMethod): StepUpToken {
  const value = `stepup_${Math.random().toString(36).slice(2, 10)}`;
  issued.add(value);
  return { token: value, method, expiresAt: new Date(Date.now() + 5 * 60_000).toISOString() };
}

function ownerOnly() {
  if (mockBusinessControls.getRole() === 'staff') throw new AuthApiError('forbidden', 'Only the owner can do this');
}

export const mockPayoutApi: PayoutApi = {
  async getPayoutAccount() {
    await wait(400);
    ownerOnly();
    return structuredClone(account);
  },

  async stepUpWithPasskey() {
    // shares the unlock mock, including its fail switch
    await mockSecurityApi.unlockWithPasskey();
    return token('passkey');
  },

  async sendStepUpCode(channel = 'whatsapp') {
    await wait(500);
    return { channel };
  },

  async verifyStepUpCode(code) {
    await wait(600);
    return code === '1234' ? token('code') : 'wrong';
  },

  async changePayoutAccount({ bankName, accountNumber }, stepUp) {
    await wait(900);
    ownerOnly();
    if (!issued.has(stepUp.token)) throw new AuthApiError('forbidden', 'Step-up check required');
    issued.delete(stepUp.token);
    if (!/^\d{10}$/.test(accountNumber)) throw new AuthApiError('server', 'Account number must be 10 digits');
    if (accountNumber.endsWith('0000')) throw new AuthApiError('not-found', 'We could not find that account');
    const { viewer } = await mockBusinessApi.getProfile();
    account = { ...account, bankName, accountLast4: accountNumber.slice(-4), verified: true };
    return {
      account: structuredClone(account),
      changedAt: new Date().toISOString(),
      actorName: viewer.displayName,
      actorRole: viewer.role,
      method: stepUp.method,
    };
  },

  async uploadRecoveryProof(_kind, file, onProgress) {
    let sent = 0;
    while (sent < 1) {
      await wait(80);
      sent = Math.min(1, sent + 0.05 + Math.random() * 0.08);
      if (file.name.toLowerCase().includes('fail') && sent > 0.5) throw new AuthApiError('network', 'Upload failed');
      onProgress?.(sent);
    }
    return { fileId: `proof_${Math.random().toString(36).slice(2, 10)}` };
  },

  async submitStepUpRecovery() {
    await wait(700);
    const reference = `SU-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
    reviews.set(reference, 0);
    return { reference };
  },

  async getStepUpRecoveryStatus(reference) {
    await wait(700);
    const checks = (reviews.get(reference) ?? 0) + 1;
    reviews.set(reference, checks);
    if (checks < 2) return { status: 'in-review' };
    const others = (await mockAuthApi.listSessions()).filter((session) => !session.isCurrent).length;
    return { status: 'approved', decidedAt: new Date().toISOString(), evidence: 'Photo ID and selfie', sessionsEnded: others };
  },

  async listBanks() {
    await wait(300);
    return NIGERIAN_BANKS.map((name, index) => ({ name, code: String(index + 1).padStart(3, '0') }));
  },

  async resolveAccount(_bankCode, accountNumber) {
    await wait(500);
    if (!/^\d{10}$/.test(accountNumber)) throw new AuthApiError('server', 'Account not found');
    return { accountName: 'Ngozi Okafor' };
  },
};
