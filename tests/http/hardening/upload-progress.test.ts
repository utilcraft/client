import { afterEach, describe, expect, it, vi } from 'vitest';

import { createHttpClient } from '../../../src/http/client/create-http-client';
import { HttpErrorCode } from '../../../src/http/errors';
import type { HttpProgressEvent } from '../../../src/http/transport/adapter-types';
import { xhrHttpAdapter } from '../../../src/http/transport/xhr-adapter';
import { selectTransport } from '../../../src/http/transport/transport-selector';
import {
  MockXMLHttpRequest,
  installXhrMock,
  uninstallXhrMock,
} from '../helpers/mock-xhr';

describe('upload progress hardening', () => {
  afterEach(() => {
    uninstallXhrMock();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('reports completion through upload onload', async () => {
    installXhrMock();
    const xhr = new MockXMLHttpRequest();
    xhr.responseText = 'ok';
    xhr.response = 'ok';
    xhr.send.mockImplementation(() => {
      xhr.upload.onload?.({
        lengthComputable: true,
        loaded: 64,
        total: 64,
      } as ProgressEvent);
      queueMicrotask(() => xhr.onload?.());
    });
    vi.stubGlobal('XMLHttpRequest', vi.fn(() => xhr));

    const events: HttpProgressEvent[] = [];
    await xhrHttpAdapter.execute({
      url: 'https://example.com/upload',
      method: 'POST',
      headers: new Headers(),
      body: 'x'.repeat(64),
      signal: new AbortController().signal,
      responseType: 'text',
      onUploadProgress: (event) => events.push(event),
    });

    expect(events).toHaveLength(1);
    expect(events[0]?.percentage).toBe(100);
    expect(events[0]?.estimatedRemaining).toBe(0);
  });

  it('reports progress while aborting an upload', async () => {
    installXhrMock();
    const xhr = new MockXMLHttpRequest();
    const controller = new AbortController();
    xhr.send.mockImplementation(() => {
      xhr.upload.onprogress?.({
        lengthComputable: true,
        loaded: 4,
        total: 100,
      } as ProgressEvent);
      controller.abort();
      queueMicrotask(() => xhr.onabort?.());
    });
    vi.stubGlobal('XMLHttpRequest', vi.fn(() => xhr));

    const loaded: number[] = [];
    await expect(
      xhrHttpAdapter.execute({
        url: 'https://example.com/upload',
        method: 'POST',
        headers: new Headers(),
        body: 'data',
        signal: controller.signal,
        responseType: 'text',
        onUploadProgress: (event) => loaded.push(event.loaded),
      }),
    ).rejects.toMatchObject({ name: 'AbortError' });

    expect(loaded).toEqual([4]);
  });

  it('times out during upload when the configured timeout elapses', async () => {
    vi.useFakeTimers();
    installXhrMock();
    const xhr = new MockXMLHttpRequest();
    xhr.send.mockImplementation(() => {
      xhr.upload.onprogress?.({
        lengthComputable: true,
        loaded: 10,
        total: 1000,
      } as ProgressEvent);
    });
    vi.stubGlobal('XMLHttpRequest', vi.fn(() => xhr));

    const api = createHttpClient({
      baseURL: 'https://api.example.com',
      timeout: 500,
    });

    const progressEvents: number[] = [];
    const pending = api.post('/files', 'payload', {
      onUploadProgress: (event) => progressEvents.push(event.loaded),
    });

    await vi.advanceTimersByTimeAsync(500);

    await expect(pending).rejects.toMatchObject({ name: 'TimeoutError' });
    expect(progressEvents).toContain(10);
  });

  it('auto-selects XHR for url-encoded uploads with progress', async () => {
    installXhrMock();
    const xhr = new MockXMLHttpRequest();
    xhr.responseText = JSON.stringify({ ok: true });
    xhr.response = xhr.responseText;
    xhr.send.mockImplementation(() => {
      xhr.upload.onprogress?.({
        lengthComputable: true,
        loaded: 20,
        total: 40,
      } as ProgressEvent);
      queueMicrotask(() => xhr.onload?.());
    });
    vi.stubGlobal('XMLHttpRequest', vi.fn(() => xhr));

    const api = createHttpClient({ baseURL: 'https://api.example.com' });
    let last: HttpProgressEvent | undefined;

    await api.post(
      '/auth/token',
      { grant_type: 'password', user: 'jane' },
      {
        bodyFormat: 'url-encoded',
        onUploadProgress: (event) => {
          last = event;
        },
      },
    );

    expect(last?.percentage).toBe(50);
    expect(xhr.send).toHaveBeenCalled();
    const body = xhr.send.mock.calls[0]?.[0];
    expect(body).toBeInstanceOf(URLSearchParams);
  });

  it('rejects progress on Node-like runtimes without XMLHttpRequest', () => {
    vi.stubGlobal('XMLHttpRequest', undefined);

    expect(() =>
      selectTransport({ onUploadProgress: () => undefined }),
    ).toThrowError(
      expect.objectContaining({ code: HttpErrorCode.TRANSPORT_UNSUPPORTED }),
    );
  });
});