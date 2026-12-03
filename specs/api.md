# REST API and errors

[← Specs](README.md) · How: [api.md](../docs/api.md) · Why: D8, D11

**For:** the pages get their data from a documented JSON API that fails clearly.

## Requirements

| Id | Requirement | Checked by |
|---|---|---|
| API-1 | Every `/api` endpoint returns a typed record (never a `Map`), except `GET /api/settings`, which merges what the app adds. | ApiDocsTest (documented); the record rule by review |
| API-2 | Every `/api` endpoint has a `@Tag` group and an `@Operation` summary, with parameter and body examples. | ApiDocsTest |
| API-3 | The OpenAPI docs list `/api` URLs only, not pages. | ApiDocsTest |
| API-4 | Errors are ProblemDetail (`application/problem+json`): bad input 400, an outside API down or refusing 503, anything else its own status. | JsonTest |
| API-5 | The pages show an error's `detail` to the user. | app.test.js |
| API-6 | Error messages never contain keys, SQL or stack traces. | **no test yet** |
| API-7 | Every endpoint checks its input on the server, not only in the page. | review |

## Not yet

- Bean Validation (`spring-boot-starter-validation`) for input checks (D17).
