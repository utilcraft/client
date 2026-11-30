import type { InterceptorId } from '../../core/interceptors/interceptor-types';
import type { HttpRequestConfig, HttpResponse } from '../request/request-types';

export type HttpInterceptorId = InterceptorId;

export type HttpRequestInterceptor = (
  config: HttpRequestConfig,
) => HttpRequestConfig | Promise<HttpRequestConfig>;

export type HttpResponseInterceptor = (
  response: HttpResponse<unknown>,
) => HttpResponse<unknown> | Promise<HttpResponse<unknown>>;

export interface HttpErrorInterceptorContext {
  /** Request configuration after request interceptors ran. */
  request: HttpRequestConfig;
  /** Resolved request URL when available (set after URL construction). */
  url?: string;
}

export type HttpErrorInterceptor = (
  error: unknown,
  context: HttpErrorInterceptorContext,
) => HttpResponse<unknown> | void | Promise<HttpResponse<unknown> | void>;

export interface HttpRequestInterceptorRegistry {
  use(handler: HttpRequestInterceptor): HttpInterceptorId;
  eject(id: HttpInterceptorId): boolean;
  clear(): void;
  readonly size: number;
}

export interface HttpResponseInterceptorRegistry {
  use(handler: HttpResponseInterceptor): HttpInterceptorId;
  eject(id: HttpInterceptorId): boolean;
  clear(): void;
  readonly size: number;
}

export interface HttpErrorInterceptorRegistry {
  use(handler: HttpErrorInterceptor): HttpInterceptorId;
  eject(id: HttpInterceptorId): boolean;
  clear(): void;
  readonly size: number;
}

export interface HttpInterceptors {
  readonly request: HttpRequestInterceptorRegistry;
  readonly response: HttpResponseInterceptorRegistry;
  readonly error: HttpErrorInterceptorRegistry;
}
