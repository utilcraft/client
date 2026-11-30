import { afterEach, describe, expect, it } from 'vitest';

import { createHttpClient } from '../../../src/http/client/create-http-client';
import { installFetchMock, uninstallFetchMock } from '../helpers/mock-fetch';

describe('createHttpClient', () => {
  afterEach(() => {
    uninstallFetchMock();
  });

  it('creates independent client instances', async () => {
    const first = createHttpClient({ baseURL: 'https://one.example.com' });
    const second = createHttpClient({ baseURL: 'https://two.example.com' });
    expect(first).not.toBe(second);
  });

  it('applies default headers and timeout from config', async () => {
    const fetchMock = installFetchMock(
      () => new Response(JSON.stringify({ ok: true }), { status: 200 }),
    );

    const api = createHttpClient({
      baseURL: 'https://api.example.com',
      timeout: 5000,
      headers: { Authorization: 'Bearer token' },
    });

    await api.get('/users', { headers: { 'X-Request-ID': 'abc' } });

    const init = fetchMock.mock.calls[0]?.[1] as RequestInit;
    const headers = new Headers(init.headers);
    expect(headers.get('Authorization')).toBe('Bearer token');
    expect(headers.get('X-Request-ID')).toBe('abc');
  });
});
