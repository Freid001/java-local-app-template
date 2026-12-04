## 1. Steward in Quartermaster

- [x] 1.1 `steward` package: `Allowance` (bean), `UsageReader`, `Steward` (spend, usage, estimate); D22 in `docs/decisions.md`
- [x] 1.2 Flyway `V2__steward.sql`: Steward's own table (it depends on nothing in Quartermaster); an empty answer never wipes it
- [x] 1.3 `GET /api/allowances` (ApiAnswer, `@Tag`, `@Operation`); the Settings page's bars move onto it with the apps
- [x] 1.4 Tests: refuses before overspending, reads left from headers, resets on the period, keeps the reserve,
      survives a restart; `docs/api-allowance.md` with the Example Weather API

## 2. Apps move onto it

- [ ] 2.1 Each app moves its own allowance tracking onto `Steward` (a change in that app)
