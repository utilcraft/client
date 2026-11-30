export interface UtilCraftErrorOptions {
  code: string;
  details?: unknown;
  cause?: unknown;
}

/**
 * Base error for UtilCraft Client. Protocol-specific errors should extend this
 * in their respective modules.
 */
export class UtilCraftError extends Error {
  readonly code: string;
  readonly details?: unknown;

  constructor(message: string, options: UtilCraftErrorOptions) {
    super(message, { cause: options.cause });
    this.name = 'UtilCraftError';
    this.code = options.code;
    this.details = options.details;
  }
}

export function isUtilCraftError(error: unknown): error is UtilCraftError {
  return error instanceof UtilCraftError;
}
