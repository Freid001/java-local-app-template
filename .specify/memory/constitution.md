# Java Local App Template Constitution

The principles every spec, plan and change is checked against (Spec Kit's "Constitution Check"). The day-to-day
working rules are in `CLAUDE.md`, and the reasons in `docs/decisions.md`.

## Core Principles

### I. Generic Only (NON-NEGOTIABLE)
Nothing specific to any one app goes in the template. Apps extend it through beans and slots (`NavItem`, `ApiKey`,
`AppSetting`, `UiSlot`...), never by copying or editing its code. Something only one app needs stays in that app.

### II. Local First and Private
The app runs on the user's own computer, bound to 127.0.0.1, with all data in one SQLite file they choose. API keys
live only in that database: never in config, files, logs, traces, tests or git.

### III. Debug Tools Absent When Deployed
With `local-app.debug.tools: false`, every debug feature's beans, endpoints, pages and scripts don't exist at all.
Debug behaviour is switched in config, never by a UI toggle. Traces and logs hold names and times only: never SQL,
values, bodies, headers or keys.

### IV. The Spring Way, Official Dependencies
Prefer what Spring and Spring Boot provide over home-made versions. Only Spring, Spring Boot and their managed
libraries; springdoc is the agreed exception. Anything else needs the person's agreement and a decision entry.

### V. Spec, Test, Then Code
Every change starts from its spec in `specs/` (new features: `/speckit-specify` before code). Every requirement has a
test, or is marked as having none yet. Every fix comes with a test that would have caught it.

### VI. Simple to Run, Simple to Build
A person downloads one file and runs it. A developer needs only Java, Maven and Node: no npm install, no front-end
build. Pages are built from the kit, not by hand.

## Technology Constraints

Java 25, Spring Boot 4, Thymeleaf and Bootstrap, SQLite (HikariCP, one connection), Flyway with separate template and
app histories (never edit a migration that has run), all SQL in `@Repository` classes, ProblemDetail errors, typed
records documented with OpenAPI. Laid out by role: `config`, `controller`, `service`, `repository`, `model`, `web`,
`debug`.

## Development Workflow

Spec → plan → tasks → implement, for anything bigger than a small fix. `.\run test` from `C:\Users\firei\Projects`
must pass, for the template and every app on it. Commit locally as freid001 (noreply) after each change; push only
when asked. Decisions go in `docs/decisions.md`.

## Governance

This constitution overrides other practices. Amending it needs the person's agreement, a decision entry, and a version
bump. Plans that break a principle must say which one and why, in their Complexity Tracking section.

**Version**: 1.0.0 | **Ratified**: 2026-12-03 | **Last Amended**: 2026-12-03
