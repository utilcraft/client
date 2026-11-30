import type { AdapterHttpResponse } from '../transport/adapter-types';

import type { HttpMockResponse } from './mock-types';

interface StaticBody {
  textValue: string;
  blobValue: Blob;
  arrayBufferValue: ArrayBuffer;
}

function createBodyStore(data: unknown): StaticBody {
  if (typeof data === 'string') {
    const blobValue = new Blob([data]);
    return {
      textValue: data,
      blobValue,
      arrayBufferValue: new TextEncoder().encode(data).buffer,
    };
  }

  if (typeof Blob !== 'undefined' && data instanceof Blob) {
    return {
      textValue: '',
      blobValue: data,
      arrayBufferValue: new ArrayBuffer(0),
    };
  }

  if (data instanceof ArrayBuffer) {
    return {
      textValue: '',
      blobValue: new Blob([data]),
      arrayBufferValue: data,
    };
  }

  if (ArrayBuffer.isView(data)) {
    const copy = new Uint8Array(data.byteLength);
    copy.set(new Uint8Array(data.buffer, data.byteOffset, data.byteLength));
    const buffer = copy.buffer;
    return {
      textValue: '',
      blobValue: new Blob([copy]),
      arrayBufferValue: buffer,
    };
  }

  if (data === undefined || data === null) {
    return {
      textValue: '',
      blobValue: new Blob([]),
      arrayBufferValue: new ArrayBuffer(0),
    };
  }

  const textValue = JSON.stringify(data);
  return {
    textValue,
    blobValue: new Blob([textValue]),
    arrayBufferValue: new TextEncoder().encode(textValue).buffer,
  };
}

export function mockResponseToAdapter(
  mock: HttpMockResponse,
  url: string,
): AdapterHttpResponse {
  const status = mock.status ?? 200;
  const statusText = mock.statusText ?? (status === 200 ? 'OK' : '');
  const headers = new Headers(mock.headers);
  const body = createBodyStore(mock.data);

  return {
    status,
    statusText,
    headers,
    url,
    text: async () => body.textValue,
    arrayBuffer: async () => body.arrayBufferValue,
    blob: async () => body.blobValue,
  };
}
