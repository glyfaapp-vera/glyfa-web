// a random id for this browser, kept so the backend sees the same "installation" on every sign-in.
// clearing site data makes a new one, which the backend treats as a new device

const STORAGE_KEY = 'glyfa.deviceId';

function randomUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  // older browsers: RFC 4122 v4 from getRandomValues
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6]! & 0x0f) | 0x40;
  bytes[8] = (bytes[8]! & 0x3f) | 0x80;
  const hex = [...bytes].map((byte) => byte.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

let memoryId: string | null = null;

export function getDeviceId(): string {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved) return saved;
    const created = randomUuid();
    window.localStorage.setItem(STORAGE_KEY, created);
    return created;
  } catch {
    // storage blocked: stable for this page load at least
    memoryId ??= randomUuid();
    return memoryId;
  }
}
