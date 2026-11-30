import type { Context, ContextValues } from './context-types';

function cloneValues(source: ContextValues): ContextValues {
  return { ...source };
}

class ImmutableContext implements Context {
  private readonly data: ContextValues;

  constructor(data: ContextValues) {
    this.data = Object.freeze(cloneValues(data));
  }

  get(key: string): unknown {
    return this.data[key];
  }

  has(key: string): boolean {
    return Object.prototype.hasOwnProperty.call(this.data, key);
  }

  set(key: string, value: unknown): Context {
    return new ImmutableContext({ ...this.data, [key]: value });
  }

  extend(values: ContextValues): Context {
    return new ImmutableContext({ ...this.data, ...cloneValues(values) });
  }

  values(): Readonly<ContextValues> {
    return { ...this.data };
  }

  get size(): number {
    return Object.keys(this.data).length;
  }
}

export function createContext(initial?: ContextValues): Context {
  return new ImmutableContext(initial ?? {});
}
