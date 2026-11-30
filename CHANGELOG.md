# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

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
