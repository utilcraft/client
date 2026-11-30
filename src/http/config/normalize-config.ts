import {
  DEFAULT_VALIDATE_STATUS,
  type CreateHttpClientConfig,
  type NormalizedHttpClientConfig,
} from './api-config';

export function normalizeHttpClientConfig(
  config: CreateHttpClientConfig = {},
): NormalizedHttpClientConfig {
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
