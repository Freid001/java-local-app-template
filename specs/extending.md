# Extending: what an app plugs in

[← Specs](README.md) · How: [extending.md](../docs/extending.md), [getting-started.md](../docs/getting-started.md) · Why: D1, D2, D15

**For:** a developer builds a new app on the template without copying or changing template code.

## Requirements

| Id | Requirement | Checked by |
|---|---|---|
| EXT-1 | An app uses the template through the parent POM (`java-local-app-parent`), which brings the template, Spring Boot, SQLite, Flyway and springdoc. | the apps' builds |
| EXT-2 | An app adds its pieces as beans, found by type: `NavItem`, `AppSetting`, `ApiKey`, `SettingsDefaults`, `SettingsValues`, `ReadyCheck`, `UiSlot`. | PagesTest |
| EXT-3 | An app's tables are Flyway files in `db/migration`, and its SQL is in `@Repository` classes, which are traced and connected with no extra code. | StoreTest, ApiCallsTest |
| EXT-4 | The template contains nothing specific to any one app. | review |
| EXT-5 | The template and its apps share the same layout by role (`config`, `controller`, `service`, `repository`, `model`, `web`; apps also `vendor/<name>`). | review |
| EXT-6 | The template's own pages, templates and scripts are under `core/`, so an app's names never clash with them. | PagesTest |
| EXT-7 | A change to the template reaches the apps by rebuilding (`mvn install`, or `.\run` for the template and apps together). | by hand |
