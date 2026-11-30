import { NetworkError } from '../errors/network-error';
import { HttpErrorCode } from '../errors/http-error-codes';
import { UcClientError } from '../../core/errors/uc-client-error';

import type { HttpMethod } from '../request/request-types';

import type {
  AdapterHttpResponse,
  HttpAdapter,
  HttpAdapterRequest,
} from './adapter-types';
import type { FetchTransportRequest } from './transport-types';

export function toAdapterHttpResponse(
  response: Response,
  requestUrl: string,
): AdapterHttpResponse {
  return {
    status: response.status,
    statusText: response.statusText,
    headers: response.headers,
    url: response.url || requestUrl,
    text: () => response.text(),
    arrayBuffer: () => response.arrayBuffer(),
    blob: () => response.blob(),
    raw: response,
  };
}

function assertFetchAvailable(): void {
  if (typeof fetch !== 'function') {
    throw new UcClientError(
      'Fetch is not available in this runtime. Use Node.js 22+ or a browser with Fetch support.',
      { code: HttpErrorCode.FETCH_UNAVAILABLE },
    );
  }
}

async function executeFetchRequest(
  request: HttpAdapterRequest,
): Promise<Response> {
  assertFetchAvailable();

  try {
    return await fetch(request.url, {
      method: request.method,
      headers: request.headers,
      body: request.body ?? undefined,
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

export const fetchHttpAdapter: HttpAdapter = {
  name: 'fetch',

  async execute(request: HttpAdapterRequest): Promise<AdapterHttpResponse> {
    const response = await executeFetchRequest(request);
    return toAdapterHttpResponse(response, request.url);
  },
};

/** Legacy entry used by transport tests; delegates to {@link fetchHttpAdapter}. */
export async function executeFetch(
  request: FetchTransportRequest,
): Promise<Response> {
  const adapterResponse = await fetchHttpAdapter.execute({
    ...request,
    method: request.method as HttpMethod,
    responseType: 'json',
    signal: request.signal ?? new AbortController().signal,
  });

  const raw = adapterResponse.raw;
  if (raw instanceof Response) {
    return raw;
  }

  throw new UcClientError('Fetch adapter did not return a native Response.', {
    code: HttpErrorCode.INVALID_REQUEST,
  });
}
