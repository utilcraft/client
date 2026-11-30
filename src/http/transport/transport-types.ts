export interface FetchTransportRequest {
  url: string;
  method: string;
  headers: Headers;
  body?: BodyInit | null;
  signal?: AbortSignal;
  credentials?: RequestCredentials;
  redirect?: RequestRedirect;
  cache?: RequestCache;
}
