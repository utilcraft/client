import { afterEach, describe, expect, it, vi } from 'vitest';

import { NetworkError } from '../../../src/http/errors';
import { xhrHttpAdapter } from '../../../src/http/transport/xhr-adapter';
import {
  MockXMLHttpRequest,
  installXhrMock,
  uninstallXhrMock,
} from '../helpers/mock-xhr';

describe('xhrHttpAdapter', () => {
  afterEach(() => {
    uninstallXhrMock();
  });

  it('sends prepared requests and normalizes responses', async () => {
    installXhrMock();
    const xhr = new MockXMLHttpRequest();
    xhr.responseText = JSON.stringify({ ok: true });
    xhr.response = xhr.responseText;
    xhr.send.mockImplementation(() => {
      queueMicrotask(() => xhr.onload?.());
    });
    vi.stubGlobal(
      'XMLHttpRequest',
      vi.fn(() => xhr),
    );

    const response = await xhrHttpAdapter.execute({
      url: 'https://example.com/files',
      method: 'POST',
      headers: new Headers({ 'X-Test': '1' }),
      body: 'payload',
      signal: new AbortController().signal,
      responseType: 'json',
    });

    expect(response.status).toBe(200);
    expect(await response.text()).toBe(JSON.stringify({ ok: true }));
    expect(xhr.setRequestHeader).toHaveBeenCalledWith('x-test', '1');
  });

  it('reports upload progress events', async () => {
    installXhrMock();
    const xhr = new MockXMLHttpRequest();
    xhr.responseText = 'ok';
    xhr.response = 'ok';
    xhr.send.mockImplementation(() => {
      xhr.upload.onprogress?.({
        lengthComputable: true,
        loaded: 50,
        total: 100,
      } as ProgressEvent);
      queueMicrotask(() => xhr.onload?.());
    });
    vi.stubGlobal(
      'XMLHttpRequest',
      vi.fn(() => xhr),
    );

    const progress: number[] = [];
    await xhrHttpAdapter.execute({
      url: 'https://example.com/upload',
      method: 'POST',
      headers: new Headers(),
      signal: new AbortController().signal,
      responseType: 'text',
      onUploadProgress: (event) => {
        if (event.percentage !== undefined) {
          progress.push(event.percentage);
        }
      },
    });

    expect(progress).toEqual([50]);
  });

  it('rejects status 0 as a network failure', async () => {
    installXhrMock();
    const xhr = new MockXMLHttpRequest();
    xhr.status = 0;
    xhr.send.mockImplementation(() => {
      queueMicrotask(() => xhr.onload?.());
    });
    vi.stubGlobal(
      'XMLHttpRequest',
      vi.fn(() => xhr),
    );

    await expect(
      xhrHttpAdapter.execute({
        url: 'https://example.com',
        method: 'GET',
        headers: new Headers(),
        signal: new AbortController().signal,
        responseType: 'text',
      }),
    ).rejects.toBeInstanceOf(NetworkError);
  });

  it('aborts with AbortError when the signal aborts', async () => {
    installXhrMock();
    const xhr = new MockXMLHttpRequest();
    xhr.send.mockImplementation(() => {
      queueMicrotask(() => xhr.onabort?.());
    });
    vi.stubGlobal(
      'XMLHttpRequest',
      vi.fn(() => xhr),
    );

    const controller = new AbortController();
    const pending = xhrHttpAdapter.execute({
      url: 'https://example.com',
      method: 'GET',
      headers: new Headers(),
      signal: controller.signal,
      responseType: 'text',
    });

    controller.abort();

    await expect(pending).rejects.toMatchObject({ name: 'AbortError' });
    expect(xhr.abort).toHaveBeenCalled();
  });
});
