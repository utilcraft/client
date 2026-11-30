export function isFetchAvailable(): boolean {
  return typeof fetch === 'function';
}

export function isXhrAvailable(): boolean {
  const candidate = globalThis as { XMLHttpRequest?: typeof XMLHttpRequest };
  return typeof candidate.XMLHttpRequest === 'function';
}
