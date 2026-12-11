// account and recovery go live separately, see backendLive.ts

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
  signInWithPasskey: account.signInWithPasskey,
  startGoogleSignIn: account.startGoogleSignIn,
  signInWithGoogle: account.signInWithGoogle,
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

/** the real backend only sends SMS for now */
export const WHATSAPP_CODES = !isLive('auth');

/** dev-only recovery buttons, null on the real API */
export const mockControls = isLive('recovery') ? null : mockControlsImpl;
