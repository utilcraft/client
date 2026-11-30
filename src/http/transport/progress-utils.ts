import type { HttpProgressEvent, HttpProgressHandler } from './adapter-types';

export function toHttpProgressEvent(event: ProgressEvent): HttpProgressEvent {
  const lengthComputable = event.lengthComputable;
  const loaded = event.loaded;
  const total = lengthComputable ? event.total : undefined;
  let percentage: number | undefined;

  if (lengthComputable && total !== undefined && total > 0) {
    percentage = (loaded / total) * 100;
  }

  return {
    loaded,
    total,
    percentage,
    lengthComputable,
  };
}

/**
 * Invokes a progress callback without letting callback errors affect the transport.
 */
export function invokeProgressHandler(
  handler: HttpProgressHandler | undefined,
  event: ProgressEvent,
): void {
  if (!handler) {
    return;
  }

  try {
    handler(toHttpProgressEvent(event));
  } catch {
    // Progress callbacks must not reject the request.
  }
}
