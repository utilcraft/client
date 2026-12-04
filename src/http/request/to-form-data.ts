import { UcClientError } from '../../core/errors/uc-client-error';
import { HttpErrorCode } from '../errors/http-error-codes';

import { assertSerializationNestingDepth } from './serialization-limits';

export type ToFormDataArrayFormat = 'brackets' | 'repeat';

export type ToFormDataNullHandling = 'skip' | 'empty';

export interface ToFormDataOptions {
  /**
   * How array items are keyed. `brackets` → `tags[0]`; `repeat` → repeated `tags` keys.
   * Default: `brackets`.
   */
  arrayFormat?: ToFormDataArrayFormat;
  /** Default: `skip` (omit null/undefined). `empty` appends an empty string. */
  nullHandling?: ToFormDataNullHandling;
  /** Transform the leaf field name (full bracket path is not rewritten). */
  fieldName?: (key: string, path: string) => string;
  /** Filename for `Blob` values passed to `FormData.append` when no name is available. */
  blobFileName?: (fieldPath: string, blob: Blob) => string | undefined;
}

function assertFormDataAvailable(): void {
  if (typeof FormData === 'undefined') {
    throw new UcClientError('FormData is not available in this runtime', {
      code: HttpErrorCode.INVALID_REQUEST,
      details: { serializer: 'toFormData' },
    });
  }
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (value === null || typeof value !== 'object') {
    return false;
  }
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function isBlobLike(value: unknown): value is Blob {
  return typeof Blob !== 'undefined' && value instanceof Blob;
}

function isFileLike(value: unknown): value is File {
  return typeof File !== 'undefined' && value instanceof File;
}

function isFileListLike(value: unknown): value is FileList {
  return typeof FileList !== 'undefined' && value instanceof FileList;
}

function isFormDataInstance(value: unknown): value is FormData {
  return typeof FormData !== 'undefined' && value instanceof FormData;
}

function formatPrimitive(value: string | number | boolean | bigint): string {
  return String(value);
}

function appendScalar(
  form: FormData,
  path: string,
  value: string | number | boolean | bigint,
  options: ToFormDataOptions,
): void {
  const key = options.fieldName ? options.fieldName(path, path) : path;
  form.append(key, formatPrimitive(value));
}

function appendStringLike(
  form: FormData,
  path: string,
  value: string,
  options: ToFormDataOptions,
): void {
  const key = options.fieldName ? options.fieldName(path, path) : path;
  form.append(key, value);
}

function appendBlob(
  form: FormData,
  path: string,
  blob: Blob,
  options: ToFormDataOptions,
): void {
  const key = options.fieldName ? options.fieldName(path, path) : path;
  if (isFileLike(blob)) {
    form.append(key, blob, blob.name);
    return;
  }

  const fileName = options.blobFileName?.(path, blob);
  if (fileName !== undefined) {
    form.append(key, blob, fileName);
    return;
  }

  form.append(key, blob);
}

function shouldSkipNullish(
  value: null | undefined,
  options: ToFormDataOptions,
): boolean {
  if (value === undefined) {
    return options.nullHandling !== 'empty';
  }
  if (value === null) {
    return options.nullHandling !== 'empty';
  }
  return false;
}

function appendEmpty(
  form: FormData,
  path: string,
  options: ToFormDataOptions,
): void {
  const key = options.fieldName ? options.fieldName(path, path) : path;
  form.append(key, '');
}

type VisitorContext = {
  form: FormData;
  options: ToFormDataOptions;
  seen: WeakSet<object>;
};

function visit(value: unknown, path: string, context: VisitorContext): void {
  const { form, options, seen } = context;

  assertSerializationNestingDepth(path, 'toFormData');

  if (value === undefined || value === null) {
    if (!shouldSkipNullish(value, options)) {
      appendEmpty(form, path, options);
    }
    return;
  }

  if (typeof value === 'string') {
    appendStringLike(form, path, value, options);
    return;
  }

  if (typeof value === 'number' || typeof value === 'boolean') {
    appendScalar(form, path, value, options);
    return;
  }

  if (typeof value === 'bigint') {
    appendScalar(form, path, value, options);
    return;
  }

  if (value instanceof Date) {
    appendStringLike(form, path, value.toISOString(), options);
    return;
  }

  if (isBlobLike(value)) {
    appendBlob(form, path, value, options);
    return;
  }

  if (isFileListLike(value)) {
    const arrayFormat = options.arrayFormat ?? 'brackets';
    if (arrayFormat === 'repeat') {
      for (let index = 0; index < value.length; index += 1) {
        const item = value.item(index);
        if (item) {
          appendBlob(form, path, item, options);
        }
      }
      return;
    }

    for (let index = 0; index < value.length; index += 1) {
      const item = value.item(index);
      if (item) {
        appendBlob(form, `${path}[${index}]`, item, options);
      }
    }
    return;
  }

  if (Array.isArray(value)) {
    const arrayFormat = options.arrayFormat ?? 'brackets';
    if (arrayFormat === 'repeat') {
      for (const item of value) {
        visit(item, path, context);
      }
      return;
    }

    for (let index = 0; index < value.length; index += 1) {
      visit(value[index], `${path}[${index}]`, context);
    }
    return;
  }

  if (!isPlainObject(value)) {
    throw new UcClientError(
      'toFormData does not support non-plain object values',
      {
        code: HttpErrorCode.INVALID_REQUEST,
        details: { path, type: typeof value },
      },
    );
  }

  if (seen.has(value)) {
    throw new UcClientError(
      'Circular reference detected while building FormData',
      {
        code: HttpErrorCode.INVALID_REQUEST,
        details: { path },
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

function copyFormData(source: FormData): FormData {
  const copy = new FormData();
  source.forEach((value, key) => {
    if (typeof value === 'string') {
      copy.append(key, value);
    } else {
      copy.append(key, value);
    }
  });
  return copy;
}

/**
 * Converts a plain object (or existing `FormData`) into `FormData` using bracket
 * notation for nested objects and indexed arrays.
 */
export function toFormData(
  input: unknown,
  options: ToFormDataOptions = {},
): FormData {
  assertFormDataAvailable();

  if (isFormDataInstance(input)) {
    return copyFormData(input);
  }

  if (!isPlainObject(input)) {
    throw new UcClientError('toFormData requires a plain object or FormData', {
      code: HttpErrorCode.INVALID_REQUEST,
      details: { type: typeof input },
    });
  }

  const form = new FormData();
  const context: VisitorContext = {
    form,
    options,
    seen: new WeakSet(),
  };

  for (const [key, value] of Object.entries(input)) {
    visit(value, key, context);
  }

  return form;
}
