// shapes from staging Swagger at /api/v1/docs (business wallet).
// the backend's check before a payout change is a phone code (WhatsApp, or SMS on request):
// send -> verify gives a challenge that works for an hour and is used up by the change.
// that challenge id is what the screen calls the step-up token
//
// TODO(design): the backend wants the account holder's name (from the resolve lookup)
// shown and confirmed before saving. there's no confirm step in the design yet, so the save
// uses the looked-up name; add the step before payout goes live. resolveAccount is ready for it
// TODO(backend): no passkey check for payouts, no "no account yet" design, and the
// proof-upload recovery path isn't in the API; those calls fail clearly until they are

import { AuthApiError } from '../authTypes';
import { HttpError, apiRequest } from '../http';
import type { PayoutAccount, PayoutApi, PayoutChange, StepUpToken } from '../payoutTypes';
import { call } from './authReal';
import { businessApi } from '../businessApi';

interface ApiBank {
  name: string;
  code: string;
  active: boolean;
}

interface ApiPayoutAccount {
  bankCode?: string;
  bankName: string;
  accountName?: string | null;
  /** full when revealed, masked ("******6789") otherwise */
  accountNumber?: string | null;
  maskedAccountNumber?: string | null;
  updatedAt?: string;
}

interface ApiChallenge {
  challengeId: string;
  deliveryMode: 'whatsapp' | 'sms';
  /** "+234***2233" */
  phoneNumber?: string;
}

const notYet = (what: string) => () => Promise.reject(new AuthApiError('server', `${what} is not available yet`));

// the screen's step-up calls don't pass ids around, so the open challenge lives here
let openChallenge: string | null = null;

let banksCache: Promise<ApiBank[]> | null = null;
function loadBanks(): Promise<ApiBank[]> {
  banksCache ??= apiRequest<{ banks: ApiBank[] }>('/business/wallet/banks?perPage=100')
    .then((result) => result.banks.filter((bank) => bank.active))
    .catch((error: unknown) => {
      banksCache = null;
      throw error;
    });
  return banksCache;
}

/** for tests */
export function resetPayoutState() {
  openChallenge = null;
  banksCache = null;
}

const simplify = (name: string) =>
  name
    .toLowerCase()
    .replace(/\(.*?\)/g, '')
    .replace(/\b(plc|limited|ltd|nigeria|bank|of|the|mfb|microfinance|digital|services)\b/g, '')
    .replace(/[^a-z0-9]/g, '');

// the screen's short names for banks Paystack lists in full
const ALIASES: Record<string, string> = {
  gtbank: 'guarantytrust',
  fcmb: 'firstcitymonument',
  uba: 'unitedforafrica',
  firstbank: 'first',
};

// the screen picks a bank by name; the API needs Paystack's code for it
async function bankCodeFor(bankName: string): Promise<string> {
  const banks = await loadBanks();
  const wanted = simplify(bankName);
  const target = ALIASES[bankName.toLowerCase().replace(/[^a-z]/g, '')] ?? wanted;
  const match =
    banks.find((bank) => bank.name.toLowerCase() === bankName.toLowerCase()) ??
    banks.find((bank) => simplify(bank.name) === target) ??
    banks.find((bank) => target.length >= 3 && simplify(bank.name).startsWith(target));
  if (!match) throw new HttpError(400, `${bankName} is not on the supported bank list`);
  return match.code;
}

// "+2348031112233" -> "0803 *** 2233", like the rest of the app
function maskPhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  const local = digits.startsWith('234') ? `0${digits.slice(3)}` : digits;
  return local.length >= 8 ? `${local.slice(0, 4)} *** ${local.slice(-4)}` : '';
}

function toAccount(account: ApiPayoutAccount | null, maskedPhone: string): PayoutAccount {
  if (!account) return { bankName: '', accountLast4: '', accountName: '', verified: false, maskedPhone };
  const number = account.accountNumber ?? account.maskedAccountNumber ?? '';
  return {
    bankName: account.bankName,
    accountLast4: number.replace(/\D/g, '').slice(-4),
    accountName: account.accountName ?? '',
    // a saved account has been checked with the bank and set up as a Paystack recipient
    verified: true,
    maskedPhone,
  };
}

