export type HttpBodyFormat =
  'json' | 'form-data' | 'url-encoded' | 'text' | 'raw';

export const BODY_CONTENT_TYPE = {
  json: 'application/json',
  urlEncoded: 'application/x-www-form-urlencoded;charset=UTF-8',
  text: 'text/plain;charset=UTF-8',
} as const;
