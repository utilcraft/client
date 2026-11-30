import { afterEach, describe, expect, it, vi } from 'vitest';

import { CoreErrorCode } from '../../../src/core/errors';
import { createApi } from '../../../src/http/client/create-api';
import { HttpError, NetworkError } from '../../../src/http/errors';
import { matchesHttpMockDefinition } from '../../../src/http/mock/match-request';
import type { HttpMockRequest } from '../../../src/http/mock/mock-types';
import { waitWithAbort } from '../../../src/http/mock/mock-delay';
import { installFetchMock, uninstallFetchMock } from '../helpers/mock-fetch';

describe('HTTP mock matching', () => {
  it('matches method, relative url, headers, params, and body', () => {
    const request: HttpMockRequest = {
      method: 'POST',
      url: 'https://api.example.com/users?page=1',
      headers: new Headers({ 'X-Test': '1' }),
      data: { name: 'John' },
      responseType: 'json',
    };

    expect(
      matchesHttpMockDefinition(
        {
          method: 'POST',
          url: '/users',
          params: { page: 1 },
          headers: { 'x-test': '1' },
          body: { name: 'John' },
          response: { data: {} },
        },
        request,
      ),
    ).toBe(true);
  });

  it('supports custom match callbacks', () => {
    const request: HttpMockRequest = {
      method: 'GET',
      url: 'https://api.example.com/special',
      headers: new Headers(),
      responseType: 'json',
    };

    expect(
      matchesHttpMockDefinition(
        {
          match: (req) => req.url.includes('special'),
          response: { data: true },
        },
        request,
      ),
    ).toBe(true);
  });
});

describe('HTTP mocking integration', () => {
  afterEach(() => {
    uninstallFetchMock();
    vi.useRealTimers();
  });

  it('uses real transport when mocking is disabled', async () => {
    const fetchMock = installFetchMock(
      () => new Response(JSON.stringify({ ok: true }), { status: 200 }),
    );

    const api = createApi({ baseURL: 'https://api.example.com' });
    api.mock.register({
      method: 'GET',
      url: '/users',
      response: { data: [{ id: 1 }] },
    });

    await api.get('/users');
    expect(fetchMock).toHaveBeenCalled();
  });

  it('returns mock data without fetch when enabled', async () => {
    const fetchMock = installFetchMock(
      () => new Response(JSON.stringify({ ok: true }), { status: 200 }),
    );

    const api = createApi({
      baseURL: 'https://api.example.com',
      mock: { enabled: true },
    });

    api.mock.register({
      method: 'GET',
      url: '/users',
      response: {
        status: 200,
        data: [{ id: 1, name: 'Alice' }],
      },
    });

    const response = await api.get<{ id: number; name: string }[]>('/users');
    expect(response.data).toEqual([{ id: 1, name: 'Alice' }]);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('rejects unmatched requests by default when enabled', async () => {
    installFetchMock(
      () => new Response(JSON.stringify({ ok: true }), { status: 200 }),
    );

    const api = createApi({
      baseURL: 'https://api.example.com',
      mock: { enabled: true },
    });

    await expect(api.get('/missing')).rejects.toMatchObject({
      code: CoreErrorCode.MOCK_NOT_FOUND,
    });
  });

  it('supports passthrough when configured', async () => {
    const fetchMock = installFetchMock(
      () => new Response(JSON.stringify({ live: true }), { status: 200 }),
    );

    const api = createApi({
      baseURL: 'https://api.example.com',
      mock: { enabled: true, onUnmatched: 'passthrough' },
    });

    const response = await api.get<{ live: boolean }>('/live');
    expect(response.data.live).toBe(true);
    expect(fetchMock).toHaveBeenCalled();
  });

  it('runs response interceptors for mocked responses', async () => {
    installFetchMock(() => new Response('fail', { status: 500 }));

    const api = createApi({
      baseURL: 'https://api.example.com',
      mock: { enabled: true },
    });

    api.mock.register({
      method: 'GET',
      url: '/users',
      response: { data: { value: 1 } },
    });

    api.interceptors.response.use((response) => ({
      ...response,
      data: { ...(response.data as { value: number }), value: 2 },
    }));

    const response = await api.get<{ value: number }>('/users');
    expect(response.data.value).toBe(2);
  });

  it('validates HTTP error status for mocked responses', async () => {
    const api = createApi({
      baseURL: 'https://api.example.com',
      mock: { enabled: true },
    });

    api.mock.register({
      method: 'GET',
      url: '/users',
      response: {
        status: 500,
        data: { message: 'error' },
      },
    });

    await expect(api.get('/users')).rejects.toBeInstanceOf(HttpError);
  });

  it('simulates network failures explicitly', async () => {
    const api = createApi({
      baseURL: 'https://api.example.com',
      mock: { enabled: true },
    });

    api.mock.register({
      method: 'GET',
      url: '/users',
      networkError: true,
      response: { data: null },
    });

    await expect(api.get('/users')).rejects.toBeInstanceOf(NetworkError);
  });

  it('supports async dynamic responses and delay with abort', async () => {
    vi.useFakeTimers();
    const abortController = new AbortController();

    const pending = waitWithAbort(1_000, abortController.signal).catch(
      (error) => error,
    );

    abortController.abort();
    await expect(pending).resolves.toMatchObject({ name: 'AbortError' });
  });

  it('records request history entries', async () => {
    const api = createApi({
      baseURL: 'https://api.example.com',
      mock: { enabled: true, maxHistory: 2 },
    });

    api.mock.register({
      method: 'GET',
      url: '/a',
      response: { data: [1] },
    });

    await api.get('/a');
    await expect(api.get('/missing')).rejects.toBeDefined();

    const entries = api.mock.history();
    expect(entries.length).toBe(2);
    expect(entries[0]?.outcome).toBe('mocked');
    expect(entries[1]?.outcome).toBe('unmatched');
  });
});
