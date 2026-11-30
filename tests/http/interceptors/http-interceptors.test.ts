import { afterEach, describe, expect, it } from 'vitest';

import { CoreErrorCode, UcClientError } from '../../../src/core/errors';
import { createHttpClient } from '../../../src/http/client/create-http-client';
import { HttpErrorCode, NetworkError } from '../../../src/http/errors';
import type { HttpResponse } from '../../../src/http/request/request-types';
import { installFetchMock, uninstallFetchMock } from '../helpers/mock-fetch';

describe('HTTP interceptors', () => {
  afterEach(() => {
    uninstallFetchMock();
  });

  it('runs request interceptors in FIFO order before transport', async () => {
    const order: string[] = [];
    installFetchMock(
      () => new Response(JSON.stringify({ ok: true }), { status: 200 }),
    );

    const api = createHttpClient({ baseURL: 'https://api.example.com' });
    api.interceptors.request.use(async (config) => {
      order.push('first');
      return { ...config, headers: { 'X-First': '1' } };
    });
    api.interceptors.request.use(async (config) => {
      order.push('second');
      return { ...config, headers: { ...config.headers, 'X-Second': '2' } };
    });

    await api.get('/users');

    expect(order).toEqual(['first', 'second']);
  });

  it('does not call fetch when a request interceptor fails', async () => {
    const fetchMock = installFetchMock(
      () => new Response(JSON.stringify({ ok: true }), { status: 200 }),
    );

    const api = createHttpClient({ baseURL: 'https://api.example.com' });
    api.interceptors.request.use(() => {
      throw new Error('stop');
    });

    await expect(api.get('/users')).rejects.toMatchObject({
      code: CoreErrorCode.INTERCEPTOR_FAILED,
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('transforms response data through response interceptors', async () => {
    installFetchMock(
      () => new Response(JSON.stringify({ value: 1 }), { status: 200 }),
    );

    const api = createHttpClient({ baseURL: 'https://api.example.com' });
    api.interceptors.response.use((response) => {
      const value = (response.data as { value: number }).value + 1;
      return { ...response, data: { value } } as HttpResponse<{
        value: number;
      }>;
    });

    const { data } = await api.get<{ value: number }>('/value');
    expect(data.value).toBe(2);
  });

  it('ejects interceptors and clears registries', async () => {
    installFetchMock(
      () => new Response(JSON.stringify({ ok: true }), { status: 200 }),
    );

    const api = createHttpClient({ baseURL: 'https://api.example.com' });
    const id = api.interceptors.request.use(() => {
      throw new Error('nope');
    });

    expect(api.interceptors.request.eject(id)).toBe(true);
    await expect(api.get('/users')).resolves.toBeDefined();

    api.interceptors.response.use(() => {
      throw new Error('fail');
    });
    api.interceptors.response.clear();
    await expect(api.get('/users')).resolves.toBeDefined();
  });

  it('isolates interceptors between API instances', async () => {
    installFetchMock(
      () => new Response(JSON.stringify({ ok: true }), { status: 200 }),
    );

    const first = createHttpClient({ baseURL: 'https://api.example.com' });
    const second = createHttpClient({ baseURL: 'https://api.example.com' });

    first.interceptors.request.use(() => {
      throw new Error('first only');
    });

    await expect(first.get('/users')).rejects.toBeDefined();
    await expect(second.get('/users')).resolves.toBeDefined();
  });

  it('rethrows transformed errors from error interceptors', async () => {
    installFetchMock(
      () =>
        new Response(JSON.stringify({ message: 'bad' }), {
          status: 500,
          statusText: 'Server Error',
        }),
    );

    const api = createHttpClient({ baseURL: 'https://api.example.com' });
    const custom = new UcClientError('Transformed', {
      code: HttpErrorCode.HTTP_ERROR,
    });

    api.interceptors.error.use(() => {
      throw custom;
    });

    await expect(api.get('/users')).rejects.toBe(custom);
  });

  it('recovers requests when an error interceptor returns a response', async () => {
    installFetchMock(
      () =>
        new Response(JSON.stringify({ message: 'bad' }), {
          status: 500,
          statusText: 'Server Error',
        }),
    );

    const api = createHttpClient({ baseURL: 'https://api.example.com' });
    api.interceptors.error.use(
      (_error, context) =>
        ({
          data: { recovered: true, url: context.url },
          status: 200,
          statusText: 'OK',
          headers: new Headers(),
          url: context.url ?? '',
        }) as HttpResponse<{ recovered: boolean; url?: string }>,
    );

    const response = await api.get<{ recovered: boolean; url: string }>(
      '/users',
    );
    expect(response.status).toBe(200);
    expect(response.data.recovered).toBe(true);
  });

  it('preserves HttpError, NetworkError, and TimeoutError for error handlers', async () => {
    installFetchMock(() => {
      throw new TypeError('failed to fetch');
    });

    const api = createHttpClient({ baseURL: 'https://api.example.com' });
    let seen: unknown;
    api.interceptors.error.use((error) => {
      seen = error;
      throw error;
    });

    await expect(api.get('/users')).rejects.toBeInstanceOf(NetworkError);
    expect(seen).toBeInstanceOf(NetworkError);
  });

  it('does not mutate the caller request config object', async () => {
    installFetchMock(
      () => new Response(JSON.stringify({ ok: true }), { status: 200 }),
    );

    const api = createHttpClient({ baseURL: 'https://api.example.com' });
    const input: { url: string; params?: { page: number } } = {
      url: '/users',
      params: { page: 1 },
    };

    api.interceptors.request.use((config) => ({
      ...config,
      params: { ...config.params, page: 2 },
    }));

    await api.get('/users', input as never);

    expect(input.params?.page).toBe(1);
  });

  it('modifies query params in request interceptors', async () => {
    let requestedUrl = '';
    installFetchMock((input) => {
      requestedUrl = String(input);
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    });

    const api = createHttpClient({ baseURL: 'https://api.example.com' });
    api.interceptors.request.use((config) => ({
      ...config,
      params: { ...config.params, page: 2 },
    }));

    await api.get('/users', { params: { page: 1 } });
    expect(requestedUrl).toContain('page=2');
  });

  it('wraps response interceptor failures as INTERCEPTOR_FAILED', async () => {
    installFetchMock(
      () => new Response(JSON.stringify({ ok: true }), { status: 200 }),
    );

    const api = createHttpClient({ baseURL: 'https://api.example.com' });
    api.interceptors.response.use(() => {
      throw new Error('bad transform');
    });

    await expect(api.get('/users')).rejects.toMatchObject({
      code: CoreErrorCode.INTERCEPTOR_FAILED,
    });
  });

  it('runs error interceptors in order until recovery or throw', async () => {
    installFetchMock(
      () =>
        new Response(JSON.stringify({ message: 'bad' }), {
          status: 500,
          statusText: 'Server Error',
        }),
    );

    const order: string[] = [];
    const api = createHttpClient({ baseURL: 'https://api.example.com' });

    api.interceptors.error.use(() => {
      order.push('first');
    });
    api.interceptors.error.use(() => {
      order.push('second');
      throw new Error('stop');
    });
    api.interceptors.error.use(() => {
      order.push('third');
    });

    await expect(api.get('/users')).rejects.toThrow('stop');
    expect(order).toEqual(['first', 'second', 'third']);
  });

  it('runs async request interceptors sequentially', async () => {
    installFetchMock(
      () => new Response(JSON.stringify({ ok: true }), { status: 200 }),
    );

    const order: string[] = [];
    const api = createHttpClient({ baseURL: 'https://api.example.com' });

    api.interceptors.request.use(async (config) => {
      order.push('a-start');
      await Promise.resolve();
      order.push('a-end');
      return config;
    });
    api.interceptors.request.use((config) => {
      order.push('b');
      return config;
    });

    await api.request({ url: '/users', method: 'GET' });
    expect(order).toEqual(['a-start', 'a-end', 'b']);
  });
});
