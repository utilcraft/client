/**
 * Transforms a value through an interceptor chain. Handlers run in registration
 * order (first registered executes first).
 */
export type InterceptorHandler<T> = (value: T) => T | Promise<T>;

export type InterceptorId = symbol;

export interface InterceptorManager<T> {
  /**
   * Register a handler. Returns a stable id for {@link InterceptorManager.eject}.
   */
  use(handler: InterceptorHandler<T>): InterceptorId;

  /** Remove a handler by id. Returns true if a handler was removed. */
  eject(id: InterceptorId): boolean;

  /** Remove all handlers. */
  clear(): void;

  /**
   * Run all registered handlers in registration order. Async handlers are awaited
   * sequentially so ordering is preserved.
   */
  run(initial: T): Promise<T>;

  /** Number of registered handlers. */
  readonly size: number;
}
