# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.3.0] - Development milestone (not published)

> **npm note:** The package version in `package.json` remains **0.2.0** until a
> consolidated release is approved. Published on npm today: **0.1.0**.

### Added

- HTTP client via `createApi()` with native Fetch transport.
- HTTP methods: GET, POST, PUT, PATCH, DELETE, HEAD, OPTIONS, and generic `request`.
- URL resolution, query serialization, JSON and native body types.
- Configurable response parsing (`json`, `text`, `blob`, `arrayBuffer`, `response`).
- HTTP-specific errors: `HttpError`, `NetworkError`, `TimeoutError`.
- Timeout and `AbortSignal` cancellation support.
- Per-client HTTP interceptors: request, response, and error chains (FIFO, async).
- Error interceptor recovery when a handler returns `HttpResponse`.
- HTTP documentation at `docs/http/README.md`.
- Comprehensive HTTP unit and integration tests (mocked Fetch).

### Changed

- Base error type is `UcClientError` (`error.name` is `UcClientError`).
- Exports: `isUcClientError`, `UcClientErrorOptions` (replaces prior `UtilCraftError` / `ClientError` naming).

### Added (Phase 4 — HTTP adapters, local)

- Fetch and XHR transport adapters behind a shared adapter interface.
- Automatic transport selection (`auto`, `fetch`, `xhr`).
- Upload and download progress via XHR (`HttpProgressEvent`).
- Optional custom `HttpAdapter` on `createApi` / per request.
- Runtime capability detection without module-init browser globals.

### Added (Phase 5 — HTTP mocking, local)

- Per-client `api.mock` registry with opt-in enabling.
- Request matching (method, URL, headers, params, body, custom matcher).
- Static and dynamic mock responses, delays, and simulated network failures.
- Request history with configurable size; unmatched default `error`, optional passthrough.

### Deferred to later phases

- Retry, caching, Fetch download progress.

## [0.2.0] - Unreleased

### Added

- Shared core: error foundation (`UtilCraftError`, `CoreErrorCode`).
- Generic interceptor manager with ordered async execution.
- Immutable operation context utilities.
- Configuration merge, defaults, and validation helpers.
- Lifecycle disposables and cleanup registry (LIFO, idempotent).
- Protocol-agnostic mock registration registry.
- Architecture documentation at `docs/architecture/shared-core.md`.
- Unit tests for all shared-core modules.

### Changed

- Minimum supported Node.js version raised to **22**.
- CI Node.js matrix updated to **22**, **24**, and **26**.
- Public API exports `UtilCraftError` and related error utilities.

## [0.1.0] - Unreleased

### Added

- Initial package foundation.
- TypeScript configuration.
- ESM and CommonJS build configuration.
- Vitest testing setup.
- ESLint and Prettier.
- GitHub Actions CI.
- Initial package metadata.
