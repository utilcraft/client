import { NetworkError } from '../errors/network-error';
import { HttpErrorCode } from '../errors/http-error-codes';
import { UcClientError } from '../../core/errors/uc-client-error';

import type { FetchTransportRequest } from './transport-types';

function assertFetchAvailable(): void {
  if (typeof fetch !== 'function') {
    throw new UcClientError(
      'Fetch is not available in this runtime. Use Node.js 22+ or a browser with Fetch support.',
      { code: HttpErrorCode.FETCH_UNAVAILABLE },
    );
  }
}

export async function executeFetch(
  request: FetchTransportRequest,
): Promise<Response> {
  assertFetchAvailable();

  try {
    return await fetch(request.url, {
      method: request.method,
      headers: request.headers,
      body: request.body,
      signal: request.signal,
      credentials: request.credentials,
      redirect: request.redirect,
      cache: request.cache,
    });
  } catch (cause) {
    const isAbort =
      (cause instanceof DOMException && cause.name === 'AbortError') ||
      (cause instanceof Error && cause.name === 'AbortError');

    if (isAbort) {
      throw cause;
    }

    throw new NetworkError('Network request failed', {
      cause,
      url: request.url,
    });
  }
}
