// screens import from here. sign up/in and sessions use the real backend when 'auth' is live in
// backendLive.ts (and VITE_USE_MOCK_API=false); recovery follows 'recovery', which isn't built yet

import type { AuthApi } from './authTypes';
import { isLive } from './backendLive';
import { mockAuthApi, mockControls as mockControlsImpl } from './mock/authMock';
import { realAuthApi } from './real/authReal';

export * from './authTypes';

const account = isLive('auth') ? realAuthApi : mockAuthApi;
const recovery = isLive('recovery') ? realAuthApi : mockAuthApi;

export const authApi: AuthApi = {
  sendSignUpOtp: account.sendSignUpOtp,
  sendSignInOtp: account.sendSignInOtp,
  verifySignUpCode: account.verifySignUpCode,
  signInWithCode: account.signInWithCode,
  createAccount: account.createAccount,
  signOut: account.signOut,
  listSessions: account.listSessions,
  signOutSession: account.signOutSession,
  signOutOtherSessions: account.signOutOtherSessions,

  resendOtpByChannel: recovery.resendOtpByChannel,
  verifyRecoveryCode: recovery.verifyRecoveryCode,
  uploadProofPhoto: recovery.uploadProofPhoto,
  submitRecovery: recovery.submitRecovery,
  getRecoveryStatus: recovery.getRecoveryStatus,
  resubmitProofPhoto: recovery.resubmitProofPhoto,
  cancelRecovery: recovery.cancelRecovery,
  sendRecoveryConfirmOtp: recovery.sendRecoveryConfirmOtp,
  completeRecovery: recovery.completeRecovery,
  getRecoveryDecision: recovery.getRecoveryDecision,
};

/** false while the real backend only sends codes by text, so SMS isn't described as a fallback */
export const WHATSAPP_CODES = !isLive('auth');

/** recovery "Dev only" buttons. null with the real API */
export const mockControls = isLive('recovery') ? null : mockControlsImpl;
