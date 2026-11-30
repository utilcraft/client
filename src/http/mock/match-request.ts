import { isAbsoluteUrl } from '../request/request-builder';
import type { HttpMethod, QueryParams } from '../request/request-types';

import {
  exactPatternSpecificity,
  routePatternHasDynamicSegments,
  routePatternSpecificity,
  type HttpMockPrecedenceTier,
} from './mock-match-precedence';
import type {
  HttpMockDefinition,
  HttpMockRequest,
  HttpMockUrlMatchMode,
} from './mock-types';

export interface HttpMockMatchResult {
  matched: boolean;
  routeParams: Record<string, string>;
  precedenceTier: HttpMockPrecedenceTier;
  specificity: number;
}

const NO_MATCH: HttpMockMatchResult = {
  matched: false,
  routeParams: {},
  precedenceTier: 'custom',
  specificity: 0,
};

function normalizeMethods(
  method: HttpMethod | HttpMethod[] | undefined,
): HttpMethod[] | undefined {
  if (!method) {
    return undefined;
  }
  return Array.isArray(method) ? method : [method];
}

function resolveUrlMatchMode(
  definition: HttpMockDefinition,
): HttpMockUrlMatchMode {
  if (definition.match) {
    return definition.match;
  }
  if (definition.url instanceof RegExp) {
    return 'regex';
  }
  if (
    typeof definition.url === 'string' &&
    /(^|\/):[\w$]+/.test(definition.url)
  ) {
    return 'route';
  }
  return 'auto';
}

function pathnameOf(resolvedUrl: string): string {
  return new URL(resolvedUrl).pathname;
}

function matchRoutePattern(
  pattern: string,
  pathname: string,
): Record<string, string> | null {
  const patternParts = pattern.split('/').filter((part) => part.length > 0);
  const pathParts = pathname.split('/').filter((part) => part.length > 0);

  if (patternParts.length !== pathParts.length) {
    return null;
  }

  const routeParams: Record<string, string> = {};
  for (let index = 0; index < patternParts.length; index += 1) {
    const patternPart = patternParts[index];
    const pathPart = pathParts[index];
    if (patternPart === '*') {
      continue;
    }
    if (patternPart.startsWith(':')) {
      routeParams[patternPart.slice(1)] = decodeURIComponent(pathPart);
    } else if (patternPart !== pathPart) {
      return null;
    }
  }

  return routeParams;
}

function urlMatchesAuto(
  pattern: string,
  resolved: string,
): HttpMockMatchResult {
  if (isAbsoluteUrl(pattern)) {
    const matched = resolved === pattern;
    return {
      matched,
      routeParams: {},
      precedenceTier: 'exact',
      specificity: matched ? exactPatternSpecificity(pattern) : 0,
    };
  }

  const target = new URL(resolved);
  const pathWithSearch = `${target.pathname}${target.search}`;

  if (pattern.startsWith('/')) {
    const matched =
      pathWithSearch === pattern || target.pathname === pattern;
    return {
      matched,
      routeParams: {},
      precedenceTier: 'exact',
      specificity: matched ? exactPatternSpecificity(pattern) : 0,
    };
  }

  const matched =
    resolved === pattern ||
    pathWithSearch === pattern ||
    target.pathname.endsWith(pattern);

  return {
    matched,
    routeParams: {},
    precedenceTier: 'exact',
    specificity: matched ? exactPatternSpecificity(pattern) : 0,
  };
}

function urlMatchesExact(pattern: string, resolved: string): HttpMockMatchResult {
  const pathname = pathnameOf(resolved);

  if (isAbsoluteUrl(pattern)) {
    const matched = resolved === pattern;
    return {
      matched,
      routeParams: {},
      precedenceTier: 'exact',
      specificity: matched ? exactPatternSpecificity(pattern) : 0,
    };
  }

  const target = new URL(resolved);
  if (pattern.includes('?')) {
    const pathWithSearch = `${target.pathname}${target.search}`;
    const matched = pathWithSearch === pattern;
    return {
      matched,
      routeParams: {},
      precedenceTier: 'exact',
      specificity: matched ? exactPatternSpecificity(pattern) : 0,
    };
  }

  if (pattern.startsWith('/')) {
    const matched = pathname === pattern;
    return {
      matched,
      routeParams: {},
      precedenceTier: 'exact',
      specificity: matched ? exactPatternSpecificity(pattern) : 0,
    };
  }

  const matched =
    resolved === pattern ||
    pathname === pattern ||
    pathname.endsWith(`/${pattern}`) ||
    pathname.endsWith(pattern);

  return {
    matched,
    routeParams: {},
    precedenceTier: 'exact',
    specificity: matched ? exactPatternSpecificity(pattern) : 0,
  };
}

