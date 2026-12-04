# Rules for working on Quartermaster

Read these before changing anything. They come from decisions already made (see `docs/decisions.md`). If a request
goes against one, say so and ask, rather than quietly breaking it.

## What this repo is

The generic base for Java apps that run locally (Spring Boot, Thymeleaf, SQLite). Apps such as the Sports Betting
Assistant are built on it and plug in their own pieces as beans.

- **Nothing app-specific goes in here.** No football, odds, bets or any one app's words, tables or vendors. If only
  one app needs it, it goes in that app. If every app with external APIs needs it, it can come here in a generic form.
- Apps extend through beans (`NavItem`, `AppSetting`, `ApiKey`, `UiSlot`...), never by copying or editing template
  code.

## Security (never break these)

- **API keys are never in a file, in git, in a log or in a trace.** They're kept in the local database only, as the
  setting `key/<name>`, and entered in Setup or Settings. Never print a key's value, not even when debugging.
- **Never commit** `.env`, `data/`, `*.db`, `*.log` or anything holding a key. Check before every commit and push.
- **Traces and logs hold names and times only:** repository and table names, routes with ids as `{id}`, statuses,
  timings. Never SQL text, values, request or response bodies, headers, query strings, cookies or keys.
- **The app listens on 127.0.0.1 only.** Don't change `server.address`.
- **Debug tools are absent, not hidden, when deployed.** With `local-app.debug.tools: false`, a debug feature's
  beans, endpoints, pages and scripts must not exist at all (`@ConditionalOnProperty`, `th:if="${debugTools}"`).
  Every new debug feature follows this, with a test in `DebugToolsOffTest`.
- Debug behaviour is switched in **config**, never by a toggle in the UI.

## Code layout: by role

```
io.github.clockworkcastle.quartermaster
  config/  controller/  service/  repository/  model/  web/  debug/  desktop/  api/
```

- Controllers are thin: request in, service call, view or record out.
- **All SQL is in `@Repository` classes** (`JdbcClient`). No SQL in services or controllers.
- Records for JSON answers (never a `Map`), with `@Schema` descriptions and examples.
- Every `/api` endpoint has a `@Tag` on its controller and an `@Operation` summary (`ApiDocsTest` enforces this).
- Errors are `ProblemDetail`: throw `IllegalArgumentException` (400), `IllegalStateException` (503) or
  `ErrorResponseException`.
- Tests mirror the main packages.

## Doing it the Spring way

- Prefer what Spring Boot already provides over home-made versions: `@ConfigurationProperties`, `RestClient.Builder`,
  `JdbcClient`, transactions, Flyway, Micrometer Observation, ProblemDetail, the task executor (virtual threads).
- **Before writing a helper, base class or library of our own, apply D20** (`docs/decisions.md`): official tools
  first, our own only for a genuine case, extracted on the third use, with the "switch to X" exit named.
- **Official dependencies only** (Spring, Spring Boot and their own managed libraries). The one agreed exception is
  springdoc-openapi. Ask before adding anything else.
- **Database changes are new Flyway files** (`db/local-app/V<n>__name.sql` for the template). Never edit a migration
  once it has been committed.
- SQLite has one writer: one connection (pool size 1). Don't hold a transaction open across slow work such as an
  HTTP call.

## UI

- Pages use `core/fragments :: pageHead` and `:: navbar`. Build with the kit (`UI.*`, `Cards.*`, `Footers.*`) rather
  than hand-written markup.
- Wording: short labels; Capitalised Button Labels; titles with a capital for every word; a short line above each
  setting saying what it's for; cost lines with the number first.
- No kit script over 600 lines (a regression test checks).
- Light and dark mode must both stay readable.

## Every change

1. **A test with every change**, one that would have caught the problem. Keep `regressions.test.js` for things that
   must stay fixed.
2. Run `.\run test` from `C:\Users\firei\Projects` (builds the template, its parent POM and the apps in order).
   JavaScript tests on their own: `node --test "src/test/js/*.test.js"`.
3. **Commit locally after each change**, authored as
   `git -c user.name=freid001 -c user.email=freid001@users.noreply.github.com commit`.
   Never use a work identity.
4. **Push only when asked.**
5. Update `docs/` when behaviour changes, following the family's writing guide
   (https://clockworkcastle.github.io/writing-docs/: start, guide, reference; each guide section: when you need it,
   the shortest code, then the details). Add to `docs/decisions.md` when something is decided. Change the capability's
   spec in `openspec/specs/` when a requirement changes, in the same commit as the code. A new feature starts as an
   OpenSpec change.
6. Don't call external APIs unless asked (they cost the user's allowance).

## Where things are

- How to use it: `README.md` → `docs/`.
- What it must do: `openspec/specs/` (one folder per capability).
- Why it's like this: `docs/decisions.md`.

## OpenSpec (spec-driven development)

OpenSpec is set up for Claude (`openspec/`, and the `openspec-*` skills in `.claude/skills/` and `.agents/skills/`).

- **`openspec/specs/<capability>/spec.md`** is how the app works **now**: requirements (SHALL) with WHEN/THEN
  scenarios with real values, each naming the test that checks it ("Checked by:"), or "no test yet". One page each. `SpecChecksTest` fails the build if a test named in
  `openspec/specs` doesn't exist, so rename or delete a test together with its "Checked by:" line.
- **`openspec/changes/<name>/`** is work in progress or planned: `proposal.md` (why, what, out of scope), optional
  `design.md`, `tasks.md`, and spec changes (`## ADDED / MODIFIED / REMOVED Requirements`).
- **A new feature or a behaviour change** starts as a change (`/openspec-propose "..."`), the person checks the
  proposal, then it's built (`/openspec-apply-change`) and, once `.\run test` is green, archived
  (`/openspec-archive-change`), which folds it into `openspec/specs`.
- **A small fix:** edit the capability's spec in the same commit as the code and its test.
- Check with `openspec validate --all --strict` (the CLI: `npm install -g @fission-ai/openspec`).
