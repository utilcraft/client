import { UcClientError } from '../../core/errors/uc-client-error';

import { HttpErrorCode } from './http-error-codes';

export interface TimeoutErrorOptions {
  cause?: unknown;
  timeout: number;
  url?: string;
}

export class TimeoutError extends UcClientError {
  readonly timeout: number;
  readonly url?: string;

  constructor(message: string, options: TimeoutErrorOptions) {
    super(message, {
      code: HttpErrorCode.TIMEOUT_ERROR,
      cause: options.cause,
      details: { timeout: options.timeout, url: options.url },
    });
    this.name = 'TimeoutError';
    this.timeout = options.timeout;
    this.url = options.url;
  }
}
