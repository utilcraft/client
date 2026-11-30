/**
 * Stable error codes for shared-core failures.
 * Protocol clients may define their own codes in future modules.
 */
export const CoreErrorCode = {
  VALIDATION_FAILED: 'VALIDATION_FAILED',
  CONFIG_INVALID: 'CONFIG_INVALID',
  INTERCEPTOR_FAILED: 'INTERCEPTOR_FAILED',
  MOCK_NOT_FOUND: 'MOCK_NOT_FOUND',
  MOCK_DUPLICATE: 'MOCK_DUPLICATE',
  CLEANUP_FAILED: 'CLEANUP_FAILED',
} as const;

export type CoreErrorCode = (typeof CoreErrorCode)[keyof typeof CoreErrorCode];
