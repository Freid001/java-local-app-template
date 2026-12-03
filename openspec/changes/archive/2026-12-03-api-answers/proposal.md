## Why

The API's answers have no common shape: some are typed records, many are JSON put together by hand (`Json.write` on
maps), sent as text. The person wants one professional, predictable top level for every answer, a documented shape
inside it, and changes to that shape caught. Quartermaster also has its own JSON writer and parser (`Json`) although
Spring Boot ships Jackson, which goes against D20.

## What Changes

- **One top level for every successful `/api` answer**, in camelCase, Google JSON Style Guide-like:
  ```json
  { "data": { ... },
    "meta": { "asOf": "2026-12-03T09:00:00Z", "source": "The Odds API",
              "usage": { "spent": 2, "left": 478, "resetsAt": "2027-01-01T00:00:00Z" },
              "warnings": ["Stopped: no credits left this month"] } }
  ```
  - `data` is always an object. A list goes in `data.items`; a list that pages also has `totalItems`, `itemsPerPage`,
    `pageIndex` and `totalPages` beside it (Google's names); requests page with `?pageIndex=&itemsPerPage=`.
  - `meta` holds only what the pages use, and is left out when empty: `asOf` (when the data was fetched), `source`
    (the vendor's name), `usage` (calls spent and left), `warnings` (a partial success).
  - No `status` in the body: the HTTP status says it.
- **Errors stay Problem Details** (RFC 9457, `application/problem+json`: `type`, `title`, `status`, `detail`,
  `instance`), as today.
- **`ApiAnswer<T>(T data, Meta meta)`** and **`Page<T>`** records in Quartermaster, with `ApiAnswer.of(...)`,
  `ApiAnswer.page(...)` and `Meta` builders. Controllers return `ApiAnswer<SomeRecord>`, so the OpenAPI docs show the
  real shape inside `data`.
- **Jackson instead of `Json`:** Spring writes the records; anything parsed by hand uses Spring's `JsonMapper`.
  `Json` is deprecated in 0.3.0 and removed in 0.4.0, once the apps have moved.
- **The kit unwraps:** `App.getJson` / `sendJson` resolve to `data` for an `ApiAnswer` (marked by an `Api-Answer: 1`
  response header, so unwrapped answers keep working during the move), and `App.getAnswer` gives `{data, meta}`.
- **A guard:** `ApiDocsTest` fails on an `/api` endpoint returning `String`, `ResponseEntity<String>` or a `Map`.
- Quartermaster's own endpoints (`/api/settings/...`) move to `ApiAnswer`.
- **Decision D21** records the format and why (no envelope `status`, Problem Details kept, camelCase, no versioning
  until there are outside callers; Spring Framework 7's built-in versioning then).

Out of scope: API versioning; the apps' own endpoints (each app's change); outside callers.

## Capabilities

- **rest-api**: modified: the top level, paging, no hand-built answers, Jackson.
- **ui-kit**: modified: the fetch helpers unwrap `data` and expose `meta`.

## Impact

`json/` (deprecated), a new `api/` package (`ApiAnswer`, `Meta`, `Page`), the settings controllers, `app.js` and its
tests, `ApiDocsTest`, `docs/` (a page on the API format), README. Apps update when they take 0.3.0; old unwrapped
answers keep working until they do.
