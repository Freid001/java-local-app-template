# Decisions

[← Contents](../README.md)

Why the template is the way it is. Each entry is short: what was decided, why, and what was rejected. Add one when
something is decided. Don't rewrite old ones: if a decision changes, add a new entry that replaces it and mark the old
one **Replaced by**.

---

### D1. A shared template, with apps as children (30 Nov 2026)
**Decided:** Setup, Settings, storage, keys, themes and the UI kit live in one library. Each app depends on it
through a parent POM and adds only its own pieces.
**Why:** several apps need the same base, and fixes should happen in one place.
**Rejected:** copying the base into each app, or keeping a template branch per app.

### D2. Apps extend through beans and slots (30 Nov 2026)
**Decided:** apps declare `NavItem`, `ApiKey`, `AppSetting`, `SettingsDefaults`, `ReadyCheck` and `UiSlot` beans.
The template finds them by type.
**Why:** apps never edit template code, so the template can change underneath them.

### D3. Local first: 127.0.0.1, one SQLite file the user picks (30 Nov 2026)
**Decided:** the app runs on the user's own computer, bound to 127.0.0.1, with all data in one file whose location
is kept in the per-user registry.
**Why:** easy for friends and family to run, with no server, no account and data they control.
**Kept open:** server mode later (D16). Only `Store` touches SQLite directly.

### D4. API keys in the local database, never in files (30 Nov 2026)
**Decided:** keys are entered in Setup or Settings and kept in the `settings` table. Never `.env`, YAML or git.
**Why:** an app is shared as a download, and the repos are public.

### D5. Server-drawn pages plus a small JavaScript kit, no build step (30 Nov 2026)
**Decided:** Thymeleaf and Bootstrap, with a kit (`UI.*`, `Cards.*`) in plain JavaScript and tests running on Node
with a fake DOM.
**Why:** nothing to install for the user, and nothing but Java and Node for a developer.
**Rejected:** a single-page app framework with an npm build.

### D6. Components and Templates pages, and the Template Overlay (30 Nov – 1 Dec 2026)
**Decided:** every kit piece is shown live with its code. An overlay names each part of a page as template,
component or the app's own.
**Why:** consistent UIs across apps, and making it obvious when an app hand-builds what the kit already has.

### D7. Official dependencies only, with springdoc as the exception (2 Dec 2026)
**Decided:** Spring, Spring Boot and their managed libraries only. springdoc-openapi is allowed for the API docs.
**Why:** fewer upgrade and supply-chain worries.

### D8. Do it the Spring way (2 Dec 2026)
**Decided:** replace home-made versions with Spring's: ProblemDetail errors, `@ConfigurationProperties`,
`RestClient.Builder`, the task executor with virtual threads, a `DataSource` with transactions, Flyway,
`@Repository` with `JdbcClient`, and Micrometer Observation for tracing.
**Why:** less custom code, standard and well documented.
**Kept:** `DesktopMode`, because Spring doesn't cover running as a desktop program.

### D9. Flyway with two histories, and a copy before migrating (2 Dec 2026)
**Decided:** the template's migrations are in `db/local-app` (`flyway_local_app_history`) and the app's in
`db/migration` (`flyway_app_history`). An existing database is baselined at 0. The file is copied before migrating.
**Why:** the two never clash, and old databases carry on.
**Replaces:** `AppSchema` with `user_version`, which is still read for old databases.

### D10. One database connection (2 Dec 2026)
**Decided:** Hikari with a pool size of 1. Each repository call keeps the connection for its whole duration.
**Why:** SQLite has one writer, and nested calls with more connections deadlocked.

### D11. REST, not GraphQL (2 Dec 2026)
**Decided:** stay with REST and typed records, documented with OpenAPI.
**Why:** simpler, and safer on a public network (no deep or expensive queries, no introspection).
**Later, maybe:** GraphQL to explore what a page needs, then publish each finished query as a fixed REST URL.

### D12. Tracing in config, names and times only (2 Dec 2026)
**Decided:** one switch, `local-app.debug.tracing`. Requests' traces go out in `Server-Timing`, and jobs' traces as
log lines. Repository calls are traced by name, external calls by service and route.
**Why:** the browser's DevTools is the viewer, and a deploy setting must not be a user toggle.
**Rejected:** the API Map page and the Request Overlay (tried and removed); a UI toggle; the finer `trace-*` options.
**Later:** if deployed, export to Grafana Cloud or OpenTelemetry, sampled, and never in a response header.

