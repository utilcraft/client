import { describe, expect, it } from 'vitest';

import {
  appendQueryParams,
  isAbsoluteUrl,
  resolveRequestUrl,
} from '../../../src/http/request/request-builder';

describe('resolveRequestUrl', () => {
  it('combines base URL and relative path', () => {
    expect(resolveRequestUrl('https://api.example.com/v1', '/users')).toBe(
      'https://api.example.com/v1/users',
    );
  });

  it('does not prefix absolute request URLs', () => {
    expect(
      resolveRequestUrl('https://api.example.com', 'https://other.test/data'),
    ).toBe('https://other.test/data');
  });

  it('serializes query params with encoding and arrays', () => {
    const url = resolveRequestUrl('https://api.example.com', '/users', {
      page: 1,
      search: 'john doe',
      active: true,
      empty: null,
      skip: undefined,
      tags: ['a', 'b'],
    });

    const parsed = new URL(url);
    expect(parsed.pathname).toBe('/users');
    expect(parsed.searchParams.get('page')).toBe('1');
    expect(parsed.searchParams.get('search')).toBe('john doe');
    expect(parsed.searchParams.get('active')).toBe('true');
    expect(parsed.searchParams.getAll('tags')).toEqual(['a', 'b']);
    expect(parsed.searchParams.has('empty')).toBe(false);
    expect(parsed.searchParams.has('skip')).toBe(false);
  });

  it('merges params with an existing query string', () => {
    const url = resolveRequestUrl(
      'https://api.example.com',
      '/users?limit=10',
      {
        page: 2,
      },
    );

    expect(new URL(url).searchParams.get('limit')).toBe('10');
    expect(new URL(url).searchParams.get('page')).toBe('2');
  });

  it('preserves hash fragments from the request URL', () => {
    const url = resolveRequestUrl('https://api.example.com', '/users#section');
    expect(url.endsWith('#section')).toBe(true);
  });
});

describe('isAbsoluteUrl', () => {
  it('detects absolute URLs', () => {
    expect(isAbsoluteUrl('https://example.com')).toBe(true);
    expect(isAbsoluteUrl('/users')).toBe(false);
  });
});

describe('appendQueryParams', () => {
  it('appends values to URLSearchParams', () => {
    const params = new URLSearchParams();
    appendQueryParams(params, { q: 'test' });
    expect(params.get('q')).toBe('test');
  });
});
