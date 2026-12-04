import { afterEach, describe, expect, it } from 'vitest';

import { createHttpClient } from '../../../src/http/client/create-http-client';
import { MAX_SERIALIZATION_NESTING_DEPTH } from '../../../src/http/request/serialization-limits';
import { toFormData } from '../../../src/http/request/to-form-data';
import type {
  HttpAdapter,
  HttpAdapterRequest,
} from '../../../src/http/transport/adapter-types';
import { toAdapterHttpResponse } from '../../../src/http/transport/fetch-adapter';
import { createHttpMockExecutor } from '../../../src/http/mock/http-mock-manager';
import { installFetchMock, uninstallFetchMock } from '../helpers/mock-fetch';

describe('body serialization hardening', () => {
  afterEach(() => {
    uninstallFetchMock();
  });

  it('does not send a body for GET even when data is present', async () => {
    let body: BodyInit | null | undefined;
    installFetchMock((_input, init) => {
      body = init?.body;
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    });

    const api = createHttpClient({ baseURL: 'https://api.example.com' });
    await api.request({
      method: 'GET',
      url: '/users',
      data: { ignored: true },
    });

    expect(body).toBeUndefined();
  });

  it('serializes the request body exactly once for JSON', async () => {
    let adapterBody: unknown;
    const adapter: HttpAdapter = {
      name: 'spy',
      execute: async (request: HttpAdapterRequest) => {
        adapterBody = request.body;
        return toAdapterHttpResponse(
          new Response(JSON.stringify({ ok: true }), { status: 200 }),
          request.url,
        );
      },
    };

    const api = createHttpClient({
      baseURL: 'https://api.example.com',
      adapter,
    });

    await api.post('/users', { name: 'Alice' });

    expect(adapterBody).toBe('{"name":"Alice"}');
    expect(typeof adapterBody).toBe('string');
  });

  it('applies bodyFormat from request interceptors before serialization', async () => {
    const fetchMock = installFetchMock(
      () =>
        new Response(JSON.stringify({ ok: true }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
    );

    const api = createHttpClient({ baseURL: 'https://api.example.com' });
    api.interceptors.request.use((config) => ({
      ...config,
      bodyFormat: 'url-encoded',
    }));

    await api.post('/login', { user: 'jane', pass: 'secret' });

    const init = fetchMock.mock.calls[0]?.[1] as RequestInit;
    expect(String(init.body)).toBe('user=jane&pass=secret');
    const headers = new Headers(init.headers);
    expect(headers.get('Content-Type')).toBe(
      'application/x-www-form-urlencoded;charset=UTF-8',
    );
  });

  it('does not set multipart Content-Type for native FormData', async () => {
    const fetchMock = installFetchMock(
      () => new Response(JSON.stringify({ ok: true }), { status: 200 }),
    );

    const api = createHttpClient({ baseURL: 'https://api.example.com' });
    const form = new FormData();
    form.append('file', new Blob(['x']), 'a.txt');

    await api.post('/upload', form);

    const headers = new Headers(fetchMock.mock.calls[0]?.[1]?.headers);
    expect(headers.has('Content-Type')).toBe(false);
    expect(headers.has('content-type')).toBe(false);
  });

  it('preserves user Content-Type overrides for JSON', async () => {
    const fetchMock = installFetchMock(
      () => new Response(JSON.stringify({ ok: true }), { status: 200 }),
    );

    const api = createHttpClient({ baseURL: 'https://api.example.com' });
    await api.post(
      '/users',
      { name: 'Alice' },
      { headers: { 'Content-Type': 'application/vnd.api+json' } },
    );

    const headers = new Headers(fetchMock.mock.calls[0]?.[1]?.headers);
    expect(headers.get('Content-Type')).toBe('application/vnd.api+json');
  });

  it('rejects excessive nesting in toFormData', () => {
    function buildNested(depth: number): Record<string, unknown> {
      let current: Record<string, unknown> = { value: 'x' };
      for (let index = 0; index < depth; index += 1) {
        current = { [`level${index}`]: current };
      }
      return current;
    }

    expect(() =>
      toFormData(
        buildNested(MAX_SERIALIZATION_NESTING_DEPTH + 1),
      ),
    ).toThrowError(/maximum depth/i);
    expect(() =>
      toFormData(buildNested(MAX_SERIALIZATION_NESTING_DEPTH)),
    ).not.toThrow();
  });

  it('does not persist request bodies in mock history', async () => {
    const { manager, tryExecute } = createHttpMockExecutor({ enabled: true });
    manager.register({
      method: 'POST',
      url: '/auth/token',
      response: { data: { ok: true } },
    });

    await tryExecute(
      {
        method: 'POST',
        url: 'https://api.example.com/auth/token',
        pathname: '/auth/token',
        params: {},
        headers: new Headers(),
        data: { password: 'super-secret', grant_type: 'password' },
        responseType: 'json',
      },
      new AbortController().signal,
    );

    const serialized = JSON.stringify(manager.history());
    expect(serialized).not.toContain('super-secret');
    expect(serialized).not.toContain('password');
  });
});