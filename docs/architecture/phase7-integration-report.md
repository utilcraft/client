# Phase 7.6 — Body Serialization Integration Report

This document summarizes the Phase 7 request-body pipeline after implementation (7.2–7.5) and the 7.6 hardening pass. It complements `phase7-body-serialization-audit.md`.

## Pipeline (verified)

```
HTTP verb helper / request()
  → request interceptors (shallow config clone; `data` by reference)
  → executeRequest:
       merge headers, timeout/abort signal
       if isBodyMethod(method) && data !== undefined:
         serializeBody(data, { bodyFormat })  // once
         optional Content-Type unless user set Content-Type
       HttpAdapterRequest { body: BodyInit, headers, ... }
       mock tryExecute (matches on config.data, not wire bytes)
       adapter.execute (fetch | xhr | custom)
  → parseResponse
  → response interceptors
```

## Serialization rules

| `bodyFormat` / auto | Accepted `data` | Body | Content-Type hint |
|---------------------|-----------------|------|-------------------|
| auto → json | plain object / array | `JSON.stringify` | `application/json` |
| auto → form-data | `FormData` | pass-through | none |
| auto → url-encoded | `URLSearchParams` | pass-through | url-encoded charset |
| auto → raw | string, Blob, binary, streams | pass-through | none |
| `json` | plain object / array | JSON | `application/json` |
| `form-data` | `FormData` or plain object | native or `toFormData()` | none |
| `url-encoded` | `URLSearchParams` or plain object | native or `toURLSearchParams()` | url-encoded charset |
| `text` | string | pass-through | `text/plain;charset=UTF-8` |
| `raw` | native raw types | pass-through | none |

Helpers `toFormData` / `toURLSearchParams`: bracket nesting, circular reference detection, max nesting depth (64), no input mutation.

## Transport

- Fetch: default; no byte progress.
- XHR: auto when progress callbacks set and XHR exists; native upload/download progress only.
- Custom adapters: same `HttpAdapterRequest` as built-ins (pre-serialized `body`).

## Backward compatibility

- Plain-object POST → JSON unchanged.
- Native `FormData` / `URLSearchParams` pass-through unchanged.
- Deprecated `objectToFormData` / `objectToURLSearchParams` retained.
- `GET`/`HEAD`/`OPTIONS` still ignore `data`.
- Arrays default to JSON when passed as `data`.

## Security / reliability (7.6)

- Mock history: no request bodies; sensitive query params redacted in stored URLs.
- No double serialization in client.
- FormData: client does not set multipart `Content-Type`.
- Excessive object nesting rejected in converters.

## Known limitations

- Mock `body` matcher: shallow JSON/string on `request.data`; poor `FormData` ergonomics.
- Interceptor `data` is shallow-shared across handlers.
- `GET` + `data` is silently ignored (no dev warning).
- Fetch upload/download progress not available.
- JSON `stringify` on untrusted circular structures throws (plain objects use converters only for form/urlencoded).

## Test coverage pointers

- Unit: `serialize-body`, `to-form-data`, `to-url-search-params`, `progress-utils`
- Hardening: `body-serialization`, `upload-progress`, `history-security`, `cancellation`
- Integration: `http-client`, `transport-integration`
- Browser: Playwright XHR progress and FormData