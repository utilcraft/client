# @utilcraft/client

**UtilCraft Client** — a lightweight, TypeScript-first, multi-protocol communication toolkit for frontend and backend applications.

Build HTTP integrations with a consistent API across browsers, Node.js, and supported edge runtimes.

**One client API. Multiple transports. Type-safe communication.**

## Features

- **HTTP Client** — typed HTTP requests with all common methods.
- **Multiple Transports** — Fetch by default, XHR when browser progress reporting is required.
- **Interceptors** — asynchronous request, response, and error interceptors.
- **Upload and Download Progress** — real progress events through XHR.
- **Custom Adapters** — provide your own HTTP transport.
- **HTTP Mocking** — mock requests, responses, errors, and delays.
- **Cancellation and Timeouts** — AbortSignal support and request timeout handling.
- **Response Handling** — JSON, text, Blob, ArrayBuffer, and native response support where available.
- **Runtime Awareness** — browser, Node.js, and Fetch-compatible edge environments.
- **TypeScript First** — strongly typed configuration, requests, responses, and errors.
- **Zero Mandatory Runtime Dependencies** — uses platform capabilities instead of requiring an external HTTP library.

## Installation

```bash
npm install @utilcraft/client
```

## Project Status

The HTTP client implementation is available, including shared core utilities, interceptors, transport adapters, mocking, and production hardening.

GraphQL, gRPC, SOAP, and WebSocket support are planned.

## Features

- **HTTP Client** — typed HTTP requests with all common methods.
- **Multiple Transports** — Fetch by default, XHR when browser progress reporting is required.
- **Interceptors** — asynchronous request, response, and error interceptors.
- **Upload and Download Progress** — real progress events through XHR.
- **Custom Adapters** — provide your own HTTP transport.
- **HTTP Mocking** — mock requests, responses, errors, and delays.
- **Cancellation and Timeouts** — AbortSignal support and request timeout handling.
- **Response Handling** — JSON, text, Blob, ArrayBuffer, and native response support where available.
- **Runtime Awareness** — browser, Node.js, and Fetch-compatible edge environments.
- **TypeScript First** — strongly typed configuration, requests, responses, and errors.
- **Zero Mandatory Runtime Dependencies** — uses platform capabilities instead of requiring an external HTTP library.

## Installation

```bash
npm install @utilcraft/client
```

> **Version notice:** The npm registry currently provides `0.1.0`, which contains the project foundation only. The HTTP functionality documented here belongs to the repository's `0.2.0` development version. Use the repository directly until the consolidated release is published.

## Quick Start

```ts
import { createApi } from '@utilcraft/client';

const api = createApi({
  baseURL: 'https://api.example.com',
  timeout: 5000,
  headers: {
    Accept: 'application/json',
  },
});

interface User {
  id: number;
  name: string;
  email: string;
}

const response = await api.get<User[]>('/users', {
  params: {
    page: 1,
    limit: 20,
  },
});

console.log(response.data);
```

## HTTP Client

Create an HTTP client using `createApi()`.

```ts
import { createApi } from '@utilcraft/client';

const api = createApi({
  baseURL: 'https://api.example.com',
  timeout: 10000,
  headers: {
    Accept: 'application/json',
  },
});
```

### Configuration

| Option      | Description                                    |
| ----------- | ---------------------------------------------- |
| `baseURL`   | Base URL used for requests                     |
| `timeout`   | Request timeout in milliseconds                |
| `headers`   | Default request headers                        |
| `transport` | Transport selection: `auto`, `fetch`, or `xhr` |
| `adapter`   | Custom HTTP adapter                            |
| `mock`      | Mocking configuration                          |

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

### Request Bodies

JSON objects are serialized automatically.

```ts
await api.post('/users', {
  name: 'Alice',
  active: true,
});
```

Supported request body types include:

- JSON objects
- Strings
- FormData
- Blob
- ArrayBuffer
- URLSearchParams

FormData is passed to the transport without manually setting its multipart Content-Type header. The browser generates the appropriate multipart boundary.

### Response Types

The HTTP client supports response types including:

| Response type | Result                                        |
| ------------- | --------------------------------------------- |
| `json`        | Parsed JSON                                   |
| `text`        | Text                                          |
| `blob`        | Blob                                          |
| `arrayBuffer` | ArrayBuffer                                   |
| `response`    | Native response, supported by Fetch transport |

Example:

```ts
const response = await api.get<Blob>('/files/report', {
  responseType: 'blob',
});
```

The response is represented using the typed `HttpResponse<T>` contract.

```ts
interface HttpResponse<T> {
  data: T;
  status: number;
  statusText: string;
  headers: Headers;
  url: string;
}
```

Use the package's exported `HttpResponse<T>` type for the authoritative public contract.

## Request Interceptors

Request interceptors execute before request preparation and transport execution.

Use them for authentication headers, common request configuration, and other request transformations.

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

### Remove an Interceptor

```ts
api.interceptors.request.eject(authInterceptor);
```

### Clear Interceptors

```ts
api.interceptors.request.clear();
```

Interceptors are scoped to individual API client instances and execute sequentially in registration order.

## Response Interceptors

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

## Error Interceptors

Error interceptors provide centralized error handling and transformation.

