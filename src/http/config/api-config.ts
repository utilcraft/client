export interface CreateApiConfig {
  baseURL?: string;
  timeout?: number;
  headers?: HeadersInit;
  credentials?: RequestCredentials;
  redirect?: RequestRedirect;
  cache?: RequestCache;
  validateStatus?: (status: number) => boolean;
}

export interface NormalizedApiConfig {
  baseURL?: string;
  timeout?: number;
  headers: HeadersInit;
  credentials?: RequestCredentials;
  redirect?: RequestRedirect;
  cache?: RequestCache;
  validateStatus: (status: number) => boolean;
}

export const DEFAULT_VALIDATE_STATUS = (status: number): boolean =>
  status >= 200 && status < 300;
