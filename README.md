# @utilcraft/client

**UtilCraft Client** — a lightweight, TypeScript-first, multi-protocol communication toolkit for frontend and backend applications.

|                     |                                                              |
| ------------------- | ------------------------------------------------------------ |
| **Package version** | `0.2.0` (unreleased local tree)                              |
| **npm published**   | `0.1.0`                                                      |
| **Dev milestone**   | HTTP client (Phase 2) targets consolidated release **0.3.0** |
| **License**         | MIT                                                          |
| **Node.js**         | ≥ 22                                                         |

## Status

The **shared core** (v0.2.0) and **HTTP client** (development milestone v0.3.0) are
implemented in this repository. GraphQL, gRPC, SOAP, and WebSocket remain planned.

### Currently available

- `createApi()` — HTTP client (Fetch by default, XHR for browser progress) with interceptors and opt-in `api.mock`
- `HttpError`, `NetworkError`, `TimeoutError`
- `UcClientError`, `CoreErrorCode`, `isUcClientError`
- `UTILCRAFT_CLIENT_VERSION`
- ESM and CommonJS builds with TypeScript declarations

See [docs/http/README.md](./docs/http/README.md) and
[docs/architecture/shared-core.md](./docs/architecture/shared-core.md).

### Planned protocol support

- GraphQL
- gRPC
- SOAP
- WebSocket

## HTTP client

```ts
import { createApi } from '@utilcraft/client';

const api = createApi({
  baseURL: 'https://api.example.com',
  timeout: 5000,
  headers: { Accept: 'application/json' },
});

const { data } = await api.get<User[]>('/users', {
  params: { page: 1, limit: 20 },
});
```

Features: all common HTTP methods, query params, JSON bodies, response type selection,
timeouts, abort signals, and typed `HttpResponse<T>`.

**Not implemented yet:** interceptors, adapters, retry, caching, HTTP mocking.

## Shared core

Internal primitives in `src/core/` (errors public; other modules internal for now).
See the architecture doc for boundaries.

## Installation

```bash
npm install @utilcraft/client
```

> Consolidated releases after v0.1.0 are not on npm yet.

## Runtime compatibility

| Target   | Goal                                              |
| -------- | ------------------------------------------------- |
| Node.js  | ≥ 22 (native Fetch)                               |
| Browsers | Modern environments with Fetch                    |
| Edge     | Compatible where Fetch and bundling are supported |

## Development

```bash
npm install
npm run build
npm test
npm run lint
npm run typecheck
```

## License

MIT — see [LICENSE](./LICENSE).
