import { afterEach, describe, expect, it, vi } from 'vitest';

import { createHttpClient } from '../../../src/http/client/create-http-client';
import { HttpErrorCode } from '../../../src/http/errors';
import type {
  HttpAdapter,
  HttpAdapterRequest,
} from '../../../src/http/transport/adapter-types';
import { toAdapterHttpResponse } from '../../../src/http/transport/fetch-adapter';
import { installFetchMock, uninstallFetchMock } from '../helpers/mock-fetch';
import { installXhrMock, uninstallXhrMock } from '../helpers/mock-xhr';
import { MockXMLHttpRequest } from '../helpers/mock-xhr';

describe('transport selection integration', () => {
  afterEach(() => {
    uninstallFetchMock();
    uninstallXhrMock();
    vi.unstubAllGlobals();
  });

  it('uses XHR automatically when upload progress is requested', async () => {
    const fetchMock = installFetchMock(
      () => new Response('no', { status: 500 }),
    );
    installXhrMock();

    const xhr = new MockXMLHttpRequest();
    xhr.responseText = JSON.stringify({ uploaded: true });
    xhr.response = xhr.responseText;
    xhr.send.mockImplementation(() => {
      queueMicrotask(() => xhr.onload?.());
    });
    vi.stubGlobal(
      'XMLHttpRequest',
      vi.fn(() => xhr),
    );

    const api = createHttpClient({ baseURL: 'https://api.example.com' });
    const response = await api.post<{ uploaded: boolean }>(
      '/files',
      new FormData(),
      {
        onUploadProgress: () => undefined,
      },
    );

    expect(response.data.uploaded).toBe(true);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(xhr.send).toHaveBeenCalled();
  });

  it('rejects progress in Node when XMLHttpRequest is unavailable', async () => {
    installFetchMock(() => new Response('ok', { status: 200 }));
    vi.stubGlobal('XMLHttpRequest', undefined);

    const api = createHttpClient({ baseURL: 'https://api.example.com' });

    await expect(
      api.post('/files', new FormData(), {
        onUploadProgress: () => undefined,
      }),
    ).rejects.toMatchObject({ code: HttpErrorCode.TRANSPORT_UNSUPPORTED });
  });

  it('allows a custom adapter override', async () => {
    const adapter: HttpAdapter = {
      name: 'custom',
      execute: async (request: HttpAdapterRequest) =>
        toAdapterHttpResponse(
          new Response(JSON.stringify({ via: request.method }), {
            status: 200,
          }),
          request.url,
        ),
    };

    const api = createHttpClient({
      baseURL: 'https://api.example.com',
      adapter,
    });

    const fetchMock = installFetchMock(
      () => new Response('no', { status: 500 }),
    );
    const response = await api.get<{ via: string }>('/users');

    expect(response.data.via).toBe('GET');
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
