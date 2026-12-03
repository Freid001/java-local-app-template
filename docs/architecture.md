# Architecture

[← Contents](../README.md)

## The idea

Two kinds of project:

- **The template** (this repo) holds everything that every local app needs and that isn't about any one app.
  Examples are Setup, Settings, storage, API keys, the UI kit, errors, tracing and packaging. Nothing app-specific
  ever goes in here.
- **An app** holds only its own pieces: its pages, tables, external APIs and settings. It plugs them into the
  template as Spring beans, so it never copies or edits the template's code.

```mermaid
flowchart LR
    subgraph App["An app (e.g. Sports Betting Assistant)"]
        AC[Its controllers and pages]
        AS[Its services]
        AR[Its repositories]
        AV[Its vendor clients]
        AB["Beans: NavItem, ApiKey, AppSetting, UiSlot..."]
    end
    subgraph Template["The template (Quartermaster)"]
        TP[Setup, Settings, Home, UI kit]
        TS[Settings, ApiKeys, Storage]
        TR[Store: SQLite + Flyway]
        TD[Tracing, API docs, errors]
    end
    AB -- found by type --> TP
    AC --> AS --> AR --> TR
    AS --> AV
    AR -. traced by name .-> TD
    AV -. traced .-> TD
```

The template is switched on by having its jar on the classpath. Spring Boot auto-configuration
(`META-INF/spring/...AutoConfiguration.imports` → `LocalAppAutoConfiguration`) scans `io.github.clockworkcastle.quartermaster`.
Its beans then sit alongside the app's own.

## Package layout: by role

The template and the apps use the same layout, with the role at the top. A class's package says what kind of thing
it is. Each layer only calls the one below it.

| Package | What goes there | Spring stereotype |
|---|---|---|
| `controller` | Pages (`@Controller`) and `/api` endpoints (`@RestController`). Thin: read the request, call a service, return a view or a record. | `@Controller`, `@RestController` |
| `service` | The work: rules, combining data, calling vendors and repositories. | `@Service` |
| `repository` | SQL and nothing else. One class per area, using `JdbcClient`. | `@Repository` |
| `model` | Plain data: records and enums, and the beans an app declares (`NavItem`, `ApiKey`...). | none |
| `config` | `@ConfigurationProperties` records and `@Configuration` classes. | `@Configuration` |
| `web` | What every page shares: the page model, the setup gate, error handling, slots. | `@ControllerAdvice` etc. |
| `debug` | Developer tools, left out altogether when `local-app.debug.tools` is false. | |
| `vendor/<name>` (apps) | One folder per outside data source: its client and its translation into the app's own model. | |

Why role at the top and not feature at the top: the pieces of an app are easy to find by kind, the template and its
apps read the same way, and each module stays small. That's modular without being one big monolith.

## How a request flows

```mermaid
sequenceDiagram
    participant B as Browser
    participant G as SetupGate
    participant C as Controller
    participant S as Service
    participant R as Repository
    participant DB as Store (SQLite)
    B->>G: GET /notes
    G-->>B: redirect /setup (if not set up yet)
    G->>C: (set up)
    C->>S: notes()
    S->>R: all()
    R->>DB: SELECT ... (one connection, kept for the call)
    DB-->>R: rows
    R-->>S: List<Note>
    S-->>C: List<Note>
    C-->>B: page or JSON (+ Server-Timing header when tracing)
```

- **SetupGate** sends the app's pages to Setup until the app is ready. That means a storage place is chosen, every
  `ApiKey` is saved and every `ReadyCheck` passes.
- **PageModel** adds what every page needs to the model: the app's name, theme, menu, slots and debug flags.
- **ApiErrors** turns exceptions into standard JSON errors (see [REST API and errors](api.md)).
- **RepositorySupport** wraps every `@Repository`. Each call keeps the database's one connection for its whole
  duration, and is traced by its name (see [Storage](storage.md)).

## Storage design

- **One SQLite file** per app, in a place the user picks. Its location is kept in the per-user registry (Java
  Preferences), not in a file next to the app.
- **One connection** (Hikari with a pool size of 1), because SQLite allows one writer at a time. Whatever holds it,
  whether a transaction or a repository call, keeps it until done, and the rest wait their turn.
- **A switching DataSource.** The user can move the file in Settings → Storage while the app runs, and the
  DataSource follows it. Spring's `JdbcClient`, transactions and repositories all go through it.
- **Flyway migrations**, with two separate histories: the template's (`db/local-app`, table
  `flyway_local_app_history`) and the app's (`db/migration`, table `flyway_app_history`). Their version numbers
  never clash. The file is copied before any migration runs.

## Settings and keys

- All settings live in the `settings` table (lists in `setting_values`).
- API keys live there too, as `key/<name>`. They're never written to a file, and never logged or put in a trace.
- Defaults come from the app's beans (`AppSetting`, `SettingsDefaults`) and can be overridden in `application.yaml`
  under `settings.defaults`.

## Our own data model, with vendors plugged in (apps)

An app's pages and services work with **the app's own records**. They never use an outside API's JSON directly.
Each outside source (an API or a scraped page) lives under `vendor/<name>` and translates its answers into those
records. If the app changes vendor, only that folder changes.

The template's planned part of this is the generic pieces: a way for an app to say which capabilities it has (odds,
stats, live...), which vendor provides each one, and what happens when one is missing. The app keeps the models and
adapters themselves.

## Security

- The app listens on **127.0.0.1** only, so other computers can't open it.
- Keys are kept in the local database and stay out of git, logs and traces.
- With `local-app.debug.tools: false` (a deployed app), the trace and the API docs are left out altogether rather
  than hidden.
- Traces hold names and times only: no SQL, no values, no request bodies, no headers, no keys.

## Technology

| | |
|---|---|
| Java 25, Spring Boot 4, Spring Framework 7 | Jackson 3, modular starters, virtual threads |
| Thymeleaf + Bootstrap | Server-drawn pages, with a small JavaScript kit on top |
| SQLite, HikariCP, Flyway | One file, one connection, versioned migrations |
| Micrometer Observation | Request and job tracing |
| springdoc-openapi 3 | API docs and Swagger UI |
| jpackage | Windows .exe and .msi |
