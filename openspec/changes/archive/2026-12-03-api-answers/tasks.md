## 1. The format

- [x] 1.1 `ApiAnswer<T>`, `Meta` (asOf, source, usage, warnings), `Page<T>` (items, totalItems, itemsPerPage, pageIndex, totalPages) with `@Schema`; JSON tests (camelCase, `meta` and empty fields left out)
- [x] 1.2 The `Api-Answer: 1` header on every `ApiAnswer`; a test
- [x] 1.3 springdoc shows `ApiAnswer<SavedOdds>`-style schemas with the inner shape (a test on the generated docs)

## 2. Jackson

- [x] 2.1 Hand parsing through Spring's `JsonMapper`; `Json` deprecated, its uses in Quartermaster gone
- [x] 2.2 Quartermaster's `/api/settings/...` endpoints return `ApiAnswer`

## 3. Kit and guard

- [x] 3.1 `App.getJson` / `sendJson` unwrap `data` when the header says so; `App.getAnswer` gives `{data, meta}`; `app.test.js`
- [x] 3.2 `ApiDocsTest`: no `String` / `ResponseEntity<String>` / `Map` answers under `/api`
- [x] 3.3 `docs/api.md` (the format, with examples), README, decision D21; version 0.3.0
