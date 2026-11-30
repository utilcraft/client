import type { HttpResponse } from '../request/request-types';

export function cloneHttpResponse<T>(
  response: HttpResponse<T>,
): HttpResponse<T> {
  return {
    status: response.status,
    statusText: response.statusText,
    url: response.url,
    headers: new Headers(response.headers),
    data: response.data,
  };
}

export function isHttpResponse(value: unknown): value is HttpResponse<unknown> {
  if (typeof value !== 'object' || value === null) {
    return false;
  }

  const candidate = value as HttpResponse<unknown>;
  return (
    typeof candidate.status === 'number' &&
    typeof candidate.statusText === 'string' &&
    typeof candidate.url === 'string' &&
    candidate.headers instanceof Headers &&
    'data' in candidate
  );
}
