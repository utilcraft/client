import type { HttpMockOptions } from '../mock/mock-types';
import type { HttpAdapter, HttpTransport } from '../transport/adapter-types';

export interface CreateHttpClientConfig {
  baseURL?: string;
  timeout?: number;
  headers?: HeadersInit;
  credentials?: RequestCredentials;
  redirect?: RequestRedirect;
  cache?: RequestCache;
  validateStatus?: (status: number) => boolean;
  transport?: HttpTransport;
  adapter?: HttpAdapter;
  mock?: HttpMockOptions;
}

export interface NormalizedHttpClientConfig {
  baseURL?: string;
  timeout?: number;
  headers: HeadersInit;
  credentials?: RequestCredentials;
  redirect?: RequestRedirect;
  cache?: RequestCache;
  validateStatus: (status: number) => boolean;
  transport: HttpTransport;
  adapter?: HttpAdapter;
  mock: HttpMockOptions;
}

export const DEFAULT_VALIDATE_STATUS = (status: number): boolean =>
  status >= 200 && status < 300;
