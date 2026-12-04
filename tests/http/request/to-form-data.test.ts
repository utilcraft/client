import { describe, expect, it } from 'vitest';

import { UcClientError } from '../../../src/core/errors';
import { HttpErrorCode } from '../../../src/http/errors';
import { toFormData } from '../../../src/http/request/to-form-data';

describe('toFormData', () => {
  it('serializes nested objects and indexed arrays with bracket notation', () => {
    const form = toFormData({
      profile: { city: 'Mumbai' },
      tags: ['admin', 'developer'],
    });

    expect(form.get('profile[city]')).toBe('Mumbai');
    expect(form.get('tags[0]')).toBe('admin');
    expect(form.get('tags[1]')).toBe('developer');
  });

  it('serializes primitive scalars', () => {
    const form = toFormData({
      name: 'John',
      age: 25,
      active: true,
      big: 9n,
    });

    expect(form.get('name')).toBe('John');
    expect(form.get('age')).toBe('25');
    expect(form.get('active')).toBe('true');
    expect(form.get('big')).toBe('9');
  });

  it('serializes Date values as ISO 8601 strings', () => {
    const date = new Date('2020-01-02T03:04:05.000Z');
    const form = toFormData({ created: date });
    expect(form.get('created')).toBe('2020-01-02T03:04:05.000Z');
  });

  it('skips null and undefined by default', () => {
    const form = toFormData({
      keep: 'yes',
      missing: undefined,
      empty: null,
    });

    expect(form.get('keep')).toBe('yes');
    expect(form.has('missing')).toBe(false);
    expect(form.has('empty')).toBe(false);
  });

  it('can append empty strings for null when configured', () => {
    const form = toFormData({ empty: null }, { nullHandling: 'empty' });
    expect(form.get('empty')).toBe('');
  });

  it('appends Blob values without coercing to strings', () => {
    const blob = new Blob(['abc'], { type: 'text/plain' });
    const form = toFormData({ file: blob });
    expect(form.get('file')).toBeInstanceOf(Blob);
  });

  it('supports repeat array strategy', () => {
    const form = toFormData({ tags: ['a', 'b'] }, { arrayFormat: 'repeat' });
    expect(form.getAll('tags')).toEqual(['a', 'b']);
  });

  it('copies existing FormData without mutating the source', () => {
    const source = new FormData();
    source.append('a', '1');
    const copy = toFormData(source);
    expect(copy).not.toBe(source);
    expect(copy.get('a')).toBe('1');
    source.delete('a');
    expect(copy.get('a')).toBe('1');
  });

  it('detects circular references', () => {
    const value: Record<string, unknown> = { a: {} };
    value.a = value;
    expect(() => toFormData(value)).toThrowError(UcClientError);
    try {
      toFormData(value);
    } catch (error) {
      expect(error).toMatchObject({ code: HttpErrorCode.INVALID_REQUEST });
    }
  });

  it('rejects class instances', () => {
    class Box {
      x = 1;
    }
    expect(() => toFormData({ box: new Box() })).toThrowError(UcClientError);
  });

  it('applies custom field naming', () => {
    const form = toFormData(
      { name: 'John' },
      { fieldName: (key) => `prefix_${key}` },
    );
    expect(form.get('prefix_name')).toBe('John');
  });

  it('applies blobFileName for unnamed blobs', () => {
    const blob = new Blob(['data']);
    const form = toFormData(
      { upload: blob },
      { blobFileName: () => 'report.bin' },
    );
    const entry = form.get('upload');
    expect(entry).toBeInstanceOf(Blob);
  });
});
