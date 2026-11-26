export type PhoneCheck =
  | { ok: true; e164: string }
  | { ok: false; reason: 'too-short' | 'invalid' };

/**
 * Checks Nigerian mobile number input and converts it to E.164 (+234XXXXXXXXXX).
 * Accepts 0803 123 4567, 803 123 4567, +234 803 123 4567, 2348031234567, etc.
 */
export function checkNigerianPhone(input: string): PhoneCheck {
  let digits = input.replace(/\D/g, '');

  if (digits.startsWith('234')) digits = digits.slice(3);
  if (digits.startsWith('0')) digits = digits.slice(1);

  if (digits.length < 10) return { ok: false, reason: 'too-short' };

  // Nigerian mobile numbers: 10 digits after the country code, starting 70, 71, 80, 81, 90 or 91.
  if (!/^[789][01]\d{8}$/.test(digits)) return { ok: false, reason: 'invalid' };

  return { ok: true, e164: `+234${digits}` };
}

/** Formats an E.164 Nigerian number the way the designs show it: 0801 234 5678 */
export function formatPhoneForDisplay(e164: string): string {
  const match = /^\+234(\d{3})(\d{3})(\d{4})$/.exec(e164);
  if (!match) return e164;
  const [, a, b, c] = match;
  return `0${a} ${b} ${c}`;
}

/** Formats seconds as m:ss, e.g. 45 → "0:45", 892 → "14:52". */
export function formatCountdown(totalSeconds: number): string {
  const safe = Math.max(0, Math.ceil(totalSeconds));
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

/** Masks an E.164 Nigerian number for display: 0801 ••• ••78 */
export function maskPhone(e164: string): string {
  const match = /^\+234(\d{3})\d{5}(\d{2})$/.exec(e164);
  if (!match) return e164;
  const [, start, end] = match;
  return `0${start} ••• ••${end}`;
}
