import { vi } from 'vitest';

export type FetchMock = ReturnType<typeof vi.fn>;

export function installFetchMock(
  handler: (
    input: RequestInfo | URL,
    init?: RequestInit,
  ) => Response | Promise<Response>,
): FetchMock {
  const fetchMock = vi.fn(handler);
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

export function uninstallFetchMock(): void {
  vi.unstubAllGlobals();
}
