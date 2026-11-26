export type PhoneCheck =
  | { ok: true; e164: string }
  | { ok: false; reason: 'too-short' | 'invalid' };

/**
 * Checks Nigerian mobile number and converts it to E.164 (+234XXXXXXXXXX)
 * it also accepts 0803 123 4567, 803 123 4567, +234 803 123 4567, 2348031234567
 */
export function checkNigerianPhone(input: string): PhoneCheck {
  let digits = input.replace(/\D/g, '');

  if (digits.startsWith('234')) digits = digits.slice(3);
  if (digits.startsWith('0')) digits = digits.slice(1);

  if (digits.length < 10) return { ok: false, reason: 'too-short' };

  if (!/^[789][01]\d{8}$/.test(digits)) return { ok: false, reason: 'invalid' };

  return { ok: true, e164: `+234${digits}` };
}

/** Formats an E.164 Nigerian number */
export function formatPhoneForDisplay(e164: string): string {
  const match = /^\+234(\d{3})(\d{3})(\d{4})$/.exec(e164);
  if (!match) return e164;
  const [, a, b, c] = match;
  return `0${a} ${b} ${c}`;
}

/** Formats seconds as m:ss e.g 45 → "0:45", 892 → "14:52" */
export function formatCountdown(totalSeconds: number): string {
  const safe = Math.max(0, Math.ceil(totalSeconds));
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}
