import { isAbsoluteUrl } from '../request/request-builder';
import type { HttpMethod, QueryParams } from '../request/request-types';

import type { HttpMockDefinition, HttpMockRequest } from './mock-types';

function normalizeMethods(
  method: HttpMethod | HttpMethod[] | undefined,
): HttpMethod[] | undefined {
  if (!method) {
    return undefined;
  }
  return Array.isArray(method) ? method : [method];
}

function urlMatches(pattern: string | RegExp, resolved: string): boolean {
  if (pattern instanceof RegExp) {
    return pattern.test(resolved);
  }

  if (isAbsoluteUrl(pattern)) {
    return resolved === pattern;
  }

  const target = new URL(resolved);
  const pathWithSearch = `${target.pathname}${target.search}`;

  if (pattern.startsWith('/')) {
    return pathWithSearch === pattern || target.pathname === pattern;
  }

  return (
    resolved === pattern ||
    pathWithSearch === pattern ||
    target.pathname.endsWith(pattern)
  );
}

function headerMatches(
  expected: Record<string, string> | undefined,
  headers: Headers,
): boolean {
  if (!expected) {
    return true;
  }

  for (const [name, value] of Object.entries(expected)) {
    const actual = headers.get(name);
    if (actual !== value) {
      return false;
    }
  }

  return true;
}

function paramsMatch(
  expected: QueryParams | undefined,
  resolved: string,
): boolean {
  if (!expected) {
    return true;
  }

  const target = new URL(resolved);

  for (const [key, value] of Object.entries(expected)) {
    if (value === undefined || value === null) {
      continue;
    }

    if (Array.isArray(value)) {
      const actual = target.searchParams.getAll(key);
      const normalized = value
        .filter((item) => item !== undefined && item !== null)
        .map(String);
      if (
        actual.length !== normalized.length ||
        actual.some((item, index) => item !== normalized[index])
      ) {
        return false;
      }
      continue;
    }

    if (target.searchParams.get(key) !== String(value)) {
      return false;
    }
  }

  return true;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (value === null || typeof value !== 'object') {
    return false;
  }
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function bodyMatches(expected: unknown, actual: unknown): boolean {
  if (expected === undefined) {
    return true;
  }

  if (expected === actual) {
    return true;
  }

  if (typeof expected === 'string' && typeof actual === 'string') {
    return expected === actual;
  }

  if (isPlainObject(expected) && isPlainObject(actual)) {
    return JSON.stringify(expected) === JSON.stringify(actual);
  }

  return false;
}

export function matchesHttpMockDefinition(
  definition: HttpMockDefinition,
  request: HttpMockRequest,
): boolean {
  const methods = normalizeMethods(definition.method);
  if (methods && !methods.includes(request.method)) {
    return false;
  }

  if (definition.url && !urlMatches(definition.url, request.url)) {
    return false;
  }

  if (!headerMatches(definition.headers, request.headers)) {
    return false;
  }

  if (!paramsMatch(definition.params, request.url)) {
    return false;
  }

  if (!bodyMatches(definition.body, request.data)) {
    return false;
  }

  if (definition.match && !definition.match(request)) {
    return false;
  }

  return true;
}
