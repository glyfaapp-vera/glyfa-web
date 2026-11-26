// MOCK auth API.
// The screens call these functions; when the backend endpoints are ready,
// replace the function bodies with real fetch calls. The signatures stay the same,
// so the screens don't need to change.

import type { OtpChannel } from '@/types/auth';

export type AuthErrorCode = 'send-failed' | 'network';

export class AuthApiError extends Error {
  readonly code: AuthErrorCode;

  constructor(code: AuthErrorCode, message: string) {
    super(message);
    this.name = 'AuthApiError';
    this.code = code;
  }
}

export interface SendOtpResult {
  /** The channel the code was actually delivered on. */
  channel: OtpChannel;
}

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * Mock test numbers:
 *   ends in 0000 → both WhatsApp and SMS fail
 *   ends in 1111 → WhatsApp fails, falls back to SMS
 *   anything else → sent by WhatsApp
 */
export async function sendOtp(phone: string): Promise<SendOtpResult> {
  await wait(800);

  if (phone.endsWith('0000')) {
    throw new AuthApiError('send-failed', 'Could not deliver code by WhatsApp or SMS');
  }
  if (phone.endsWith('1111')) {
    return { channel: 'sms' };
  }
  return { channel: 'whatsapp' };
}