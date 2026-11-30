import type { CreateHttpClientConfig } from '../config/api-config';
import { normalizeHttpClientConfig } from '../config/normalize-config';

import { HttpClient } from './http-client';

export function createHttpClient(config?: CreateHttpClientConfig): HttpClient {
  return new HttpClient(normalizeHttpClientConfig(config));
}
