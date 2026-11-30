import { describe, expect, it } from 'vitest';

import { CoreErrorCode } from '../../../src/core/errors';
import { createMockRegistry } from '../../../src/core/mocking';

type Handler = { label: string };

describe('createMockRegistry', () => {
  it('registers and retrieves handlers by id', () => {
    const registry = createMockRegistry<Handler>();
    const id = registry.register({ label: 'one' });

    expect(registry.get(id)).toEqual({ label: 'one' });
    expect(registry.listIds()).toEqual([id]);
  });

  it('rejects duplicate ids by default', () => {
    const registry = createMockRegistry<Handler>();
    registry.register({ label: 'first' }, 'custom');

    expect(() => registry.register({ label: 'second' }, 'custom')).toThrow(
      expect.objectContaining({ code: CoreErrorCode.MOCK_DUPLICATE }),
    );
  });

  it('removes registrations', () => {
    const registry = createMockRegistry<Handler>();
    const id = registry.register({ label: 'x' });

    expect(registry.remove(id)).toBe(true);
    expect(registry.get(id)).toBeUndefined();
    expect(registry.remove(id)).toBe(false);
  });

  it('respects per-registration and global enable flags', () => {
    const registry = createMockRegistry<Handler>();
    const id = registry.register({ label: 'handler' });

    registry.disable(id);
    expect(registry.get(id)).toBeUndefined();

    registry.enable(id);
    expect(registry.get(id)).toEqual({ label: 'handler' });

    registry.setEnabled(false);
    expect(registry.get(id)).toBeUndefined();
  });

  it('resets all registrations and restores initial enabled state', () => {
    const registry = createMockRegistry<Handler>({ enabled: false });
    registry.register({ label: 'a' });

    expect(registry.listIds()).toHaveLength(1);
    registry.reset();

    expect(registry.listIds()).toHaveLength(0);
    expect(registry.enabled).toBe(false);
  });

  it('keeps registries isolated', () => {
    const left = createMockRegistry<Handler>();
    const right = createMockRegistry<Handler>();

    const leftId = left.register({ label: 'left' });
    expect(right.get(leftId)).toBeUndefined();
  });

  it('returns registration snapshots without exposing internal references', () => {
    const registry = createMockRegistry<Handler>();
    const id = registry.register({ label: 'snap' });
    const registration = registry.getRegistration(id);

    expect(registration).toEqual({
      id,
      handler: { label: 'snap' },
      enabled: true,
    });
    registration!.enabled = false;
    expect(registry.getRegistration(id)?.enabled).toBe(true);
  });
});
