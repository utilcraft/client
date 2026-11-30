import { describe, expect, it } from 'vitest';

import {
  HttpError,
  HttpErrorCode,
  NetworkError,
  TimeoutError,
} from '../../../src/http/errors';
import { UcClientError } from '../../../src/core/errors';

describe('HTTP error classes', () => {
  it('creates HttpError with response metadata', () => {
    const error = new HttpError('Not found', {
      status: 404,
      statusText: 'Not Found',
      url: 'https://example.com/users',
      headers: new Headers(),
      data: { message: 'missing' },
    });

    expect(error).toBeInstanceOf(UcClientError);
    expect(error.code).toBe(HttpErrorCode.HTTP_ERROR);
    expect(error.status).toBe(404);
    expect(error.data).toEqual({ message: 'missing' });
  });

  it('creates NetworkError without HTTP status', () => {
    const error = new NetworkError('Network failed', {
      url: 'https://example.com',
    });

    expect(error.code).toBe(HttpErrorCode.NETWORK_ERROR);
    expect(error).toBeInstanceOf(UcClientError);
    expect('status' in error).toBe(false);
  });

  it('creates TimeoutError with timeout metadata', () => {
    const error = new TimeoutError('Timed out', {
      timeout: 1000,
      url: 'https://example.com',
    });

    expect(error.code).toBe(HttpErrorCode.TIMEOUT_ERROR);
    expect(error.timeout).toBe(1000);
  });
});
