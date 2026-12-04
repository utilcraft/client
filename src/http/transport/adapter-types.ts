import type { HttpMethod, ResponseType } from '../request/request-types';

/**
 * Normalized upload or download progress from XHR `ProgressEvent`s.
 * Percent and ETA are omitted when the runtime cannot compute them.
 */
export interface HttpProgressEvent {
  /** Bytes transferred so far. */
  loaded: number;
  /** Total bytes when `lengthComputable` is true. */
  total?: number;
  /** Progress in percent when total size is known and greater than zero. */
  percentage?: number;
  /** Alias of {@link HttpProgressEvent.percentage}. */
  percent?: number;
  /** Average transfer speed in bytes per second since the transfer started. */
  speed: number;
  /** Elapsed time in seconds since the transfer started. */
  elapsed: number;
  /** Estimated seconds until completion when total is known and speed is positive. */
  estimatedRemaining?: number;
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
