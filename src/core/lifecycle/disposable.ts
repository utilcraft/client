export interface Disposable {
  readonly disposed: boolean;
  dispose(): void;
}

/**
 * Wraps a callback so `dispose()` invokes it at most once.
 */
export function createDisposable(onDispose: () => void): Disposable {
  let disposed = false;

  return {
    get disposed() {
      return disposed;
    },

    dispose(): void {
      if (disposed) {
        return;
      }
      disposed = true;
      onDispose();
    },
  };
}
