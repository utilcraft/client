import { describe, expect, it } from 'vitest';

import {
  isBodyMethod,
  serializeBody,
} from '../../../src/http/request/serialize-body';

describe('serializeBody', () => {
  it('JSON-serializes plain objects', () => {
    const { body, contentType } = serializeBody({ name: 'John' });
    expect(body).toBe('{"name":"John"}');
    expect(contentType).toBe('application/json');
  });

  it('passes strings through unchanged', () => {
    const { body, contentType } = serializeBody('hello');
    expect(body).toBe('hello');
    expect(contentType).toBeUndefined();
  });

  it('passes URLSearchParams through', () => {
    const params = new URLSearchParams({ a: '1' });
    const { body, contentType } = serializeBody(params);
    expect(body).toBe(params);
    expect(contentType).toBeUndefined();
  });

  it('treats null and undefined as no body', () => {
    expect(serializeBody(null).body).toBeUndefined();
    expect(serializeBody(undefined).body).toBeUndefined();
  });
});

describe('isBodyMethod', () => {
  it('identifies body-capable methods', () => {
    expect(isBodyMethod('POST')).toBe(true);
    expect(isBodyMethod('GET')).toBe(false);
    expect(isBodyMethod('HEAD')).toBe(false);
  });
});
