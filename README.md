# Quartermaster

*Keeps the stores and equips every app.* Part of [Clockwork Castle](https://github.com/clockworkcastle).

The base of Java apps that run **locally on your own computer**: a Spring Boot app that only this computer can
open (127.0.0.1), with a browser UI (Thymeleaf, Bootstrap), keeping everything in **one SQLite file you choose**.

The template holds everything generic; an app built on it holds only what's its own (its pages, tables, APIs and
settings). An app gets these ready made, and kept up to date in one place:

- **Setup**: a new install's steps (General, Storage, API Keys, then the app's own).
- **Settings**: General (theme, plus the app's rows), Storage, API Keys, then the app's own cards. Reset Default Settings.
- **Storage**: one `.db` file in a place you pick, with its tables made and upgraded by Flyway, and a backup before each upgrade.
- **API keys**: a masked box with Show, Save (tries the key first) and Remove, an ⓘ pop-up and usage counts.
  Keys stay in the local database, never in a file or in git.
- **The look**: top bar, cards, pop-ups, toasts, seven colour themes, light/dark, and a UI kit with live examples.
- **A REST API** with documented JSON answers and standard errors (ProblemDetail), browsable in Swagger UI.
- **Debug tools**: request tracing (database and external calls, timed, in the browser's DevTools) and the API docs:
  on while developing, switched off for a deployed app.
- **Desktop mode**: double-click the jar and it opens the browser, with an icon by the clock. It can be packaged as a
  Windows .exe or .msi.

## Quick start

```
mvn spring-boot:run        # the template on its own: http://localhost:8600
mvn install                # put it in ~/.m2 for your apps
```

An app's whole `main`:

```java
@SpringBootApplication
public class NotesApplication {
    public static void main(String[] args) {
        LocalApp.run(NotesApplication.class, args);
    }
}
```

## Contents

| Page | What's in it |
|---|---|
| [Getting started](docs/getting-started.md) | Try the template, then build an app on it: the parent pom, `main`, `application.yaml` |
| [Architecture](docs/architecture.md) | How it's designed: the package layout by role, how a request flows, what the app plugs in |
| [Configuration](docs/configuration.md) | Every `application.yaml` setting the template reads |
| [Extending: the app's own pieces](docs/extending.md) | Beans an app adds: pages in the menu, settings, API keys, setup checks, slots |
| [Storage: database, migrations, repositories](docs/storage.md) | The SQLite file, Flyway migrations, `@Repository` classes, transactions, Clear Data |
| [REST API and errors](docs/api.md) | The template's endpoints, the answer format (`{"data", "meta"}`), paging, ProblemDetail errors, documenting an app's API |
| [UI: pages, slots and the kit](docs/ui.md) | Page head and top bar, slots, the JavaScript kit, themes, wording conventions |
| [Debugging and tracing](docs/debugging.md) | Request tracing, Server-Timing, background jobs, external calls, Swagger UI, what's off when deployed |
| [Desktop mode and packaging](docs/desktop.md) | Running from the jar, the icon by the clock, the log file, .exe and .msi |
| [Testing](docs/testing.md) | Java and JavaScript tests, the test helpers, testing an app built on the template |
| [Specs](openspec/specs) | What the template must do, one folder per capability (OpenSpec): requirements with WHEN/THEN scenarios and the tests that check them; work in progress in [openspec/changes](openspec/changes) |
| [Rebuilding from the specs](docs/rebuild.md) | What to read and build in which order, what must not change, and how you know a rebuild is right |
| [Decisions](docs/decisions.md) | Why it's like this: each decision, its reason, and what was rejected |

Working on the template (including with an AI assistant)? Start with [CLAUDE.md](CLAUDE.md): the rules every change follows.

## Layout

```
src/main/java/io/github/clockworkcastle/quartermaster/
  LocalApp, AppInfo, LocalAppAutoConfiguration   starting the app; who it is; what the template adds to it
  config/        DebugProperties (local-app.debug)
  controller/    Home, Gallery, Settings, AppSettings, AppStatus: pages and /api endpoints
  service/       Settings, ApiKeys, StorageService, SetupState, AppSettings
  repository/    Store (SQLite, Flyway), Sql, SettingsRepository, RepositorySupport, AppSchema, StorageLocation
  model/         SettingsApi (JSON answers), Theme, ApiKey, AppSetting, NavItem, UiSlot, ReadyCheck...
  web/           PageModel, SetupGate, ApiErrors, UiSlots
  debug/         Tracing, ServerTiming, ApiCalls, ApiDocs
  desktop/       DesktopMode
  api/           ApiAnswer, Meta, Items, Page: the one format for /api answers (D21)
  steward/       Steward: keeps the app within each outside API's allowance (D22; depends on nothing here)
src/main/java/io/github/clockworkcastle/quartermasterdemo/    the template on its own (mvn spring-boot:run)
src/main/resources/
  db/local-app/                                   the template's Flyway migrations
  templates/core/, static/core/                   its pages, styles, scripts and Bootstrap
parent/pom.xml                                    the parent pom apps use
```
