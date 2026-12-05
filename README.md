# @utilcraft/client

<p align="center">
  <strong>UtilCraft Client</strong>
</p>

<p align="center">
  A lightweight, TypeScript-first, multi-protocol communication toolkit for frontend and backend applications.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/License-MIT-blue.svg" alt="MIT License" />
  <img src="https://img.shields.io/badge/TypeScript-First-3178C6.svg?logo=typescript&logoColor=white" alt="TypeScript First" />
  <img src="https://img.shields.io/badge/ESM-Supported-brightgreen.svg" alt="ESM Supported" />
  <img src="https://img.shields.io/badge/CommonJS-Supported-brightgreen.svg" alt="CommonJS Supported" />
  <img src="https://img.shields.io/badge/Runtime-Browser%20%7C%20Node.js%20%7C%20Edge-orange.svg" alt="Runtime Support" />
</p>

**One client API. Multiple protocols. Type-safe communication.**

UtilCraft Client provides a consistent developer experience for building communication layers across different protocols and runtimes.

It currently provides a feature-rich HTTP client with interceptors, runtime-aware transports, custom adapters, and built-in mocking.

Additional protocol clients are planned, including GraphQL, WebSocket, gRPC, and SOAP.

## Features

- **HTTP Client** — Type-safe requests with all common HTTP methods.
- **Request Body Formats** — JSON, `FormData`, URL-encoded, text, and raw via `bodyFormat` and `toFormData` / `toURLSearchParams`.
- **Multiple Transports** — Native Fetch by default, XHR when browser progress reporting is required.
- **Interceptors** — Asynchronous request, response, and error interceptors.
- **Upload and Download Progress** — Normalized progress events through XHR.
- **Custom Adapters** — Plug in your own HTTP transport.
- **HTTP Mocking** — Mock responses, errors, delays, and request conditions.
- **Dynamic Mock Registration** — Register, update, enable, and disable mocks at runtime.
- **URL Pattern Matching** — Exact, route, RegExp, and automatic matching.
- **Cancellation and Timeouts** — Standard AbortSignal support and request timeout handling.
- **Response Handling** — JSON, text, Blob, ArrayBuffer, and native Response support where available.
- **Runtime Awareness** — Browser, Node.js, and compatible edge environments.
- **TypeScript First** — Strongly typed configuration, requests, responses, and errors.
- **Zero Mandatory Runtime Dependencies** — Uses platform capabilities instead of requiring an external HTTP library.

## Installation

```bash
npm install @utilcraft/client
```

## Quick Start

Create an HTTP client and start making requests.

```ts
import { createHttpClient } from '@utilcraft/client';

interface User {
  id: number;
  name: string;
  email: string;
}

const api = createHttpClient({
  baseURL: 'https://api.example.com',
  timeout: 5000,
  headers: {
    Accept: 'application/json',
  },
});

const response = await api.get<User[]>('/users', {
  params: {
    page: 1,
    limit: 20,
  },
});

console.log(response.data);
```

## HTTP Client

The HTTP client is created using `createHttpClient()`.

```ts
import { createHttpClient } from '@utilcraft/client';

const api = createHttpClient({
  baseURL: 'https://api.example.com',
  timeout: 10000,
  headers: {
    Accept: 'application/json',
  },
});
```

### Configuration

| Option | Description |
|---|---|
| `baseURL` | Base URL used for requests |
| `timeout` | Default request timeout in milliseconds |
| `headers` | Default request headers |
| `transport` | Transport selection: `auto`, `fetch`, or `xhr` |
| `adapter` | Custom HTTP adapter |
| `mock` | HTTP mocking configuration |

Request-level configuration can override applicable client defaults.

### HTTP Methods

All common HTTP methods are supported.

```ts
// GET
const users = await api.get<User[]>('/users');

// POST
const created = await api.post<User>('/users', {
  name: 'Alice',
  email: 'alice@example.com',
});

// PUT
await api.put('/users/1', {
  name: 'Alice Updated',
});

// PATCH
await api.patch('/users/1', {
  name: 'Alice',
});

// DELETE
await api.delete('/users/1');

// HEAD
await api.head('/users/1');

// OPTIONS
await api.options('/users');
```

