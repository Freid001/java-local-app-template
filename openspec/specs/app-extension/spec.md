# app-extension Specification

## Purpose
What an app plugs into the template, so it never copies or edits template code.

## Requirements

### Requirement: Parent POM
An app SHALL use the template through `java-local-app-parent`, which brings the template, Spring Boot, SQLite, Flyway and springdoc and builds the app.

Checked by: the apps' builds

#### Scenario: New app
- **WHEN** an app's pom has the parent and `app.version`
- **THEN** `mvn package` makes its jar with no other plugin setup

### Requirement: Beans found by type
An app SHALL add its pieces as beans (`NavItem`, `AppSetting`, `ApiKey`, `SettingsDefaults`, `SettingsValues`, `ReadyCheck`, `UiSlot`) and the template SHALL find them by type.

Checked by: `PagesTest`

#### Scenario: Nav item
- **WHEN** an app declares `new NavItem("Notes", "/notes", 10)`
- **THEN** Notes is in the top bar

### Requirement: Tables and SQL
An app's tables SHALL be Flyway files in `db/migration` and its SQL SHALL be in `@Repository` classes, which are traced and connected with no extra code.

Checked by: `StoreTest`, `ApiCallsTest`

#### Scenario: Repository
- **WHEN** an app adds `NoteRepository` using `JdbcClient`
- **THEN** its calls appear in traces as `NoteRepository.<method>`

### Requirement: Generic, same layout
The template SHALL contain nothing specific to one app. The template and its apps SHALL share the layout by role (`config`, `controller`, `service`, `repository`, `model`, `web`; apps also `vendor/<name>`), and the template's pages and scripts SHALL live under `core/`.

Checked by: review, `PagesTest`

#### Scenario: Name clash
- **WHEN** an app adds `templates/notes/settings.html`
- **THEN** it doesn't replace the template's `core/settings.html`
