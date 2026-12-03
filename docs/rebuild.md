# Rebuilding Quartermaster from its specs

How someone (or an AI) could rebuild the template, or check a rewrite, from what's written down here. The specs
say **what must stay true**; the docs say **how it's done today**; the tests **prove it**. Layout, colours and exact
wording are deliberately left open: a rebuild may look different and still be right.

## What to read, in order

| Step | Read | It tells you |
|---|---|---|
| 1 | [decisions.md](decisions.md) | Why it's built this way, and what was rejected (don't re-litigate these) |
| 2 | [openspec/specs](../openspec/specs) | Every requirement, with WHEN/THEN scenarios and the test that checks it |
| 3 | [architecture.md](architecture.md) | The package layout by role and how a request flows |
| 4 | [storage.md](storage.md), [api.md](api.md), [ui.md](ui.md) | The three layers in detail |
| 5 | [extending.md](extending.md) | The contract with apps: the beans and slots they plug in |
| 6 | [testing.md](testing.md) | How to run and write the tests |

## The order to build in

Each step should pass its specs' tests before the next starts.

1. **local-running:** the app starts on 127.0.0.1 from `LocalApp.run`, with `local-app.*` settings.
2. **storage:** one SQLite file, Flyway's two histories, one connection, Clear and Delete.
3. **settings-and-keys:** theme and mode, declared settings, API keys tried before they're kept.
4. **setup:** the gate and the steps.
5. **rest-api:** typed answers and ProblemDetail errors.
6. **ui-kit** and **pages:** the shared head, slots, the kit, and the template's pages.
7. **debug-tools:** tracing and the gallery, and their absence when deployed.
8. **app-extension:** the parent POM and the beans an app adds; then build the betting app on it as the real test.

## What must not change in a rebuild

These look like details, but existing apps and databases rely on them:

- Maven names `io.github.clockworkcastle:quartermaster` / `quartermaster-parent`, and the `core/` folder for pages and scripts
- the Flyway history tables (`flyway_local_app_history`, `flyway_app_history`) and the migration folders
- API keys stored as `key/<name>`; the storage location in the per-user registry under the app's publisher
- the bean types and slot names in the specs, and `Store.DataCleared`

## How you know it's done

- `.\run test` (or `mvn install` here, then the app) passes: Java and JavaScript tests.
- `SpecChecksTest` passes: every test a spec names exists.
- `openspec validate --all --strict` passes.
- The "by hand" checks in the specs (themes readable, the icon by the clock, packaging) look right.
- The betting app builds on it unchanged and its own tests pass.
