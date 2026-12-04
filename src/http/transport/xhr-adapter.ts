import { NetworkError } from '../errors/network-error';
import type { ResponseType } from '../request/request-types';

import type {
  AdapterHttpResponse,
  HttpAdapter,
  HttpAdapterRequest,
} from './adapter-types';
import {
  createProgressMetricsState,
  invokeProgressHandler,
} from './progress-utils';

function getXMLHttpRequestCtor(): typeof XMLHttpRequest {
  const ctor = (globalThis as { XMLHttpRequest?: typeof XMLHttpRequest })
    .XMLHttpRequest;
  if (typeof ctor !== 'function') {
    throw new NetworkError('XMLHttpRequest is not available', {
      url: '',
    });
  }
  return ctor;
}

function parseXhrResponseHeaders(raw: string): Headers {
  const headers = new Headers();
  if (!raw) {
    return headers;
  }

  for (const line of raw.trim().split(/[\r\n]+/)) {
    const index = line.indexOf(':');
    if (index === -1) {
      continue;
    }
    const name = line.slice(0, index).trim();
    const value = line.slice(index + 1).trim();
    if (name) {
      headers.append(name, value);
    }
  }

  return headers;
}

function xhrResponseTypeForParse(
  responseType: ResponseType,
): XMLHttpRequestResponseType {
  switch (responseType) {
    case 'blob':
      return 'blob';
    case 'arrayBuffer':
      return 'arraybuffer';
    case 'response':
      return 'text';
    default:
      return 'text';
  }
}

function createAdapterFromXhr(
  xhr: XMLHttpRequest,
  requestUrl: string,
  parseAs: ResponseType,
): AdapterHttpResponse {
  const headers = parseXhrResponseHeaders(xhr.getAllResponseHeaders());
  const status = xhr.status;
  const statusText = xhr.statusText;
  const url = xhr.responseURL || requestUrl;

  return {
    status,
    statusText,
    headers,
    url,
    async text(): Promise<string> {
      if (parseAs === 'arrayBuffer' || parseAs === 'blob') {
        throw new TypeError('Response body is not text');
      }
      if (typeof xhr.response === 'string') {
        return xhr.response;
      }
      return xhr.responseText ?? '';
    },
    async arrayBuffer(): Promise<ArrayBuffer> {
      if (xhr.response instanceof ArrayBuffer) {
        return xhr.response;
      }
      const text =
        typeof xhr.response === 'string' ? xhr.response : xhr.responseText;
      return new TextEncoder().encode(text ?? '').buffer;
    },
    async blob(): Promise<Blob> {
      if (xhr.response instanceof Blob) {
        return xhr.response;
      }
      const text =
        typeof xhr.response === 'string' ? xhr.response : xhr.responseText;
      return new Blob([text ?? '']);
    },
  };
}

function applyHeaders(xhr: XMLHttpRequest, headers: Headers): void {
  headers.forEach((value, name) => {
    xhr.setRequestHeader(name, value);
  });
}

function applyCredentials(
  xhr: XMLHttpRequest,
  credentials: RequestCredentials | undefined,
): void {
  if (credentials === 'include' || credentials === 'same-origin') {
    xhr.withCredentials = true;
  }
}

export const xhrHttpAdapter: HttpAdapter = {
  name: 'xhr',

  execute(request: HttpAdapterRequest): Promise<AdapterHttpResponse> {
    const XMLHttpRequestCtor = getXMLHttpRequestCtor();

    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequestCtor();
      let settled = false;

      const settle = (
        action: 'resolve' | 'reject',
        value: AdapterHttpResponse | unknown,
      ): void => {
        if (settled) {
          return;
        }
        settled = true;
        cleanup();
        if (action === 'resolve') {
          resolve(value as AdapterHttpResponse);
        } else {
          reject(value);
        }
      };

      const onAbort = (): void => {
        xhr.abort();
      };

      const cleanup = (): void => {
        request.signal.removeEventListener('abort', onAbort);
        xhr.upload.onprogress = null;
        xhr.upload.onload = null;
        xhr.onprogress = null;
        xhr.onload = null;
        xhr.onerror = null;
        xhr.onabort = null;
        xhr.ontimeout = null;
      };

      request.signal.addEventListener('abort', onAbort);

      if (request.signal.aborted) {
        settle('reject', new DOMException('Aborted', 'AbortError'));
        return;
      }

      xhr.open(request.method, request.url, true);
      applyCredentials(xhr, request.credentials);
      applyHeaders(xhr, request.headers);

      xhr.responseType = xhrResponseTypeForParse(request.responseType);

      if (request.onUploadProgress) {
        const uploadMetrics = createProgressMetricsState();
        const dispatchUploadProgress = (event: ProgressEvent): void => {
          invokeProgressHandler(
            request.onUploadProgress,
            event,
            uploadMetrics,
          );
        };
        xhr.upload.onprogress = dispatchUploadProgress;
        xhr.upload.onload = dispatchUploadProgress;
      }

      if (request.onDownloadProgress) {
        const downloadMetrics = createProgressMetricsState();
        xhr.onprogress = (event) => {
          invokeProgressHandler(
            request.onDownloadProgress,
            event,
            downloadMetrics,
          );
        };
      }

      xhr.onload = () => {
        if (xhr.status === 0) {
          settle(
            'reject',
            new NetworkError('Network request failed', {
              url: request.url,
            }),
          );
          return;
        }

        settle(
          'resolve',
          createAdapterFromXhr(xhr, request.url, request.responseType),
        );
      };

      xhr.onerror = () => {
        settle(
          'reject',
          new NetworkError('Network request failed', {
            url: request.url,
          }),
        );
      };

      xhr.onabort = () => {
        settle('reject', new DOMException('Aborted', 'AbortError'));
      };

      try {
        xhr.send(
          (request.body ?? null) as XMLHttpRequestBodyInit | Document | null,
        );
      } catch (cause) {
        settle(
          'reject',
          new NetworkError('Network request failed', {
            cause,
            url: request.url,
          }),
        );
      }
    });
  },
};
