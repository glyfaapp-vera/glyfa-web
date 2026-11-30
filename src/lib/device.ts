// For the "Where you are signed in" list. There's no way to tell laptop from desktop,
// and newer Android browsers report the model as "K", hence the "Android phone" fallback.

export type DeviceType = 'phone' | 'tablet' | 'computer';

export interface DeviceInfo {
  type: DeviceType;
  /** "iOS", "Android", "macOS"... */
  os: string;
  /** "Chrome", "Safari", "Samsung Internet"... */
  browser: string;
  /** display name: "iPhone", "SM-A145F", "Chrome on Windows" */
  name: string;
}

// not in TS's DOM types yet, Chromium only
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

// null when the browser hides the model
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

  // iPadOS 13+ reports as a Mac, touch points give it away
  if (/iPad/.test(ua) || (/Macintosh/.test(ua) && maxTouchPoints > 1)) {
    return { type: 'tablet', os: 'iPadOS', browser, name: 'iPad' };
  }

  if (/Android/.test(ua)) {
    // phones have "Mobile" in the UA, tablets don't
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
