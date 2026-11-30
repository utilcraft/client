import { UcClientError } from '../../core/errors/uc-client-error';
import { HttpErrorCode } from '../errors/http-error-codes';

export interface RequestSignalHandle {
  signal: AbortSignal;
  /** Set when this request uses {@link AbortSignal.timeout}. */
  readonly timeoutSignal?: AbortSignal;
}

/**
 * Combines optional user and timeout signals without attaching listeners to a
 * shared user {@link AbortSignal}. When only a user signal is provided, it is
 * passed through directly so concurrent requests do not multiply listeners.
 */
export function createRequestSignal(
  timeout: number | undefined,
  userSignal?: AbortSignal,
): RequestSignalHandle {
  if (userSignal?.aborted) {
    throw new UcClientError('Request was aborted before execution', {
      code: HttpErrorCode.REQUEST_ABORTED,
      cause: userSignal.reason,
    });
  }

  let timeoutSignal: AbortSignal | undefined;

  if (timeout !== undefined && timeout > 0) {
    timeoutSignal = AbortSignal.timeout(timeout);
  }

  const sources = [userSignal, timeoutSignal].filter(
    (value): value is AbortSignal => value !== undefined,
  );

  let signal: AbortSignal;
  if (sources.length === 0) {
    signal = new AbortController().signal;
  } else if (sources.length === 1) {
    signal = sources[0]!;
  } else {
    signal = AbortSignal.any(sources);
  }

  return {
    signal,
    timeoutSignal,
  };
}

/** True when the dedicated timeout signal aborted and the user signal did not. */
export function wasAbortedByTimeout(
  signalHandle: RequestSignalHandle,
  userSignal?: AbortSignal,
): boolean {
  if (userSignal?.aborted) {
    return false;
  }
  return signalHandle.timeoutSignal?.aborted === true;
}

/** True when the runtime reports a timeout as the abort reason (e.g. AbortSignal.timeout). */
export function isTimeoutAbortError(error: unknown): boolean {
  if (error instanceof DOMException && error.name === 'TimeoutError') {
    return true;
  }

  const cause = error instanceof Error ? error.cause : undefined;
  return cause instanceof DOMException && cause.name === 'TimeoutError';
}