A generic `request()` method is also available.

```ts
const response = await api.request<User>({
  method: 'GET',
  url: '/users/1',
});
```

### Query Parameters

Use `params` to provide query parameters.

```ts
const response = await api.get<User[]>('/users', {
  params: {
    page: 1,
    limit: 20,
    search: 'alice',
  },
});
```

Array query parameters are serialized using repeated query keys.

### Request body serialization

Serialization runs **once** in the HTTP client before Fetch, XHR, or custom adapters run. Adapters receive final `BodyInit` values.

| `bodyFormat` (or auto) | Typical `data` | Wire body | Content-Type when not overridden |
|------------------------|----------------|-----------|----------------------------------|
| auto → `json` | plain object / array | JSON string | `application/json` |
| auto → `form-data` | `FormData` | native | omitted (runtime multipart boundary) |
| auto → `url-encoded` | `URLSearchParams` | native | `application/x-www-form-urlencoded;charset=UTF-8` |
| auto → `raw` | string, `Blob`, binary | native | omitted |
| `json` | object / array | JSON string | `application/json` |
| `form-data` | `FormData` or object | native or `toFormData()` | omitted |
| `url-encoded` | `URLSearchParams` or object | native or `toURLSearchParams()` | url-encoded charset |
| `text` | string | string | `text/plain;charset=UTF-8` |
| `raw` | native raw types | pass-through | omitted |

`GET`, `HEAD`, and `OPTIONS` never send a body, even if `data` is set on `request()`. User `Content-Type` headers always win. Do not set `multipart/form-data` manually for `FormData`.

#### Which pattern should I use?

| Goal | Call |
|------|------|
| List / filter with query string | `api.get(url, { params })` |
| JSON REST API | `api.post(url, { ... })` |
| File upload | native `FormData`, or `bodyFormat: 'form-data'`, or `toFormData()` |
| OAuth / form POST | `bodyFormat: 'url-encoded'`, `toURLSearchParams()`, or native `URLSearchParams` |
| Plain text | `bodyFormat: 'text'` |
| Binary / custom bytes | `bodyFormat: 'raw'` |
| Upload progress (browser) | `onUploadProgress` on POST/PUT/PATCH (auto XHR) |

Request interceptors run **before** serialization and may change `data`, `bodyFormat`, or headers. Mocks match pre-serialization `data`. Mock history records metadata and sanitized URLs only—not request bodies.

### API calling examples

All examples assume `const api = createHttpClient({ baseURL: 'https://api.example.com' })` and return `HttpResponse<T>` with `data`, `status`, `headers`, and `url`.

#### Read operations

```ts
// Single resource
const user = await api.get<User>('/users/1');

// Collection with query parameters (arrays → repeated keys)
const users = await api.get<User[]>('/users', {
  params: { page: 1, limit: 20, tags: ['admin', 'dev'] },
});

// HEAD / OPTIONS
await api.head('/users/1');
await api.options('/users');
```

#### JSON create and update

```ts
// POST — JSON by default
const created = await api.post<User>('/users', {
  name: 'Alice',
  email: 'alice@example.com',
});

// PUT / PATCH
await api.put('/users/1', { name: 'Alice Updated' });
await api.patch('/users/1', { name: 'Alice' });

// JSON array body
await api.post('/users/bulk', [{ name: 'A' }, { name: 'B' }]);

// Explicit json format
await api.post('/users', { name: 'Alice' }, { bodyFormat: 'json' });
```

#### DELETE and generic `request()`

```ts
await api.delete('/users/1');

// DELETE with a body (when the API requires it)
await api.request({
  method: 'DELETE',
  url: '/users/bulk',
  data: { ids: [1, 2, 3] },
});

await api.request<User>({
  method: 'GET',
  url: '/users/1',
  params: { include: 'profile' },
  timeout: 5000,
});
```

