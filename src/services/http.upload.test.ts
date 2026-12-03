import { afterEach, describe, expect, it, vi } from 'vitest';
import { HttpError, NetworkError, uploadWithProgress } from './http';

// minimal XMLHttpRequest stand-in: tests drive progress and the response by hand
class FakeXhr {
  static last: FakeXhr;
  upload: { onprogress: ((event: { lengthComputable: boolean; loaded: number; total: number }) => void) | null } = {
    onprogress: null,
  };
  status = 0;
  responseText = '';
  timeout = 0;
  withCredentials = false;
  headers: Record<string, string> = {};
  method = '';
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  ontimeout: (() => void) | null = null;
  constructor() {
    FakeXhr.last = this;
  }
  open(method: string) {
    this.method = method;
  }
  setRequestHeader(name: string, value: string) {
    this.headers[name] = value;
  }
  send() {}
}

afterEach(() => vi.unstubAllGlobals());

describe('uploadWithProgress', () => {
  it('reports progress, then resolves with the JSON body', async () => {
    vi.stubGlobal('XMLHttpRequest', FakeXhr);
    const seen: number[] = [];
    const request = uploadWithProgress<{ fileId: string }>('/business/logo', new FormData(), {
      onProgress: (fraction) => seen.push(fraction),
    });
    const xhr = FakeXhr.last;
    xhr.upload.onprogress?.({ lengthComputable: true, loaded: 25, total: 100 });
    xhr.upload.onprogress?.({ lengthComputable: true, loaded: 80, total: 100 });
    xhr.status = 201;
    xhr.responseText = '{"fileId":"logo_1"}';
    xhr.onload?.();

    await expect(request).resolves.toEqual({ fileId: 'logo_1' });
    expect(seen).toEqual([0.25, 0.8, 1]);
    expect(xhr.withCredentials).toBe(true);
    expect(xhr.headers.Accept).toBe('application/json');
  });

  it('turns an error response into an HttpError with the backend code', async () => {
    vi.stubGlobal('XMLHttpRequest', FakeXhr);
    const request = uploadWithProgress('/business/logo', new FormData());
    const xhr = FakeXhr.last;
    xhr.status = 413;
    xhr.responseText = '{"error":{"code":"FILE_TOO_LARGE","message":"Too big"}}';
    xhr.onload?.();

    await expect(request).rejects.toMatchObject({ status: 413, code: 'FILE_TOO_LARGE' });
    await expect(request).rejects.toBeInstanceOf(HttpError);
  });

  it('can PUT, and returns only `data` from the envelope', async () => {
    vi.stubGlobal('XMLHttpRequest', FakeXhr);
    const request = uploadWithProgress('/business/logo', new FormData(), { method: 'PUT' });
    const xhr = FakeXhr.last;
    expect(xhr.method).toBe('PUT');
    xhr.status = 200;
    xhr.responseText = '{"success":true,"message":"ok","data":{"business":{"logo":"https://x/logo.webp"}}}';
    xhr.onload?.();
    await expect(request).resolves.toEqual({ business: { logo: 'https://x/logo.webp' } });
  });

  it('turns a dropped connection and a timeout into NetworkErrors', async () => {
    vi.stubGlobal('XMLHttpRequest', FakeXhr);
    const dropped = uploadWithProgress('/x', new FormData());
    FakeXhr.last.onerror?.();
    await expect(dropped).rejects.toBeInstanceOf(NetworkError);

    const slow = uploadWithProgress('/x', new FormData());
    FakeXhr.last.ontimeout?.();
    await expect(slow).rejects.toMatchObject({ timedOut: true });
  });
});