```ts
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

The HTTP client separates request execution from the public API through transport adapters.

### Fetch Transport

Fetch is the default transport.

It supports:

- Browser Fetch.
- Node.js native Fetch.
- Fetch-compatible edge runtimes.

```ts
const api = createApi({
  baseURL: 'https://api.example.com',
  transport: 'fetch',
});
```

### XHR Transport

XMLHttpRequest is available for browser requests that require upload or download progress.

```ts
const api = createApi({
  baseURL: 'https://api.example.com',
  transport: 'xhr',
});
```

XHR is loaded lazily. Importing the package in Node.js does not require `XMLHttpRequest`.

### Automatic Transport Selection

Use `auto` or omit the transport setting.

| Situation                     | Selected transport |
| ----------------------------- | ------------------ |
| Normal request                | Fetch              |
| Browser upload progress       | XHR                |
| Browser download progress     | XHR                |
| Node.js request               | Fetch              |
| Fetch-compatible edge request | Fetch              |
| Explicit XHR                  | XHR, if available  |

Fetch does not provide the same upload progress capability as XHR. Requesting progress with Fetch explicitly is unsupported and results in a capability error rather than fabricated progress.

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
    });
  },
});
```

Progress events expose:

| Property           | Description                          |
| ------------------ | ------------------------------------ |
| `loaded`           | Bytes transferred                    |
| `total`            | Total bytes, when computable         |
| `percentage`       | Progress percentage, when computable |
| `lengthComputable` | Whether the total size is known      |

Progress callbacks receive normalized events rather than raw browser events.

Callback exceptions do not interrupt transport execution.

**Important:** Do not manually set `Content-Type: multipart/form-data` when sending FormData. The browser must generate the multipart boundary.

## Download Progress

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

Download progress is provided through XHR events. Fetch download progress is not currently implemented.

## Cancellation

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

## Request Timeouts

Configure a default timeout:

```ts
const api = createApi({
  baseURL: 'https://api.example.com',
  timeout: 5000,
});
```

A timeout rejects the request through the existing error handling pipeline.

## Custom HTTP Adapters

Advanced users can provide their own HTTP adapter.

```ts
const api = createApi({
  baseURL: 'https://api.example.com',
  adapter: customAdapter,
});
```

Custom adapters implement the exported `HttpAdapter` contract and return the normalized adapter response expected by the HTTP pipeline.

This allows custom transport implementations without changing the public request API.

See the HTTP documentation for the exact adapter interface and execution contract.

## HTTP Mocking

HTTP mocking is built into the client and is disabled by default.

Enable it through client configuration:

```ts
const api = createApi({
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
api.mock.register({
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
  url: '/users',
  response: async (request) => ({
    status: 200,
    data: {
      requestedUrl: request.url,
    },
  }),
});
```

### Request Matching

Supported matching conditions include:

- HTTP method.
- Exact URL.
- Relative URL.
- RegExp URL.
- Headers.
- Query parameter subsets.
- JSON and string request bodies.
- Custom matching callbacks.

The first registered enabled handler that matches a request wins.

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

```ts
// Remove a specific mock
api.mock.remove(mockId);

// Enable mocking
api.mock.enable();

// Disable mocking
api.mock.disable();

// Remove all mocks
api.mock.clear();

// Reset the mock registry
api.mock.reset();

// Inspect registered mock count
console.log(api.mock.size);
```

### Unmatched Requests

When mocking is enabled, the default unmatched policy is `error`.

```ts
const api = createApi({
  mock: {
    enabled: true,
    onUnmatched: 'error',
  },
});
```

You can explicitly enable passthrough:

```ts
const api = createApi({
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

| Error           | Purpose                      |
| --------------- | ---------------------------- |
| `UcClientError` | Shared base error            |
| `HttpError`     | HTTP response status failure |
| `NetworkError`  | Network or transport failure |
| `TimeoutError`  | Request timeout              |

Example:

```ts
import { HttpError, NetworkError, TimeoutError } from '@utilcraft/client';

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

| Runtime                        | Support                         |
| ------------------------------ | ------------------------------- |
| Node.js >= 22                  | Fetch transport                 |
| Modern browsers                | Fetch and XHR transports        |
| Fetch-compatible edge runtimes | Fetch transport where supported |

Runtime-specific APIs are accessed only when needed.

XHR is not required to import or use the package in Node.js.

Upload and download progress currently require browser XHR.

## Package Exports

The package provides:

- ESM build.
- CommonJS build.
- TypeScript declaration files (`.d.ts` and `.d.cts`).

The main public APIs include:

```ts
import {
  createApi,
  UcClientError,
  CoreErrorCode,
  isUcClientError,
  HttpError,
  NetworkError,
  TimeoutError,
  UTILCRAFT_CLIENT_VERSION,
} from '@utilcraft/client';
```

HTTP-related types include:

- `HttpResponse`
- `HttpRequestConfig`
- `CreateApiConfig`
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

Refer to the exported TypeScript declarations for the complete API.

## Documentation

Additional documentation:

- [HTTP Client Documentation](./docs/http/README.md)
- [Shared Core Architecture](./docs/architecture/shared-core.md)
- [Phase 6 Audit](./docs/architecture/phase6-audit.md)

## Development

Clone the repository and install dependencies:

```bash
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

### Upcoming Features

| Phase | Feature               | Planned capabilities                                                      |
| ----- | --------------------- | ------------------------------------------------------------------------- |
| 7     | GraphQL Client        | Queries, mutations, variables, typed responses, GraphQL errors            |
| 8     | WebSocket Client      | Connections, messaging, lifecycle events, reconnection, heartbeat         |
| 9     | gRPC Client           | Unary calls, streaming, metadata, deadlines, service definitions          |
| 10    | SOAP Client           | XML serialization, SOAP envelopes, headers, faults, WSDL support          |
| 11    | Ecosystem Integration | Framework examples, integrations, testing utilities, developer experience |
| 12    | Stable Release        | API stabilization, compatibility review, documentation, v1.0.0            |

Each protocol will have its own appropriate execution model while reusing shared infrastructure where it makes architectural sense.

## Contributing

Contributions, bug reports, and suggestions are welcome.

Please open an issue before making significant architectural changes.

## License

MIT — see [LICENSE](./LICENSE).
