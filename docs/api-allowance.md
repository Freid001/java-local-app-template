# API allowances (Steward)

[← Contents](../README.md)

Apps keep within their outside APIs' allowances with **Steward**, a library of its own
([clockworkcastle/steward](https://github.com/clockworkcastle/steward), `io.github.clockworkcastle:steward`). It's
optional (D22): an app that wants it adds it to its own `pom.xml`, and Quartermaster then does the rest. Steward's
README says how to declare an allowance and spend through it.

```xml
<dependency>
  <groupId>io.github.clockworkcastle</groupId>
  <artifactId>steward</artifactId>
  <version>0.1.0</version>
</dependency>
```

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
