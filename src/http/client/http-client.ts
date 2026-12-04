import { HttpError } from '../errors/http-error';
import { HttpErrorCode } from '../errors/http-error-codes';
import { NetworkError } from '../errors/network-error';
import { TimeoutError } from '../errors/timeout-error';
import { CoreErrorCode } from '../../core/errors/error-code';
import { UcClientError } from '../../core/errors/uc-client-error';
import type { NormalizedHttpClientConfig } from '../config/api-config';
import {
  createHttpInterceptors,
  runErrorInterceptorsOrThrow,
  runRequestInterceptors,
  runResponseInterceptors,
  type HttpInterceptorsInternal,
} from '../interceptors/http-interceptors';
import type {
  HttpErrorInterceptorContext,
  HttpInterceptors,
} from '../interceptors/interceptor-types';
import { isBodyMethod, serializeBody } from '../request/serialize-body';
import { mergeHeaders, resolveRequestUrl } from '../request/request-builder';
import type {
  HttpMethod,
  HttpRequestConfig,
  HttpResponse,
} from '../request/request-types';
import { parseResponse } from '../response/parse-response';
import {
  createHttpMockExecutor,
  throwMockNetworkError,
  type HttpMockExecutor,
} from '../mock/http-mock-manager';
import type { HttpMockManager, HttpMockRequest } from '../mock/mock-types';
import type {
  AdapterHttpResponse,
  HttpAdapterRequest,
} from '../transport/adapter-types';
import { getBuiltInAdapter } from '../transport/execute-http-transport';
import { selectTransport } from '../transport/transport-selector';

import {
  createRequestSignal,
  isTimeoutAbortError,
  wasAbortedByTimeout,
} from './request-signal';

type RequestOptions = Omit<HttpRequestConfig, 'url' | 'method' | 'data'>;

export class HttpClient {
  private readonly config: NormalizedHttpClientConfig;

  private readonly interceptorInternals: HttpInterceptorsInternal;

  readonly interceptors: HttpInterceptors;

  readonly mock: HttpMockManager;

  private readonly mockExecutor: HttpMockExecutor;

  constructor(config: NormalizedHttpClientConfig) {
    this.config = config;
    const internals = createHttpInterceptors();
    this.interceptorInternals = internals;
    this.interceptors = internals;
    const mock = createHttpMockExecutor(config.mock);
    this.mockExecutor = mock;
    this.mock = mock.manager;
  }

  async request<T>(config: HttpRequestConfig): Promise<HttpResponse<T>> {
    const errorContext: HttpErrorInterceptorContext = {
      request: config,
    };

    let requestConfig: HttpRequestConfig;
    try {
      requestConfig = await runRequestInterceptors(
        this.interceptorInternals.request,
        {
          ...config,
        },
      );
    } catch (error) {
      return runErrorInterceptorsOrThrow<T>(
        this.interceptorInternals.error,
        error,
        {
          ...errorContext,
          request: config,
        },
      );
    }

    errorContext.request = requestConfig;

    try {
      const response = await this.executeRequest<T>(
        requestConfig,
        errorContext,
      );
      return await runResponseInterceptors(
        this.interceptorInternals.response,
        response,
      );
    } catch (error) {
      const normalized = error;
      return runErrorInterceptorsOrThrow<T>(
        this.interceptorInternals.error,
        normalized,
        errorContext,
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

  private async executeRequest<T>(
    config: HttpRequestConfig,
    errorContext: HttpErrorInterceptorContext,
  ): Promise<HttpResponse<T>> {
    const method = (config.method ?? 'GET').toUpperCase() as HttpMethod;
    const responseType = config.responseType ?? 'json';
    const timeout = config.timeout ?? this.config.timeout;
    const validateStatus = config.validateStatus ?? this.config.validateStatus;

    const url = resolveRequestUrl(
      this.config.baseURL,
      config.url,
      config.params,
    );
    errorContext.url = url;

    const headers = mergeHeaders(this.config.headers, config.headers);
    const signalHandle = createRequestSignal(timeout, config.signal);

    let body: BodyInit | undefined;
    if (isBodyMethod(method) && config.data !== undefined) {
      const serialized = serializeBody(config.data, {
        bodyFormat: config.bodyFormat,
      });
      body = serialized.body;
      if (
        serialized.contentType &&
        !headers.has('Content-Type') &&
        !headers.has('content-type')
      ) {
        headers.set('Content-Type', serialized.contentType);
      }
    }

    const adapterRequest: HttpAdapterRequest = {
      url,
      method,
      headers,
      body,
      signal: signalHandle.signal,
      credentials: config.credentials ?? this.config.credentials,
      redirect: config.redirect ?? this.config.redirect,
      cache: config.cache ?? this.config.cache,
      responseType,
      onUploadProgress: config.onUploadProgress,
      onDownloadProgress: config.onDownloadProgress,
    };

    const customAdapter = config.adapter ?? this.config.adapter;
    const adapter =
      customAdapter ??
      getBuiltInAdapter(
        selectTransport({
          transport: config.transport,
          defaultTransport: this.config.transport,
          responseType,
          onUploadProgress: config.onUploadProgress,
          onDownloadProgress: config.onDownloadProgress,
        }),
      );

    const mockRequest: HttpMockRequest = {
      method,
      url,
      pathname: new URL(url).pathname,
      headers,
      data: config.data,
      responseType,
      params: {},
    };

    try {
      let transportResponse: AdapterHttpResponse;

      const mockExecution = await this.mockExecutor.tryExecute(
        mockRequest,
        signalHandle.signal,
      );

      if (mockExecution?.kind === 'network') {
        throwMockNetworkError(url);
      }

      if (mockExecution?.kind === 'response') {
        transportResponse = mockExecution.adapter;
      } else {
        transportResponse = await adapter.execute(adapterRequest);
      }

      const parsed = await parseResponse<T>(
        transportResponse,
        responseType,
        url,
      );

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
        error.code === CoreErrorCode.MOCK_NOT_FOUND
      ) {
        return error;
      }
      if (
        error instanceof UcClientError &&
        (error.code === HttpErrorCode.FETCH_UNAVAILABLE ||
          error.code === HttpErrorCode.XHR_UNAVAILABLE ||
          error.code === HttpErrorCode.TRANSPORT_UNSUPPORTED ||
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
