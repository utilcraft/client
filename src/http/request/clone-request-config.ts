import type { HttpRequestConfig } from './request-types';

/** Returns a shallow copy so interceptors do not mutate the caller's config object. */
export function cloneHttpRequestConfig(
  config: HttpRequestConfig,
): HttpRequestConfig {
  return {
    ...config,
    params: config.params ? { ...config.params } : undefined,
    headers:
      config.headers === undefined
        ? undefined
        : config.headers instanceof Headers
          ? new Headers(config.headers)
          : Array.isArray(config.headers)
            ? [...config.headers]
            : { ...config.headers },
  };
}
