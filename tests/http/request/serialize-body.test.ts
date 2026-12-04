import { describe, expect, it } from 'vitest';

import { UcClientError } from '../../../src/core/errors';
import { HttpErrorCode } from '../../../src/http/errors';
import {
  isBodyMethod,
  objectToFormData,
  objectToURLSearchParams,
  serializeBody,
} from '../../../src/http/request/serialize-body';

describe('serializeBody', () => {
  it('JSON-serializes plain objects by default', () => {
    const { body, contentType } = serializeBody({ name: 'John' });
    expect(body).toBe('{"name":"John"}');
    expect(contentType).toBe('application/json');
  });

  it('JSON-serializes arrays by default', () => {
    const { body, contentType } = serializeBody([1, 2]);
    expect(body).toBe('[1,2]');
    expect(contentType).toBe('application/json');
  });

  it('passes strings through in auto mode without Content-Type', () => {
    const { body, contentType } = serializeBody('hello');
    expect(body).toBe('hello');
    expect(contentType).toBeUndefined();
  });

  it('passes URLSearchParams with url-encoded Content-Type in auto mode', () => {
    const params = new URLSearchParams({ a: '1' });
    const { body, contentType } = serializeBody(params);
    expect(body).toBe(params);
    expect(contentType).toBe('application/x-www-form-urlencoded;charset=UTF-8');
  });

  it('treats null and undefined as no body', () => {
    expect(serializeBody(null).body).toBeUndefined();
    expect(serializeBody(undefined).body).toBeUndefined();
  });

  it('explicit json format rejects non-JSON values', () => {
    expect(() => serializeBody('hello', { bodyFormat: 'json' })).toThrowError(
      UcClientError,
    );
    try {
      serializeBody('hello', { bodyFormat: 'json' });
    } catch (error) {
      expect(error).toMatchObject({ code: HttpErrorCode.INVALID_REQUEST });
    }
  });

  it('converts plain objects to URLSearchParams with url-encoded format', () => {
    const { body, contentType } = serializeBody(
      {
        name: 'John',
        tags: ['a', 'b'],
        profile: { city: 'Mumbai' },
      },
      { bodyFormat: 'url-encoded' },
    );
    expect(body).toBeInstanceOf(URLSearchParams);
    expect(String(body)).toBe(
      'name=John&tags=a&tags=b&profile%5Bcity%5D=Mumbai',
    );
    expect(contentType).toBe('application/x-www-form-urlencoded;charset=UTF-8');
  });

  it('url-encoded format rejects FormData', () => {
    const form = new FormData();
    form.append('a', '1');
    expect(() =>
      serializeBody(form, { bodyFormat: 'url-encoded' }),
    ).toThrowError(UcClientError);
  });

  it('preserves existing URLSearchParams for url-encoded format', () => {
    const params = new URLSearchParams({ x: 'y' });
    const { body, contentType } = serializeBody(params, {
      bodyFormat: 'url-encoded',
    });
    expect(body).toBe(params);
    expect(contentType).toContain('application/x-www-form-urlencoded');
  });

  it('text format sets text/plain Content-Type for strings', () => {
    const { body, contentType } = serializeBody('plain', {
      bodyFormat: 'text',
    });
    expect(body).toBe('plain');
    expect(contentType).toBe('text/plain;charset=UTF-8');
  });

  it('text format rejects non-strings', () => {
    expect(() => serializeBody({ a: 1 }, { bodyFormat: 'text' })).toThrowError(
      UcClientError,
    );
  });

  it('form-data format preserves existing FormData', () => {
    const form = new FormData();
    form.append('a', '1');
    const { body, contentType } = serializeBody(form, {
      bodyFormat: 'form-data',
    });
    expect(body).toBe(form);
    expect(contentType).toBeUndefined();
  });

  it('form-data format builds FormData from plain objects', () => {
    const blob = new Blob(['file']);
    const { body, contentType } = serializeBody(
      {
        name: 'x',
        file: blob,
        tags: ['one', 'two'],
        profile: { city: 'Mumbai' },
      },
      { bodyFormat: 'form-data' },
    );
    expect(body).toBeInstanceOf(FormData);
    expect(contentType).toBeUndefined();
    const form = body as FormData;
    expect(form.get('name')).toBe('x');
    expect(form.get('tags[0]')).toBe('one');
    expect(form.get('tags[1]')).toBe('two');
    expect(form.get('profile[city]')).toBe('Mumbai');
    expect(form.get('file')).toBeInstanceOf(Blob);
  });

  it('does not auto-convert objects with Blob fields to FormData', () => {
    const blob = new Blob(['x']);
    const { body, contentType } = serializeBody({ file: blob });
    expect(typeof body).toBe('string');
    expect(contentType).toBe('application/json');
  });

  it('raw format passes Blob through without conversion', () => {
    const blob = new Blob(['bin']);
    const { body, contentType } = serializeBody(blob, { bodyFormat: 'raw' });
    expect(body).toBe(blob);
    expect(contentType).toBeUndefined();
  });

  it('raw format rejects plain objects', () => {
    expect(() => serializeBody({ a: 1 }, { bodyFormat: 'raw' })).toThrowError(
      UcClientError,
    );
  });
});

describe('objectToURLSearchParams', () => {
  it('omits null and undefined keys', () => {
    const params = objectToURLSearchParams({ a: 1, b: null, c: undefined });
    expect(params.toString()).toBe('a=1');
  });
});

describe('objectToFormData', () => {
  it('delegates to toFormData', () => {
    const form = objectToFormData({ id: 42 });
    expect(form.get('id')).toBe('42');
  });
});

describe('isBodyMethod', () => {
  it('identifies body-capable methods', () => {
    expect(isBodyMethod('POST')).toBe(true);
    expect(isBodyMethod('GET')).toBe(false);
    expect(isBodyMethod('HEAD')).toBe(false);
  });
});
