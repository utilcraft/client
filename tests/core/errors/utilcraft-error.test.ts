import { describe, expect, it } from 'vitest';

import {
  CoreErrorCode,
  UtilCraftError,
  isUtilCraftError,
} from '../../../src/core/errors';

describe('UtilCraftError', () => {
  it('constructs with message, code, and name', () => {
    const error = new UtilCraftError('Something went wrong', {
      code: CoreErrorCode.VALIDATION_FAILED,
    });

    expect(error.message).toBe('Something went wrong');
    expect(error.code).toBe(CoreErrorCode.VALIDATION_FAILED);
    expect(error.name).toBe('UtilCraftError');
  });

  it('stores optional details', () => {
    const details = { field: 'timeout' };
    const error = new UtilCraftError('Invalid', {
      code: CoreErrorCode.CONFIG_INVALID,
      details,
    });

    expect(error.details).toEqual(details);
  });

  it('preserves cause', () => {
    const cause = new Error('root');
    const error = new UtilCraftError('Wrapped', {
      code: CoreErrorCode.INTERCEPTOR_FAILED,
      cause,
    });

    expect(error.cause).toBe(cause);
  });

  it('inherits from Error', () => {
    const error = new UtilCraftError('Fail', {
      code: CoreErrorCode.VALIDATION_FAILED,
    });

    expect(error).toBeInstanceOf(Error);
    expect(error).toBeInstanceOf(UtilCraftError);
    expect(isUtilCraftError(error)).toBe(true);
  });

  it('exposes a stack trace', () => {
    const error = new UtilCraftError('Fail', {
      code: CoreErrorCode.VALIDATION_FAILED,
    });

    expect(error.stack).toBeDefined();
    expect(String(error.stack)).toContain('UtilCraftError');
  });

  it('identifies non-UtilCraftError values', () => {
    expect(isUtilCraftError(new Error('nope'))).toBe(false);
    expect(isUtilCraftError(null)).toBe(false);
  });
});
