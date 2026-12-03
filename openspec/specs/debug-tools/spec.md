# debug-tools Specification

## Purpose
Developer tools (request tracing, API docs, the gallery pages and Template Overlay): present while building an app,
absent from a deployed one.

## Requirements

### Requirement: Absent when deployed
With `local-app.debug.tools: false`, none of these SHALL exist: the trace, the `Server-Timing` header, `/v3/api-docs`, `/swagger-ui.html`, the Components and Templates pages, the Template Overlay and the Debugging tab.

Checked by: `DebugToolsOffTest`

#### Scenario: Deployed
- **WHEN** the app runs with `local-app.debug.tools: false`
- **THEN** `/ui/components` and `/v3/api-docs` answer 404 and no page loads `inspect.js`

### Requirement: Tracing in config only
`local-app.debug.tracing` (default true) SHALL switch tracing, with no switch in the UI. Settings → Debugging SHALL show its state read-only.

Checked by: `TracingOffTest`, `PagesTest`

#### Scenario: Off
- **WHEN** `local-app.debug.tracing: false`
- **THEN** a job leaves no trace and no Server-Timing header is sent

### Requirement: Where traces go
A request's trace SHALL go out in `Server-Timing`, and a background job's as one `Trace:` log line. Work handed to another thread (`ApiCalls.carry`) SHALL stay in its trace.

Checked by: `ApiCallsTest`; carry: no test yet

#### Scenario: Request
- **WHEN** `GET /api/notes` reads `NoteRepository.recent` in 0.4 ms
- **THEN** its Server-Timing has `NoteRepository.recent` with dur 0.4

### Requirement: Names and times only
A trace SHALL list repository calls by name and external calls by service, route (ids as `{id}`, no query) and status, each timed, and SHALL NOT contain SQL, values, bodies, headers or keys. Requests, `@Scheduled` jobs, repositories and Spring `RestClient.Builder` calls SHALL be traced with no app code, and files, the template's pages, `/actuator` and the API docs SHALL NOT be.

Checked by: `ApiCallsTest`

#### Scenario: External call
- **WHEN** GOAL API `/fixtures/cmtlehlw7mi99lh06so58i097/lineups?key=secret` answers 200
- **THEN** the trace says `GOAL API /fixtures/{id}/lineups` and contains neither the id nor `secret`
