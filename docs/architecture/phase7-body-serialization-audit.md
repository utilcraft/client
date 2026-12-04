# Phase 7.1 — HTTP Request Body Serialization Audit

Audit scope: `@utilcraft/client` HTTP pipeline as of Phase 6/7 mock and `createHttpClient` work. **No implementation changes** were made as part of this document.

## Executive summary

The library already centralizes request-body preparation in **`serializeBody()`** (`src/http/request/serialize-body.ts`), invoked once in **`HttpClient.executeRequest()`** before adapters run. **Fetch and XHR do not duplicate serialization**; they forward `HttpAdapterRequest.body` (`BodyInit`). JSON, native `FormData`, `URLSearchParams`, strings, and binary types are partially supported today. There is **no explicit encoding mode** on `HttpRequestConfig`, **no object→FormData / object→URLSearchParams conversion**, and **no automatic `text/plain` or `application/x-www-form-urlencoded` Content-Type** for plain objects or strings. Mock matching inspects **pre-serialization `data`**, not wire bytes.

Phase 7.1 should extend the **single serialization layer** and document Content-Type rules rather than pushing encoding into adapters.

---

## Current architecture

### Request flow (high level)

```
User call (get/post/put/patch/delete/request)
  → request interceptors (clone shallow config; may change data/headers)
  → executeRequest:
       resolve URL + query (params)
       merge headers (client defaults + per-request)
       create timeout/abort signal
       if isBodyMethod(method) && data !== undefined:
         serializeBody(data) → body + optional contentType
         set Content-Type if serialized.contentType && header not set
       build HttpAdapterRequest { url, method, headers, body, signal, ... }
       mock tryExecute (HttpMockRequest uses config.data, not body)
       adapter.execute (fetch | xhr | custom)
       parseResponse + validateStatus
  → response interceptors
```

Key files:

| Layer                | Path                                                                      |
| -------------------- | ------------------------------------------------------------------------- |
| Client orchestration | `src/http/client/http-client.ts`                                          |
| Body serialization   | `src/http/request/serialize-body.ts`                                      |
| URL / headers        | `src/http/request/request-builder.ts`                                     |
| Config types         | `src/http/request/request-types.ts`                                       |
| Interceptor cloning  | `src/http/request/clone-request-config.ts`                                |
| Fetch adapter        | `src/http/transport/fetch-adapter.ts`                                     |
| XHR adapter          | `src/http/transport/xhr-adapter.ts`                                       |
| Adapter contract     | `src/http/transport/adapter-types.ts`                                     |
| Mock body match      | `src/http/mock/match-request.ts` (`body` on definition vs `request.data`) |

### `createHttpClient()` and config

- **`CreateHttpClientConfig`**: `baseURL`, `timeout`, `headers`, transport, `adapter`, `mock`, etc. No body-encoding defaults.
- **`HttpRequestConfig`**: `data?: unknown` is the sole request payload field. No `bodyEncoding`, `form`, or `contentType` helper beyond manual `headers`.

Verb helpers pass `data` only on `post` / `put` / `patch`. `get`, `head`, and `options` use `RequestOptions` that omit `data` at the type level. `delete` has no `data` parameter but `request({ method: 'DELETE', data })` is possible.

---

## Audit findings (10 questions)

### 1. How JSON bodies are serialized

- **Trigger**: `data` is a plain object (`Object.prototype` or `null` prototype).
- **Implementation**: `JSON.stringify(data)`; `SerializedBody.contentType = 'application/json'`.
- **Header**: `HttpClient` sets `Content-Type: application/json` only if neither `Content-Type` nor `content-type` is already on merged headers.
- **Not JSON**: `null`/`undefined` → no body; arrays and class instances are **not** plain objects—they fall through to `body: data as BodyInit` (often invalid for Fetch).

### 2. FormData support

- **Supported**: If `typeof FormData !== 'undefined'` and `data instanceof FormData`, body is passed through unchanged.
- **Content-Type**: Client does **not** set `Content-Type` (correct for multipart boundary).
- **Documentation**: README and `docs/http/README.md` warn against manual `multipart/form-data`.
- **Node**: Depends on global `FormData` (Node 18+ / undici). No polyfill in package.
- **Gap**: No helper to build `FormData` from a plain object or file list.

### 3. URLSearchParams support

- **Supported**: `instanceof URLSearchParams` → pass-through, no client `Content-Type`.
- **Fetch**: Typically sends `application/x-www-form-urlencoded` when body is `URLSearchParams` (runtime behavior).
- **XHR**: Headers from client are applied via `setRequestHeader`; if user does not set `Content-Type`, behavior depends on browser (may omit or infer).
- **Gap**: Plain objects are **not** converted to urlencoded strings; users must construct `URLSearchParams` themselves.