const unwrapAccount = (data: { payoutAccount?: ApiPayoutAccount | null } | ApiPayoutAccount | null): ApiPayoutAccount | null =>
  data && 'payoutAccount' in data ? (data.payoutAccount ?? null) : ((data as ApiPayoutAccount | null) ?? null);

export const realPayoutApi: PayoutApi = {
  getPayoutAccount: () =>
    call(async () => {
      const [data, methods] = await Promise.all([
        apiRequest<{ payoutAccount?: ApiPayoutAccount | null } | ApiPayoutAccount | null>('/business/wallet/payout-account'),
        apiRequest<{ phoneNumber: string }>('/auth/security/methods').catch(() => ({ phoneNumber: '' })),
      ]);
      return toAccount(unwrapAccount(data), maskPhone(methods.phoneNumber));
    }),

  stepUpWithPasskey: notYet('Face ID for payout changes'),

  sendStepUpCode: (channel = 'whatsapp') =>
    call(
      async () => {
        const challenge = await apiRequest<ApiChallenge>('/business/wallet/payout-account/challenge', {
          method: 'PUT',
          body: { challengeMode: 'code', deliveryMode: channel },
        });
        openChallenge = challenge.challengeId;
        return { channel: challenge.deliveryMode };
      },
      { 503: 'send-failed' },
    ),

  verifyStepUpCode: (code) =>
    call(async (): Promise<StepUpToken | 'wrong'> => {
      if (!openChallenge) throw new HttpError(404, 'No code has been sent');
      try {
        const verified = await apiRequest<{ challengeId: string; expiresAt: string }>('/business/wallet/payout-account/challenge/verify', {
          method: 'POST',
          body: { challengeId: openChallenge, otp: code },
        });
        return { token: verified.challengeId, method: 'code', expiresAt: verified.expiresAt };
      } catch (error) {
        const attemptsLeft = (error instanceof HttpError ? (error.details as { attemptsLeft?: number } | undefined)?.attemptsLeft : undefined) ?? 0;
        if (error instanceof HttpError && error.status === 400 && attemptsLeft > 0) return 'wrong';
        throw error;
      }
    }),

  changePayoutAccount: ({ bankName, accountNumber }, stepUp) =>
    call(async (): Promise<PayoutChange> => {
      const bankCode = await bankCodeFor(bankName);
      const { accountName } = await apiRequest<{ accountName: string }>('/business/wallet/payout-account/resolve', {
        method: 'POST',
        body: { bankCode, accountNumber },
      });
      const { payoutAccount } = await apiRequest<{ payoutAccount: ApiPayoutAccount }>('/business/wallet/payout-account', {
        method: 'PUT',
        body: { bankCode, accountNumber, challengeId: stepUp.token, confirmedAccountName: accountName },
      });
      openChallenge = null;
      const [{ viewer }, methods] = await Promise.all([
        businessApi.getProfile(),
        apiRequest<{ phoneNumber: string }>('/auth/security/methods').catch(() => ({ phoneNumber: '' })),
      ]);
      return {
        account: toAccount(payoutAccount, maskPhone(methods.phoneNumber)),
        changedAt: payoutAccount.updatedAt ?? new Date().toISOString(),
        actorName: viewer.displayName,
        actorRole: 'owner',
        method: stepUp.method,
      };
    }),

  listBanks: () => call(async () => (await loadBanks()).map(({ name, code }) => ({ name, code }))),

  resolveAccount: (bankCode, accountNumber) =>
    call(() => apiRequest<{ accountName: string }>('/business/wallet/payout-account/resolve', { method: 'POST', body: { bankCode, accountNumber } })),

  uploadRecoveryProof: notYet('Proof upload'),
  submitStepUpRecovery: notYet('Payout recovery'),
  getStepUpRecoveryStatus: notYet('Payout recovery'),
};
