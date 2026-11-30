function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (value === null || typeof value !== 'object') {
    return false;
  }
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function isBinaryBody(value: unknown): boolean {
  return (
    (typeof Blob !== 'undefined' && value instanceof Blob) ||
    (typeof FormData !== 'undefined' && value instanceof FormData) ||
    value instanceof URLSearchParams ||
    value instanceof ArrayBuffer ||
    ArrayBuffer.isView(value)
  );
}

export interface SerializedBody {
  body: BodyInit | undefined;
  contentType?: string;
}

/**
 * Prepares a Fetch-compatible body. Plain objects are JSON-serialized; FormData
 * and other native body types are passed through without modification.
 */
export function serializeBody(data: unknown): SerializedBody {
  if (data === undefined || data === null) {
    return { body: undefined };
  }

  if (typeof data === 'string') {
    return { body: data };
  }

  if (isBinaryBody(data)) {
    return { body: data as BodyInit };
  }

  if (isPlainObject(data)) {
    return {
      body: JSON.stringify(data),
      contentType: 'application/json',
    };
  }

  return { body: data as BodyInit };
}

export function isBodyMethod(method: string): boolean {
  const normalized = method.toUpperCase();
  return !['GET', 'HEAD', 'OPTIONS'].includes(normalized);
}
