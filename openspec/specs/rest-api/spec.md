# rest-api Specification

## Purpose
The JSON API the pages use: typed answers, documented for Swagger, and errors in one standard shape.

## Requirements

### Requirement: Typed, documented answers
Every `/api` endpoint SHALL return a typed record (`GET /api/settings` excepted, since it merges what the app adds) and SHALL have a `@Tag` group and an `@Operation` summary with examples. The OpenAPI docs SHALL list `/api` URLs only.

Checked by: `ApiDocsTest`

#### Scenario: Undocumented endpoint
- **WHEN** a controller adds `GET /api/notes` without `@Operation`
- **THEN** `ApiDocsTest` fails naming it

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
