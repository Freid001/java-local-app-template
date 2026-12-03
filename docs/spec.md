# Spec: what the template must do

[← Contents](../README.md)

Short statements of what must stay true. Each should be checkable, and where a test checks it, the test is named.
Change this file when a requirement changes, in the same commit as the code. The reasons are in
[decisions.md](decisions.md).

## 1. Who it's for

- **S1.1** A person with no technical background can download one file, run it, and use an app built on the
  template on their own computer.
- **S1.2** A developer can build a new app on it by adding a parent POM, a one-line `main` and beans, without copying
  template code.
- **S1.3** The template contains nothing specific to any one app.

## 2. Running

- **S2.1** The app listens on 127.0.0.1 only. *(LocalApp)*
- **S2.2** Started from its jar or `.exe`, it opens the browser, shows an icon by the clock and logs to
  `~/.<publisher>/<app>/app.log`. Started again while running, it only opens the browser. *(DesktopModeTest)*
- **S2.3** `mvn package -Pwindows` makes a folder with its own Java. `-Pinstaller` makes an `.msi`.
- **S2.4** While developing, pages show "Restart needed" when Java code or config changed since start.

## 3. Setup

- **S3.1** Until the app is set up, its own pages redirect to Setup. Set up means a storage place is chosen, every
  `ApiKey` is saved, and every `ReadyCheck` passes. *(PagesTest)*
- **S3.2** Setup's steps are General, Storage, API Keys (if any), then the app's own steps, in order.
- **S3.3** Once set up, `/setup` redirects to Settings. *(PagesTest)*

## 4. Storage

- **S4.1** All data is in one SQLite file in a place the user picks. Until then, it's kept in memory.
- **S4.2** The file's location is kept in the per-user registry (Java Preferences), never in a file beside the app.
- **S4.3** Moving the storage copies the data and switches to the new file without a restart.
- **S4.4** Tables are made and upgraded by Flyway. The template's and the app's migrations have separate histories.
  *(StoreTest)*
- **S4.5** The database file is copied before any migration runs.
- **S4.6** A database from before Flyway is baselined and upgraded without data loss. *(StoreTest)*
- **S4.7** Clear Data empties everything except settings, API keys, today's API call counts, migration history and the
  tables the app keeps. It tells in-memory caches (`Store.DataCleared`).
- **S4.8** Delete Local Storage deletes the file, and the app returns to Setup.
- **S4.9** One connection at a time. A repository call keeps it for the whole call, so nested calls never deadlock.

## 5. Settings and API keys

- **S5.1** The template's settings are theme (seven), mode (light, dark or auto), and the app's `AppSetting`s.
- **S5.2** An `AppSetting` declared in one line is saved, served in `GET /api/settings`, drawn in General, changed
  through `POST /api/settings/app/{key}`, and reset by Reset Default Settings. *(AppSettingsTest, PagesTest)*
- **S5.3** Any default can be overridden in `application.yaml` under `settings.defaults`.
- **S5.4** An API key is tried before it's saved. A key that fails is not kept (422 with the reason).
- **S5.5** API keys are stored only in the local database. They never appear in a file, log or trace.
- **S5.6** Each API's remaining calls are recorded and shown in usage bars.

## 6. API

- **S6.1** Every `/api` endpoint returns a typed record, documented in OpenAPI with a group, summary and examples.
  *(ApiDocsTest)*
- **S6.2** Errors are ProblemDetail (`application/problem+json`): bad input 400, an outside API down or refusing 503,
  others their own status. *(JsonTest)*
- **S6.3** Error messages never contain keys, SQL or stack traces.

## 7. Debug tools

- **S7.1** `local-app.debug.tools` (default true) decides whether debug tools exist. With false, none of these exist:
  the trace, the `Server-Timing` header, `/v3/api-docs`, `/swagger-ui.html`, the Components and Templates pages, the
  Template Overlay, and the Debugging tab. *(DebugToolsOffTest)*
- **S7.2** `local-app.debug.tracing` (default true) switches tracing. It's config only, with no UI toggle.
  *(TracingOffTest)*
- **S7.3** A request's trace goes out in `Server-Timing`, and a background job's trace in one `Trace:` log line.
- **S7.4** A trace lists repository calls by name, and external calls by service, route (ids as `{id}`, no query) and
  status, each timed. Never SQL, values or keys. *(ApiCallsTest)*
- **S7.5** Requests, `@Scheduled` jobs and calls from Spring's `RestClient.Builder` are traced with no app code.
  *(ApiCallsTest)*

## 8. UI

- **S8.1** Every page uses the template's head and top bar, in the theme and mode picked, readable in both light and
  dark.
- **S8.2** An app adds to the template's pages only through slots (`UiSlot`). *(PagesTest)*
- **S8.3** Every kit piece is shown live with its code on the Components or Templates page.
- **S8.4** The Template Overlay names every part of a page: template, component, or the app's own.
- **S8.5** No kit script is over 600 lines, and every kit part is loaded on every page. *(regressions.test.js)*

## 9. Not yet (planned)

- Generic support for apps with external APIs: choosing a provider per capability in config, HTTP interface clients
  with key, tracing and usage tracking, one vendor-error mapping, Spring's retry and concurrency limits, and a
  capabilities endpoint. See [decisions.md](decisions.md), D14.
- Server mode and sign-in: see decisions D16 and D17.
