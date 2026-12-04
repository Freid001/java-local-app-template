# API allowances (Steward)

[← Contents](../README.md)

An outside API often comes with an allowance: 1,000 calls a day, 500 credits a month. **Steward** keeps the app
within it: it refuses a call before it would overspend, records what each call spent, takes the API's own count when
an answer gives one, starts again each period, and keeps all of it in the database across restarts.

Steward depends on nothing in Quartermaster, only the JDK and Spring (`StewardBoundaryTest` checks), so it can be
split out as a library of its own if other apps want it (D22).

## Declare an allowance

A bean of the app's, beside its `ApiKey`:

```java
@Component
class WeatherAllowance implements Allowance {
    public String api() { return "weather-api"; }          // the same id as its ApiKey
    public String label() { return "Example Weather API"; }
    public long limit() { return 1000; }                   // a period's calls
    public Period period() { return Period.DAY; }          // starts again at midnight UTC (MONTH: on the 1st)
    public long reserve() { return 50; }                   // kept spare for what matters most
}
```

## Spend through it

```java
Forecast f = steward.spend("weather-api", 1, () -> client.forecast(city));   // refused (503) if it can't take 1
steward.said("weather-api", left, limit, resetsAt);   // what the answer's headers said (null: not said)
```

A call that throws spends nothing. For a call whose cost is known only once it answers, check first and record after:
`steward.check(api, most)`, then `steward.spent(api, cost)`.

## Show it

- `steward.usage(api, spent)` for an answer's `meta.usage`: `Meta.Usage.of(steward.usage(...))`.
- `steward.estimate(api, cost).text()` for a pop-up's cost line: `12 calls · 488 left`.
- `GET /api/allowances`: every allowance now (limit, spent, left, reserve, resetsAt), for the Settings page.

It's kept in `steward_allowance`, which Clear Data keeps.
