import { HttpError } from '../errors/http-error';
import { HttpErrorCode } from '../errors/http-error-codes';
import { NetworkError } from '../errors/network-error';
import { TimeoutError } from '../errors/timeout-error';
import { UcClientError } from '../../core/errors/uc-client-error';
import type { NormalizedApiConfig } from '../config/api-config';
import { isBodyMethod, serializeBody } from '../request/serialize-body';
import { mergeHeaders, resolveRequestUrl } from '../request/request-builder';
import type {
  HttpMethod,
  HttpRequestConfig,
  HttpResponse,
} from '../request/request-types';
import { parseResponse } from '../response/parse-response';
import { executeFetch } from '../transport/fetch-transport';

import {
  createRequestSignal,
  isTimeoutAbortError,
  wasAbortedByTimeout,
} from './request-signal';

type RequestOptions = Omit<HttpRequestConfig, 'url' | 'method' | 'data'>;

export class ApiClient {
  private readonly config: NormalizedApiConfig;

  constructor(config: NormalizedApiConfig) {
    this.config = config;
  }

  async request<T>(config: HttpRequestConfig): Promise<HttpResponse<T>> {
    const method = (config.method ?? 'GET').toUpperCase() as HttpMethod;
    const responseType = config.responseType ?? 'json';
    const timeout = config.timeout ?? this.config.timeout;
    const validateStatus = config.validateStatus ?? this.config.validateStatus;

    const url = resolveRequestUrl(
      this.config.baseURL,
      config.url,
      config.params,
    );

    const headers = mergeHeaders(this.config.headers, config.headers);
    const signalHandle = createRequestSignal(timeout, config.signal);

    let body: BodyInit | undefined;
    try {
      if (isBodyMethod(method) && config.data !== undefined) {
        const serialized = serializeBody(config.data);
        body = serialized.body;
        if (
          serialized.contentType &&
          !headers.has('Content-Type') &&
          !headers.has('content-type')
        ) {
          headers.set('Content-Type', serialized.contentType);
        }
      }

      const response = await executeFetch({
        url,
        method,
        headers,
        body,
        signal: signalHandle.signal,
        credentials: config.credentials ?? this.config.credentials,
        redirect: config.redirect ?? this.config.redirect,
        cache: config.cache ?? this.config.cache,
      });

      const parsed = await parseResponse<T>(response, responseType, url);

      if (!validateStatus(parsed.status)) {
        throw new HttpError(`Request failed with status ${parsed.status}`, {
          status: parsed.status,
          statusText: parsed.statusText,
          url: parsed.url,
          headers: parsed.headers,
          data: parsed.data,
        });
      }

      return parsed;
    } catch (error) {
      throw this.mapRequestError(
        error,
        url,
        timeout,
        config.signal,
        signalHandle,
      );
    }
  }

  get<T>(url: string, config?: RequestOptions): Promise<HttpResponse<T>> {
    return this.request<T>({ ...config, method: 'GET', url });
  }

  delete<T>(url: string, config?: RequestOptions): Promise<HttpResponse<T>> {
    return this.request<T>({ ...config, method: 'DELETE', url });
  }

  head<T>(url: string, config?: RequestOptions): Promise<HttpResponse<T>> {
    return this.request<T>({
      ...config,
      method: 'HEAD',
      url,
      responseType: config?.responseType ?? 'text',
    });
  }

  options<T>(url: string, config?: RequestOptions): Promise<HttpResponse<T>> {
    return this.request<T>({ ...config, method: 'OPTIONS', url });
  }

  post<T>(
    url: string,
    data?: unknown,
    config?: RequestOptions,
  ): Promise<HttpResponse<T>> {
    return this.request<T>({ ...config, method: 'POST', url, data });
  }

  put<T>(
    url: string,
    data?: unknown,
    config?: RequestOptions,
  ): Promise<HttpResponse<T>> {
    return this.request<T>({ ...config, method: 'PUT', url, data });
  }

  patch<T>(
    url: string,
    data?: unknown,
    config?: RequestOptions,
  ): Promise<HttpResponse<T>> {
    return this.request<T>({ ...config, method: 'PATCH', url, data });
  }

  private mapRequestError(
    error: unknown,
    url: string,
    timeout: number | undefined,
    userSignal: AbortSignal | undefined,
    signalHandle: ReturnType<typeof createRequestSignal>,
  ): unknown {
    if (error instanceof HttpError || error instanceof UcClientError) {
      if (
        error instanceof UcClientError &&
        error.code === HttpErrorCode.PARSE_ERROR
      ) {
        return error;
      }
      if (error instanceof HttpError) {
        return error;
      }
      if (
        error instanceof UcClientError &&
        (error.code === HttpErrorCode.FETCH_UNAVAILABLE ||
          error.code === HttpErrorCode.INVALID_REQUEST ||
          error.code === HttpErrorCode.REQUEST_ABORTED)
      ) {
        return error;
      }
    }

    const isAbort =
      error instanceof DOMException && error.name === 'AbortError';
    const isUtilAbort = error instanceof Error && error.name === 'AbortError';

    if (isAbort || isUtilAbort) {
      if (userSignal?.aborted) {
        return new UcClientError('Request was aborted', {
          code: HttpErrorCode.REQUEST_ABORTED,
          cause: error,
          details: { url },
        });
      }

      const timedOut =
        wasAbortedByTimeout(signalHandle, userSignal) ||
        isTimeoutAbortError(error);

      if (timedOut && timeout !== undefined && timeout > 0) {
        return new TimeoutError(`Request timed out after ${timeout}ms`, {
          timeout,
          url,
          cause: error,
        });
      }

      return new UcClientError('Request was aborted', {
        code: HttpErrorCode.REQUEST_ABORTED,
        cause: error,
        details: { url },
      });
    }

    if (error instanceof NetworkError) {
      return error;
    }

    return error;
  }
}