function urlMatchesRoute(pattern: string, resolved: string): HttpMockMatchResult {
  const pathname = pathnameOf(resolved);
  const routePattern = pattern.startsWith('/')
    ? pattern
    : `/${pattern.replace(/^\/+/, '')}`;
  const routeParams = matchRoutePattern(routePattern, pathname);
  const matched = routeParams !== null;
  return {
    matched,
    routeParams: routeParams ?? {},
    precedenceTier: 'route',
    specificity: matched ? routePatternSpecificity(routePattern) : 0,
  };
}

function urlMatchesRegex(
  pattern: RegExp,
  resolved: string,
): HttpMockMatchResult {
  const pathname = pathnameOf(resolved);
  const matched = pattern.test(resolved) || pattern.test(pathname);
  return {
    matched,
    routeParams: {},
    precedenceTier: 'regex',
    specificity: 0,
  };
}

function urlMatchesDefinition(
  definition: HttpMockDefinition,
  request: HttpMockRequest,
): HttpMockMatchResult {
  const { url } = definition;
  if (url === undefined) {
    return {
      matched: true,
      routeParams: {},
      precedenceTier: 'custom',
      specificity: 0,
    };
  }

  const mode = resolveUrlMatchMode(definition);
  const resolved = request.url;

  if (url instanceof RegExp || mode === 'regex') {
    if (!(url instanceof RegExp)) {
      return NO_MATCH;
    }
    return urlMatchesRegex(url, resolved);
  }

  if (typeof url !== 'string') {
    return NO_MATCH;
  }

  if (mode === 'exact') {
    return urlMatchesExact(url, resolved);
  }

  if (mode === 'route') {
    return urlMatchesRoute(url, resolved);
  }

  if (mode === 'auto') {
    if (routePatternHasDynamicSegments(url)) {
      const routeTry = urlMatchesRoute(url, resolved);
      if (routeTry.matched) {
        return routeTry;
      }
    } else {
      const routeTry = urlMatchesRoute(url, resolved);
      if (routeTry.matched) {
        return {
          ...routeTry,
          precedenceTier: 'exact',
          specificity: exactPatternSpecificity(url),
        };
      }
    }
    return urlMatchesAuto(url, resolved);
  }

  return NO_MATCH;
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

function evaluateWhenPredicate(
  when: HttpMockDefinition['when'],
  request: HttpMockRequest,
): boolean {
  if (!when) {
    return true;
  }
  return when(request);
}

export function matchHttpMockDefinition(
  definition: HttpMockDefinition,
  request: HttpMockRequest,
): HttpMockMatchResult {
  const methods = normalizeMethods(definition.method);
  if (methods && !methods.includes(request.method)) {
    return NO_MATCH;
  }

  const urlResult = urlMatchesDefinition(definition, request);
  if (!urlResult.matched) {
    return NO_MATCH;
  }

  const requestWithParams: HttpMockRequest = {
    ...request,
    params: urlResult.routeParams,
  };

  if (!headerMatches(definition.headers, requestWithParams.headers)) {
    return NO_MATCH;
  }

  if (!paramsMatch(definition.params, requestWithParams.url)) {
    return NO_MATCH;
  }

  if (!bodyMatches(definition.body, requestWithParams.data)) {
    return NO_MATCH;
  }

  if (!evaluateWhenPredicate(definition.when, requestWithParams)) {
    return NO_MATCH;
  }

  return {
    matched: true,
    routeParams: urlResult.routeParams,
    precedenceTier: urlResult.precedenceTier,
    specificity: urlResult.specificity,
  };
}