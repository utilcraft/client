import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const cjsEntry = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../../dist/index.cjs',
);

import {
  createHttpClient,
  UcClientError,
  UTILCRAFT_CLIENT_VERSION,
} from '../../src/index';

describe('Node.js runtime smoke', () => {
  it('imports the public package surface', () => {
    expect(typeof createHttpClient).toBe('function');
    expect(typeof UcClientError).toBe('function');
    expect(UTILCRAFT_CLIENT_VERSION).toMatch(/\d+\.\d+\.\d+/);
  });

  it('loads CommonJS build entry when dist is present', () => {
    if (!existsSync(cjsEntry)) {
      return;
    }
    const require = createRequire(import.meta.url);
    const cjs = require(cjsEntry) as {
      createHttpClient: typeof createHttpClient;
    };
    expect(typeof cjs.createHttpClient).toBe('function');
  });

  it('does not require browser globals at import time', () => {
    expect(typeof globalThis.window).toBe('undefined');
    expect(typeof globalThis.XMLHttpRequest).toBe('undefined');
    const api = createHttpClient({ baseURL: 'https://example.com' });
    expect(api.mock.enabled).toBe(false);
  });
});
