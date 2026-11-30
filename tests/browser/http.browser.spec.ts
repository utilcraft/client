import { expect, test, type Page } from '@playwright/test';

declare global {
  var __uc: {
    createHttpClient: (config: { baseURL?: string; transport?: string }) => {
      get: (
        url: string,
        config?: Record<string, unknown>,
      ) => Promise<{
        data: unknown;
      }>;
      post: (
        url: string,
        data?: unknown,
        config?: Record<string, unknown>,
      ) => Promise<{ data: unknown }>;
    };
    HttpError: new (...args: unknown[]) => Error;
  };
  var __apiOrigin: string;
}

async function ready(page: Page, apiOrigin: string): Promise<void> {
  await page.goto('/harness.html');
  await page.waitForFunction(
    () => globalThis.__uc?.createHttpClient !== undefined,
  );
  await page.evaluate((origin) => {
    globalThis.__apiOrigin = origin;
  }, apiOrigin);
}

test.describe('browser HTTP (real Fetch and XHR)', () => {
  test('fetch GET returns JSON', async ({ page, baseURL }) => {
    await ready(page, baseURL!);

    const data = await page.evaluate(async () => {
      const api = globalThis.__uc.createHttpClient({
        baseURL: globalThis.__apiOrigin,
        transport: 'fetch',
      });
      const response = await api.get('/api/ping');
      return response.data;
    });

    expect(data).toEqual({ ok: true });
  });

  test('fetch POST JSON echo', async ({ page, baseURL }) => {
    await ready(page, baseURL!);

    const echoed = await page.evaluate(async () => {
      const api = globalThis.__uc.createHttpClient({
        baseURL: globalThis.__apiOrigin,
        transport: 'fetch',
      });
      const response = await api.post('/api/echo', { hello: 'world' });
      return response.data;
    });

    expect(echoed).toEqual({ hello: 'world' });
  });

  test('fetch HTTP error surfaces as HttpError', async ({ page, baseURL }) => {
    await ready(page, baseURL!);

    const errorName = await page.evaluate(async () => {
      const api = globalThis.__uc.createHttpClient({
        baseURL: globalThis.__apiOrigin,
        transport: 'fetch',
      });
      try {
        await api.get('/api/error');
        return 'no-error';
      } catch (error) {
        return error instanceof globalThis.__uc.HttpError
          ? 'HttpError'
          : 'other';
      }
    });

    expect(errorName).toBe('HttpError');
  });

  test('xhr upload progress reports loaded bytes', async ({
    page,
    baseURL,
  }) => {
    await ready(page, baseURL!);

    const progress = await page.evaluate(async () => {
      const api = globalThis.__uc.createHttpClient({
        baseURL: globalThis.__apiOrigin,
      });
      const blob = new Blob([new Uint8Array(32_000)], {
        type: 'application/octet-stream',
      });
      const formData = new FormData();
      formData.append('file', blob, 'sample.bin');

      const events: number[] = [];
      await api.post('/api/upload', formData, {
        transport: 'xhr',
        onUploadProgress: (event: { loaded: number }) =>
          events.push(event.loaded),
      });

      return events;
    });

    expect(progress.length).toBeGreaterThan(0);
    expect(progress.at(-1)).toBeGreaterThan(0);
  });

  test('xhr download progress receives events', async ({ page, baseURL }) => {
    await ready(page, baseURL!);

    const result = await page.evaluate(async () => {
      const api = globalThis.__uc.createHttpClient({
        baseURL: globalThis.__apiOrigin,
      });
      let lastLoaded = 0;

      const response = await api.get('/api/download', {
        params: { bytes: 128_000 },
        responseType: 'arrayBuffer',
        transport: 'xhr',
        onDownloadProgress: (event: { loaded: number }) => {
          lastLoaded = event.loaded;
        },
      });

      return {
        byteLength: (response.data as ArrayBuffer).byteLength,
        lastLoaded,
      };
    });

    expect(result.byteLength).toBe(128_000);
    expect(result.lastLoaded).toBeGreaterThan(0);
  });

  test('fetch request can be aborted', async ({ page, baseURL }) => {
    await ready(page, baseURL!);

    const outcome = await page.evaluate(async () => {
      const api = globalThis.__uc.createHttpClient({
        baseURL: globalThis.__apiOrigin,
        transport: 'fetch',
      });
      const controller = new AbortController();
      const pending = api.get('/api/slow', {
        params: { ms: 2_000 },
        signal: controller.signal,
      });
      controller.abort();

      try {
        await pending;
        return 'resolved';
      } catch (error) {
        if (error && typeof error === 'object' && 'code' in error) {
          return (error as { code: string }).code;
        }
        return error instanceof Error ? error.name : 'unknown';
      }
    });

    expect(outcome).toBe('REQUEST_ABORTED');
  });
});
