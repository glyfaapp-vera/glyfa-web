/**
 * Normalises Nigerian mobile number input to E.164 (+234XXXXXXXXXX).
 * Accepts 0803 123 4567, 803 123 4567, +234 803 123 4567, 2348031234567, etc.
 * Returns null if the input isn't a valid Nigerian mobile number.
 */
export function toE164NG(input: string): string | null {
  let digits = input.replace(/\D/g, '');

  if (digits.startsWith('234')) digits = digits.slice(3);
  if (digits.startsWith('0')) digits = digits.slice(1);

  // Nigerian mobile numbers: 10 digits, starting 70, 71, 80, 81, 90 or 91.
  if (!/^[789][01]\d{8}$/.test(digits)) return null;

  return `+234${digits}`;
}

/** Formats an E.164 Nigerian number for display: +234 803 123 4567 */
export function formatPhoneForDisplay(e164: string): string {
  const match = /^\+234(\d{3})(\d{3})(\d{4})$/.exec(e164);
  if (!match) return e164;
  const [, a, b, c] = match;
  return `+234 ${a} ${b} ${c}`;
}