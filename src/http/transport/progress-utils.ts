import type { HttpProgressEvent, HttpProgressHandler } from './adapter-types';

export interface ProgressMetricsState {
  readonly startedAt: number;
}

function monotonicNow(): number {
  if (
    typeof performance !== 'undefined' &&
    typeof performance.now === 'function'
  ) {
    return performance.now();
  }
  return Date.now();
}

/** Creates timing state for a single upload or download stream. */
export function createProgressMetricsState(
  startedAt: number = monotonicNow(),
): ProgressMetricsState {
  return { startedAt };
}

export function toHttpProgressEvent(
  event: ProgressEvent,
  metrics: ProgressMetricsState,
): HttpProgressEvent {
  const lengthComputable = event.lengthComputable;
  const loaded = event.loaded;
  const total = lengthComputable ? event.total : undefined;

  let percentage: number | undefined;
  if (lengthComputable && total !== undefined && total > 0) {
    percentage = (loaded / total) * 100;
  }

  const elapsedMs = Math.max(0, monotonicNow() - metrics.startedAt);
  const elapsed = elapsedMs / 1000;

  let speed = 0;
  if (elapsed > 0) {
    speed = loaded / elapsed;
  }

  let estimatedRemaining: number | undefined;
  if (lengthComputable && total !== undefined && speed > 0) {
    const remaining = total - loaded;
    estimatedRemaining = remaining > 0 ? remaining / speed : 0;
  }

  return {
    loaded,
    total,
    percentage,
    percent: percentage,
    speed,
    elapsed,
    estimatedRemaining,
    lengthComputable,
  };
}

/**
 * Invokes a progress callback without letting callback errors affect the transport.
 */
export function invokeProgressHandler(
  handler: HttpProgressHandler | undefined,
  event: ProgressEvent,
  metrics: ProgressMetricsState,
): void {
  if (!handler) {
    return;
  }

  try {
    handler(toHttpProgressEvent(event, metrics));
  } catch {
    // Progress callbacks must not reject the request.
  }
}