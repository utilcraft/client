export type ConfigRecord = Record<string, unknown>;

export interface MergeOptions {
  /**
   * When true, properties explicitly set to `undefined` in the override
   * replace the base value. Default: false (undefined means "keep base value").
   */
  overrideUndefined?: boolean;
}
