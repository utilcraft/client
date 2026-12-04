# HTTP Client

This guide describes the HTTP client in the **0.2.0** codebase. The **0.1.0** registry
package is foundation-only and does not include `createHttpClient`.

The HTTP client is the first protocol implementation in `@utilcraft/client`. It uses
**native Fetch** by default with an optional browser **XHR** transport for upload and
download progress. There are no mandatory HTTP runtime dependencies.

## Installation

```bash
npm install @utilcraft/client
```

## Quick start

```ts
import { createHttpClient } from '@utilcraft/client';

const api = createHttpClient({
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

Use `data` for the payload and optional `bodyFormat` to control encoding:

| `bodyFormat` | Input | Content-Type (when not overridden) |
|--------------|-------|-------------------------------------|
| *(default)* | Plain object or array | `application/json` |
| `json` | Plain object or array | `application/json` |
| `form-data` | `FormData` or plain object (`toFormData`) | omitted (multipart boundary) |
| `url-encoded` | `URLSearchParams` or plain object (`toURLSearchParams`) | `application/x-www-form-urlencoded;charset=UTF-8` |
| `text` | string | `text/plain;charset=UTF-8` |
| `raw` | `Blob`, `FormData`, `URLSearchParams`, streams, binary, string | omitted |

Plain objects are **not** auto-converted to `FormData` when they contain `File`/`Blob`
fields; set `bodyFormat: 'form-data'` explicitly. Serialization runs once in the client
before Fetch, XHR, or custom adapters execute.

**Interceptors** may change `data`, `bodyFormat`, or headers before serialization.
**Mocks** match on pre-serialization `data`; **history** records metadata and sanitized URLs
only (no request bodies). Nesting beyond 64 bracket levels in `toFormData` / `toURLSearchParams`
is rejected.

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

Each `HttpClient` instance has its own `interceptors` registry. Handlers run in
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
const api = createHttpClient({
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
      console.log(`${progress.percentage}% at ${progress.speed} B/s`);
    }
  },
});
```

`bodyFormat: 'url-encoded'` uploads use the same progress pipeline when combined
with `onUploadProgress` (auto mode selects XHR in browsers).

### Download progress (XHR)

```ts
await api.get('/files/report.pdf', {
  responseType: 'blob',
  onDownloadProgress(progress) {
    console.log(progress.loaded, progress.total, progress.estimatedRemaining);
  },
});
```

Progress callbacks receive `HttpProgressEvent`:

| Field | Notes |
| ----- | ----- |
| `loaded` | Bytes so far |
| `total` | Present when `lengthComputable` |
| `percentage` / `percent` | Only when total is known and &gt; 0 |
| `speed` | Bytes per second (average since start) |
| `elapsed` | Seconds since start |
| `estimatedRemaining` | Seconds when total known and `speed` &gt; 0 |
| `lengthComputable` | From native `ProgressEvent` |

XHR reports upload progress from `upload.onprogress` and a final `upload.onload`
event. Percent and ETA are never synthesized from wall-clock guesses.

Fetch does not expose byte-level progress; do not expect `onUploadProgress` with
`transport: 'fetch'`.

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

createHttpClient({ baseURL: 'https://api.example.com', adapter });
```

When `adapter` is set, automatic transport selection is skipped.

## Runtime support

- **Node.js 22+**: Fetch default; XHR and progress are unavailable.
- **Browsers**: Fetch default; XHR when progress is requested or `transport: 'xhr'`.
- **Edge**: Fetch when available; same progress limitations as Node without XHR.

Importing the package does not require `window`, `document`, or `XMLHttpRequest`.
XHR is loaded only when the XHR adapter runs.

## HTTP mocking (opt-in)

Mocking is **disabled by default**. Enable per client:

```ts
const api = createHttpClient({
  baseURL: 'https://api.example.com',
  mock: { enabled: true },
});

api.mock.register({
  method: 'GET',
  url: '/users',
  response: {
    status: 200,
    data: [{ id: 1, name: 'Alice' }],
  },
});

const users = await api.get('/users');
```

### Matching

The registry is scanned on every request. Disabled handlers and a globally disabled mock engine are skipped first. Among remaining matches, precedence is:

1. `exact` pathname
2. `route` (higher segment specificity wins — static segments beat `:params`, `*` is weakest)
3. `regex`
4. URL-less handlers (`custom` tier)
5. Registration order (FIFO) only when tier and specificity tie

`when` filters candidates but does not change tier ranking.

- **method** — one or many HTTP verbs
- **url** — path, `RegExp`, or pattern with `:id` / `*` segments
- **match** — `exact` | `route` | `regex` | `auto` (URL pathname only)
- **when** — optional predicate after standard checks; cannot override URL matching
- **params** — query subset on the resolved URL (separate from route `request.params`)
- **headers**, **body** — as in the main README

**`auto`:** `RegExp` → regex; string with `:param` or `*` → route; otherwise exact/relative pathname rules (see README).

Request interceptors run **before** matching.

### Errors and delays

HTTP status codes flow through normal `validateStatus` and error interceptors.

```ts
api.mock.register({
  method: 'GET',
  url: '/users',
  response: { status: 500, data: { message: 'fail' } },
});

api.mock.register({
  method: 'GET',
  url: '/offline',
  networkError: true,
  response: { data: null },
});
```

`networkError: true` rejects with `NetworkError` (not an HTTP response).

`response.delay` waits asynchronously and respects `AbortSignal` / timeout.

### Unmatched requests

When mocking is enabled and nothing matches:

- **`error`** (default) — `MOCK_NOT_FOUND`
- **`passthrough`** — real transport runs (`mock: { enabled: true, onUnmatched: 'passthrough' }`)

### History

```ts
const entries = api.mock.history();
api.mock.clearHistory();
```

History is instance-scoped, capped (default **50**), oldest removed first. URLs and outcomes are stored; **bodies and headers are not retained**. Sensitive query parameters (`token`, `access_token`, `api_key`, and similar) are **redacted** in stored URLs.

### Lifecycle

`register`, `remove`, `enable` / `disable` (global engine), `isEnabled`, `enableHandler` / `disableHandler` (per handler; `false` if id unknown), `clear`, `reset`, `setEnabled`, and `size`.

Mocked responses still pass through **response interceptors** and share the same parsing pipeline as Fetch/XHR.

## Production verification

| Layer              | Tooling                                                         |
| ------------------ | --------------------------------------------------------------- |
| Unit / integration | Vitest (mocked Fetch/XHR)                                       |
| Hardening          | `npm run test:hardening`                                        |
| Node smoke         | `npm run test:node-smoke` (ESM import; CJS when `dist/` exists) |
| Browser            | `npm run test:browser` (Playwright + local test server)         |

Browser tests cover real Fetch, XHR upload/download progress, and user abort. Edge runtimes are not CI-tested; use Fetch-only transports when XHR is unavailable.

## Current limitations (future phases)

Not implemented yet:

- Retry policies
- Response caching
- Fetch download progress (XHR only in this phase)
