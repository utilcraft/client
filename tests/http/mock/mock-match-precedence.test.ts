import { describe, expect, it } from 'vitest';

import {
  compareMockPrecedence,
  exactPatternSpecificity,
  routePatternSpecificity,
} from '../../../src/http/mock/mock-match-precedence';
import {
  matchHttpMockDefinition,
} from '../../../src/http/mock/match-request';
import type { HttpMockRequest } from '../../../src/http/mock/mock-types';

type HttpMockRequestInput = Pick<HttpMockRequest, 'method' | 'url'> &
  Partial<Omit<HttpMockRequest, 'method' | 'url' | 'pathname' | 'params'>>;

function httpMockRequest(partial: HttpMockRequestInput): HttpMockRequest {
  return {
    headers: new Headers(),
    responseType: 'json',
    ...partial,
    pathname: new URL(partial.url).pathname,
    params: {},
  };
}

describe('mock match precedence scoring', () => {
  it('ranks exact above route, regex, and custom tiers', () => {
    expect(
      compareMockPrecedence(
        { tier: 'exact', specificity: 1, registrationIndex: 5 },
        { tier: 'route', specificity: 99_999, registrationIndex: 0 },
      ),
    ).toBeGreaterThan(0);
    expect(
      compareMockPrecedence(
        { tier: 'route', specificity: 1, registrationIndex: 0 },
        { tier: 'regex', specificity: 0, registrationIndex: 0 },
      ),
    ).toBeGreaterThan(0);
    expect(
      compareMockPrecedence(
        { tier: 'regex', specificity: 0, registrationIndex: 0 },
        { tier: 'custom', specificity: 0, registrationIndex: 0 },
      ),
    ).toBeGreaterThan(0);
  });

  it('prefers more specific route patterns', () => {
    expect(
      routePatternSpecificity('/users/search'),
    ).toBeGreaterThan(routePatternSpecificity('/users/:id'));
    expect(
      routePatternSpecificity('/users/:id/posts'),
    ).toBeGreaterThan(routePatternSpecificity('/users/:id'));
    expect(
      routePatternSpecificity('/users/:id'),
    ).toBeGreaterThan(routePatternSpecificity('/users/:id/*'));
  });

  it('uses registration order only as a tie-breaker', () => {
    const equalA = {
      tier: 'route' as const,
      specificity: routePatternSpecificity('/users/:id'),
      registrationIndex: 1,
    };
    const equalB = { ...equalA, registrationIndex: 3 };
    expect(compareMockPrecedence(equalA, equalB)).toBeGreaterThan(0);
  });

  it('classifies auto patterns with : as route and static paths as exact', () => {
    const dynamic = matchHttpMockDefinition(
      { method: 'GET', url: '/users/:id', match: 'auto', response: {} },
      httpMockRequest({
        method: 'GET',
        url: 'https://api.example.com/users/1',
      }),
    );
    expect(dynamic.precedenceTier).toBe('route');

    const staticPath = matchHttpMockDefinition(
      { method: 'GET', url: '/users/search', match: 'auto', response: {} },
      httpMockRequest({
        method: 'GET',
        url: 'https://api.example.com/users/search',
      }),
    );
    expect(staticPath.precedenceTier).toBe('exact');
    expect(staticPath.specificity).toBe(
      exactPatternSpecificity('/users/search'),
    );
  });
});