# rest-api Specification

## Purpose
The JSON API the pages use: one format for every answer, typed and documented for Swagger, and errors in one standard shape.

## Requirements

### Requirement: Typed, documented answers
Every `/api` endpoint SHALL answer an `ApiAnswer<T>` of a typed record (never a `String`, `ResponseEntity<String>` or `Map`; `GET /api/settings`'s `data` is a map, since apps add their parts) and SHALL have a `@Tag` group and an `@Operation` summary with examples. The OpenAPI docs SHALL list `/api` URLs only and SHALL show the record's shape inside `data`.

Checked by: `ApiDocsTest`, `PagesTest`

#### Scenario: A hand-built answer
- **WHEN** a controller adds `GET /api/notes` returning `ResponseEntity<String>`
- **THEN** `ApiDocsTest` fails naming it

### Requirement: One top level
Every successful `/api` answer SHALL be `{"data": {...}, "meta": {...}}` in camelCase: `data` always an object (a list in `data.items`, with `totalItems`, `itemsPerPage`, `pageIndex` and `totalPages` when it pages), `meta` only with what applies (`asOf`, `source`, `usage`, `warnings`) and left out when empty, and no `status` in the body. Errors SHALL stay Problem Details. Every answer SHALL carry the `Api-Answer: 1` header.

Checked by: `ApiAnswerTest`, `PagesTest`

#### Scenario: A page of 240
- **WHEN** page 2 of 240 items is answered 50 at a time
- **THEN** the answer is `{"data": {"items": [...50...], "totalItems": 240, "itemsPerPage": 50, "pageIndex": 2, "totalPages": 5}}` with no `meta`

#### Scenario: Where it came from
- **WHEN** an answer's data was fetched from an API at 09:00 and spent 2 calls with 478 left
- **THEN** `meta` is `{"asOf": "2026-12-03T09:00:00Z", "source": "...", "usage": {"spent": 2, "left": 478}}`

### Requirement: The kit unwraps
`App.getJson` and `App.sendJson` SHALL resolve to `data` for an answer marked `Api-Answer: 1` (and to the body for one that isn't), and `App.getAnswer` SHALL resolve to `{data, meta}`.

Checked by: `app.test.js`

#### Scenario: Remaining credits
- **WHEN** a page calls `App.getJson('/api/quota')` and the answer is `{"data": {"remaining": 481}}`
- **THEN** it gets `{remaining: 481}`

### Requirement: ProblemDetail errors
Errors SHALL be ProblemDetail (`application/problem+json`): `IllegalArgumentException` 400, `IllegalStateException` 503, `ErrorResponseException` its own status. Messages SHALL NOT contain keys, SQL or stack traces.

Checked by: `JsonTest`, `ApiErrorsTest` (the message only, no stack trace); the betting app's `GoalApiClientTest` (no key in errors)

#### Scenario: Bad id
- **WHEN** `GET /api/notes/../x` throws IllegalArgumentException("Invalid id: ../x")
- **THEN** the answer is 400 with `detail` "Invalid id: ../x"

### Requirement: Pages show the reason
The page script SHALL show an error's `detail` to the user.

Checked by: `app.test.js`

#### Scenario: Refused
- **WHEN** `App.sendJson` gets a 503 with detail "GOAL API is down"
- **THEN** the promise rejects with that message, shown in a toast
