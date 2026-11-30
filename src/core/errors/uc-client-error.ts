export interface UcClientErrorOptions {
  code: string;
  details?: unknown;
  cause?: unknown;
}

/**
 * Base error for UtilCraft Client. Protocol-specific errors should extend this
 * in their respective modules.
 */
export class UcClientError extends Error {
  readonly code: string;
  readonly details?: unknown;

  constructor(message: string, options: UcClientErrorOptions) {
    super(message, { cause: options.cause });
    this.name = 'UcClientError';
    this.code = options.code;
    this.details = options.details;
  }
}

export function isUcClientError(error: unknown): error is UcClientError {
  return error instanceof UcClientError;
}
