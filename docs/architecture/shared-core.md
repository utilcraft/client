# Shared Core Architecture

## Purpose

The shared core (`src/core/`) provides small, protocol-agnostic building blocks that future
UtilCraft Client protocol modules can compose. It exists to reduce duplication without
forcing HTTP, GraphQL, gRPC, SOAP, or WebSocket into a single execution model.

## Components

### Errors (`src/core/errors/`)

- `UcClientError` — base error with stable `code`, optional `details`, and `cause`.
- `CoreErrorCode` — shared-core error codes (validation, config, interceptor, mock, cleanup).

Protocol modules may introduce their own error subclasses and codes in later phases.

### Interceptors (`src/core/interceptors/`)

- `createInterceptorManager<T>()` — isolated, typed handler chains.
- Handlers run in **registration order** (FIFO). Async handlers are awaited one at a time.

This is a primitive only. Each protocol defines what `T` represents and when the chain runs.

### Context (`src/core/context/`)

- `createContext()` — immutable metadata bag for operation-scoped data.
- `set` / `extend` return new instances; originals are never mutated.

The shared core does not assign meaning to keys (no tracing, logging, or AsyncLocalStorage).

### Configuration (`src/core/config/`)

- `mergeConfig`, `applyDefaults`, `validateRequired`, `assertPlainObject`.
- Deep merge for plain nested objects; arrays are replaced, not concatenated.
- `undefined` in overrides is ignored unless `overrideUndefined: true`.

Each protocol owns its configuration shape. The core only supplies merge/validate helpers.

### Lifecycle (`src/core/lifecycle/`)

- `createDisposable` — idempotent single callback disposal.
- `createCleanupRegistry` — LIFO cleanup chain; fails fast on first error.

No timers, background tasks, or connection state machines.

### Mocking (`src/core/mocking/`)

- `createMockRegistry<THandler>()` — generic registration store with enable/disable and reset.
- Does not execute handlers or match protocol-specific requests.

HTTP pathname matching, GraphQL operation parsing, and similar logic stay in protocol modules.

## Intentionally out of scope

- Universal request/response executors
- Protocol-specific types (URLs, headers, XML, WebSocket frames)
- Internal logging or distributed tracing
- Node.js-only or browser-only APIs in shared source
- Mandatory runtime dependencies

## Public vs internal APIs

Exported from the package root (`src/index.ts`) in this repository:

- `UTILCRAFT_CLIENT_VERSION`
- `UcClientError`, `UcClientErrorOptions`, `isUcClientError`
- `CoreErrorCode` (value and type via `CoreErrorCodeType` export alias where needed)

All other shared-core modules are **internal** for now. They are covered by unit tests and
may be promoted to the public API when a protocol module needs a stable consumer contract.

## Extension model (future phases)

Protocol clients are expected to:

1. Use `UcClientError` (or extend it) for structured failures.
2. Instantiate their own interceptor managers and context instances per client.
3. Apply config utilities to protocol-specific configuration objects.
4. Register cleanup for subscriptions and transport resources.
5. Build protocol-specific mock layers on top of `createMockRegistry`.

No shared abstraction should interpret wire-format details on behalf of a protocol module.
