# Phase 6 — HTTP production audit (summary)

Audit date: development milestone prior to hardening patches.

## Critical

_No critical defects found in static review. XHR uses single-settlement guard; mock delay integrates AbortSignal._

## High

| Area         | Finding                                                        | Action                                     |
| ------------ | -------------------------------------------------------------- | ------------------------------------------ |
| Verification | HTTP behavior validated mainly with mocked Fetch/XHR in Vitest | Add Playwright + local test server         |
| Mock history | Full URLs may embed secrets in query strings                   | Sanitize sensitive query params in history |

## Medium

| Area          | Finding                                         | Action                     |
| ------------- | ----------------------------------------------- | -------------------------- |
| Runtime smoke | No dedicated Node import smoke matrix           | Add `tests/runtime` suite  |
| Cancellation  | Race cases under-tested (mock delay + abort)    | Add hardening Vitest cases |
| Documentation | Production limits (streaming, edge) understated | Expand HTTP README         |

## Low

| Area              | Finding                                                    | Action                           |
| ----------------- | ---------------------------------------------------------- | -------------------------------- |
| Interceptor clone | Shallow clone of config; nested plain objects could mutate | Document; already clones Headers |
| Edge runtimes     | Not CI-verified on a specific edge provider                | Document Fetch-only expectation  |

## No change required (verified)

- Opt-in mocking default off; unmatched `error` avoids accidental network in strict tests.
- History does not retain bodies or headers.
- No `window` / `XMLHttpRequest` at module init in shared HTTP modules.
- `UcClientError` naming consistent.
- Public exports scoped; adapter internals not required for mocking.

## Deferred (out of Phase 6 scope)

- Retry, caching, response streaming, deep config clone for FormData/Blob.
- Universal edge provider certification.
