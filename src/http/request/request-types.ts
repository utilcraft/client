import type {
  HttpAdapter,
  HttpProgressHandler,
  HttpTransport,
} from '../transport/adapter-types';

import type { HttpBodyFormat } from './body-format';

export type { HttpProgressEvent } from '../transport/adapter-types';

export type HttpMethod =
  'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE' | 'HEAD' | 'OPTIONS';

export type ResponseType =
  'json' | 'text' | 'blob' | 'arrayBuffer' | 'response';

export type { HttpBodyFormat } from './body-format';

export type QueryParamValue = string | number | boolean | null | undefined;

export type QueryParams = Record<
  string,
  QueryParamValue | QueryParamValue[] | undefined
>;

export interface HttpRequestConfig {
  url: string;
  method?: HttpMethod;
  headers?: HeadersInit;
  params?: QueryParams;
  data?: unknown;
  /** Explicit request body encoding. Plain objects default to JSON when omitted. */
  bodyFormat?: HttpBodyFormat;
  timeout?: number;
  signal?: AbortSignal;
  responseType?: ResponseType;
  credentials?: RequestCredentials;
  redirect?: RequestRedirect;
  cache?: RequestCache;
  validateStatus?: (status: number) => boolean;
  /** Explicit transport. Defaults to automatic selection (Fetch, or XHR when progress is requested in a browser). */
  transport?: HttpTransport;
  onUploadProgress?: HttpProgressHandler;
  onDownloadProgress?: HttpProgressHandler;
  adapter?: HttpAdapter;
}

export interface HttpResponse<T = unknown> {
  data: T;
  status: number;
  statusText: string;
  headers: Headers;
  url: string;
}
