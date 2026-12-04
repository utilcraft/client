import { UcClientError } from '../../core/errors/uc-client-error';
import { HttpErrorCode } from '../errors/http-error-codes';

import { BODY_CONTENT_TYPE, type HttpBodyFormat } from './body-format';
import {
  isJsonBody,
  isPlainObjectRecord,
  toFormData,
  toURLSearchParams,
} from './body-converters';

export type { HttpBodyFormat } from './body-format';
export { toFormData, toURLSearchParams } from './body-converters';
export type {
  ToFormDataArrayFormat,
  ToFormDataNullHandling,
  ToFormDataOptions,
  ToURLSearchParamsArrayFormat,
  ToURLSearchParamsNullHandling,
  ToURLSearchParamsOptions,
} from './body-converters';
export { objectToFormData, objectToURLSearchParams } from './body-converters';

export interface SerializedBody {
  body: BodyInit | undefined;
  contentType?: string;
}

export interface SerializeBodyOptions {
  bodyFormat?: HttpBodyFormat;
}

function isFormDataInstance(value: unknown): value is FormData {
  return typeof FormData !== 'undefined' && value instanceof FormData;
}

function isNativeRawBody(value: unknown): boolean {
  if (value === undefined || value === null) {
    return false;
  }

  if (typeof value === 'string') {
    return true;
  }

  if (typeof Blob !== 'undefined' && value instanceof Blob) {
    return true;
  }

  if (isFormDataInstance(value)) {
    return true;
  }

  if (value instanceof URLSearchParams) {
    return true;
  }

  if (value instanceof ArrayBuffer) {
    return true;
  }

  if (ArrayBuffer.isView(value)) {
    return true;
  }

  if (
    typeof ReadableStream !== 'undefined' &&
    value instanceof ReadableStream
  ) {
    return true;
  }

  return false;
}

function invalidBodyError(
  bodyFormat: HttpBodyFormat,
  reason: string,
  details?: Record<string, unknown>,
): never {
  throw new UcClientError(reason, {
    code: HttpErrorCode.INVALID_REQUEST,
    details: { bodyFormat, ...details },
  });
}

function resolveBodyFormat(
  data: unknown,
  bodyFormat?: HttpBodyFormat,
): HttpBodyFormat | 'none' {
  if (data === undefined || data === null) {
    return 'none';
  }

  if (bodyFormat) {
    return bodyFormat;
  }

  if (isFormDataInstance(data)) {
    return 'form-data';
  }

  if (data instanceof URLSearchParams) {
    return 'url-encoded';
  }

  if (isJsonBody(data)) {
    return 'json';
  }

  if (isNativeRawBody(data)) {
    return 'raw';
  }

  return 'raw';
}

function serializeJson(data: unknown): SerializedBody {
  if (!isJsonBody(data)) {
    invalidBodyError(
      'json',
      'JSON body format requires a plain object or array',
    );
  }

  return {
    body: JSON.stringify(data),
    contentType: BODY_CONTENT_TYPE.json,
  };
}

function serializeFormData(data: unknown): SerializedBody {
  if (isFormDataInstance(data)) {
    return { body: data };
  }

  if (isPlainObjectRecord(data)) {
    return { body: toFormData(data) };
  }

  invalidBodyError(
    'form-data',
    'Form-data body format requires FormData or a plain object',
  );
}

function serializeUrlEncoded(data: unknown): SerializedBody {
  if (data instanceof URLSearchParams) {
    return {
      body: data,
      contentType: BODY_CONTENT_TYPE.urlEncoded,
    };
  }

  if (isPlainObjectRecord(data)) {
    return {
      body: toURLSearchParams(data),
      contentType: BODY_CONTENT_TYPE.urlEncoded,
    };
  }

  if (isFormDataInstance(data)) {
    invalidBodyError(
      'url-encoded',
      'URL-encoded body format does not accept FormData',
    );
  }

  invalidBodyError(
    'url-encoded',
    'URL-encoded body format requires URLSearchParams or a plain object',
  );
}

function serializeText(data: unknown): SerializedBody {
  if (typeof data !== 'string') {
    invalidBodyError('text', 'Text body format requires a string body');
  }

  return {
    body: data,
    contentType: BODY_CONTENT_TYPE.text,
  };
}

function serializeRaw(data: unknown): SerializedBody {
  if (isJsonBody(data)) {
    invalidBodyError(
      'raw',
      'Raw body format does not accept plain objects or arrays; use json, form-data, or url-encoded',
    );
  }

  if (!isNativeRawBody(data)) {
    invalidBodyError('raw', 'Unsupported request body for raw body format', {
      type: typeof data,
    });
  }

  if (data instanceof URLSearchParams) {
    return { body: data };
  }

  if (isFormDataInstance(data)) {
    return { body: data };
  }

  return { body: data as BodyInit };
}

/**
 * Prepares a Fetch-compatible request body and optional Content-Type hint.
 * Serialization runs once in the HTTP client before adapters execute.
 */
export function serializeBody(
  data: unknown,
  options: SerializeBodyOptions = {},
): SerializedBody {
  const format = resolveBodyFormat(data, options.bodyFormat);

  switch (format) {
    case 'none':
      return { body: undefined };
    case 'json':
      return serializeJson(data);
    case 'form-data':
      return serializeFormData(data);
    case 'url-encoded':
      return serializeUrlEncoded(data);
    case 'text':
      return serializeText(data);
    case 'raw':
      return serializeRaw(data);
    default:
      return serializeRaw(data);
  }
}

export function isBodyMethod(method: string): boolean {
  const normalized = method.toUpperCase();
  return !['GET', 'HEAD', 'OPTIONS'].includes(normalized);
}
