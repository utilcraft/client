import { CoreErrorCode } from '../errors/error-code';
import { UtilCraftError } from '../errors/utilcraft-error';

import type {
  InterceptorHandler,
  InterceptorId,
  InterceptorManager,
} from './interceptor-types';

interface Entry<T> {
  id: InterceptorId;
  handler: InterceptorHandler<T>;
}

/**
 * Creates an isolated interceptor manager. Each instance maintains its own
 * handler list; there is no global registry.
 */
export function createInterceptorManager<T>(): InterceptorManager<T> {
  const entries: Entry<T>[] = [];

  return {
    use(handler: InterceptorHandler<T>): InterceptorId {
      const id = Symbol('utilcraft.interceptor');
      entries.push({ id, handler });
      return id;
    },

    eject(id: InterceptorId): boolean {
      const index = entries.findIndex((entry) => entry.id === id);
      if (index === -1) {
        return false;
      }
      entries.splice(index, 1);
      return true;
    },

    clear(): void {
      entries.length = 0;
    },

    async run(initial: T): Promise<T> {
      let current = initial;
      for (const { handler } of entries) {
        try {
          current = await handler(current);
        } catch (cause) {
          throw new UtilCraftError('Interceptor handler failed', {
            code: CoreErrorCode.INTERCEPTOR_FAILED,
            cause,
          });
        }
      }
      return current;
    },

    get size(): number {
      return entries.length;
    },
  };
}
