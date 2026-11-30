# HTTP Client

Development milestone: **0.3.0** (not yet published on npm).

The HTTP client is the first protocol implementation in `@utilcraft/client`. It uses
**native Fetch** with no mandatory HTTP runtime dependencies.

## Installation

```bash
npm install @utilcraft/client
```

## Quick start

```ts
import { createApi } from '@utilcraft/client';

const api = createApi({
  baseURL: 'https://api.example.com',
  timeout: 5000,
  headers: {
    Accept: 'application/json',
  },
});

const response = await api.get<{ id: string; name: string }[]>('/users');
console.log(response.data);
```

## Configuration

| Option           | Description                                     |
| ---------------- | ----------------------------------------------- |
| `baseURL`        | Base URL for relative request paths             |
| `timeout`        | Default timeout in milliseconds                 |
| `headers`        | Default request headers                         |
| `credentials`    | Fetch `credentials` option                      |
| `redirect`       | Fetch `redirect` option                         |
| `cache`          | Fetch `cache` option                            |
| `validateStatus` | Custom status validation (`200–299` by default) |

## HTTP methods

`get`, `post`, `put`, `patch`, `delete`, `head`, `options`, and generic `request`.

```ts
await api.post<User>('/users', { name: 'John' });
await api.request<User>({ method: 'GET', url: '/users/1' });
```

## Query parameters

Repeated keys are used for arrays. `null` and `undefined` values are omitted.

```ts
await api.get('/users', {
  params: { page: 1, limit: 20, tags: ['a', 'b'] },
});
```

## Request body

Plain objects are JSON-serialized with `Content-Type: application/json`. `FormData`,
`Blob`, `URLSearchParams`, strings, and binary types are passed through without
JSON encoding. `Content-Type` is not set for `FormData` so the runtime can set the
multipart boundary.

## Response parsing

Default `responseType` is `json`. Other options: `text`, `blob`, `arrayBuffer`,
`response` (native `Response` instance). `204` and `205` return `data: null`.

## Errors

| Error           | When                                                |
| --------------- | --------------------------------------------------- |
| `HttpError`     | Non-success HTTP status (default outside `200–299`) |
| `NetworkError`  | Fetch failed before a response (excluding abort)    |
| `TimeoutError`  | Request exceeded configured timeout                 |
| `UcClientError` | Invalid config, user abort, parse failures          |

## Timeout and cancellation

```ts
const controller = new AbortController();
const pending = api.get('/users', {
  timeout: 10_000,
  signal: controller.signal,
});

controller.abort();
```

User aborts and timeouts are reported differently.

## Runtime support

Requires a **Fetch** implementation (modern browsers, Node.js 22+). If Fetch is not
available, the client throws a clear `FETCH_UNAVAILABLE` error.

## Current limitations (future phases)

Not implemented yet:

- HTTP interceptors
- Custom transports/adapters
- Retry policies
- Response caching
- HTTP mocking integration