#### Headers and authentication

```ts
await api.post('/users', { name: 'Alice' }, {
  headers: {
    Authorization: 'Bearer eyJ...',
    'Content-Type': 'application/vnd.api+json', // overrides auto JSON type
  },
});

await api.get('/users', {
  validateStatus: (status) => status >= 200 && status < 400,
});
```

#### FormData and file uploads

```ts
import { toFormData } from '@utilcraft/client';

// Native FormData (do not set multipart Content-Type yourself)
const form = new FormData();
form.append('file', file);
form.append('title', 'Report');
await api.post<UploadResult>('/upload', form);

// Build FormData from a plain object
await api.post('/upload', toFormData({
  name: 'John',
  profile: { city: 'Mumbai' },
  tags: ['admin', 'developer'],
}));

// Equivalent: client builds FormData
await api.post('/upload', {
  name: 'John',
  profile: { city: 'Mumbai' },
  file: blobOrFile,
}, { bodyFormat: 'form-data' });
```

#### URL-encoded bodies (login, OAuth token, HTML forms)

```ts
import { toURLSearchParams } from '@utilcraft/client';

// From object via bodyFormat
await api.post<TokenResponse>('/auth/token', {
  grant_type: 'password',
  username: 'john',
  password: 'secret',
}, { bodyFormat: 'url-encoded' });

// Pre-built URLSearchParams helper or native instance
await api.post('/auth/token', toURLSearchParams({
  grant_type: 'password',
  username: 'john',
  password: 'secret',
}));

const params = new URLSearchParams();
params.append('grant_type', 'password');
await api.post('/auth/token', params);

await api.post('/search', new URLSearchParams({ q: 'typescript' }));
```

Nested fields use bracket keys; arrays default to repeated keys (`tags=a&tags=b`). `null` / `undefined` are omitted by default.

#### Text and raw bodies

```ts
await api.put('/notes/1', 'Plain text content', { bodyFormat: 'text' });

await api.post('/files', blob, { bodyFormat: 'raw' });
await api.post('/hook', 'raw-bytes', { bodyFormat: 'raw' });
```

### Response types

| `responseType` | Result |
|----------------|--------|
| `json` (default) | Parsed JSON |
| `text` | String |
| `blob` | `Blob` |
| `arrayBuffer` | `ArrayBuffer` |
| `response` | Native `Response` (Fetch transport only) |

```ts
const json = await api.get<User>('/users/1');

const text = await api.get('/health', { responseType: 'text' });

const file = await api.get<Blob>('/files/report.pdf', { responseType: 'blob' });

const buf = await api.get<ArrayBuffer>('/files/bin', { responseType: 'arrayBuffer' });

const native = await api.get('/proxy', { responseType: 'response' });
```

Responses follow the typed `HttpResponse<T>` contract.

```ts
interface HttpResponse<T> {
  data: T;
  status: number;
  statusText: string;
  headers: Headers;
  url: string;
}
```

Use the exported `HttpResponse<T>` type as the authoritative public contract.

## Interceptors

Interceptors allow you to execute logic around HTTP requests and responses.

All interceptors are scoped to individual client instances and execute sequentially in registration order.

### Request Interceptors

Request interceptors execute before request preparation and transport execution.

Use them for authentication, common headers, and request transformations.

```ts
const authInterceptor = api.interceptors.request.use(async (config) => {
  const token = await getAccessToken();

  return {
    ...config,
    headers: {
      ...config.headers,
      Authorization: `Bearer ${token}`,
    },
  };
});
```

Remove an interceptor:

```ts
api.interceptors.request.eject(authInterceptor);
```

Clear all request interceptors:

```ts
api.interceptors.request.clear();
```

### Response Interceptors

Response interceptors allow you to transform or inspect responses.

```ts
api.interceptors.response.use(async (response) => {
  return {
    ...response,
    data: response.data,
  };
});
```

Multiple response interceptors execute sequentially. Each interceptor receives the result of the previous one.

