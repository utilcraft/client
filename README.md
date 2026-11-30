# @utilcraft/client

**UtilCraft Client** — a lightweight, TypeScript-first, multi-protocol communication toolkit for frontend and backend applications.

|             |                      |
| ----------- | -------------------- |
| **Version** | `0.1.0` (unreleased) |
| **License** | MIT                  |
| **Node.js** | ≥ 18                 |

## Status

This release establishes the **package foundation** only. Protocol clients are planned for future versions.

### Currently available

- Package identity export: `UTILCRAFT_CLIENT_VERSION`
- ESM and CommonJS builds with TypeScript declarations
- Strict TypeScript configuration

### Planned protocol support

The following clients are **not implemented yet** and are on the roadmap:

- HTTP / REST
- GraphQL
- gRPC
- SOAP
- WebSocket

Design goals include compatibility with browsers, Node.js, and edge runtimes, with zero mandatory runtime dependencies and no framework lock-in.

## Installation

```bash
npm install @utilcraft/client
```

> The package has not been published to npm yet. Use this repository until the first public release.

## TypeScript

This package is written in TypeScript and ships declaration files. Use `strict` mode in your project for the best experience.

## Runtime compatibility

| Target   | Goal                                           |
| -------- | ---------------------------------------------- |
| Node.js  | ≥ 18                                           |
| Browsers | Modern ES2022-capable environments             |
| Edge     | Compatible where ESM/CJS bundling is supported |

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