### D13. Debug tools absent when deployed (2–3 Dec 2026)
**Decided:** with `local-app.debug.tools: false`, every debug feature is left out entirely: trace, API docs,
Components and Templates pages, Template Overlay and the Debugging tab.
**Why:** hidden features can still be reached. Absent ones can't.

### D14. Our own data model, with vendors as adapters (2 Dec 2026)
**Decided (apps):** pages and services use the app's own records. Each outside source is an adapter under
`vendor/<name>`, implementing small capability ports (fixtures, odds, line-ups...). Vendors can be mixed per
capability in config, and a missing capability is normal, not a failure.
**Decided (template):** the generic parts come here: choosing a provider per capability, HTTP interface clients with
key, tracing and usage tracking, one vendor-error mapping, Spring's `@Retryable` and `@ConcurrencyLimit`, and a
capabilities endpoint.
**Why:** changing vendor changes one folder, not the app.
**Status:** planned. Order: template pieces, then Odds, then Stats, then Live.

### D15. Layout by role, the same in the template and the apps (3 Dec 2026)
**Decided:** top-level packages `config`, `controller`, `service`, `repository`, `model`, `web`, `debug`; in apps
also `vendor/<name>` (APIs and scrapers alike).
**Why:** easy to find things by kind, and the same shape everywhere.
**Rejected:** feature-at-top packages and a Spring Modulith monolith (may still be used later as a test that only
adapters touch vendor records).

### D16. Server mode later, kept possible now (30 Nov 2026)
**Not now.** If an app is ever deployed, it would need Postgres instead of the file, keys in a secrets store,
sign-in, config in place of Setup's Storage step, and packaging such as Docker or Helm. Keep `Store` as the only
SQLite code.

### D17. Users and sign-in later (1 Dec 2026)
**Not now.** Single user and local. Later: OAuth2 sign-in (Auth0, Google or GitHub). New tables should say whether
they're per user or shared, and settings and keys must always be read through the template's services.

### D18. Docs: usage in docs/, rules in CLAUDE.md, a spec and this log (3 Dec 2026)
**Decided:** `CLAUDE.md` holds the working rules, the specs the requirements (one file per feature, written as-built
for what exists, and before building for what's new), this file the reasons, and `docs/*.md` how to use it.
**Why:** an AI writes much of the code, so the rules must be written down where every session reads them.
**Rejected for now:** a big up-front master spec, which goes stale. GitHub Spec Kit's per-feature workflow is to be
tried on D14.

### D19. OpenSpec for specs, not GitHub Spec Kit (3 Dec 2026)
**Decided:** specs live in `openspec/specs/<capability>/spec.md` (how it works now: SHALL requirements with WHEN/THEN
scenarios and the tests that check them) and work in progress in `openspec/changes/<name>/`, archived into the specs
when done.
**Why:** the person wants specs for what's already built as well as what's coming. Spec Kit's specs describe the next
change only (its own guide: not "a retroactive specification of every existing behavior"); OpenSpec keeps long-lived
specs and changes apart, and is lighter.
**Replaces:** the Spec Kit set-up and the flat `specs/*.md` files from earlier the same day.

### D20. Official tools first; our own library only for a genuine case (3 Dec 2026)
**Decided:** use Spring, Spring Boot or a widely used library by default. Write our own code only when the question
"what would we lose by swapping this for the official tool?" has a real answer. A Clockwork Castle library has to
pass all four:
1. **The established tool costs far more than the need:** infrastructure to run (a proxy, Redis, a server), many
   extra jars, or a lot to learn before it does the simple thing. Or it does a related but different job.
2. **The need is a small slice**, nameable in one sentence.
3. **It stays small:** a few hundred lines and one README page, no plugins or config language.
4. **The README names the exit:** "if you outgrow this, switch to X".

**How code gets there (rule of three):** write it in the app first; copy it into a second app when one needs it;
extract it into Quartermaster or its own library on the third use, or when the copies drift. Shared pieces start
inside Quartermaster, each in its own package with its own tests and as few links to the rest as it can manage, and
move to their own library only when people who don't use Quartermaster have a real use for them.
**Why:** our own code has to be maintained (upgrades, bugs, security) and nobody else has tested it; a library
worth publishing is one we've proved in our own apps first.
**Applied:** Store's SQL helpers were made internal in favour of `JdbcClient` (0.2.0). `Sql` (booleans and times
stored one way) moved here from the betting app in 0.3.0: the same code was already in two places, `Store` and the
app, and every SQLite app needs it. Genuine pieces: the local
SQLite file with backup and copy, settings with keys kept out of files. Also genuine: the
UI kit (`UI`, `Cards`, `Footers`, plain JavaScript): ready-made cards with loading, refresh, tabs and usage footers,
where the alternatives (React, Vue) need a build step and npm. Library ideas checked against this (Steward, Sommelier) are in the notes doc.

