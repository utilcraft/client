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

  it('delivers normalized upload metrics for FormData via XHR', async () => {
    installXhrMock();
    const xhr = new MockXMLHttpRequest();
    xhr.responseText = JSON.stringify({ uploaded: true });
    xhr.response = xhr.responseText;
    xhr.send.mockImplementation((_body) => {
      xhr.upload.onprogress?.({
        lengthComputable: true,
        loaded: 50,
        total: 100,
      } as ProgressEvent);
      queueMicrotask(() => xhr.onload?.());
    });
    vi.stubGlobal('XMLHttpRequest', vi.fn(() => xhr));

    const api = createHttpClient({ baseURL: 'https://api.example.com' });
    let progress: {
      loaded: number;
      percentage?: number;
      speed: number;
    } | undefined;

    await api.post('/files', new FormData(), {
      onUploadProgress: (event) => {
        progress = {
          loaded: event.loaded,
          percentage: event.percentage,
          speed: event.speed,
        };
      },
    });

    expect(progress?.loaded).toBe(50);
    expect(progress?.percentage).toBe(50);
    expect(progress?.speed).toBeGreaterThanOrEqual(0);
    expect(xhr.send.mock.calls[0]?.[0]).toBeInstanceOf(FormData);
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

  it('sends bracket-notated FormData bodies via Fetch', async () => {
    const fetchMock = installFetchMock(
      () => new Response(JSON.stringify({ ok: true }), { status: 200 }),
    );

    const api = createHttpClient({ baseURL: 'https://api.example.com' });
    await api.post(
      '/upload',
      {
        name: 'John',
        profile: { city: 'Mumbai' },
        tags: ['admin', 'dev'],
      },
      { bodyFormat: 'form-data' },
    );

    const init = fetchMock.mock.calls[0]?.[1] as RequestInit;
    const body = init.body as FormData;
    expect(body.get('name')).toBe('John');
    expect(body.get('profile[city]')).toBe('Mumbai');
    expect(body.get('tags[0]')).toBe('admin');
    expect(body.get('tags[1]')).toBe('dev');
    const headers = new Headers(init.headers);
    expect(headers.has('Content-Type')).toBe(false);
  });

  it('sends bracket-notated FormData bodies via XHR', async () => {
    installXhrMock();
    const xhr = new MockXMLHttpRequest();
    xhr.responseText = JSON.stringify({ ok: true });
    xhr.response = xhr.responseText;
    xhr.send.mockImplementation(() => {
      queueMicrotask(() => xhr.onload?.());
    });
    vi.stubGlobal('XMLHttpRequest', vi.fn(() => xhr));

    const api = createHttpClient({
      baseURL: 'https://api.example.com',
      transport: 'xhr',
    });

    await api.post<{ ok: boolean }>(
      '/upload',
      { tags: ['a', 'b'] },
      { bodyFormat: 'form-data' },
    );

    expect(xhr.send).toHaveBeenCalled();
    const sent = xhr.send.mock.calls[0]?.[0] as FormData;
    expect(sent.get('tags[0]')).toBe('a');
    expect(sent.get('tags[1]')).toBe('b');
  });

  it('sends URL-encoded bodies with repeated array keys via Fetch', async () => {
    const fetchMock = installFetchMock(
      () => new Response(JSON.stringify({ ok: true }), { status: 200 }),
    );

    const api = createHttpClient({ baseURL: 'https://api.example.com' });
    const params = new URLSearchParams();
    params.append('grant_type', 'password');
    params.append('username', 'john');

    await api.post('/auth/token', params);

    const init = fetchMock.mock.calls[0]?.[1] as RequestInit;
    expect(init.body).toBe(params);
    expect(String(init.body)).toBe('grant_type=password&username=john');
    const headers = new Headers(init.headers);
    expect(headers.get('Content-Type')).toBe(
      'application/x-www-form-urlencoded;charset=UTF-8',
    );
  });

  it('sends nested url-encoded object bodies via XHR', async () => {
    installXhrMock();
    const xhr = new MockXMLHttpRequest();
    xhr.responseText = JSON.stringify({ ok: true });
    xhr.response = xhr.responseText;
    xhr.send.mockImplementation(() => {
      queueMicrotask(() => xhr.onload?.());
    });
    vi.stubGlobal('XMLHttpRequest', vi.fn(() => xhr));

    const api = createHttpClient({
      baseURL: 'https://api.example.com',
      transport: 'xhr',
    });

    await api.post<{ ok: boolean }>(
      '/login',
      { user: 'jane', roles: ['a', 'b'] },
      { bodyFormat: 'url-encoded' },
    );

    expect(xhr.send).toHaveBeenCalled();
    const sent = xhr.send.mock.calls[0]?.[0] as URLSearchParams;
    expect(sent.get('user')).toBe('jane');
    expect(sent.getAll('roles')).toEqual(['a', 'b']);
  });
});