### 4. How Content-Type is determined

| `data` shape                   | Body               | Client sets Content-Type                         |
| ------------------------------ | ------------------ | ------------------------------------------------ |
| `undefined` / `null`           | none               | —                                                |
| Plain object                   | JSON string        | `application/json` if absent                     |
| `string`                       | as-is              | **No** (caller should set `text/plain` or other) |
| `FormData`                     | as-is              | **No** (runtime sets multipart)                  |
| `URLSearchParams`              | as-is              | **No** (often set by Fetch)                      |
| `Blob` / `ArrayBuffer` / views | as-is              | **No** (caller may set)                          |
| Other                          | cast to `BodyInit` | **No**                                           |

Only JSON plain objects get automatic Content-Type. Overrides: any user `Content-Type` on merged headers wins.

### 5. Adapters vs serialization

- **Serialization happens only in `HttpClient`** before `adapter.execute`.
- **`HttpAdapterRequest.body`** is already `BodyInit | undefined`.
- Fetch: `fetch(url, { body: request.body ?? undefined, ... })`.
- XHR: `xhr.send(request.body ?? null)`.
- **Custom adapters** receive the same prepared request as built-ins (verified in `transport-integration.test.ts`).

### 6. Fetch vs XHR consistency

- **Same upstream body and headers** for a given request config.
- **Differences** are response-side (XHR progress, `responseType: 'response'` Fetch-only) and runtime networking—not body encoding.
- **Risk**: For `URLSearchParams` and `string` bodies, observable Content-Type on the wire may differ if user does not set headers explicitly (Fetch vs XHR semantics).

### 7. Custom adapters

- Same `HttpAdapterRequest` after client prep. Custom adapters should treat `body` as final wire payload.
- They must still honor `signal`, and should not re-serialize JSON unless intentionally wrapping the client.

### 8. GET, HEAD, OPTIONS, and body-restricted methods

- **`isBodyMethod`**: `GET`, `HEAD`, `OPTIONS` → **no serialization**; `data` is ignored even if present on `request({ method: 'GET', data: ... })`.
- **`DELETE`**: Treated as body-capable (serialized if `data` set)—matches Fetch/XHR capability.
- Query string uses **`params`**, separate from body.

### 9. Interceptors and request data

- Request interceptors run **before** serialization.
- Handlers receive **`cloneHttpRequestConfig`**: shallow copy; `params` object cloned; `headers` cloned (`Headers`, array, or record). **`data` is not deep-cloned** (same reference as caller).
- Interceptors may replace `data` with another type (object, `FormData`, string, etc.); the client then runs `serializeBody` on the result.
- Interceptors may set `Content-Type` to control or suppress auto JSON typing.

### 10. Mocking and request bodies

- **`HttpMockRequest.data`** is set from **`config.data`** before serialization (`http-client.ts`), not from `BodyInit`.
- Mock definition **`body`** field: shallow JSON equality or string equality against `request.data` (`match-request.ts`).
- **Implications**:
  - Mocks match logical payload, not encoded bytes.
  - Matching `FormData` / `URLSearchParams` by reference or deep content is **not** supported in `bodyMatches`.
  - Interceptor mutations to `data` are visible to mocks.
  - History does **not** store bodies (Phase 6).

---

## Existing supported body types (today)

| Format      | How to send today                    | Content-Type (typical)       |
| ----------- | ------------------------------------ | ---------------------------- |
| JSON        | Plain object in `data`               | Auto `application/json`      |
| FormData    | `data: FormData`                     | Runtime multipart            |
| URL-encoded | `data: new URLSearchParams(...)`     | Often runtime-dependent      |
| Text        | `data: string` + manual header       | User `text/plain`            |
| Raw binary  | `Blob`, `ArrayBuffer`, typed arrays  | User-defined or omitted      |
| “Raw” other | Non-plain objects cast to `BodyInit` | Undefined / user error prone |

**Tests**: `tests/http/request/serialize-body.test.ts` (JSON, string, URLSearchParams, null); integration/browser FormData + progress; no dedicated urlencoded or text/plain matrix.

---

## Existing limitations

