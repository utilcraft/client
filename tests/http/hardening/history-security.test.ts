import { describe, expect, it } from 'vitest';

import { sanitizeUrlForHistory } from '../../../src/http/mock/history-sanitize';
import { createHttpMockExecutor } from '../../../src/http/mock/http-mock-manager';

describe('mock history sanitization', () => {
  it('redacts sensitive query parameters', () => {
    const sanitized = sanitizeUrlForHistory(
      'https://api.example.com/users?token=abc123&page=1',
    );
    expect(sanitized).toContain('token=%5BREDACTED%5D');
    expect(sanitized).toContain('page=1');
    expect(sanitized).not.toContain('abc123');
  });

  it('stores sanitized URLs in history', async () => {
    const { manager, tryExecute } = createHttpMockExecutor({ enabled: true });
    manager.register({
      method: 'GET',
      url: '/users',
      response: { data: [] },
    });

    const url = 'https://api.example.com/users?access_token=secret';
    await tryExecute(
      {
        method: 'GET',
        url,
        pathname: new URL(url).pathname,
        params: {},
        headers: new Headers({ Authorization: 'Bearer x' }),
        responseType: 'json',
      },
      new AbortController().signal,
    );

    const entry = manager.history().at(-1);
    expect(entry?.url).not.toContain('secret');
    expect(entry?.url).toContain('%5BREDACTED%5D');
  });
});
