/**
 * UtilCraft Client
 *
 * A TypeScript-first, multi-protocol communication toolkit.
 *
 * Protocol implementations will be introduced in future releases.
 */

export const UTILCRAFT_CLIENT_VERSION = '0.2.0';

export {
  CoreErrorCode,
  type CoreErrorCodeType,
  UcClientError,
  type UcClientErrorOptions,
  isUcClientError,
} from './core/errors';

export {
  createApi,
  ApiClient,
  HttpError,
  HttpErrorCode,
  type HttpErrorCodeType,
  NetworkError,
  TimeoutError,
  type HttpErrorOptions,
  type NetworkErrorOptions,
  type TimeoutErrorOptions,
  type CreateApiConfig,
  type AdapterHttpResponse,
  type HttpAdapter,
  type HttpAdapterRequest,
  type HttpProgressEvent,
  type HttpRequestConfig,
  type HttpResponse,
  type HttpTransport,
  type HttpMockDefinition,
  type HttpMockHistoryEntry,
  type HttpMockManager,
  type HttpMockOptions,
  type HttpMockRequest,
  type HttpMockResponse,
  type HttpMockUnmatchedPolicy,
  type QueryParams,
  type ResponseType,
  type HttpInterceptorId,
  type HttpInterceptors,
  type HttpRequestInterceptor,
  type HttpResponseInterceptor,
  type HttpErrorInterceptor,
  type HttpErrorInterceptorContext,
} from './http';
