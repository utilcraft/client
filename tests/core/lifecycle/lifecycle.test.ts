import { describe, expect, it, vi } from 'vitest';

import { CoreErrorCode } from '../../../src/core/errors';
import {
  createCleanupRegistry,
  createDisposable,
} from '../../../src/core/lifecycle';

describe('createDisposable', () => {
  it('runs cleanup once and becomes idempotent', () => {
    const onDispose = vi.fn();
    const disposable = createDisposable(onDispose);

    disposable.dispose();
    disposable.dispose();

    expect(onDispose).toHaveBeenCalledTimes(1);
    expect(disposable.disposed).toBe(true);
  });
});

describe('createCleanupRegistry', () => {
  it('runs cleanups in reverse registration order', async () => {
    const trace: number[] = [];
    const registry = createCleanupRegistry();

    registry.register(() => {
      trace.push(1);
    });
    registry.register(() => {
      trace.push(2);
    });

    await registry.run();

    expect(trace).toEqual([2, 1]);
    expect(registry.disposed).toBe(true);
  });

  it('is idempotent after run', async () => {
    const onCleanup = vi.fn();
    const registry = createCleanupRegistry();
    registry.register(onCleanup);

    await registry.run();
    await registry.run();

    expect(onCleanup).toHaveBeenCalledTimes(1);
  });

  it('allows unregistering before run', async () => {
    const onCleanup = vi.fn();
    const registry = createCleanupRegistry();
    const unregister = registry.register(onCleanup);
    unregister();

    await registry.run();
    expect(onCleanup).not.toHaveBeenCalled();
  });

  it('throws when cleanup fails', async () => {
    const registry = createCleanupRegistry();
    registry.register(() => {
      throw new Error('cleanup failed');
    });

    await expect(registry.run()).rejects.toMatchObject({
      code: CoreErrorCode.CLEANUP_FAILED,
    });
  });

  it('rejects registration after disposal', async () => {
    const registry = createCleanupRegistry();
    await registry.run();

    expect(() => registry.register(() => undefined)).toThrow();
  });
});
