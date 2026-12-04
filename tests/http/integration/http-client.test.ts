import { afterEach, describe, expect, it } from 'vitest';

import { createHttpClient, type HttpResponse } from '../../../src/http';
import { installFetchMock, uninstallFetchMock } from '../helpers/mock-fetch';

describe('HTTP client integration', () => {
  afterEach(() => {
    uninstallFetchMock();
  });

  it('supports all standard HTTP method helpers', async () => {
    const calls: string[] = [];

    installFetchMock((_input, init) => {
      calls.push(init?.method ?? 'GET');
      return new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    });

    const api = createHttpClient({ baseURL: 'https://api.example.com' });

    await api.get('/g');
    await api.post('/p', { ok: true });
    await api.put('/u', { ok: true });
    await api.patch('/pa', { ok: true });
    await api.delete('/d');
    await api.head('/h', { responseType: 'text' });
    await api.options('/o');

    expect(calls).toEqual([
      'GET',
      'POST',
      'PUT',
      'PATCH',
      'DELETE',
      'HEAD',
      'OPTIONS',
    ]);
  });

  it('exposes typed HttpResponse metadata', async () => {
    installFetchMock(
      () =>
        new Response(JSON.stringify({ ok: true }), {
          status: 201,
          statusText: 'Created',
          headers: { 'X-Test': '1' },
        }),
    );

    const api = createHttpClient({ baseURL: 'https://api.example.com' });
    const response: HttpResponse<{ ok: boolean }> = await api.post('/users', {
      name: 'Jane',
    });

    expect(response.status).toBe(201);
    expect(response.statusText).toBe('Created');
    expect(response.headers.get('X-Test')).toBe('1');
    expect(response.data).toEqual({ ok: true });
  });

  it('applies bodyFormat when serializing the request body', async () => {
    const fetchMock = installFetchMock(
      () =>
        new Response(JSON.stringify({ ok: true }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
    );

    const api = createHttpClient({ baseURL: 'https://api.example.com' });

    await api.post(
      '/login',
      { user: 'jane', pass: 'secret' },
      { bodyFormat: 'url-encoded' },
    );

    const init = fetchMock.mock.calls[0]?.[1] as RequestInit;
    expect(init.body).toBeInstanceOf(URLSearchParams);
    expect(String(init.body)).toBe('user=jane&pass=secret');
    const headers = new Headers(init.headers);
    expect(headers.get('Content-Type')).toBe(
      'application/x-www-form-urlencoded;charset=UTF-8',
    );
  });

  it('does not override a caller-supplied url-encoded Content-Type', async () => {
    const fetchMock = installFetchMock(
      () =>
        new Response(JSON.stringify({ ok: true }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
    );

    const api = createHttpClient({ baseURL: 'https://api.example.com' });

    await api.post(
      '/login',
      { user: 'jane' },
      {
        bodyFormat: 'url-encoded',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
      },
    );

    const init = fetchMock.mock.calls[0]?.[1] as RequestInit;
    const headers = new Headers(init.headers);
    expect(headers.get('Content-Type')).toBe(
      'application/x-www-form-urlencoded',
    );
  });
});
