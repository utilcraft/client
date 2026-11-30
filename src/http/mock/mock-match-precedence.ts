/** Precedence tier when multiple handlers match the same request. */
export type HttpMockPrecedenceTier = 'exact' | 'route' | 'regex' | 'custom';

const TIER_RANK: Record<HttpMockPrecedenceTier, number> = {
  exact: 4,
  route: 3,
  regex: 2,
  custom: 1,
};

export interface HttpMockPrecedenceCandidate {
  tier: HttpMockPrecedenceTier;
  specificity: number;
  registrationIndex: number;
}

function routePatternSegments(pattern: string): string[] {
  const normalized = pattern.startsWith('/')
    ? pattern
    : `/${pattern.replace(/^\/+/, '')}`;
  return normalized.split('/').filter((part) => part.length > 0);
}

export function routePatternHasDynamicSegments(pattern: string): boolean {
  return routePatternSegments(pattern).some(
    (part) => part.startsWith(':') || part === '*',
  );
}

/** Higher score means a more specific route pattern. */
export function routePatternSpecificity(pattern: string): number {
  const parts = routePatternSegments(pattern);
  let positional = 0;
  let staticCount = 0;
  let paramCount = 0;
  let wildcardCount = 0;

  for (let index = 0; index < parts.length; index += 1) {
    const part = parts[index];
    if (part === '*') {
      wildcardCount += 1;
      positional += 1 * 10 ** (parts.length - 1 - index);
    } else if (part.startsWith(':')) {
      paramCount += 1;
      positional += 2 * 10 ** (parts.length - 1 - index);
    } else {
      staticCount += 1;
      positional += 3 * 10 ** (parts.length - 1 - index);
    }
  }

  return (
    staticCount * 10_000 +
    parts.length * 100 +
    positional -
    paramCount * 500 -
    wildcardCount * 5_000
  );
}

/** Higher score means a more specific exact pattern. */
export function exactPatternSpecificity(pattern: string): number {
  const pathOnly = pattern.includes('?') ? pattern.slice(0, pattern.indexOf('?')) : pattern;
  const parts = pathOnly.split('/').filter((part) => part.length > 0);
  return parts.length * 1_000 + pathOnly.length;
}

/**
 * Positive when `a` should win over `b` (higher tier, higher specificity, earlier registration).
 */
export function compareMockPrecedence(
  a: HttpMockPrecedenceCandidate,
  b: HttpMockPrecedenceCandidate,
): number {
  const tierDiff = TIER_RANK[a.tier] - TIER_RANK[b.tier];
  if (tierDiff !== 0) {
    return tierDiff;
  }

  const specificityDiff = a.specificity - b.specificity;
  if (specificityDiff !== 0) {
    return specificityDiff;
  }

  return b.registrationIndex - a.registrationIndex;
}

export function isPreferredMockCandidate(
  candidate: HttpMockPrecedenceCandidate,
  currentBest: HttpMockPrecedenceCandidate | null,
): boolean {
  if (!currentBest) {
    return true;
  }
  return compareMockPrecedence(candidate, currentBest) > 0;
}