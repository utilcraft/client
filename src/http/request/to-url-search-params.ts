import { UcClientError } from '../../core/errors/uc-client-error';
import { HttpErrorCode } from '../errors/http-error-codes';

import { assertSerializationNestingDepth } from './serialization-limits';

export type ToURLSearchParamsArrayFormat = 'repeat' | 'brackets';

export type ToURLSearchParamsNullHandling = 'skip' | 'empty';

export interface ToURLSearchParamsOptions {
  /**
   * `repeat` → `tags=admin&tags=developer`; `brackets` → `tags[0]=admin`.
   * Default: `repeat`.
   */
  arrayFormat?: ToURLSearchParamsArrayFormat;
  /** Default: `skip`. `empty` appends an empty value. */
  nullHandling?: ToURLSearchParamsNullHandling;
  fieldName?: (key: string, path: string) => string;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (value === null || typeof value !== 'object') {
    return false;
  }
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function isFormDataInstance(value: unknown): value is FormData {
  return typeof FormData !== 'undefined' && value instanceof FormData;
}

function isFileLike(value: unknown): value is File {
  return typeof File !== 'undefined' && value instanceof File;
}

function isBlobLike(value: unknown): value is Blob {
  return typeof Blob !== 'undefined' && value instanceof Blob;
}

function isFileListLike(value: unknown): value is FileList {
  return typeof FileList !== 'undefined' && value instanceof FileList;
}

function rejectBinaryValue(path: string, kind: string): never {
  throw new UcClientError(`URL-encoded bodies cannot include ${kind} values`, {
    code: HttpErrorCode.INVALID_REQUEST,
    details: { path, kind, serializer: 'toURLSearchParams' },
  });
}

function appendEntry(
  params: URLSearchParams,
  path: string,
  value: string,
  options: ToURLSearchParamsOptions,
): void {
  const key = options.fieldName ? options.fieldName(path, path) : path;
  params.append(key, value);
}

function shouldSkipNullish(
  value: null | undefined,
  options: ToURLSearchParamsOptions,
): boolean {
  if (value === undefined || value === null) {
    return options.nullHandling !== 'empty';
  }
  return false;
}

type VisitorContext = {
  params: URLSearchParams;
  options: ToURLSearchParamsOptions;
  seen: WeakSet<object>;
};

function visit(value: unknown, path: string, context: VisitorContext): void {
  const { params, options, seen } = context;

  assertSerializationNestingDepth(path, 'toURLSearchParams');

  if (isFormDataInstance(value)) {
    rejectBinaryValue(path, 'FormData');
  }

  if (isFileListLike(value)) {
    rejectBinaryValue(path, 'FileList');
  }

  if (isFileLike(value)) {
    rejectBinaryValue(path, 'File');
  }

  if (isBlobLike(value)) {
    rejectBinaryValue(path, 'Blob');
  }

  if (value === undefined || value === null) {
    if (!shouldSkipNullish(value, options)) {
      appendEntry(params, path, '', options);
    }
    return;
  }

  if (typeof value === 'string') {
    appendEntry(params, path, value, options);
    return;
  }

  if (typeof value === 'number' || typeof value === 'boolean') {
    appendEntry(params, path, String(value), options);
    return;
  }

  if (typeof value === 'bigint') {
    appendEntry(params, path, value.toString(), options);
    return;
  }

  if (value instanceof Date) {
    appendEntry(params, path, value.toISOString(), options);
    return;
  }

  if (value instanceof URLSearchParams) {
    throw new UcClientError('Nested URLSearchParams values are not supported', {
      code: HttpErrorCode.INVALID_REQUEST,
      details: { path, serializer: 'toURLSearchParams' },
    });
  }

  if (Array.isArray(value)) {
    const arrayFormat = options.arrayFormat ?? 'repeat';
    if (arrayFormat === 'brackets') {
      for (let index = 0; index < value.length; index += 1) {
        visit(value[index], `${path}[${index}]`, context);
      }
      return;
    }

    for (const item of value) {
      visit(item, path, context);
    }
    return;
  }

  if (!isPlainObject(value)) {
    throw new UcClientError(
      'toURLSearchParams does not support non-plain object values',
      {
        code: HttpErrorCode.INVALID_REQUEST,
        details: { path, type: typeof value, serializer: 'toURLSearchParams' },
      },
    );
  }

  if (seen.has(value)) {
    throw new UcClientError(
      'Circular reference detected while building URLSearchParams',
      {
        code: HttpErrorCode.INVALID_REQUEST,
        details: { path, serializer: 'toURLSearchParams' },
      },
    );
  }

  seen.add(value);

  for (const [key, child] of Object.entries(value)) {
    const childPath = path ? `${path}[${key}]` : key;
    visit(child, childPath, context);
  }

  seen.delete(value);
}

function copyURLSearchParams(source: URLSearchParams): URLSearchParams {
  const copy = new URLSearchParams();
  source.forEach((value, key) => {
    copy.append(key, value);
  });
  return copy;
}

/**
 * Converts a plain object (or existing `URLSearchParams`) into `URLSearchParams`
 * using bracket notation for nested objects and repeated keys for arrays by default.
 */
export function toURLSearchParams(
  input: unknown,
  options: ToURLSearchParamsOptions = {},
): URLSearchParams {
  if (input instanceof URLSearchParams) {
    return copyURLSearchParams(input);
  }

  if (isFormDataInstance(input)) {
    throw new UcClientError('FormData cannot be URL-encoded', {
      code: HttpErrorCode.INVALID_REQUEST,
      details: { serializer: 'toURLSearchParams' },
    });
  }

  if (!isPlainObject(input)) {
    throw new UcClientError(
      'toURLSearchParams requires a plain object or URLSearchParams',
      {
        code: HttpErrorCode.INVALID_REQUEST,
        details: { type: typeof input, serializer: 'toURLSearchParams' },
      },
    );
  }

  const params = new URLSearchParams();
  const context: VisitorContext = {
    params,
    options,
    seen: new WeakSet(),
  };

  for (const [key, value] of Object.entries(input)) {
    visit(value, key, context);
  }

  return params;
}
