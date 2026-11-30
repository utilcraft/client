import { UcClientError } from '../../core/errors/uc-client-error';

import { HttpErrorCode } from './http-error-codes';

export interface HttpErrorOptions {
  status: number;
  statusText: string;
  url: string;
  headers: Headers;
  data?: unknown;
  cause?: unknown;
}

export class HttpError extends UcClientError {
  readonly status: number;
  readonly statusText: string;
  readonly url: string;
  readonly headers: Headers;
  readonly data?: unknown;

  constructor(message: string, options: HttpErrorOptions) {
    super(message, {
      code: HttpErrorCode.HTTP_ERROR,
      cause: options.cause,
      details: {
        status: options.status,
        statusText: options.statusText,
        url: options.url,
        data: options.data,
      },
    });
    this.name = 'HttpError';
    this.status = options.status;
    this.statusText = options.statusText;
    this.url = options.url;
    this.headers = options.headers;
    this.data = options.data;
  }
}
