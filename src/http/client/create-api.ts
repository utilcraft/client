import type { CreateApiConfig } from '../config/api-config';
import { normalizeApiConfig } from '../config/normalize-config';

import { ApiClient } from './api-client';

export function createApi(config?: CreateApiConfig): ApiClient {
  return new ApiClient(normalizeApiConfig(config));
}
