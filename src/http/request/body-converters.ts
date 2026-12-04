import { toFormData } from './to-form-data';
import { toURLSearchParams } from './to-url-search-params';

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (value === null || typeof value !== 'object') {
    return false;
  }
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

/** @deprecated Use {@link toURLSearchParams}. */
export function objectToURLSearchParams(
  data: Record<string, unknown>,
): URLSearchParams {
  return toURLSearchParams(data);
}

/** @deprecated Use {@link toFormData}. */
export function objectToFormData(data: Record<string, unknown>): FormData {
  return toFormData(data);
}

export function isPlainObjectRecord(
  value: unknown,
): value is Record<string, unknown> {
  return isPlainObject(value);
}

export function isJsonBody(value: unknown): boolean {
  return isPlainObject(value) || Array.isArray(value);
}

export { toFormData } from './to-form-data';
export type {
  ToFormDataArrayFormat,
  ToFormDataNullHandling,
  ToFormDataOptions,
} from './to-form-data';
export { toURLSearchParams } from './to-url-search-params';
export type {
  ToURLSearchParamsArrayFormat,
  ToURLSearchParamsNullHandling,
  ToURLSearchParamsOptions,
} from './to-url-search-params';
