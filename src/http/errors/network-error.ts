import { UcClientError } from '../../core/errors/uc-client-error';

import { HttpErrorCode } from './http-error-codes';

export interface NetworkErrorOptions {
  cause?: unknown;
  details?: unknown;
  url?: string;
}

export class NetworkError extends UcClientError {
  readonly url?: string;

  constructor(message: string, options: NetworkErrorOptions = {}) {
    super(message, {
      code: HttpErrorCode.NETWORK_ERROR,
      cause: options.cause,
      details: options.details,
    });
    this.name = 'NetworkError';
    this.url = options.url;
  }
}
