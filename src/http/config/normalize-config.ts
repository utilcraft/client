import {
  DEFAULT_VALIDATE_STATUS,
  type CreateApiConfig,
  type NormalizedApiConfig,
} from './api-config';

export function normalizeApiConfig(
  config: CreateApiConfig = {},
): NormalizedApiConfig {
  return {
    baseURL: config.baseURL,
    timeout: config.timeout,
    headers: config.headers ?? {},
    credentials: config.credentials,
    redirect: config.redirect,
    cache: config.cache,
    validateStatus: config.validateStatus ?? DEFAULT_VALIDATE_STATUS,
    transport: config.transport ?? 'auto',
    adapter: config.adapter,
    mock: config.mock ?? {},
  };
}
