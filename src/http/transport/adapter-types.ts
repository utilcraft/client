import type { HttpMethod, ResponseType } from '../request/request-types';

export interface HttpProgressEvent {
  loaded: number;
  total?: number;
  percentage?: number;
  lengthComputable: boolean;
}

export type HttpProgressHandler = (event: HttpProgressEvent) => void;

export type HttpTransport = 'auto' | 'fetch' | 'xhr';

/**
 * Normalized transport response consumed by the shared response parser.
 * Adapters must not perform JSON parsing or status validation.
 */
export interface AdapterHttpResponse {
  readonly status: number;
  readonly statusText: string;
  readonly headers: Headers;
  readonly url: string;
  text(): Promise<string>;
  arrayBuffer(): Promise<ArrayBuffer>;
  blob(): Promise<Blob>;
  /** Set when the Fetch adapter returns a native {@link Response} (responseType `response`). */
  readonly raw?: unknown;
}

export interface HttpAdapterRequest {
  url: string;
  method: HttpMethod;
  headers: Headers;
  body?: BodyInit | null;
  signal: AbortSignal;
  credentials?: RequestCredentials;
  redirect?: RequestRedirect;
  cache?: RequestCache;
  responseType: ResponseType;
  onUploadProgress?: HttpProgressHandler;
  onDownloadProgress?: HttpProgressHandler;
}

export interface HttpAdapter {
  readonly name: string;
  execute(request: HttpAdapterRequest): Promise<AdapterHttpResponse>;
}
