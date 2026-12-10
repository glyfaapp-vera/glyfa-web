export type PhoneCheck =
  | { ok: true; e164: string }
  | { ok: false; reason: 'too-short' | 'invalid' };

/** accepts 0803..., 803..., +234 803..., 234803..., any spacing */
export function checkNigerianPhone(input: string): PhoneCheck {
  let digits = input.replace(/\D/g, '');

  if (digits.startsWith('234')) digits = digits.slice(3);
  if (digits.startsWith('0')) digits = digits.slice(1);

  if (digits.length < 10) return { ok: false, reason: 'too-short' };

  // 10 digits, prefix 70/71/80/81/90/91
  if (!/^[789][01]\d{8}$/.test(digits)) return { ok: false, reason: 'invalid' };

  return { ok: true, e164: `+234${digits}` };
}

/** +2348012345678 -> "0801 234 5678" */
export function formatPhoneForDisplay(e164: string): string {
  const match = /^\+234(\d{3})(\d{3})(\d{4})$/.exec(e164);
  if (!match) return e164;
  const [, a, b, c] = match;
  return `0${a} ${b} ${c}`;
}

/** +2348054447788 -> "0805 *** 7788", the staff sign-in (M-32) style. maskPhone is the older one */
export function maskPhoneForDisplay(e164: string): string {
  const match = /^\+234(\d{3})\d{3}(\d{4})$/.exec(e164);
  if (!match) return e164;
  return `0${match[1]} *** ${match[2]}`;
}

/** 892 -> "14:52" */
export function formatCountdown(totalSeconds: number): string {
  const safe = Math.max(0, Math.ceil(totalSeconds));
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

/** -> "0801 ••• ••78" */
export function maskPhone(e164: string): string {
  const match = /^\+234(\d{3})\d{5}(\d{2})$/.exec(e164);
  if (!match) return e164;
  const [, start, end] = match;
  return `0${start} ••• ••${end}`;
}
