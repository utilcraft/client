# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased] — 0.2.0

> **`package.json`:** `0.2.0` (this repository). **Registry release:** `0.1.0`.

### Added

- HTTP request `bodyFormat` (`json`, `form-data`, `url-encoded`, `text`, `raw`), `toFormData()` and `toURLSearchParams()` (bracket notation; URL-encoded arrays repeat keys by default), and deprecated `objectToFormData` / `objectToURLSearchParams` aliases.
- XHR upload completion progress via `upload.onload`; metrics never fabricate percent or ETA without a computable total.
- Serialization nesting guard (max depth 64) for `toFormData` / `toURLSearchParams`; Phase 7 integration report at `docs/architecture/phase7-integration-report.md`.
- HTTP client via `createHttpClient()` with native Fetch transport.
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

- Public HTTP factory: `createHttpClient()`, `HttpClient`, `CreateHttpClientConfig` (replaces `createApi` / `ApiClient` / `CreateApiConfig`).
- Mock URL matching: `match` modes `exact`, `route`, `regex`, and `auto`; route params on `request.params`; specificity-based precedence (not registration order).
- Mock manager: `isEnabled()`, `enableHandler(id)`, `disableHandler(id)`; global `enable()` / `disable()` no longer accept handler ids (use handler methods).
- Mock definitions: `match` is URL-mode only; custom conditions use `when` (errors propagate; not called when method/URL already fail).
- Base error type is `UcClientError` (`error.name` is `UcClientError`).
- Exports: `isUcClientError`, `UcClientErrorOptions` (replaces prior `UtilCraftError` / `ClientError` naming).

### Added (Phase 4 — HTTP adapters, local)

- Fetch and XHR transport adapters behind a shared adapter interface.
- Automatic transport selection (`auto`, `fetch`, `xhr`).
- Upload and download progress via XHR (`HttpProgressEvent` with `speed`, `elapsed`, optional `estimatedRemaining`, and `percent` alias).
- Optional custom `HttpAdapter` on `createHttpClient` / per request.
- Runtime capability detection without module-init browser globals.

### Added (Phase 5 — HTTP mocking, local)

- Per-client `api.mock` registry with opt-in enabling.
- Request matching (method, URL modes, headers, query params, body, custom matcher).
- Static and dynamic mock responses, delays, and simulated network failures.
- Request history with configurable size; unmatched default `error`, optional passthrough.

### Added (Phase 6 — production hardening, local)

- Phase 6 audit document and mock history URL query redaction.
- Vitest hardening tests (cancellation, history security).
- Node runtime smoke tests (ESM + CJS import).
- Playwright browser suite with local test server (Fetch, XHR, progress, abort).

### Deferred to later phases

- Retry, caching, Fetch upload progress via Fetch, response streaming.

### Added (Phase 1 — shared core, in 0.2.0 tree)

- Shared core: error foundation (`UcClientError`, `CoreErrorCode`).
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
- Public API exports `UcClientError` and related error utilities.

## [0.1.0]

Phase 0 — project foundation. Current **registry release**.

### Added

- Initial package foundation.
- TypeScript configuration.
- ESM and CommonJS build configuration.
- Vitest testing setup.
- ESLint and Prettier.
- GitHub Actions CI.
- Initial package metadata.
