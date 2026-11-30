import { afterEach, describe, expect, it, vi } from 'vitest';

import { createApi } from '../../../src/http/client/create-api';
import {
  HttpError,
  HttpErrorCode,
  TimeoutError,
} from '../../../src/http/errors';
import { installFetchMock, uninstallFetchMock } from '../helpers/mock-fetch';

describe('ApiClient HTTP methods', () => {
  afterEach(() => {
    uninstallFetchMock();
    vi.useRealTimers();
  });

  it('performs GET requests with query params', async () => {
    const fetchMock = installFetchMock(
      () => new Response(JSON.stringify([{ id: 1 }]), { status: 200 }),
    );

    const api = createApi({ baseURL: 'https://api.example.com/v1' });
    const response = await api.get<{ id: number }[]>('/users', {
      params: { page: 1 },
    });

    expect(response.data).toEqual([{ id: 1 }]);
    expect(fetchMock.mock.calls[0]?.[0]).toBe(
      'https://api.example.com/v1/users?page=1',
    );
  });

  it('serializes JSON POST bodies and sets content type', async () => {
    const fetchMock = installFetchMock(
      () => new Response(JSON.stringify({ id: 1 }), { status: 200 }),
    );

    const api = createApi({ baseURL: 'https://api.example.com' });
    await api.post('/users', { name: 'John' });

    const init = fetchMock.mock.calls[0]?.[1] as RequestInit;
    expect(init.method).toBe('POST');
    expect(init.body).toBe('{"name":"John"}');
    expect(new Headers(init.headers).get('Content-Type')).toBe(
      'application/json',
    );
  });

  it('rejects non-success HTTP status codes with HttpError', async () => {
    installFetchMock(
      () =>
        new Response(JSON.stringify({ message: 'bad' }), {
          status: 400,
          statusText: 'Bad Request',
        }),
    );

    const api = createApi({ baseURL: 'https://api.example.com' });

    await expect(api.get('/users')).rejects.toBeInstanceOf(HttpError);
    await expect(api.get('/users')).rejects.toMatchObject({ status: 400 });
  });

  it('supports generic request configuration', async () => {
    const fetchMock = installFetchMock(
      () => new Response(JSON.stringify({ id: 1 }), { status: 200 }),
    );

    const api = createApi({ baseURL: 'https://api.example.com' });
    await api.request({ method: 'GET', url: '/users/1' });

    expect(fetchMock.mock.calls[0]?.[0]).toBe(
      'https://api.example.com/users/1',
    );
  });

  it('times out long-running requests', async () => {
    vi.useFakeTimers();
    installFetchMock(
      (_input, init) =>
        new Promise((resolve, reject) => {
          init?.signal?.addEventListener('abort', () => {
            reject(new DOMException('Aborted', 'AbortError'));
          });
          setTimeout(
            () => resolve(new Response('{}', { status: 200 })),
            10_000,
          );
        }),
    );

    const api = createApi({ baseURL: 'https://api.example.com' });
    const pending = api.get('/users', { timeout: 1000 });
    const assertion = expect(pending).rejects.toBeInstanceOf(TimeoutError);

    await vi.advanceTimersByTimeAsync(1000);
    await assertion;
  });

  it('distinguishes user cancellation from timeout', async () => {
    installFetchMock(
      (_input, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => {
            reject(new DOMException('Aborted', 'AbortError'));
          });
        }),
    );

    const api = createApi({ baseURL: 'https://api.example.com' });
    const controller = new AbortController();
    const pending = api.get('/users', { signal: controller.signal });
    controller.abort();

    await expect(pending).rejects.toMatchObject({
      code: HttpErrorCode.REQUEST_ABORTED,
    });
  });

  it('rejects already-aborted signals before fetch', async () => {
    const api = createApi({ baseURL: 'https://api.example.com' });
    const controller = new AbortController();
    controller.abort();

    await expect(
      api.get('/users', { signal: controller.signal }),
    ).rejects.toMatchObject({ code: HttpErrorCode.REQUEST_ABORTED });
  });
});
