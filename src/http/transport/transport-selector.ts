import { UcClientError } from '../../core/errors/uc-client-error';
import { HttpErrorCode } from '../errors/http-error-codes';
import type { ResponseType } from '../request/request-types';

import type { HttpProgressHandler, HttpTransport } from './adapter-types';
import { isFetchAvailable, isXhrAvailable } from './runtime-capabilities';

export interface TransportSelectionInput {
  transport?: HttpTransport;
  defaultTransport?: HttpTransport;
  responseType?: ResponseType;
  onUploadProgress?: HttpProgressHandler;
  onDownloadProgress?: HttpProgressHandler;
}

export type SelectedTransport = 'fetch' | 'xhr';

function progressRequested(input: TransportSelectionInput): boolean {
  return !!(input.onUploadProgress || input.onDownloadProgress);
}

export function selectTransport(
  input: TransportSelectionInput,
): SelectedTransport {
  const mode = input.transport ?? input.defaultTransport ?? 'auto';
  const needsProgress = progressRequested(input);
  const needsNativeResponse = input.responseType === 'response';

  if (needsNativeResponse && mode === 'xhr') {
    throw new UcClientError(
      'responseType "response" is only supported with the Fetch transport.',
      { code: HttpErrorCode.TRANSPORT_UNSUPPORTED },
    );
  }

  if (mode === 'fetch') {
    if (needsProgress) {
      throw new UcClientError(
        'Upload and download progress require the XHR transport; Fetch does not report byte-level progress.',
        { code: HttpErrorCode.TRANSPORT_UNSUPPORTED },
      );
    }
    if (!isFetchAvailable()) {
      throw new UcClientError(
        'Fetch is not available in this runtime. Use Node.js 22+ or a browser with Fetch support.',
        { code: HttpErrorCode.FETCH_UNAVAILABLE },
      );
    }
    return 'fetch';
  }

  if (mode === 'xhr') {
    if (!isXhrAvailable()) {
      throw new UcClientError(
        'XMLHttpRequest is not available in this runtime.',
        { code: HttpErrorCode.XHR_UNAVAILABLE },
      );
    }
    return 'xhr';
  }

  // auto
  if (needsNativeResponse) {
    if (!isFetchAvailable()) {
      throw new UcClientError(
        'Fetch is not available in this runtime. Use Node.js 22+ or a browser with Fetch support.',
        { code: HttpErrorCode.FETCH_UNAVAILABLE },
      );
    }
    return 'fetch';
  }

  if (needsProgress) {
    if (isXhrAvailable()) {
      return 'xhr';
    }
    throw new UcClientError(
      'Progress reporting requires XMLHttpRequest, which is unavailable in this runtime.',
      { code: HttpErrorCode.TRANSPORT_UNSUPPORTED },
    );
  }

  if (!isFetchAvailable()) {
    throw new UcClientError(
      'Fetch is not available in this runtime. Use Node.js 22+ or a browser with Fetch support.',
      { code: HttpErrorCode.FETCH_UNAVAILABLE },
    );
  }

  return 'fetch';
}
