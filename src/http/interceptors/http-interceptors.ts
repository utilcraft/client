import { createInterceptorManager } from '../../core/interceptors/interceptor-manager';
import type { InterceptorId } from '../../core/interceptors/interceptor-types';
import { UcClientError } from '../../core/errors/uc-client-error';
import { CoreErrorCode } from '../../core/errors/error-code';
import { cloneHttpRequestConfig } from '../request/clone-request-config';
import type { HttpRequestConfig, HttpResponse } from '../request/request-types';

import { cloneHttpResponse, isHttpResponse } from './clone-http-response';
import type {
  HttpErrorInterceptor,
  HttpErrorInterceptorContext,
  HttpErrorInterceptorRegistry,
  HttpInterceptors,
  HttpRequestInterceptor,
  HttpRequestInterceptorRegistry,
  HttpResponseInterceptor,
  HttpResponseInterceptorRegistry,
  HttpInterceptorId,
} from './interceptor-types';

interface ErrorEntry {
  id: InterceptorId;
  handler: HttpErrorInterceptor;
}

type RequestRegistryWithRun = HttpRequestInterceptorRegistry & {
  run: (config: HttpRequestConfig) => Promise<HttpRequestConfig>;
};

type ResponseRegistryWithRun = HttpResponseInterceptorRegistry & {
  run: <T>(response: HttpResponse<T>) => Promise<HttpResponse<T>>;
};

type ErrorRegistryWithRun = HttpErrorInterceptorRegistry & {
  run: <T>(
    error: unknown,
    context: HttpErrorInterceptorContext,
  ) => Promise<HttpResponse<T>>;
};

function createRequestInterceptorRegistry(): RequestRegistryWithRun {
  const manager = createInterceptorManager<HttpRequestConfig>();

  return {
    use(handler: HttpRequestInterceptor): HttpInterceptorId {
      return manager.use(async (config) => {
        const input = cloneHttpRequestConfig(config);
        const output = await handler(input);
        return cloneHttpRequestConfig(output);
      });
    },
    eject(id: HttpInterceptorId): boolean {
      return manager.eject(id);
    },
    clear(): void {
      manager.clear();
    },
    get size(): number {
      return manager.size;
    },
    async run(initial: HttpRequestConfig): Promise<HttpRequestConfig> {
      return manager.run(cloneHttpRequestConfig(initial));
    },
  };
}

function createResponseInterceptorRegistry(): ResponseRegistryWithRun {
  const manager = createInterceptorManager<HttpResponse<unknown>>();

  return {
    use(handler: HttpResponseInterceptor): HttpInterceptorId {
      return manager.use(async (response) => {
        const input = cloneHttpResponse(response);
        const output = await handler(input);
        return cloneHttpResponse(output);
      });
    },
    eject(id: HttpInterceptorId): boolean {
      return manager.eject(id);
    },
    clear(): void {
      manager.clear();
    },
    get size(): number {
      return manager.size;
    },
    async run<T>(initial: HttpResponse<T>): Promise<HttpResponse<T>> {
      const result = await manager.run(cloneHttpResponse(initial));
      return result as HttpResponse<T>;
    },
  };
}

function createErrorInterceptorRegistry(): HttpErrorInterceptorRegistry & {
  run<T>(
    error: unknown,
    context: HttpErrorInterceptorContext,
  ): Promise<HttpResponse<T>>;
} {
  const entries: ErrorEntry[] = [];

  return {
    use(handler: HttpErrorInterceptor): HttpInterceptorId {
      const id = Symbol('utilcraft.http.error.interceptor');
      entries.push({ id, handler });
      return id;
    },

    eject(id: HttpInterceptorId): boolean {
      const index = entries.findIndex((entry) => entry.id === id);
      if (index === -1) {
        return false;
      }
      entries.splice(index, 1);
      return true;
    },

    clear(): void {
      entries.length = 0;
    },

    get size(): number {
      return entries.length;
    },

    async run<T>(
      error: unknown,
      context: HttpErrorInterceptorContext,
    ): Promise<HttpResponse<T>> {
      let current = error;

      for (const { handler } of entries) {
        try {
          const result = await handler(current, context);
          if (isHttpResponse(result)) {
            return result as HttpResponse<T>;
          }
        } catch (cause) {
          current = cause;
        }
      }

      throw current;
    },
  };
}

export type HttpInterceptorsInternal = HttpInterceptors & {
  readonly request: RequestRegistryWithRun;
  readonly response: ResponseRegistryWithRun;
  readonly error: ErrorRegistryWithRun;
};

export function createHttpInterceptors(): HttpInterceptorsInternal {
  const request = createRequestInterceptorRegistry();
  const response = createResponseInterceptorRegistry();
  const error = createErrorInterceptorRegistry();

  return {
    request,
    response,
    error,
  };
}

export async function runRequestInterceptors(
  registry: RequestRegistryWithRun,
  config: HttpRequestConfig,
): Promise<HttpRequestConfig> {
  try {
    return await registry.run(config);
  } catch (cause) {
    throw new UcClientError('HTTP request interceptor failed', {
      code: CoreErrorCode.INTERCEPTOR_FAILED,
      cause,
    });
  }
}

export async function runResponseInterceptors<T>(
  registry: ResponseRegistryWithRun,
  response: HttpResponse<T>,
): Promise<HttpResponse<T>> {
  try {
    return await registry.run(response);
  } catch (cause) {
    throw new UcClientError('HTTP response interceptor failed', {
      code: CoreErrorCode.INTERCEPTOR_FAILED,
      cause,
    });
  }
}

export async function runErrorInterceptorsOrThrow<T>(
  registry: ErrorRegistryWithRun,
  error: unknown,
  context: HttpErrorInterceptorContext,
): Promise<HttpResponse<T>> {
  return registry.run<T>(error, context);
}
