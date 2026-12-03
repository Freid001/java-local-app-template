## 1. The format

- [ ] 1.1 `ApiAnswer<T>`, `Meta` (asOf, source, usage, warnings), `Page<T>` (items, totalItems, itemsPerPage, pageIndex, totalPages) with `@Schema`; JSON tests (camelCase, `meta` and empty fields left out)
- [ ] 1.2 The `Api-Answer: 1` header on every `ApiAnswer`; a test
- [ ] 1.3 springdoc shows `ApiAnswer<SavedOdds>`-style schemas with the inner shape (a test on the generated docs)

## 2. Jackson

- [ ] 2.1 Hand parsing through Spring's `JsonMapper`; `Json` deprecated, its uses in Quartermaster gone
- [ ] 2.2 Quartermaster's `/api/settings/...` endpoints return `ApiAnswer`

## 3. Kit and guard

- [ ] 3.1 `App.getJson` / `sendJson` unwrap `data` when the header says so; `App.getAnswer` gives `{data, meta}`; `app.test.js`
- [ ] 3.2 `ApiDocsTest`: no `String` / `ResponseEntity<String>` / `Map` answers under `/api`
- [ ] 3.3 `docs/api.md` (the format, with examples), README, decision D21; version 0.3.0
