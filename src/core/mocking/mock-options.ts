export interface MockRegistryOptions {
  /**
   * When false (default), registering the same id twice throws.
   * When true, the second registration replaces the first.
   */
  allowDuplicateIds?: boolean;

  /** Initial global enable state. Default: true */
  enabled?: boolean;
}
