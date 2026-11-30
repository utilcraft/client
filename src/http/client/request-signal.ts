import { UcClientError } from '../../core/errors/uc-client-error';
import { HttpErrorCode } from '../errors/http-error-codes';

export interface RequestSignalHandle {
  signal: AbortSignal;
  cleanup: () => void;
  wasTimedOut: () => boolean;
}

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

  const controller = new AbortController();
  let timedOut = false;
  let timeoutId: ReturnType<typeof setTimeout> | undefined;

  const abortFromUser = (): void => {
    controller.abort(userSignal?.reason);
  };

  if (userSignal) {
    userSignal.addEventListener('abort', abortFromUser, { once: true });
  }

  if (timeout !== undefined && timeout > 0) {
    timeoutId = setTimeout(() => {
      timedOut = true;
      controller.abort(
        new DOMException('The operation timed out', 'TimeoutError'),
      );
    }, timeout);
  }

  return {
    signal: controller.signal,
    wasTimedOut: () => timedOut,
    cleanup: () => {
      if (timeoutId !== undefined) {
        clearTimeout(timeoutId);
      }
      if (userSignal) {
        userSignal.removeEventListener('abort', abortFromUser);
      }
    },
  };
}
