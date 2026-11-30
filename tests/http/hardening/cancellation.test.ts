import { afterEach, describe, expect, it, vi } from 'vitest';

import { createHttpClient } from '../../../src/http/client/create-http-client';
import { HttpErrorCode } from '../../../src/http/errors';
import { waitWithAbort } from '../../../src/http/mock/mock-delay';
import { createRequestSignal } from '../../../src/http/client/request-signal';
import { installFetchMock, uninstallFetchMock } from '../helpers/mock-fetch';

describe('cancellation hardening', () => {
  afterEach(() => {
    uninstallFetchMock();
    vi.useRealTimers();
  });

  it('rejects when the user signal is already aborted before execution', () => {
    const controller = new AbortController();
    controller.abort();

    expect(() => createRequestSignal(5_000, controller.signal)).toThrowError(
      expect.objectContaining({ code: HttpErrorCode.REQUEST_ABORTED }),
    );
  });

  it('settles mock delay only once when aborted', async () => {
    const settle = vi.fn();
    const controller = new AbortController();

    const pending = waitWithAbort(10_000, controller.signal)
      .then(() => settle('resolved'))
      .catch((error) => settle(error.name));

    controller.abort();

    await pending;
    expect(settle).toHaveBeenCalledTimes(1);
    expect(settle).toHaveBeenCalledWith('AbortError');
  });

  it('distinguishes timeout from user abort on fetch', async () => {
    vi.useFakeTimers();
    installFetchMock((_input, init) => {
      return new Promise((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => {
          reject(new DOMException('Aborted', 'AbortError'));
        });
      });
    });

    const api = createHttpClient({
      baseURL: 'https://api.example.com',
      timeout: 100,
    });
    const user = new AbortController();
    const pending = api.get('/users', { signal: user.signal });

    await vi.advanceTimersByTimeAsync(100);

    await expect(pending).rejects.toMatchObject({ name: 'TimeoutError' });
  });

  it('cancels during mock delay without calling fetch', async () => {
    const fetchMock = installFetchMock(
      () => new Response('ok', { status: 200 }),
    );

    const api = createHttpClient({
      baseURL: 'https://api.example.com',
      mock: { enabled: true },
    });

    api.mock.register({
      method: 'GET',
      url: '/users',
      response: { delay: 200, data: { ok: true } },
    });

    const controller = new AbortController();
    const pending = api.get('/users', { signal: controller.signal });
    const expectation = expect(pending).rejects.toMatchObject({
      code: HttpErrorCode.REQUEST_ABORTED,
    });

    await new Promise((resolve) => setTimeout(resolve, 25));
    controller.abort();
    await expectation;
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
