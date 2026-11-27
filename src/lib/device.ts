// Works out what kind of device the app is running on, for "Where you are signed in".
//
// Browsers can tell phone, tablet and computer apart, plus the browser and system.
// They can NOT tell a laptop from a desktop: both report "a computer". Phone models are
// often hidden too (newer Android browsers report the model as "K" for privacy), so
// names fall back to "Android phone" when the model isn't available.

export type DeviceType = 'phone' | 'tablet' | 'computer';

export interface DeviceInfo {
  type: DeviceType;
  /** e.g. "iOS", "iPadOS", "Android", "Windows", "macOS" */
  os: string;
  /** e.g. "Chrome", "Safari", "Samsung Internet" */
  browser: string;
  /** Friendly name for lists, e.g. "iPhone", "SM-A145F", "Chrome on Windows" */
  name: string;
}

// Not in TypeScript's built-in types yet (Chrome/Edge only).
interface NavigatorUAData {
  mobile?: boolean;
}

function detectBrowser(ua: string): string {
  if (/Edg\//.test(ua)) return 'Edge';
  if (/OPR\/|Opera/.test(ua)) return 'Opera';
  if (/SamsungBrowser/.test(ua)) return 'Samsung Internet';
  if (/CriOS|Chrome\//.test(ua)) return 'Chrome';
  if (/FxiOS|Firefox\//.test(ua)) return 'Firefox';
  if (/Safari\//.test(ua)) return 'Safari';
  return 'Browser';
}

/** Android model from the user agent, if the browser still shares it. */
function androidModel(ua: string): string | null {
  const match = /Android [\d.]+;\s*([^;)]+?)(?:\s+Build\/[^;)]*)?[;)]/.exec(ua);
  const model = match?.[1]?.trim();
  if (!model || model === 'K' || /^wv$/i.test(model) || /^[a-z]{2}-[a-z]{2}$/i.test(model)) return null;
  return model;
}

export function detectDevice(
  ua: string = typeof navigator === 'undefined' ? '' : navigator.userAgent,
  maxTouchPoints: number = typeof navigator === 'undefined' ? 0 : navigator.maxTouchPoints ?? 0,
  uaMobile: boolean | undefined = typeof navigator === 'undefined'
    ? undefined
    : (navigator as Navigator & { userAgentData?: NavigatorUAData }).userAgentData?.mobile,
): DeviceInfo {
  const browser = detectBrowser(ua);

  if (/iPhone|iPod/.test(ua)) return { type: 'phone', os: 'iOS', browser, name: 'iPhone' };

  // iPads on iPadOS 13+ pretend to be Macs; a touch screen gives them away.
  if (/iPad/.test(ua) || (/Macintosh/.test(ua) && maxTouchPoints > 1)) {
    return { type: 'tablet', os: 'iPadOS', browser, name: 'iPad' };
  }

  if (/Android/.test(ua)) {
    // Android phones include "Mobile" in the user agent; tablets don't.
    const isPhone = uaMobile ?? /Mobile/.test(ua);
    const model = androidModel(ua);
    return isPhone
      ? { type: 'phone', os: 'Android', browser, name: model ?? 'Android phone' }
      : { type: 'tablet', os: 'Android', browser, name: model ?? 'Android tablet' };
  }

  const os = /Windows/.test(ua)
    ? 'Windows'
    : /Macintosh|Mac OS X/.test(ua)
      ? 'macOS'
      : /CrOS/.test(ua)
        ? 'ChromeOS'
        : /Linux/.test(ua)
          ? 'Linux'
          : 'computer';

  return { type: 'computer', os, browser, name: `${browser} on ${os}` };
}
