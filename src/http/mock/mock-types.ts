import type {
  HttpMethod,
  QueryParams,
  ResponseType,
} from '../request/request-types';

export type HttpMockUnmatchedPolicy = 'error' | 'passthrough';

export type HttpMockUrlMatchMode = 'auto' | 'exact' | 'route' | 'regex';

export interface HttpMockRequest {
  method: HttpMethod;
  /** Fully resolved request URL (includes query string). */
  url: string;
  /** Pathname only (no query). */
  pathname: string;
  headers: Headers;
  data?: unknown;
  responseType: ResponseType;
  /** Captured values from `route` URL patterns (`:param` segments). */
  params: Record<string, string>;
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

export type HttpMockWhenPredicate = (request: HttpMockRequest) => boolean;

export interface HttpMockDefinition<T = unknown> {
  id?: string;
  method?: HttpMethod | HttpMethod[];
  url?: string | RegExp;
  headers?: Record<string, string>;
  /** Expected query parameters (subset match on the request URL). */
  params?: QueryParams;
  body?: unknown;
  /**
   * URL pathname matching mode. Default: `auto` (infer from `url`).
   */
  match?: HttpMockUrlMatchMode;
  /**
   * Additional predicate evaluated after method, URL, headers, params, and body checks.
   * Errors propagate to the request (not treated as non-matches).
   */
  when?: HttpMockWhenPredicate;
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
  /** Whether the global mock engine is enabled (`mock.enabled` at creation). */
  readonly enabled: boolean;

  isEnabled(): boolean;
  setEnabled(enabled: boolean): void;

  /** Enables mock resolution for this client (does not change per-handler state). */
  enable(): void;
  /** Disables mock resolution (registrations are retained). */
  disable(): void;

  register<T = unknown>(definition: HttpMockDefinition<T>, id?: string): string;
  remove(id: string): boolean;

  /** Enables a single registered handler without changing the global engine. */
  enableHandler(id: string): boolean;
  /** Disables a single registered handler without changing the global engine. */
  disableHandler(id: string): boolean;

  clear(): void;
  reset(): void;

  readonly size: number;

  history(): readonly HttpMockHistoryEntry[];
  clearHistory(): void;
}