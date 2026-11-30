/**
 * UtilCraft Client
 *
 * A TypeScript-first, multi-protocol communication toolkit.
 *
 * Protocol implementations will be introduced in future releases.
 */

export const UTILCRAFT_CLIENT_VERSION = '0.2.0';

export {
  CoreErrorCode,
  type CoreErrorCodeType,
  UtilCraftError,
  type UtilCraftErrorOptions,
  isUtilCraftError,
} from './core/errors';
