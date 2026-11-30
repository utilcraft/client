import { UcClientError } from '../../core/errors/uc-client-error';
import { HttpErrorCode } from '../errors/http-error-codes';

import type { QueryParams } from './request-types';

const ABSOLUTE_URL_PATTERN = /^[a-zA-Z][a-zA-Z\d+\-.]*:/;

export function isAbsoluteUrl(url: string): boolean {
  return ABSOLUTE_URL_PATTERN.test(url);
}

export function appendQueryParams(
  searchParams: URLSearchParams,
  params?: QueryParams,
): void {
  if (!params) {
    return;
  }

  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null) {
      continue;
    }

    if (Array.isArray(value)) {
      for (const item of value) {
        if (item === undefined || item === null) {
          continue;
        }
        searchParams.append(key, String(item));
      }
      continue;
    }

    searchParams.append(key, String(value));
  }
}

export function resolveRequestUrl(
  baseURL: string | undefined,
  url: string,
  params?: QueryParams,
): string {
  let resolved: URL;

  if (isAbsoluteUrl(url)) {
    resolved = new URL(url);
  } else if (baseURL) {
    const base = baseURL.endsWith('/') ? baseURL : `${baseURL}/`;
    const relative = url.startsWith('/') ? url.slice(1) : url;
    resolved = new URL(relative, base);
  } else {
    throw new UcClientError(
      'Relative request URL requires a configured baseURL',
      {
        code: HttpErrorCode.INVALID_REQUEST,
        details: { url },
      },
    );
  }

  appendQueryParams(resolved.searchParams, params);
  return resolved.toString();
}

export function mergeHeaders(
  defaults: HeadersInit | undefined,
  override: HeadersInit | undefined,
): Headers {
  const headers = new Headers(defaults);

  if (override) {
    const requestHeaders = new Headers(override);
    requestHeaders.forEach((value, key) => {
      headers.set(key, value);
    });
  }

  return headers;
}
