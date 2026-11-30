import { describe, expect, it } from 'vitest';

import { createContext } from '../../../src/core/context';

describe('createContext', () => {
  it('creates an empty context by default', () => {
    const context = createContext();

    expect(context.size).toBe(0);
    expect(context.has('traceId')).toBe(false);
    expect(context.get('traceId')).toBeUndefined();
  });

  it('reads initial values', () => {
    const context = createContext({ correlationId: 'abc-123' });

    expect(context.get('correlationId')).toBe('abc-123');
    expect(context.has('correlationId')).toBe(true);
  });

  it('returns new instances on set without mutating the original', () => {
    const original = createContext({ a: 1 });
    const updated = original.set('b', 2);

    expect(original.size).toBe(1);
    expect(updated.size).toBe(2);
    expect(updated.get('b')).toBe(2);
    expect(original.has('b')).toBe(false);
  });

  it('extends values with a shallow merge', () => {
    const base = createContext({ correlationId: 'a', count: 1 });
    const extended = base.extend({ userId: 'u1', count: 2 });

    expect(extended.get('correlationId')).toBe('a');
    expect(extended.get('userId')).toBe('u1');
    expect(extended.get('count')).toBe(2);
    expect(base.get('count')).toBe(1);
  });

  it('isolates values between contexts', () => {
    const left = createContext().set('key', 'left');
    const right = createContext().set('key', 'right');

    expect(left.get('key')).toBe('left');
    expect(right.get('key')).toBe('right');
  });

  it('returns a shallow copy from values()', () => {
    const context = createContext({ nested: { id: 1 } });
    const copy = context.values();

    expect(copy).toEqual({ nested: { id: 1 } });
    expect(copy).not.toBe(context.values());
  });
});
