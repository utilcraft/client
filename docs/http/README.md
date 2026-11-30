# HTTP Client

Development milestone: **0.3.0** (HTTP client and interceptors; not yet published on npm).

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

## Interceptors

Each `ApiClient` instance has its own `interceptors` registry. Handlers run in
**registration order (FIFO)**. Async handlers are awaited sequentially.

```ts
const id = api.interceptors.request.use(async (config) => ({
  ...config,
  headers: {
    ...config.headers,
    Authorization: `Bearer ${await getAccessToken()}`,
  },
}));

api.interceptors.request.eject(id);

api.interceptors.response.use((response) => ({
  ...response,
  data: normalize(response.data),
}));

api.interceptors.error.use((error, context) => {
  if (error instanceof HttpError && error.status === 401) {
    return {
      data: { refreshed: true },
      status: 200,
      statusText: 'OK',
      headers: new Headers(),
      url: context.url ?? '',
    };
  }
  throw error;
});
```

### Error recovery

If an **error** interceptor returns a valid `HttpResponse`, the request **resolves**
with that response. If it throws, the thrown value is passed to the next error
interceptor or rethrown. Returning `undefined` continues the chain with the current
error.

Request/response interceptor failures are wrapped as `UcClientError` with
`INTERCEPTOR_FAILED` unless handled by error interceptors.

When an error interceptor **throws**, later handlers still run using the thrown
value as the next error input.

## Runtime support

Requires a **Fetch** implementation (modern browsers, Node.js 22+). If Fetch is not
available, the client throws a clear `FETCH_UNAVAILABLE` error.

## Current limitations (future phases)

Not implemented yet:

- Custom transports/adapters (including future browser XHR for upload progress)
- Retry policies
- Response caching
- HTTP mocking integration
