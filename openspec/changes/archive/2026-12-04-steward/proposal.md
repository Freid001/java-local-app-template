## Why

Apps built on Quartermaster call paid or rationed APIs on the user's own allowance (e.g. 500 credits a month, 1,000
calls a day). Each app tracks this by hand today: reading quota headers, remembering what's left, refusing before it
runs out, showing a cost before a button spends calls, and filling `meta.usage` (D21). Every app with an outside API
needs the same thing, so by D20's rule of three it belongs in Quartermaster, in a package of its own, to be split out
as a library ("Steward") only if apps without Quartermaster want it. Nothing official does this for outgoing calls:
Resilience4j and Bucket4j limit *rates* (calls a second), not a *budget* (calls a month) read back from the vendor.

## What Changes

- **A new package, `steward`:** "keeps your app within its API allowance".
- **An `Allowance` per API**, declared by the app as a bean (like `ApiKey`): its name, its unit ("credits", "calls"),
  its period (a day, a month) and when it resets, and an optional reserve kept spare (e.g. 50 calls for live use).
- **`Steward.spend(api, cost, call)`** runs a call only if the allowance can take it, records what it spent, and reads
  what's left from the answer (a `UsageReader` per vendor: e.g. `X-RateLimit-Remaining`, `x-requests-remaining`).
  Over budget, it refuses with a clear `IllegalStateException` (503) before any call is made.
- **What's left is kept** in the local database (a Flyway table), so it survives restarts, and a failed or empty
  answer never wipes it.
- **`Steward.usage(api)`** gives `Meta.Usage(spent, left, resetsAt)` for an answer's `meta`, and
  `GET /api/allowances` lists every API's allowance for the Settings page's usage bars.
- **Costs before spending:** `Steward.estimate(api, cost)` says whether a planned action fits ("Up to 12 calls, 488
  left"), for the pop-up that starts it.

Out of scope: charging others for *incoming* calls (metering our own API), GraphQL, distributed or multi-user budgets,
rate limiting (use Bucket4j or Resilience4j for that), and a separate library artifact.

## Capabilities

- **api-allowance** (new): declare, spend, read back and show an outside API's allowance.

## Impact

New package and Flyway migration in Quartermaster; `ApiKey`'s Settings card can show the allowance; docs
(`docs/api-allowance.md`, D22). Apps move their own tracking onto it afterwards, one API at a time. No change for apps that don't declare an `Allowance`.