1. No explicit **`bodyFormat` / `encoding`** API—behavior is inferred only from `typeof` / `instanceof`.
2. No **object → FormData** or **object → URLSearchParams** helpers (nested objects, files, arrays).
3. **Strings** never get `text/plain`; easy to send wrong Content-Type.
4. **Arrays** as `data` are not JSON-serialized (unlike many HTTP clients).
5. **Date**, **Map**, class instances**: not plain objects; unpredictable `BodyInit` cast.
6. **Mock `body` matcher** limited to JSON-plain and string; poor ergonomics for FormData/urlencoded.
7. **Interceptor shallow `data`**: shared mutable objects can leak between handlers.
8. **GET + data**: silently ignored—no warning.
9. **Documentation** does not enumerate encoding matrix or Node FormData nuances in one place.
10. **`toAdapterHttpResponse`** and other adapter helpers are internal—not part of public body story.

---

## Proposed architecture (Phase 7+)

### Principles

- **Single serialization module** (extend `serialize-body.ts` or rename to `prepare-request-body.ts`).
- **Adapters remain dumb transports**—only `BodyInit` + headers.
- **No new mandatory dependencies**—use platform `FormData`, `URLSearchParams`, `Blob`, `TextEncoder`.
- **Explicit beats magic** for urlencoded/text when plain objects could mean JSON.

### Proposed pipeline

```
resolveEncoding(config) → SerializeInput
serializeRequestBody(input) → { body, contentType?, meta? }
applyContentType(headers, contentType, rules)
HttpAdapterRequest
```

Encoding resolution order (suggested):

1. Explicit request option (e.g. `bodyFormat: 'json' | 'form' | 'urlencoded' | 'text' | 'raw'`).
2. If `data` is already `FormData` / `URLSearchParams` / `Blob` / etc. → native pass-through (current behavior).
3. Default plain object → JSON (preserve backward compatibility).

### Content-Type rules (proposed)

| Format                                      | Set when absent                                    | Never override user header |
| ------------------------------------------- | -------------------------------------------------- | -------------------------- |
| JSON                                        | `application/json`                                 | yes                        |
| urlencoded (from object or URLSearchParams) | `application/x-www-form-urlencoded; charset=UTF-8` | yes                        |
| text                                        | `text/plain; charset=UTF-8`                        | yes                        |
| FormData                                    | _(omit)_                                           | yes                        |
| raw Blob                                    | optional from `Blob.type`                          | yes                        |

### Object conversions (proposed helpers, internal or public)

- **`toFormData(record, options?)`**: scalar values, arrays → repeated keys, `Blob`/`File` parts, optional dot-notation for nesting policy (document flat-only vs depth).
- **`toURLSearchParams(record)`**: align query `appendQueryParams` semantics (arrays, omit null/undefined).

Keep **native instances** as pass-through without re-encoding.

---

## Proposed public API (sketch)

**Option A — encoding field on config** (recommended for clarity):

```ts
type HttpBodyFormat = 'json' | 'form' | 'urlencoded' | 'text' | 'raw' | 'auto';

interface HttpRequestConfig {
  data?: unknown;
  /** Request body encoding. Default: `auto` (infer from data type; plain object → json). */
  bodyFormat?: HttpBodyFormat;
}
```

**Option B — convenience shorthands** (optional, can combine with A):

```ts
// api.post(url, { a: 1 }, { bodyFormat: 'urlencoded' })
// api.post(url, object, { bodyFormat: 'form' }) // builds FormData
```

**Option C — exported serializers** (for tests/mocks/custom adapters):

```ts
export function serializeRequestBody(
  data: unknown,
  options?: { format?: HttpBodyFormat; headers?: Headers },
): SerializedBody;
```

Do **not** add a separate `formData` field unless product requires it; `data` + `bodyFormat: 'form'` keeps one payload field.

---

## Required changes by file (implementation phase)

| File                                          | Change                                                                                                    |
| --------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| `src/http/request/serialize-body.ts`          | Extend with format routing, object→FormData/urlencoded, text Content-Type, stricter unknown-type handling |
| `src/http/request/request-types.ts`           | Add `bodyFormat` (or equivalent) to `HttpRequestConfig`                                                   |
| `src/http/client/http-client.ts`              | Pass format into serializer; optional dev warning for GET+data                                            |
| `src/http/request/clone-request-config.ts`    | Document or clone `bodyFormat`; still shallow `data`                                                      |
| `src/http/mock/match-request.ts`              | Optional: match serialized urlencoded string or FormData entries (design choice)                          |
| `src/http/mock/mock-types.ts`                 | Document mock `body` vs wire encoding                                                                     |
| `src/http/index.ts`, `src/index.ts`           | Export new types/helpers if public                                                                        |
| `tests/http/request/serialize-body.test.ts`   | Matrix for all formats                                                                                    |
| `tests/http/integration/*`, `tests/browser/*` | FormData, urlencoded, text regression                                                                     |
| `tests/http/mock/http-mock.test.ts`           | Body matching with new formats                                                                            |
| `README.md`, `docs/http/README.md`            | Encoding table, examples, migration                                                                       |
| `CHANGELOG.md`                                | Behavioral notes                                                                                          |

