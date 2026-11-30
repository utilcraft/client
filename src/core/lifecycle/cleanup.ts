import { CoreErrorCode } from '../errors/error-code';
import { UtilCraftError } from '../errors/utilcraft-error';

export type CleanupFn = () => void | Promise<void>;

export interface CleanupRegistry {
  readonly disposed: boolean;
  /** Register a cleanup function. Returns a function that unregisters it. */
  register(fn: CleanupFn): () => void;
  /**
   * Run all cleanups in reverse registration order (last registered runs first).
   * Idempotent: subsequent calls are no-ops after the first successful run.
   * Stops and throws on the first cleanup failure.
   */
  run(): Promise<void>;
}

export function createCleanupRegistry(): CleanupRegistry {
  const cleanups: CleanupFn[] = [];
  let disposed = false;

  return {
    get disposed() {
      return disposed;
    },

    register(fn: CleanupFn): () => void {
      if (disposed) {
        throw new UtilCraftError(
          'Cannot register cleanup on a disposed registry',
          {
            code: CoreErrorCode.VALIDATION_FAILED,
          },
        );
      }

      cleanups.push(fn);

      let removed = false;
      return () => {
        if (removed) {
          return;
        }
        removed = true;
        const index = cleanups.indexOf(fn);
        if (index !== -1) {
          cleanups.splice(index, 1);
        }
      };
    },

    async run(): Promise<void> {
      if (disposed) {
        return;
      }
      disposed = true;

      for (let index = cleanups.length - 1; index >= 0; index -= 1) {
        const fn = cleanups[index];
        try {
          await fn();
        } catch (cause) {
          throw new UtilCraftError('Cleanup callback failed', {
            code: CoreErrorCode.CLEANUP_FAILED,
            cause,
          });
        }
      }

      cleanups.length = 0;
    },
  };
}