### Error Interceptors

Error interceptors provide centralized error handling and transformation.

```ts
import { HttpError } from '@utilcraft/client';

api.interceptors.error.use(async (error) => {
  if (error instanceof HttpError) {
    console.error('HTTP status:', error.status);
  }

  throw error;
});
```

Error interceptors can:

- Inspect errors.
- Transform errors.
- Perform asynchronous error handling.
- Recover from failures by returning a valid `HttpResponse`.

Returning a valid `HttpResponse` recovers the request and resolves its Promise. Throwing an error passes it to the next error interceptor.

## HTTP Transports

The HTTP client separates request execution from its public API through transport adapters.

### Fetch Transport

Fetch is the default transport.

It supports:

- Browser Fetch.
- Node.js native Fetch.
- Fetch-compatible edge runtimes.

```ts
const api = createHttpClient({
  baseURL: 'https://api.example.com',
  transport: 'fetch',
});
```

### XHR Transport

XMLHttpRequest is available for browser requests that require upload or download progress.

```ts
const api = createHttpClient({
  baseURL: 'https://api.example.com',
  transport: 'xhr',
});
```

XHR is loaded lazily. Importing the package in Node.js does not require `XMLHttpRequest`.

### Automatic Transport Selection

Use `auto` or omit the transport setting.

| Situation | Selected transport |
|---|---|
| Normal request | Fetch |
| Browser upload progress | XHR |
| Browser download progress | XHR |
| Node.js request | Fetch |
| Fetch-compatible edge request | Fetch |
| Explicit XHR | XHR, if available |

Fetch does not provide the same upload progress capability as XHR. Explicitly requesting progress with Fetch is unsupported and results in a capability error rather than fabricated progress.

## File Uploads and Progress

Upload files using FormData and `onUploadProgress`.

```ts
const formData = new FormData();

formData.append('file', file);

const response = await api.post('/files', formData, {
  onUploadProgress(progress) {
    console.log({
      loaded: progress.loaded,
      total: progress.total,
      percentage: progress.percentage,
      speed: progress.speed,
      elapsed: progress.elapsed,
      estimatedRemaining: progress.estimatedRemaining,
    });
  },
});
```

Progress events (`HttpProgressEvent`) expose:

| Property | Description |
|---|---|
| `loaded` | Bytes transferred |
| `total` | Total bytes when `lengthComputable` is true |
| `percentage` / `percent` | Progress percent when total size is known and greater than zero |
| `speed` | Average bytes per second since the transfer started |
| `elapsed` | Elapsed seconds since the transfer started |
| `estimatedRemaining` | Estimated seconds left when total is known and `speed` is positive |
| `lengthComputable` | Whether the runtime reported a total size |

Percent and ETA are never invented when totals are unknown. Speed uses elapsed time and bytes transferred only.

Progress callbacks receive normalized events rather than raw browser events.

Callback exceptions do not interrupt transport execution.

URL-encoded bodies (`bodyFormat: 'url-encoded'`) use the same progress semantics when `onUploadProgress` is set.

**Important:** Do not manually set `Content-Type: multipart/form-data` when sending FormData. The browser must generate the multipart boundary.

### Download Progress

XHR also supports download progress.

```ts
const response = await api.get('/files/report', {
  responseType: 'blob',

  onDownloadProgress(progress) {
    if (progress.percentage !== undefined) {
      console.log(`Download: ${progress.percentage}%`);
    }
  },
});
```

Download progress uses the same `HttpProgressEvent` shape. Fetch does not report upload or download byte progress; requesting progress with `transport: 'fetch'` fails with `TRANSPORT_UNSUPPORTED` instead of synthetic events.

## Cancellation and Timeouts

### Cancellation

Use the standard AbortController API.

```ts
const controller = new AbortController();

const request = api.get('/users', {
  signal: controller.signal,
});

// Cancel the request
controller.abort();

try {
  await request;
} catch (error) {
  console.error(error);
}
```