**No changes required** in `fetch-adapter.ts` / `xhr-adapter.ts` if body remains `BodyInit` (verify after serializer adds urlencoded strings).

---

## Backward-compatibility risks

| Change                                                                       | Risk                                                                       |
| ---------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| Default `auto` preserving plain-object JSON                                  | Low if unchanged                                                           |
| Setting default `Content-Type` for urlencoded when passing `URLSearchParams` | Medium—could duplicate runtime Fetch behavior or fix missing XHR type      |
| `text` format forcing charset on strings                                     | Medium—servers sensitive to charset                                        |
| Flat-only object→FormData                                                    | Medium—nested objects today JSON-stringify; form might flatten differently |
| Array `data` behavior (JSON array vs error)                                  | High if clients relied on cast-to-BodyInit                                 |
| New warnings on GET+data                                                     | Low noise risk                                                             |
| Mock matching encoded body                                                   | Breaking if tests assumed only pre-serialization objects                   |

Recommend **semver minor** for additive `bodyFormat`; **major** only if array/plain-object inference changes.

---

## Testing strategy

1. **Unit**: `serializeRequestBody` / `serializeBody` matrix per format, Content-Type presence/absence, header override, `null`/`undefined`, arrays, empty object.
2. **Unit**: `toFormData` / `toURLSearchParams` edge cases (arrays, dates, Blob fields).
3. **Integration**: Mock Fetch asserts `body` type and `Content-Type` header for JSON, urlencoded string, FormData, text.
4. **XHR**: Browser or mocked XHR—FormData upload + progress unchanged; urlencoded POST with explicit header.
5. **Interceptor**: Mutate `data` then verify wire body.
6. **Mock**: Register handler with `body` for JSON; `when` for FormData if matcher not extended.
7. **Node smoke**: FormData/urlencoded when globals exist.
8. **Regression**: Existing `serialize-body.test.ts` and transport integration tests stay green.

---

## Open design questions

1. **Should `bodyFormat: 'form'` accept plain objects only, or also accept existing `FormData` as pass-through?** (Likely pass-through always wins.)
2. **Nested objects in urlencoded/form**: flatten with brackets (`a[b]`), JSON-stringify leaves, or reject?
3. **Should `auto` treat `Array` as JSON array** (axios-like) vs error?
4. **Export conversion helpers** from package entry or keep internal?
5. **Mock matching**: keep pre-serialization `data` only, or add optional `bodyEncoded` on `HttpMockRequest` for wire fidelity?
6. **Charset**: always `UTF-8` in Content-Type for text/urlencoded?
7. **DELETE/POST with empty object `{}`**: send `{}` JSON or no body?
8. **Per-client default `bodyFormat`** on `CreateHttpClientConfig`?
9. **File/Blob** in plain object for `bodyFormat: 'form'**—require explicit `File` values vs base64 strings?
10. **Custom adapters**: document that they receive post-serialization bodies only—should adapters ever see raw `data`? (Current: no.)

---

## Files that would need modification (checklist)

**Implementation**

- `src/http/request/serialize-body.ts`
- `src/http/request/request-types.ts`
- `src/http/client/http-client.ts`
- `src/http/request/clone-request-config.ts` (if new config fields)
- `src/http/mock/match-request.ts` (optional)
- `src/http/mock/mock-types.ts` (docs/types only, optional)
- `src/http/index.ts`, `src/index.ts` (exports)

**Tests**

- `tests/http/request/serialize-body.test.ts`
- `tests/http/integration/http-client.test.ts`
- `tests/http/transport/transport-integration.test.ts`
- `tests/browser/http.browser.spec.ts`
- `tests/http/mock/http-mock.test.ts` (if matcher changes)

**Documentation**

- `README.md`
- `docs/http/README.md`
- `CHANGELOG.md`

**Unlikely to change** (verify only)

- `src/http/transport/fetch-adapter.ts`
- `src/http/transport/xhr-adapter.ts`
- `src/http/transport/adapter-types.ts`

---

## Reference: current `serializeBody` decision tree

```
null/undefined     → no body
string             → body, no contentType
FormData/Blob/...  → passthrough, no contentType
plain object       → JSON + application/json
else               → body as BodyInit (unsafe fallback)
```

`isBodyMethod`: false for GET, HEAD, OPTIONS; true for POST, PUT, PATCH, DELETE, etc.
