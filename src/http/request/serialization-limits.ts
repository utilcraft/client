import { UcClientError } from '../../core/errors/uc-client-error';
import { HttpErrorCode } from '../errors/http-error-codes';

/** Maximum bracket nesting depth for object-to-FormData / URLSearchParams conversion. */
export const MAX_SERIALIZATION_NESTING_DEPTH = 64;

export function bracketNestingDepth(fieldPath: string): number {
  return (fieldPath.match(/\[/g) ?? []).length;
}

export function assertSerializationNestingDepth(
  fieldPath: string,
  serializer: string,
): void {
  if (bracketNestingDepth(fieldPath) > MAX_SERIALIZATION_NESTING_DEPTH) {
    throw new UcClientError(
      `Request body nesting exceeds the maximum depth of ${MAX_SERIALIZATION_NESTING_DEPTH}`,
      {
        code: HttpErrorCode.INVALID_REQUEST,
        details: { path: fieldPath, serializer },
      },
    );
  }
}