Cancellation is supported by Fetch, XHR, and delayed mock execution.

User cancellation is distinguished from internal request timeouts.

### Request Timeouts

Configure a default timeout:

```ts
const api = createHttpClient({
  baseURL: 'https://api.example.com',
  timeout: 5000,
});
```

A timeout rejects the request through the existing error handling pipeline.

## Custom HTTP Adapters

Advanced users can provide their own HTTP adapter.

```ts
const api = createHttpClient({
  baseURL: 'https://api.example.com',
  adapter: customAdapter,
});
```

Custom adapters implement the exported `HttpAdapter` contract and return the normalized adapter response expected by the HTTP pipeline.

This allows custom transport implementations without changing the public request API.

See the [HTTP documentation](./docs/http/README.md) for the adapter interface and execution contract.

## HTTP Mocking

HTTP mocking is built into the client and is disabled by default.

Each HTTP client instance maintains its own in-memory mock registry. Mock definitions can be registered, enabled, disabled, and removed at runtime.

### Configure Mocking

```ts
const api = createHttpClient({
  baseURL: 'https://api.example.com',

  mock: {
    enabled: true,
    onUnmatched: 'error',
    maxHistory: 50,
  },
});
```

### Register a Mock

```ts
const mockId = api.mock.register({
  method: 'GET',
  url: '/users',

  response: {
    status: 200,
    data: [
      { id: 1, name: 'Alice' },
      { id: 2, name: 'Bob' },
    ],
  },
});
```

### Dynamic Mock Responses

Mock responses can be generated dynamically using the matched request.

```ts
api.mock.register({
  method: 'GET',
  url: '/users/:id',
  match: 'route',

  response: (request) => ({
    status: 200,
    data: {
      id: request.params.id,
      requestedUrl: request.url,
    },
  }),
});
```

### Request Matching

Each client maintains an independent mock registry.

Handlers can be registered at any time. Matching runs on every request against the current registry contents, so the client does not need to be recreated when mocks change.

Supported matching conditions include:

- HTTP method.
- URL pathname.
- Request headers.
- Query parameter subsets.
- JSON and string request bodies.
- Optional custom `when` predicates.

#### URL Matching Modes

The `match` property controls URL matching.

| Mode | Description |
|---|---|
| `exact` | Matches the exact pathname |
| `route` | Supports dynamic path parameters and wildcards |
| `regex` | Uses a regular expression to match the pathname |
| `auto` | Infers the matching strategy from the URL |

**Exact matching**

```ts
api.mock.register({
  method: 'GET',
  url: '/user/search',
  match: 'exact',
  response: {
    data: { users: [] },
  },
});
```

**Dynamic route matching**

```ts
api.mock.register({
  method: 'GET',
  url: '/users/:id',
  match: 'route',

  response: (request) => ({
    data: {
      id: request.params.id,
    },
  }),
});
```

**Regular expression matching**

```ts
api.mock.register({
  method: 'GET',
  url: /^\/user\/\d+$/,
  match: 'regex',

  response: {
    data: { id: '123' },
  },
});
```

#### Custom Conditions with `when`

Use `when` to define additional conditions beyond the standard URL, method, header, query, and body matching.

```ts
api.mock.register({
  method: 'GET',
  url: '/users/:id',
  match: 'route',

  when: (request) =>
    request.headers.get('x-tenant') === 'acme',

  response: (request) => ({
    data: {
      id: request.params.id,
      tenant: request.headers.get('x-tenant'),
    },
  }),
});
```

The distinction is important:

- `match` determines how the URL is matched.
- `when` evaluates additional custom conditions.

A `when` predicate never bypasses URL or method matching.

If `when` returns `false`, the handler is skipped and the next eligible handler may be considered. Errors thrown from `when` propagate to the caller.

#### Matching Precedence

When multiple handlers match, the client selects the best candidate using deterministic precedence.

1. **Exact** pathname matches.
2. **Route** matches, ordered by route specificity.
3. **Regex** matches.
4. **URL-less** handlers, which have the lowest precedence.
5. **FIFO registration order** as the tie-breaker when precedence and specificity are equal.

