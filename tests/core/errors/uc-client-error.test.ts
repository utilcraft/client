import { describe, expect, it } from 'vitest';

import {
  UcClientError,
  CoreErrorCode,
  isUcClientError,
} from '../../../src/core/errors';

describe('UcClientError', () => {
  it('constructs with message, code, and name', () => {
    const error = new UcClientError('Something went wrong', {
      code: CoreErrorCode.VALIDATION_FAILED,
    });

    expect(error.message).toBe('Something went wrong');
    expect(error.code).toBe(CoreErrorCode.VALIDATION_FAILED);
    expect(error.name).toBe('UcClientError');
  });

  it('stores optional details', () => {
    const details = { field: 'timeout' };
    const error = new UcClientError('Invalid', {
      code: CoreErrorCode.CONFIG_INVALID,
      details,
    });

    expect(error.details).toEqual(details);
  });

  it('preserves cause', () => {
    const cause = new Error('root');
    const error = new UcClientError('Wrapped', {
      code: CoreErrorCode.INTERCEPTOR_FAILED,
      cause,
    });

    expect(error.cause).toBe(cause);
  });

  it('inherits from Error', () => {
    const error = new UcClientError('Fail', {
      code: CoreErrorCode.VALIDATION_FAILED,
    });

    expect(error).toBeInstanceOf(Error);
    expect(error).toBeInstanceOf(UcClientError);
    expect(isUcClientError(error)).toBe(true);
  });

  it('exposes a stack trace', () => {
    const error = new UcClientError('Fail', {
      code: CoreErrorCode.VALIDATION_FAILED,
    });

    expect(error.stack).toBeDefined();
    expect(String(error.stack)).toContain('UcClientError');
  });

  it('identifies non-UcClientError values', () => {
    expect(isUcClientError(new Error('nope'))).toBe(false);
    expect(isUcClientError(null)).toBe(false);
  });
});
