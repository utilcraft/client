export type ContextValues = Record<string, unknown>;

/**
 * Immutable operation context for carrying arbitrary metadata through a client
 * lifecycle. Does not interpret or validate protocol-specific keys.
 */
export interface Context {
  get(key: string): unknown;
  has(key: string): boolean;
  /**
   * Returns a new context with `key` set. Does not mutate the current instance.
   */
  set(key: string, value: unknown): Context;
  /**
   * Returns a new context with shallow-merged values. Later keys in `values`
   * override existing keys.
   */
  extend(values: ContextValues): Context;
  /**
   * Returns a shallow copy of stored values for inspection or serialization.
   */
  values(): Readonly<ContextValues>;
  readonly size: number;
}
