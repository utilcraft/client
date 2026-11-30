import { CoreErrorCode } from '../errors/error-code';
import { UtilCraftError } from '../errors/utilcraft-error';

import type { ConfigRecord, MergeOptions } from './config-types';

function isPlainObject(value: unknown): value is ConfigRecord {
  if (value === null || typeof value !== 'object') {
    return false;
  }
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

/**
 * Applies defaults without mutating `config`. Properties present on `config`
 * take precedence; missing keys are filled from `defaults`.
 */
export function applyDefaults<T extends ConfigRecord>(
  config: Partial<T>,
  defaults: T,
): T {
  return mergeConfig(defaults, config);
}

/**
 * Merges `override` into a shallow copy of `base`. Neither argument is mutated.
 * By default, `undefined` in `override` is ignored so the base value is kept.
 */
export function mergeConfig<T extends ConfigRecord>(
  base: T,
  override: Partial<T>,
  options: MergeOptions = {},
): T {
  const { overrideUndefined = false } = options;
  const result = { ...base };

  for (const key of Object.keys(override) as (keyof T)[]) {
    const value = override[key];
    if (value === undefined && !overrideUndefined) {
      continue;
    }

    const existing = result[key];
    if (isPlainObject(existing) && isPlainObject(value)) {
      result[key] = mergeConfig(
        existing as ConfigRecord,
        value as ConfigRecord,
        options,
      ) as T[keyof T];
    } else {
      result[key] = value as T[keyof T];
    }
  }

  return result;
}

/**
 * Throws {@link UtilCraftError} when any listed key is missing or undefined.
 */
export function validateRequired<T extends ConfigRecord>(
  config: T,
  keys: (keyof T)[],
  label = 'configuration',
): void {
  const missing: string[] = [];

  for (const key of keys) {
    if (config[key] === undefined) {
      missing.push(String(key));
    }
  }

  if (missing.length > 0) {
    throw new UtilCraftError(`Invalid ${label}`, {
      code: CoreErrorCode.CONFIG_INVALID,
      details: { missing },
    });
  }
}

export function assertPlainObject(
  value: unknown,
  field: string,
): asserts value is ConfigRecord {
  if (!isPlainObject(value)) {
    throw new UtilCraftError(`Expected plain object for ${field}`, {
      code: CoreErrorCode.VALIDATION_FAILED,
      details: { field, received: typeof value },
    });
  }
}
