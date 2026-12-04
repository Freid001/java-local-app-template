# API allowances (Steward)

[← Contents](../README.md)

Apps keep within their outside APIs' allowances with **Steward**, a library of its own
([clockworkcastle/steward](https://github.com/clockworkcastle/steward), `io.github.clockworkcastle:steward`), which
every app gets with Quartermaster (D22): API keys and their usage are one feature. An app declares an `Allowance`
beside each `ApiKey`, with the same name. Steward's README says how to declare one and spend through it.

What Quartermaster adds:

- **Its tables** made by Quartermaster's own migrations (`db/local-app/V2__steward.sql` and `V3__steward_runs.sql`,
  kept the same as Steward's schema by `StewardTableTest`), and kept by Clear Data.
- **`GET /api/allowances`**: every allowance now (limit, spent, left, kept spare, when it resets), for the Settings page.
- **`Meta.Usage.of(u.spent(), u.left(), u.resetsAt())`** with `u = steward.usage(resource, spent)`: an answer's `meta.usage` (D21).

An app declares its allowances as beans:

```java
@Component
class TrainsAllowance implements Allowance {    // io.github.clockworkcastle.steward.Allowance
    public String resource() { return "trains-api"; }
    public String label() { return "Example Trains API"; }
    public long limit() { return 1000; }
    public Period period() { return Period.DAY; }
}
```
