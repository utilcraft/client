import { describe, expect, it } from 'vitest';

import { UcClientError } from '../../../src/core/errors';
import { HttpErrorCode } from '../../../src/http/errors';
import { toURLSearchParams } from '../../../src/http/request/to-url-search-params';

describe('toURLSearchParams', () => {
  it('serializes OAuth-style flat objects', () => {
    const params = toURLSearchParams({
      grant_type: 'password',
      username: 'john',
      password: 'secret',
    });

    expect(params.toString()).toBe(
      'grant_type=password&username=john&password=secret',
    );
  });

  it('serializes nested objects and repeated array keys by default', () => {
    const params = toURLSearchParams({
      name: 'John Doe',
      active: true,
      tags: ['admin', 'developer'],
      profile: { city: 'Mumbai' },
    });

    expect(params.toString()).toBe(
      'name=John+Doe&active=true&tags=admin&tags=developer&profile%5Bcity%5D=Mumbai',
    );
  });

  it('serializes primitive scalars and dates', () => {
    const date = new Date('2020-01-02T03:04:05.000Z');
    const params = toURLSearchParams({
      name: 'John',
      age: 25,
      active: false,
      big: 9n,
      created: date,
    });

    expect(params.get('name')).toBe('John');
    expect(params.get('age')).toBe('25');
    expect(params.get('active')).toBe('false');
    expect(params.get('big')).toBe('9');
    expect(params.get('created')).toBe('2020-01-02T03:04:05.000Z');
  });

  it('encodes special characters and Unicode via URLSearchParams', () => {
    const params = toURLSearchParams({
      query: 'a&b=c',
      label: 'café',
      spaced: 'hello world',
    });

    expect(params.get('query')).toBe('a&b=c');
    expect(params.get('label')).toBe('café');
    expect(params.get('spaced')).toBe('hello world');
    expect(params.toString()).toContain('query=a%26b%3Dc');
    expect(params.toString()).toContain('label=caf%C3%A9');
    expect(params.toString()).toContain('spaced=hello+world');
  });

  it('skips null and undefined by default', () => {
    const params = toURLSearchParams({
      keep: 'yes',
      missing: undefined,
      empty: null,
    });

    expect(params.toString()).toBe('keep=yes');
  });

  it('can append empty strings for null when configured', () => {
    const params = toURLSearchParams(
      { empty: null },
      { nullHandling: 'empty' },
    );
    expect(params.get('empty')).toBe('');
  });

  it('supports bracket array strategy', () => {
    const params = toURLSearchParams(
      { tags: ['a', 'b'] },
      { arrayFormat: 'brackets' },
    );
    expect(params.get('tags[0]')).toBe('a');
    expect(params.get('tags[1]')).toBe('b');
  });

  it('copies existing URLSearchParams without mutating the source', () => {
    const source = new URLSearchParams();
    source.append('grant_type', 'password');
    source.append('username', 'john');

    const copy = toURLSearchParams(source);
    expect(copy).not.toBe(source);
    expect(copy.toString()).toBe('grant_type=password&username=john');
    source.delete('username');
    expect(copy.get('username')).toBe('john');
  });

  it('does not mutate the input object', () => {
    const input = {
      tags: ['a'],
      profile: { city: 'Mumbai' },
    };
    const snapshot = JSON.stringify(input);

    toURLSearchParams(input);

    expect(JSON.stringify(input)).toBe(snapshot);
  });

  it('detects circular references', () => {
    const value: Record<string, unknown> = { a: {} };
    value.a = value;
    expect(() => toURLSearchParams(value)).toThrowError(UcClientError);
    try {
      toURLSearchParams(value);
    } catch (error) {
      expect(error).toMatchObject({ code: HttpErrorCode.INVALID_REQUEST });
    }
  });

  it('rejects class instances', () => {
    class Box {
      x = 1;
    }
    expect(() => toURLSearchParams({ box: new Box() })).toThrowError(
      UcClientError,
    );
  });

  it('rejects FormData, Blob, and File values', () => {
    const form = new FormData();
    form.append('a', '1');
    expect(() => toURLSearchParams(form)).toThrowError(UcClientError);

    expect(() => toURLSearchParams({ file: new Blob(['x']) })).toThrowError(
      UcClientError,
    );

    const file = new File(['data'], 'x.txt', { type: 'text/plain' });
    expect(() => toURLSearchParams({ file })).toThrowError(UcClientError);
  });

  it('applies custom field naming', () => {
    const params = toURLSearchParams(
      { name: 'John' },
      { fieldName: (key) => `prefix_${key}` },
    );
    expect(params.get('prefix_name')).toBe('John');
  });
});
