import { afterEach, describe, expect, it, vi } from 'vitest';

import { executeFetch } from '../../../src/http/transport/fetch-transport';
import { NetworkError } from '../../../src/http/errors';
import { installFetchMock, uninstallFetchMock } from '../helpers/mock-fetch';

describe('executeFetch', () => {
  afterEach(() => {
    uninstallFetchMock();
  });

  it('executes fetch with the prepared request', async () => {
    const fetchMock = installFetchMock(
      () => new Response('ok', { status: 200 }),
    );

    const response = await executeFetch({
      url: 'https://example.com/users',
      method: 'GET',
      headers: new Headers(),
    });

    expect(response.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it('rethrows abort errors without wrapping as network errors', async () => {
    installFetchMock(() => {
      throw new DOMException('Aborted', 'AbortError');
    });

    await expect(
      executeFetch({
        url: 'https://example.com',
        method: 'GET',
        headers: new Headers(),
      }),
    ).rejects.toMatchObject({ name: 'AbortError' });
  });

  it('wraps connection failures as NetworkError', async () => {
    installFetchMock(() => {
      throw new TypeError('fetch failed');
    });

    await expect(
      executeFetch({
        url: 'https://example.com',
        method: 'GET',
        headers: new Headers(),
      }),
    ).rejects.toBeInstanceOf(NetworkError);
  });

  it('fails clearly when fetch is unavailable', async () => {
    vi.stubGlobal('fetch', undefined);

    await expect(
      executeFetch({
        url: 'https://example.com',
        method: 'GET',
        headers: new Headers(),
      }),
    ).rejects.toMatchObject({ code: 'FETCH_UNAVAILABLE' });

    vi.unstubAllGlobals();
  });
});