Route specificity favors:

- More static path segments.
- More specific route structures.
- Named parameters over wildcards.
- Fewer wildcard segments.

For example, `/user/search` takes precedence over `/user/:id`, regardless of registration order.

The `when` predicate does not affect precedence. It only determines whether a candidate is eligible.

#### Automatic Matching

`auto` is the default matching mode when `match` is omitted.

| URL shape | Behavior |
|---|---|
| RegExp | Regex matching |
| String containing `:param` or `*` | Route matching |
| Other strings | Exact pathname matching with supported legacy relative URL rules |

Query expectations use the mock definition's `params` field and are matched separately from the URL pathname.

For critical mock definitions, prefer explicitly specifying `exact`, `route`, or `regex`.

### Simulate HTTP Errors

```ts
api.mock.register({
  method: 'GET',
  url: '/users',

  response: {
    status: 500,
    data: {
      message: 'Internal server error',
    },
  },
});
```

HTTP errors pass through the normal status validation and error interceptor pipeline.

Network failures can also be simulated:

```ts
api.mock.register({
  method: 'GET',
  url: '/users',
  networkError: true,
});
```

### Simulate Delays

```ts
api.mock.register({
  method: 'GET',
  url: '/users',

  response: {
    delay: 1000,
    data: [],
  },
});
```

Mock delays support request cancellation and timeout handling.

### Mock Lifecycle

Mocks are stored in memory and belong to the client instance that registered them.

**Global mock engine controls**

```ts
// Enable the mock engine
api.mock.enable();

// Disable the mock engine without removing registrations
api.mock.disable();

// Check global state
const enabled = api.mock.isEnabled();
```

**Individual handler controls**

```ts
// Enable one registered handler
api.mock.enableHandler(mockId);

// Disable one registered handler
api.mock.disableHandler(mockId);
```

Enabling or disabling an individual handler does not change the global mock engine state.

Unknown handler IDs return `false`.

**Registry management**

```ts
// Remove a specific mock
api.mock.remove(mockId);

// Remove all registered mocks
api.mock.clear();

// Reset the mock registry
api.mock.reset();

// Inspect registered mock count
console.log(api.mock.size);
```

Disabling the global mock engine does not clear registered mocks. They remain available when mocking is enabled again.

### Unmatched Requests

When mocking is enabled, the default unmatched policy is `error`.

```ts
const api = createHttpClient({
  mock: {
    enabled: true,
    onUnmatched: 'error',
  },
});
```

You can explicitly enable passthrough:

```ts
const api = createHttpClient({
  mock: {
    enabled: true,
    onUnmatched: 'passthrough',
  },
});
```

With passthrough enabled, unmatched requests use the configured real transport.

A matching mock always bypasses the real transport.

### Mock History

Inspect recorded mock activity:

```ts
const history = api.mock.history();

console.log(history);

// Clear history
api.mock.clearHistory();
```

History is instance-scoped and bounded by the configured `maxHistory` value. Request bodies are not stored.

## Error Handling

The package provides typed errors for different failure categories.

| Error | Purpose |
|---|---|
| `UcClientError` | Shared base error |
| `HttpError` | HTTP response status failure |
| `NetworkError` | Network or transport failure |
| `TimeoutError` | Request timeout |

Example:

```ts
import {
  HttpError,
  NetworkError,
  TimeoutError,
} from '@utilcraft/client';

try {
  const response = await api.get('/users');

  console.log(response.data);
} catch (error) {
  if (error instanceof HttpError) {
    console.error('HTTP error:', error.status);
  } else if (error instanceof NetworkError) {
    console.error('Network failure');
  } else if (error instanceof TimeoutError) {
    console.error('Request timed out');
  } else {
    console.error('Unexpected error:', error);
  }
}
```

The package also exports:

- `UcClientError`
- `CoreErrorCode`
- `isUcClientError`
- HTTP-specific error codes and types

