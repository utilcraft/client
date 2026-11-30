import { describe, expect, it } from 'vitest';

import { CoreErrorCode, UtilCraftError } from '../../../src/core/errors';
import {
  applyDefaults,
  assertPlainObject,
  mergeConfig,
  validateRequired,
} from '../../../src/core/config';

describe('config utilities', () => {
  it('applies defaults without mutating inputs', () => {
    const defaults = { retries: 3, nested: { timeout: 1000 } };
    const config = { retries: 5 } as Partial<typeof defaults>;

    const merged = applyDefaults(config, defaults);

    expect(merged).toEqual({ retries: 5, nested: { timeout: 1000 } });
    expect(config).toEqual({ retries: 5 });
    expect(defaults).toEqual({ retries: 3, nested: { timeout: 1000 } });
  });

  it('ignores undefined override values by default', () => {
    const base = { a: 1, b: 2, nested: { x: 1, y: 2 } };
    const override = {
      a: undefined,
      nested: { x: undefined, y: 3 },
    } as unknown as Partial<typeof base>;
    const merged = mergeConfig(base, override);

    expect(merged).toEqual({ a: 1, b: 2, nested: { x: 1, y: 3 } });
  });

  it('can override with explicit undefined', () => {
    const merged = mergeConfig(
      { a: 1 },
      { a: undefined },
      { overrideUndefined: true },
    );

    expect(merged).toEqual({ a: undefined });
  });

  it('validates required keys', () => {
    type ClientConfig = { baseUrl: string; token: string };

    expect(() =>
      validateRequired({ baseUrl: 'https://example.com' } as ClientConfig, [
        'baseUrl',
        'token',
      ]),
    ).toThrow(UtilCraftError);

    try {
      validateRequired({} as ClientConfig, ['baseUrl']);
    } catch (error) {
      expect(error).toMatchObject({ code: CoreErrorCode.CONFIG_INVALID });
    }
  });

  it('asserts plain objects', () => {
    expect(() => assertPlainObject([], 'opts')).toThrow(UtilCraftError);
    expect(() => assertPlainObject({ ok: true }, 'opts')).not.toThrow();
  });

  it('merges arrays by replacement, not concatenation', () => {
    const merged = mergeConfig({ tags: ['a', 'b'] }, { tags: ['c'] });

    expect(merged.tags).toEqual(['c']);
  });

  it('does not mutate the base object', () => {
    const base = { a: 1, nested: { x: 1 as number } };
    const snapshot = { a: 1, nested: { x: 1 } };
    mergeConfig(base, { nested: { x: 2 } });

    expect(base).toEqual(snapshot);
  });
});
