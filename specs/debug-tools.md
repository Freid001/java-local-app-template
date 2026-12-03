# Debug tools and tracing

[← Specs](README.md) · How: [debugging.md](../docs/debugging.md) · Why: D12, D13

**For:** while building an app, see where each request spends its time. A deployed app has none of it.

## Requirements

| Id | Requirement | Checked by |
|---|---|---|
| DBG-1 | `local-app.debug.tools` (default true) decides whether debug tools exist. With false, none of these exist: the trace, the `Server-Timing` header, `/v3/api-docs`, `/swagger-ui.html`, the Components and Templates pages, the Template Overlay, and the Debugging tab. | DebugToolsOffTest |
| DBG-2 | `local-app.debug.tracing` (default true) switches tracing on or off. It's config only, with no switch in the UI. | TracingOffTest |
| DBG-3 | Settings → Debugging shows whether tracing is on (read-only) and links to the API docs. | PagesTest |
| DBG-4 | A request's trace goes out in its `Server-Timing` header. A background job's goes out as one `Trace:` log line. | ApiCallsTest |
| DBG-5 | A trace lists repository calls by name (`NoteRepository.recent ×3`) and external calls by service, route and status, each timed. | ApiCallsTest |
| DBG-6 | Traces hold names and times only: never SQL, values, bodies, headers, query strings or keys. Ids in paths become `{id}`. | ApiCallsTest |
| DBG-7 | Requests, `@Scheduled` jobs, `@Repository` calls and calls from Spring's `RestClient.Builder` are traced with no code in the app. | ApiCallsTest |
| DBG-8 | Files, the template's own pages, errors, `/actuator` and the API docs aren't traced. | ApiCallsTest |
| DBG-9 | Work handed to another thread (`ApiCalls.carry`) stays in the same trace. | **no test yet** |

## Not yet

- When deployed: export to Grafana Cloud or OpenTelemetry, sampled, behind its own sign-in, and never in a response
  header (D12).
