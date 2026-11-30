import { afterEach, describe, expect, it, vi } from 'vitest';

import { CoreErrorCode } from '../../../src/core/errors';
import { createHttpClient } from '../../../src/http/client/create-http-client';
import { HttpError, NetworkError } from '../../../src/http/errors';
import { matchHttpMockDefinition } from '../../../src/http/mock/match-request';
import type { HttpMockRequest } from '../../../src/http/mock/mock-types';
import { waitWithAbort } from '../../../src/http/mock/mock-delay';
import { installFetchMock, uninstallFetchMock } from '../helpers/mock-fetch';

type HttpMockRequestInput = Pick<HttpMockRequest, 'method' | 'url'> &
  Partial<Omit<HttpMockRequest, 'method' | 'url' | 'pathname' | 'params'>>;

function httpMockRequest(partial: HttpMockRequestInput): HttpMockRequest {
  return {
    headers: new Headers(),
    responseType: 'json',
    ...partial,
    pathname: new URL(partial.url).pathname,
    params: {},
  };
}

describe('HTTP mock matching', () => {
  it('matches method, relative url, headers, params, and body', () => {
    const request = httpMockRequest({
      method: 'POST',
      url: 'https://api.example.com/users?page=1',
      headers: new Headers({ 'X-Test': '1' }),
      data: { name: 'John' },
      responseType: 'json',
    });

    expect(
      matchHttpMockDefinition(
        {
          method: 'POST',
          url: '/users',
          params: { page: 1 },
          headers: { 'x-test': '1' },
          body: { name: 'John' },
          response: { data: {} },
        },
        request,
      ).matched,
    ).toBe(true);
  });

  it('supports url-less handlers with when predicates at custom tier', () => {
    const request = httpMockRequest({
      method: 'GET',
      url: 'https://api.example.com/special',
    });

    const result = matchHttpMockDefinition(
      {
        when: (req) => req.url.includes('special'),
        response: { data: true },
      },
      request,
    );

    expect(result.matched).toBe(true);
    expect(result.precedenceTier).toBe('custom');
  });

  it('matches dynamic route patterns and captures params', () => {
    const request = httpMockRequest({
      method: 'GET',
      url: 'https://api.example.com/users/42',
    });

    const result = matchHttpMockDefinition(
      {
        method: 'GET',
        url: '/users/:id',
        match: 'route',
        response: { data: null },
      },
      request,
    );

    expect(result.matched).toBe(true);
    expect(result.routeParams).toEqual({ id: '42' });
  });

  it('uses exact pathname matching for static endpoints', () => {
    const search = httpMockRequest({
      method: 'GET',
      url: 'https://api.example.com/user/search',
    });

    expect(
      matchHttpMockDefinition(
        {
          method: 'GET',
          url: '/user/search',
          match: 'exact',
          response: { data: 'search' },
        },
        search,
      ).matched,
    ).toBe(true);

    const wrongPath = httpMockRequest({
      method: 'GET',
      url: 'https://api.example.com/user/search/extra',
    });

    expect(
      matchHttpMockDefinition(
        {
          method: 'GET',
          url: '/user/search',
          match: 'exact',
          response: { data: 'search' },
        },
        wrongPath,
      ).matched,
    ).toBe(false);
  });

  it('matches RegExp URL patterns in regex mode', () => {
    const request = httpMockRequest({
      method: 'GET',
      url: 'https://api.example.com/user/99',
    });

    expect(
      matchHttpMockDefinition(
        {
          method: 'GET',
          url: /^\/user\/\d+$/,
          match: 'regex',
          response: { data: {} },
        },
        request,
      ).matched,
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

    const api = createHttpClient({ baseURL: 'https://api.example.com' });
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

    const api = createHttpClient({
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

    const api = createHttpClient({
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

    const api = createHttpClient({
      baseURL: 'https://api.example.com',
      mock: { enabled: true, onUnmatched: 'passthrough' },
    });

    const response = await api.get<{ live: boolean }>('/live');
    expect(response.data.live).toBe(true);
    expect(fetchMock).toHaveBeenCalled();
  });

  it('runs response interceptors for mocked responses', async () => {
    installFetchMock(() => new Response('fail', { status: 500 }));

    const api = createHttpClient({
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
    const api = createHttpClient({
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
    const api = createHttpClient({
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
    const api = createHttpClient({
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

  it('isolates mock registries between client instances', async () => {
    const first = createHttpClient({
      baseURL: 'https://api.example.com',
      mock: { enabled: true },
    });
    const second = createHttpClient({
      baseURL: 'https://api.example.com',
      mock: { enabled: true },
    });

    first.mock.register({
      method: 'GET',
      url: '/only-first',
      response: { data: 1 },
    });

    await expect(second.get('/only-first')).rejects.toMatchObject({
      code: CoreErrorCode.MOCK_NOT_FOUND,
    });

    second.mock.clear();
    first.mock.register({
      method: 'GET',
      url: '/still-first',
      response: { data: 2 },
    });
    expect(second.mock.size).toBe(0);
    expect(first.mock.size).toBe(2);
  });

  it('applies mocks registered after client creation', async () => {
    installFetchMock(
      () => new Response(JSON.stringify({ live: true }), { status: 200 }),
    );

    const api = createHttpClient({
      baseURL: 'https://api.example.com',
      mock: { enabled: true },
    });

    await expect(api.get('/users/1')).rejects.toMatchObject({
      code: CoreErrorCode.MOCK_NOT_FOUND,
    });

    api.mock.register({
      method: 'GET',
      url: '/users/:id',
      match: 'route',
      response: (request) => ({ data: { id: request.params.id } }),
    });

    const response = await api.get<{ id: string }>('/users/1');
    expect(response.data.id).toBe('1');
  });

  it('retains registrations while mocking is disabled and uses them after enable', async () => {
    const fetchMock = installFetchMock(
      () => new Response(JSON.stringify({ ok: true }), { status: 200 }),
    );

    const api = createHttpClient({
      baseURL: 'https://api.example.com',
      mock: { enabled: false },
    });

    api.mock.register({
      method: 'GET',
      url: '/users',
      response: { data: { mocked: true } },
    });

    await api.get('/users');
    expect(fetchMock).toHaveBeenCalled();

    api.mock.enable();
    const response = await api.get<{ mocked: boolean }>('/users');
    expect(response.data.mocked).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    api.mock.disable();
    await api.get('/users');
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(api.mock.size).toBe(1);
  });

  it('uses updated definitions on subsequent requests', async () => {
    const api = createHttpClient({
      baseURL: 'https://api.example.com',
      mock: { enabled: true },
    });

    const id = api.mock.register({
      method: 'GET',
      url: '/version',
      response: { data: { v: 1 } },
    });

    expect((await api.get<{ v: number }>('/version')).data.v).toBe(1);

    api.mock.remove(id);
    api.mock.register({
      method: 'GET',
      url: '/version',
      response: { data: { v: 2 } },
    });

    expect((await api.get<{ v: number }>('/version')).data.v).toBe(2);
  });

  it('prefers exact over route regardless of registration order', async () => {
    const registerSearchLast = createHttpClient({
      baseURL: 'https://api.example.com',
      mock: { enabled: true },
    });

    registerSearchLast.mock.register({
      method: 'GET',
      url: '/user/:id',
      match: 'route',
      response: (request) => ({
        data: { kind: 'id', id: request.params.id },
      }),
    });
    registerSearchLast.mock.register({
      method: 'GET',
      url: '/user/search',
      match: 'exact',
      response: { data: { kind: 'search' } },
    });

    const search = await registerSearchLast.get<{ kind: string }>('/user/search');
    expect(search.data.kind).toBe('search');

    const registerSearchFirst = createHttpClient({
      baseURL: 'https://api.example.com',
      mock: { enabled: true },
    });

    registerSearchFirst.mock.register({
      method: 'GET',
      url: '/user/search',
      match: 'exact',
      response: { data: { kind: 'search' } },
    });
    registerSearchFirst.mock.register({
      method: 'GET',
      url: '/user/:id',
      match: 'route',
      response: (request) => ({
        data: { kind: 'id', id: request.params.id },
      }),
    });

    expect((await registerSearchFirst.get<{ kind: string }>('/user/search')).data.kind).toBe(
      'search',
    );

    const byId = await registerSearchFirst.get<{ kind: string; id: string }>('/user/7');
    expect(byId.data).toEqual({ kind: 'id', id: '7' });
  });

  it('prefers more specific routes over broader patterns', async () => {
    const api = createHttpClient({
      baseURL: 'https://api.example.com',
      mock: { enabled: true },
    });

    api.mock.register({
      method: 'GET',
      url: '/users/:id',
      match: 'route',
      response: { data: { winner: 'broad' } },
    });
    api.mock.register({
      method: 'GET',
      url: '/users/:id/posts',
      match: 'route',
      response: { data: { winner: 'nested' } },
    });

    const nested = await api.get<{ winner: string }>('/users/1/posts');
    expect(nested.data.winner).toBe('nested');
  });

  it('controls global and per-handler enablement independently', async () => {
    const fetchMock = installFetchMock(
      () => new Response(JSON.stringify({ live: true }), { status: 200 }),
    );

    const api = createHttpClient({
      baseURL: 'https://api.example.com',
      mock: { enabled: true },
    });

    api.mock.register({
      method: 'GET',
      url: '/active',
      response: { data: { mocked: true } },
    });
    const disabledId = api.mock.register({
      method: 'GET',
      url: '/disabled-handler',
      response: { data: { mocked: true } },
    });

    expect(api.mock.isEnabled()).toBe(true);
    expect(api.mock.enableHandler('missing-id')).toBe(false);
    expect(api.mock.disableHandler('missing-id')).toBe(false);

    api.mock.disableHandler(disabledId);
    expect(api.mock.enableHandler(disabledId)).toBe(true);
    api.mock.disableHandler(disabledId);

    await expect(api.get('/disabled-handler')).rejects.toMatchObject({
      code: CoreErrorCode.MOCK_NOT_FOUND,
    });
    await api.get('/active');
    expect(fetchMock).not.toHaveBeenCalled();

    api.mock.disable();
    expect(api.mock.isEnabled()).toBe(false);
    await api.get('/active');
    expect(fetchMock).toHaveBeenCalledTimes(1);

    api.mock.enable();
    api.mock.disableHandler(disabledId);
    await api.get('/active');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('stops matching after clear()', async () => {
    installFetchMock(
      () => new Response(JSON.stringify({ ok: true }), { status: 200 }),
    );

    const api = createHttpClient({
      baseURL: 'https://api.example.com',
      mock: { enabled: true },
    });

    api.mock.register({
      method: 'GET',
      url: '/users',
      response: { data: [] },
    });

    await api.get('/users');
    api.mock.clear();

    await expect(api.get('/users')).rejects.toMatchObject({
      code: CoreErrorCode.MOCK_NOT_FOUND,
    });
  });
});
