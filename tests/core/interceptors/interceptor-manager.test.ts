import { describe, expect, it } from 'vitest';

import { CoreErrorCode } from '../../../src/core/errors';
import { createInterceptorManager } from '../../../src/core/interceptors';

describe('createInterceptorManager', () => {
  it('runs handlers in registration order', async () => {
    const manager = createInterceptorManager<number>();
    const trace: number[] = [];

    manager.use(async (value) => {
      trace.push(1);
      return value + 1;
    });
    manager.use((value) => {
      trace.push(2);
      return value * 2;
    });

    const result = await manager.run(5);

    expect(result).toBe(12);
    expect(trace).toEqual([1, 2]);
  });

  it('supports async handlers sequentially', async () => {
    const manager = createInterceptorManager<string>();
    const order: string[] = [];

    manager.use(async () => {
      order.push('first-start');
      await Promise.resolve();
      order.push('first-end');
      return 'a';
    });
    manager.use((value) => {
      order.push('second');
      return `${value}-b`;
    });

    await expect(manager.run('')).resolves.toBe('a-b');
    expect(order).toEqual(['first-start', 'first-end', 'second']);
  });

  it('ejects handlers by id', async () => {
    const manager = createInterceptorManager<number>();
    const id = manager.use((value) => value + 10);

    expect(manager.size).toBe(1);
    expect(manager.eject(id)).toBe(true);
    expect(manager.eject(id)).toBe(false);
    expect(manager.size).toBe(0);
    await expect(manager.run(1)).resolves.toBe(1);
  });

  it('clears all handlers', async () => {
    const manager = createInterceptorManager<number>();
    manager.use((value) => value + 1);
    manager.clear();

    expect(manager.size).toBe(0);
    await expect(manager.run(3)).resolves.toBe(3);
  });

  it('wraps handler errors as UtilCraftError', async () => {
    const manager = createInterceptorManager<void>();
    manager.use(() => {
      throw new Error('boom');
    });

    await expect(manager.run(undefined)).rejects.toMatchObject({
      code: CoreErrorCode.INTERCEPTOR_FAILED,
    });
  });

  it('keeps manager instances isolated', async () => {
    const first = createInterceptorManager<number>();
    const second = createInterceptorManager<number>();

    first.use((value) => value + 1);
    second.use((value) => value + 100);

    await expect(first.run(1)).resolves.toBe(2);
    await expect(second.run(1)).resolves.toBe(101);
  });
});
