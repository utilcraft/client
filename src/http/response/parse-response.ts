import { UcClientError } from '../../core/errors/uc-client-error';
import { HttpErrorCode } from '../errors/http-error-codes';

import type { HttpResponse, ResponseType } from '../request/request-types';
import type { AdapterHttpResponse } from '../transport/adapter-types';

function isEmptyStatus(status: number): boolean {
  return status === 204 || status === 205;
}

async function readJsonBodyFromAdapter(
  response: AdapterHttpResponse,
): Promise<unknown> {
  const text = await response.text();
  if (!text) {
    return null;
  }

  try {
    return JSON.parse(text) as unknown;
  } catch (cause) {
    throw new UcClientError('Failed to parse JSON response body', {
      code: HttpErrorCode.PARSE_ERROR,
      cause,
    });
  }
}

export async function parseResponse<T>(
  response: AdapterHttpResponse,
  responseType: ResponseType,
  requestUrl: string,
): Promise<HttpResponse<T>> {
  const base: Omit<HttpResponse<T>, 'data'> = {
    status: response.status,
    statusText: response.statusText,
    headers: response.headers,
    url: response.url || requestUrl,
  };

  if (responseType === 'response') {
    if (response.raw instanceof Response) {
      return { ...base, data: response.raw as T };
    }
    throw new UcClientError(
      'responseType "response" requires the Fetch transport.',
      { code: HttpErrorCode.TRANSPORT_UNSUPPORTED },
    );
  }

  if (isEmptyStatus(response.status)) {
    return { ...base, data: null as T };
  }

  switch (responseType) {
    case 'json':
      return {
        ...base,
        data: (await readJsonBodyFromAdapter(response)) as T,
      };
    case 'text':
      return { ...base, data: (await response.text()) as T };
    case 'blob':
      return { ...base, data: (await response.blob()) as T };
    case 'arrayBuffer':
      return { ...base, data: (await response.arrayBuffer()) as T };
    default:
      return {
        ...base,
        data: (await readJsonBodyFromAdapter(response)) as T,
      };
  }
}
