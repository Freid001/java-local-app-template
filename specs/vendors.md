# Outside APIs: vendors and capabilities *(planned)*

[← Specs](README.md) · Why: D14

**For:** an app with outside APIs keeps its own data model, and can switch or mix vendors by changing config and one
folder, never the pages.

All of this is **planned**. The generic parts below go in the template. The app keeps its own models, capability
ports and adapters.

## Requirements (planned)

| Id | Requirement |
|---|---|
| VEN-1 | An app picks a provider for each capability in config (e.g. `providers.lineups: goal-api`). An unknown provider stops the start with a clear error. |
| VEN-2 | A capability with no provider is normal: the startup log names it, and `GET /api/capabilities` reports it, so pages hide or explain it. |
| VEN-3 | A vendor client is a Spring HTTP interface, set up with the Settings key, tracing (named) and calls-left tracking. |
| VEN-4 | Vendor errors map one way: down 503, bad key 422, out of calls 503, as ProblemDetail. |
| VEN-5 | Retries and concurrency limits use Spring's `@Retryable` and `@ConcurrencyLimit` (`@EnableResilientMethods`). |
| VEN-6 | Tests use Spring's `MockRestServiceServer` with saved vendor answers, and never call a real API. |
| VEN-7 | Optional: a fallback provider per capability, used when the first is out of calls or down. |

## Order

1. These template pieces, taken from the betting app's two clients.
2. Odds (betting app), the smallest model.
3. Stats.
4. Live, together with splitting `LiveService`.

A good candidate to try GitHub Spec Kit's full workflow (`plan.md`, `tasks.md`) on, see D18.