## Runtime Compatibility

| Runtime | Support |
|---|---|
| Node.js 22 and newer | Fetch transport |
| Modern browsers | Fetch and XHR transports |
| Fetch-compatible edge runtimes | Fetch transport where supported |

Runtime-specific APIs are accessed only when needed.

XHR is not required to import or use the package in Node.js.

Upload and download progress currently require browser XHR.

## TypeScript Support

UtilCraft Client is built with TypeScript and provides type declarations for its public API.

The package includes:

- Type-safe client configuration.
- Generic request and response types.
- Typed interceptors.
- Typed transport adapters.
- Typed HTTP errors.
- Typed mock definitions and request conditions.

The package provides both ESM and CommonJS builds, along with TypeScript declaration files.

### Main Exports

```ts
import {
  createHttpClient,
  toFormData,
  toURLSearchParams,
  UcClientError,
  CoreErrorCode,
  isUcClientError,
  HttpError,
  NetworkError,
  TimeoutError,
} from '@utilcraft/client';
```

Request body helpers and encoding:

- `HttpBodyFormat` — `'json' | 'form-data' | 'url-encoded' | 'text' | 'raw'`
- `toFormData`, `ToFormDataOptions`
- `toURLSearchParams`, `ToURLSearchParamsOptions`
- Deprecated aliases: `objectToFormData`, `objectToURLSearchParams`

### HTTP Types

Important HTTP-related types include:

- `HttpResponse`
- `HttpRequestConfig`
- `CreateHttpClientConfig`
- `NormalizedHttpClientConfig`
- `HttpAdapter`
- `HttpAdapterRequest`
- `AdapterHttpResponse`
- `HttpProgressEvent`
- `HttpInterceptors`
- `HttpRequestInterceptor`
- `HttpResponseInterceptor`
- `HttpErrorInterceptor`
- `HttpMockDefinition`
- `HttpMockResponse`
- `HttpMockRequest`
- `HttpMockOptions`
- `HttpMockWhenPredicate`

Refer to the exported TypeScript declarations for the complete public API.

## Documentation

Additional documentation:

- [HTTP Client Documentation](./docs/http/README.md)
- [Shared Core Architecture](./docs/architecture/shared-core.md)

## Development

Clone the repository and install dependencies:

```bash
git clone <repository-url>
cd utilcraft-client
npm install
```

### Build

```bash
npm run build
```

### Tests

```bash
npm test
```

### Hardening Tests

```bash
npm run test:hardening
```

### Node.js Smoke Tests

```bash
npm run test:node-smoke
```

### Browser Tests

```bash
npm run test:browser
```

Browser tests use Playwright.

### Code Quality

```bash
npm run lint
npm run typecheck
```

## Roadmap

UtilCraft Client is being developed as a multi-protocol communication toolkit.

### Completed

- [x] Project Foundation
- [x] Shared Core
- [x] HTTP Client
- [x] HTTP Interceptors
- [x] HTTP Adapters and Runtime-Aware Transports
- [x] HTTP Mocking
- [x] HTTP Production Hardening
- [x] HTTP Request Body Serialization (`bodyFormat`, `toFormData`, `toURLSearchParams`, progress metrics)

### Upcoming Protocols

| Protocol | Planned capabilities |
|---|---|
| GraphQL | Queries, mutations, variables, typed responses, GraphQL errors |
| WebSocket | Connections, messaging, lifecycle events, reconnection, heartbeat |
| gRPC | Unary calls, streaming, metadata, deadlines, service definitions |
| SOAP | XML serialization, SOAP envelopes, headers, faults, WSDL support |

### Future Work

- Framework examples and integrations.
- Testing utilities.
- Improved developer experience.
- API stabilization and compatibility review.
- Stable release.

Each protocol will have its own appropriate execution model while reusing shared infrastructure where it makes architectural sense.

## Contributing

Contributions, bug reports, and suggestions are welcome.

Please open an issue before making significant architectural changes.

## License

MIT — see [LICENSE](./LICENSE).