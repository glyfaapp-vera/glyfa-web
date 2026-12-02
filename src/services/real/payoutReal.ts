// TODO(backend): proposal (see README, "Payout account and step-up"). only this file needs updating

import { getPasskey, type RequestOptionsJson } from '@/lib/passkey';
import { apiRequest, uploadWithProgress } from '../http';
import type { PayoutAccount, PayoutApi, PayoutChange, StepUpRecoveryResult, StepUpToken } from '../payoutTypes';
import { PasskeyNoMatchError } from '../securityTypes';
import { call } from './authReal';

export const realPayoutApi: PayoutApi = {
  getPayoutAccount: () => call(() => apiRequest<PayoutAccount>('/payout-account')),

  stepUpWithPasskey: () =>
    call(async () => {
      const options = await apiRequest<RequestOptionsJson>('/auth/step-up/passkey/options', { method: 'POST' });
      const assertion = await getPasskey(options);
      if (!assertion) throw new PasskeyNoMatchError();
      return apiRequest<StepUpToken>('/auth/step-up/passkey', { method: 'POST', body: assertion });
    }),

  sendStepUpCode: (channel) =>
    call(() => apiRequest<{ channel: 'whatsapp' | 'sms' }>('/auth/step-up/code', { method: 'POST', body: { channel } })),

  verifyStepUpCode: (code) =>
    call(async () => {
      const result = await apiRequest<{ status: 'ok'; stepUp: StepUpToken } | { status: 'wrong' }>(
        '/auth/step-up/verify',
        { method: 'POST', body: { code } },
      );
      return result.status === 'ok' ? result.stepUp : 'wrong';
    }),

  changePayoutAccount: (input, stepUp) =>
    call(() =>
      apiRequest<PayoutChange>('/payout-account', {
        method: 'PUT',
        // the step-up token goes in the body so the server can check it with the change
        body: { ...input, stepUpToken: stepUp.token },
      }),
    ),

  uploadRecoveryProof: (kind, file, onProgress) =>
    call(() => {
      const form = new FormData();
      form.append('file', file);
      form.append('kind', kind);
      return uploadWithProgress<{ fileId: string }>('/auth/step-up/recovery/uploads', form, { onProgress });
    }),

  submitStepUpRecovery: (fileIds) =>
    call(() => apiRequest<{ reference: string }>('/auth/step-up/recovery', { method: 'POST', body: { fileIds } })),

  getStepUpRecoveryStatus: (reference) =>
    call(() =>
      apiRequest<{ status: 'in-review' } | ({ status: 'approved' } & StepUpRecoveryResult)>(
        `/auth/step-up/recovery/${encodeURIComponent(reference)}`,
      ),
    ),
};
