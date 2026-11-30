# @utilcraft/client

**UtilCraft Client** — a lightweight, TypeScript-first, multi-protocol communication toolkit for frontend and backend applications.

|             |                      |
| ----------- | -------------------- |
| **Version** | `0.2.0` (unreleased) |
| **License** | MIT                  |
| **Node.js** | ≥ 22                 |

## Status

**v0.2.0** adds the **shared core** — internal primitives that future protocol clients will
build on. Wire-protocol clients are still planned; none ship in this release.

### Currently available

- Package identity: `UTILCRAFT_CLIENT_VERSION`
- Error foundation: `UtilCraftError`, `CoreErrorCode`, `isUtilCraftError`
- ESM and CommonJS builds with TypeScript declarations
- Shared core modules (internal): interceptors, context, config utils, lifecycle, mock registry

See [docs/architecture/shared-core.md](./docs/architecture/shared-core.md) for design boundaries.

### Planned protocol support

Not implemented yet:

- HTTP / REST
- GraphQL
- gRPC
- SOAP
- WebSocket

## Shared core

The shared core keeps protocol-agnostic utilities in `src/core/`:

| Module       | Responsibility                                      |
| ------------ | --------------------------------------------------- |
| Errors       | Stable codes and `UtilCraftError` base class        |
| Interceptors | Per-instance ordered handler chains                 |
| Context      | Immutable metadata for an operation                 |
| Config       | Merge, defaults, validation helpers                 |
| Lifecycle    | Disposable helpers and cleanup registry             |
| Mocking      | Generic handler registration (no protocol matching) |

Only the **error foundation** is part of the public package API today. Other modules are
tested and ready for protocol packages to import internally until their contracts stabilize.

## Installation

```bash
npm install @utilcraft/client
```

> The package has not been published to npm yet. Use this repository until the first public release.

## TypeScript

This package is written in TypeScript and ships declaration files. Use `strict` mode in your
project for the best experience.

## Runtime compatibility

| Target   | Goal                                           |
| -------- | ---------------------------------------------- |
| Node.js  | ≥ 22                                           |
| Browsers | Modern ES2022-capable environments             |
| Edge     | Compatible where ESM/CJS bundling is supported |

Shared core source avoids Node-only and browser-only globals.

## Development

```bash
npm install
npm run build
npm test
npm run lint
npm run typecheck
```

## Contributing

Contributions are welcome. Please open an issue to discuss substantial changes before submitting a pull request.

1. Fork and clone the repository
2. Create a feature branch
3. Run `npm run format:check`, `npm run lint`, `npm run typecheck`, and `npm test`
4. Open a pull request with a clear description

## License

MIT — see [LICENSE](./LICENSE).
