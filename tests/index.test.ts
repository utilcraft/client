import { describe, expect, it } from 'vitest';

import { UTILCRAFT_CLIENT_VERSION } from '../src/index';

describe('@utilcraft/client', () => {
  it('exports the package version constant', () => {
    expect(UTILCRAFT_CLIENT_VERSION).toBeDefined();
    expect(typeof UTILCRAFT_CLIENT_VERSION).toBe('string');
  });

  it('exposes version 0.1.0', () => {
    expect(UTILCRAFT_CLIENT_VERSION).toBe('0.1.0');
  });
});
