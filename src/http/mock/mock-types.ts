import type {
  HttpMethod,
  QueryParams,
  ResponseType,
} from '../request/request-types';

export type HttpMockUnmatchedPolicy = 'error' | 'passthrough';

export interface HttpMockRequest {
  method: HttpMethod;
  /** Fully resolved request URL (includes query string). */
  url: string;
  headers: Headers;
  data?: unknown;
  responseType: ResponseType;
}

export interface HttpMockResponse<T = unknown> {
  status?: number;
  statusText?: string;
  headers?: HeadersInit;
  data?: T;
  delay?: number;
}

export type HttpMockResponseResolver<T = unknown> = (
  request: HttpMockRequest,
) => HttpMockResponse<T> | Promise<HttpMockResponse<T>>;

export interface HttpMockDefinition<T = unknown> {
  id?: string;
  method?: HttpMethod | HttpMethod[];
  url?: string | RegExp;
  headers?: Record<string, string>;
  params?: QueryParams;
  body?: unknown;
  match?: (request: HttpMockRequest) => boolean;
  /** When true, simulates a transport-level network failure (not an HTTP response). */
  networkError?: boolean;
  response: HttpMockResponse<T> | HttpMockResponseResolver<T>;
}

export type HttpMockHistoryOutcome =
  'mocked' | 'unmatched' | 'passthrough' | 'skipped';

export interface HttpMockHistoryEntry {
  id: string;
  timestamp: number;
  durationMs?: number;
  method: HttpMethod;
  url: string;
  matched: boolean;
  handlerId?: string;
  status?: number;
  outcome: HttpMockHistoryOutcome;
}

export interface HttpMockOptions {
  /** Default `false` — opt-in mocking. */
  enabled?: boolean;
  /** When mocking is enabled and no handler matches. Default: `error`. */
  onUnmatched?: HttpMockUnmatchedPolicy;
  /** Maximum retained history entries. Default: 50. */
  maxHistory?: number;
}

export interface HttpMockManager {
  readonly enabled: boolean;
  setEnabled(enabled: boolean): void;

  register<T = unknown>(definition: HttpMockDefinition<T>, id?: string): string;
  remove(id: string): boolean;
  enable(id: string): boolean;
  disable(id: string): boolean;
  clear(): void;
  reset(): void;

  readonly size: number;

  history(): readonly HttpMockHistoryEntry[];
  clearHistory(): void;
}
