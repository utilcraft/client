const SENSITIVE_QUERY_KEYS = new Set(
  [
    'access_token',
    'api_key',
    'apikey',
    'auth',
    'authorization',
    'cookie',
    'password',
    'secret',
    'token',
  ].map((key) => key.toLowerCase()),
);

function isSensitiveQueryKey(name: string): boolean {
  const lower = name.toLowerCase();
  if (SENSITIVE_QUERY_KEYS.has(lower)) {
    return true;
  }
  return lower.includes('token') || lower.includes('secret');
}

/** Redacts sensitive query values before persisting URLs in mock history. */
export function sanitizeUrlForHistory(url: string): string {
  try {
    const parsed = new URL(url);
    let redacted = false;

    for (const key of [...parsed.searchParams.keys()]) {
      if (isSensitiveQueryKey(key)) {
        parsed.searchParams.set(key, '[REDACTED]');
        redacted = true;
      }
    }

    return redacted ? parsed.toString() : url;
  } catch {
    return url;
  }
}
