## MODIFIED Requirements

### Requirement: Typed, documented answers
Every `/api` endpoint SHALL answer an `ApiAnswer<T>` of a typed record (never a `String`, `ResponseEntity<String>` or `Map`) and SHALL have a `@Tag` group and an `@Operation` summary with examples. The OpenAPI docs SHALL list `/api` URLs only and SHALL show the record's shape inside `data`.

Checked by: `ApiDocsTest`

#### Scenario: A hand-built answer
- **WHEN** a controller adds `GET /api/notes` returning `ResponseEntity<String>`
- **THEN** `ApiDocsTest` fails naming it

## ADDED Requirements

### Requirement: One top level
Every successful `/api` answer SHALL be `{"data": {...}, "meta": {...}}` in camelCase: `data` always an object (a list in `data.items`, with `totalItems`, `itemsPerPage`, `pageIndex` and `totalPages` when it pages), `meta` only with what applies (`asOf`, `source`, `usage`, `warnings`) and left out when empty, and no `status` in the body. Errors SHALL stay Problem Details.

Checked by: no test yet

#### Scenario: A page of predictions
- **WHEN** `GET /api/predictions?pageIndex=2&itemsPerPage=50` and 240 are saved
- **THEN** the answer is `{"data": {"items": [...50...], "totalItems": 240, "itemsPerPage": 50, "pageIndex": 2, "totalPages": 5}}` with no `meta`

#### Scenario: Not found
- **WHEN** `GET /api/football/games/soccer_xyz` has nothing
- **THEN** the answer is 404 `application/problem+json` with `status` 404 and `detail` "No matches for soccer_xyz yet."

### Requirement: The kit unwraps
`App.getJson` and `App.sendJson` SHALL resolve to `data` for an answer marked `Api-Answer: 1` (and to the body for one that isn't), and `App.getAnswer` SHALL resolve to `{data, meta}`.

Checked by: no test yet

#### Scenario: Quota
- **WHEN** a page calls `App.getJson('/api/odds/cache/quota')` and the answer is `{"data": {"remaining": 481}}`
- **THEN** it gets `{remaining: 481}`
