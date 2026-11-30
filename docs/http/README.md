# HTTP Client

Development milestone: **0.3.0** (HTTP client and interceptors; not yet published on npm).

The HTTP client is the first protocol implementation in `@utilcraft/client`. It uses
**native Fetch** by default with an optional browser **XHR** transport for upload and
download progress. There are no mandatory HTTP runtime dependencies.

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
| `transport`      | `auto` (default), `fetch`, or `xhr`             |
| `adapter`        | Custom `HttpAdapter` implementation             |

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

## Transports and adapters

The HTTP pipeline prepares a request, selects a transport, executes the adapter, then
parses the normalized transport response into `HttpResponse`.

| Transport           | When used                                                                            |
| ------------------- | ------------------------------------------------------------------------------------ |
| **Fetch** (default) | No progress callbacks; Node.js 22+; Fetch-capable edge runtimes                      |
| **XHR** (browser)   | Upload and/or download progress callbacks in `auto` mode, or when `transport: 'xhr'` |

### Automatic selection

1. No progress callbacks → **Fetch**
2. Upload or download progress in a browser with `XMLHttpRequest` → **XHR**
3. Progress requested without XHR (for example Node.js) → `TRANSPORT_UNSUPPORTED` (no fabricated progress)
4. `transport: 'fetch'` with progress callbacks → error (Fetch does not expose byte progress)
5. `responseType: 'response'` → **Fetch** only (native `Response` handle)

### Explicit transport

```ts
const api = createApi({
  baseURL: 'https://api.example.com',
  transport: 'fetch',
});
```

### Upload progress (XHR)

Do not set `Content-Type` manually for `FormData`; the browser adds the multipart
boundary.

```ts
const formData = new FormData();
formData.append('file', file);

await api.post('/files', formData, {
  onUploadProgress(progress) {
    if (progress.percentage !== undefined) {
      console.log(`${progress.percentage}%`);
    }
  },
});
```

### Download progress (XHR)

```ts
await api.get('/files/report.pdf', {
  responseType: 'blob',
  onDownloadProgress(progress) {
    console.log(progress.loaded, progress.total);
  },
});
```

Progress callbacks receive `HttpProgressEvent`: `loaded`, optional `total` and
`percentage`, and `lengthComputable`. Values are not invented when the browser cannot
compute totals.

Callback exceptions are ignored so UI handlers cannot fail the request.

### Custom adapter

```ts
import type { HttpAdapter } from '@utilcraft/client';

const adapter: HttpAdapter = {
  name: 'custom',
  async execute(request) {
    // Return a normalized AdapterHttpResponse via fetchHttpAdapter or your own implementation.
    throw new Error('not implemented');
  },
};

createApi({ baseURL: 'https://api.example.com', adapter });
```

When `adapter` is set, automatic transport selection is skipped.

## Runtime support

- **Node.js 22+**: Fetch default; XHR and progress are unavailable.
- **Browsers**: Fetch default; XHR when progress is requested or `transport: 'xhr'`.
- **Edge**: Fetch when available; same progress limitations as Node without XHR.

Importing the package does not require `window`, `document`, or `XMLHttpRequest`.
XHR is loaded only when the XHR adapter runs.

## Current limitations (future phases)

Not implemented yet:

- Retry policies
- Response caching
- Fetch download progress (XHR only in this phase)
- HTTP mocking integration
