export type HttpMethod =
  'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE' | 'HEAD' | 'OPTIONS';

export type ResponseType =
  'json' | 'text' | 'blob' | 'arrayBuffer' | 'response';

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
  timeout?: number;
  signal?: AbortSignal;
  responseType?: ResponseType;
  credentials?: RequestCredentials;
  redirect?: RequestRedirect;
  cache?: RequestCache;
  validateStatus?: (status: number) => boolean;
}

export interface HttpResponse<T = unknown> {
  data: T;
  status: number;
  statusText: string;
  headers: Headers;
  url: string;
}