### D21. One format for API answers; Jackson, not our own JSON (3 Dec 2026)
**Decided:** every successful `/api` answer is `{"data": ..., "meta": ...}` in camelCase (`ApiAnswer<T>`): `data`
always an object (a list in `data.items`; a paged one with Google's `totalItems`, `itemsPerPage`, `pageIndex`,
`totalPages`), `meta` only with what applies (`asOf`, `source`, `usage`, `warnings`) and left out when empty, no
`status` in the body. Errors stay Problem Details. The `Api-Answer: 1` header marks an answer, and the kit's
`App.getJson` hands pages its `data`. Spring's Jackson writes and reads JSON; `Json` was deprecated in 0.3.0 and removed in 0.4.0.
**Why:** the person wanted one professional, predictable top level; typed records keep each answer's shape in the
API docs, where a test catches a change. Google's JSON Style Guide was the model for `data` and paging; Problem
Details (RFC 9457) is the newer standard for errors and comes with Spring. camelCase matches the Java and JavaScript
on both ends (the database keeps snake_case).
**Rejected:** a `status` field (the HTTP status already says it, and two copies can disagree); wrapping answers
after the fact with a body advice (the docs would lose the shapes); an envelope for errors.
**Later:** API versioning when there are outside callers (Spring Framework 7 has it built in, e.g. `/api/v1/...`).

### D22. Steward: keep apps within their API allowances, independent of Quartermaster (4 Dec 2026)
**Decided:** a `steward` package keeps each outside API's allowance (declared as an `Allowance` bean): it refuses a call
before it would overspend, records what calls spent, takes the API's own count when an answer gives one, starts again
each period, and keeps it in its own table (`steward_allowance`) across restarts; an answer that says nothing wipes
nothing. It **depends on nothing in Quartermaster** (only the JDK and Spring; `StewardBoundaryTest`): Quartermaster runs
its migration, keeps its table on Clear Data, turns its usage into `Meta.Usage` and serves `GET /api/allowances`.
**Why:** every app with a paid or rationed API needs this (D20's genuine case), and nothing official does it:
Resilience4j and Bucket4j limit rates, not a budget read back from the vendor. Kept independent so it can be split out
as a library ("Steward") when apps without Quartermaster want it; until then it lives here. **Exit:** if allowances
outgrow this (many users, shared budgets), a metering service or an API gateway.
**Moved out (4 Dec 2026):** the same night, Steward became its own library,
[clockworkcastle/steward](https://github.com/clockworkcastle/steward) (`io.github.clockworkcastle:steward`), since it
already depended on nothing here. Quartermaster depends on it, keeps making its table with `V2__steward.sql` (a
committed migration stays; `StewardTableTest` keeps it the same as Steward's schema) and serves `GET /api/allowances`.
**Optional (4 Dec 2026):** Steward is an optional dependency of Quartermaster: an app that wants it adds it to its own
`pom.xml` (and picks its version), and `GET /api/allowances` exists only then (`@ConditionalOnClass`,
`AllowancesControllerTest`). An app without outside APIs carries none of it, apart from the two empty tables its
committed migrations made.
**api_usage dropped (4 Dec 2026):** the template's old calls-left table, superseded by Steward, is dropped by
`V4__drop_api_usage.sql`; `Store.saveUsage` and `Store.usage` are gone.
