import { describe, expect, it } from 'vitest';

import {
  UTILCRAFT_CLIENT_VERSION,
  createHttpClient,
  HttpClient,
  toFormData,
  toURLSearchParams,
  type HttpBodyFormat,
  type HttpProgressEvent,
} from '../src/index';

describe('@utilcraft/client package entry', () => {
  it('exports the package version constant', () => {
    expect(UTILCRAFT_CLIENT_VERSION).toBeDefined();
    expect(typeof UTILCRAFT_CLIENT_VERSION).toBe('string');
  });

  it('exposes version 0.2.0', () => {
    expect(UTILCRAFT_CLIENT_VERSION).toBe('0.2.0');
  });

  it('exports Phase 7 HTTP body and client symbols', () => {
    expect(typeof createHttpClient).toBe('function');
    expect(typeof HttpClient).toBe('function');
    expect(typeof toFormData).toBe('function');
    expect(typeof toURLSearchParams).toBe('function');
    const bodyFormat: HttpBodyFormat = 'json';
    const _progress: HttpProgressEvent = {
      loaded: 0,
      speed: 0,
      elapsed: 0,
      lengthComputable: false,
    };
    expect(bodyFormat).toBe('json');
    expect(_progress.loaded).toBe(0);
  });
});
