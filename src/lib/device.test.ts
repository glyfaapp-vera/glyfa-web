import { describe, expect, it } from 'vitest';
import { detectDevice } from './device';

const UA = {
  iphone:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1',
  ipadDesktopMode:
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15',
  samsungWithModel:
    'Mozilla/5.0 (Linux; Android 14; SM-A145F) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/26.0 Chrome/122.0.0.0 Mobile Safari/537.36',
  androidHiddenModel:
    'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
  androidTablet:
    'Mozilla/5.0 (Linux; Android 13; SM-X200) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  windowsEdge:
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0',
  macChrome:
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
};

describe('detectDevice', () => {
  it('recognises an iPhone', () => {
    expect(detectDevice(UA.iphone, 5)).toEqual({ type: 'phone', os: 'iOS', browser: 'Safari', name: 'iPhone' });
  });

  it('spots an iPad pretending to be a Mac by its touch screen', () => {
    expect(detectDevice(UA.ipadDesktopMode, 5).type).toBe('tablet');
    expect(detectDevice(UA.ipadDesktopMode, 0).type).toBe('computer');
  });

  it('uses the Android model when the browser shares it', () => {
    expect(detectDevice(UA.samsungWithModel, 5)).toEqual({
      type: 'phone',
      os: 'Android',
      browser: 'Samsung Internet',
      name: 'SM-A145F',
    });
  });

  it('falls back to "Android phone" when the model is hidden', () => {
    expect(detectDevice(UA.androidHiddenModel, 5).name).toBe('Android phone');
  });

  it('treats Android without "Mobile" as a tablet', () => {
    expect(detectDevice(UA.androidTablet, 5).type).toBe('tablet');
  });

  it('trusts the browser hint about mobile when there is one', () => {
    expect(detectDevice(UA.androidTablet, 5, true).type).toBe('phone');
  });

  it('names computers by browser and system', () => {
    expect(detectDevice(UA.windowsEdge, 0)).toEqual({
      type: 'computer',
      os: 'Windows',
      browser: 'Edge',
      name: 'Edge on Windows',
    });
    expect(detectDevice(UA.macChrome, 0).name).toBe('Chrome on macOS');
  });
});
