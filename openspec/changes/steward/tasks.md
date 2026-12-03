## 1. Steward in Quartermaster

- [ ] 1.1 `steward` package: `Allowance` (bean), `UsageReader`, `Steward` (spend, usage, estimate); D22 in `docs/decisions.md`
- [ ] 1.2 Flyway `V<n>__allowances.sql`: spent and left per API and period; an empty or failed answer never wipes it
- [ ] 1.3 `GET /api/allowances` (ApiAnswer, `@Tag`, `@Operation`); the Settings page's usage bar reads it
- [ ] 1.4 Tests: refuses before overspending, reads left from headers, resets on the period, keeps the reserve,
      survives a restart; `docs/api-allowance.md` with the Example Weather API

## 2. Apps move onto it

- [ ] 2.1 Each app moves its own allowance tracking onto `Steward` (a change in that app)
