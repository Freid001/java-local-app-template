# Debugging and tracing

[← Contents](../README.md)

## The switches

```yaml
local-app:
  debug:
    tools: true      # the debug tools exist at all (false for a deployed app)
    tracing: true    # requests and jobs are traced
```

- With `tools: false`, the trace beans, the `Server-Timing` header, the API docs (`/v3/api-docs`,
  `/swagger-ui.html`), the Components and Templates pages and the Template Overlay **aren't there at all**. They aren't hidden, they're left out. That's the setting for a copy
  that other people can reach.
- With `tracing: false`, the tools stay but nothing is traced.

Both are config only, with no switch in the UI. With the tools on, Settings → Debugging shows whether tracing is on,
and has the Template Overlay and a link to the API docs.

## What a trace holds

Each request and each background job is one trace:

- what it was (the URL, or the job's name), and the page that asked;
- its total time;
- every repository call, by name, with its time (`NoteRepository.recent ×3 (1.2 ms)`);
- every external API call: the service, its path with ids as `{id}`, the status and the time.

Traces never hold SQL, values, request bodies, headers, query strings or keys: only names and times.

## Seeing it in the browser

A request's trace goes out in the standard `Server-Timing` header:

1. Open DevTools (F12) → **Network**.
2. Click a request to one of the app's URLs, e.g. `/api/notes`.
3. Open **Timing**. Under **Server Timing** you'll see each repository and external call with its time.

```
NoteRepository.recent      0.4 ms
WeatherApi /v1/forecast    212 ms
```

A background job has no browser to send this to, so its trace is one log line:

```
Trace: [Notes sync] · 1200 ms · NoteRepository.save ×12 (3.1 ms) · external: Weather API /v1/forecast (290 ms)
```

## Tracing an app's own work

**Requests** and **`@Scheduled` methods** are traced by Spring itself, so nothing is needed for those.

**Repository calls** are traced automatically for every `@Repository` (see [Storage](storage.md)).

**External API calls** made with a `RestClient` built from Spring's `RestClient.Builder` are observed by Spring
itself (`http.client.requests`), so they're traced with nothing to add, under their host. To give the service a
name, pass `ApiCalls.named`:

```java
@Component
public class WeatherClient {
    private final RestClient http;

    public WeatherClient(RestClient.Builder builder, WeatherProperties props) {   // Spring's builder: observed
        this.http = builder.baseUrl(props.baseUrl())
                .observationConvention(ApiCalls.named("Weather API"))
                .build();
    }

    public Forecast today(String key) {
        return http.get().uri("/v1/forecast?key={k}", key).retrieve().body(Forecast.class);
    }
}
```

The trace shows `Weather API /v1/forecast`: the path with ids as `{id}`, never the query (so never a key).

A `RestClient` that isn't built from Spring's builder isn't observed. For that, use
`ApiCalls.restClient(baseUrl, "Weather API")`, or add `ApiCalls.recording("Weather API")` as an interceptor. Don't
add both to Spring's builder, or each call is counted twice.

For another HTTP client, record each call yourself:

```java
long t0 = System.nanoTime();
int status = send(request);
ApiCalls.record("Weather API", request.uri(), status, (System.nanoTime() - t0) / 1_000_000);
```

**Background work that isn't `@Scheduled`** (e.g. a refresh started by a button) gets a name:

```java
ApiCalls.job("Notes sync", () -> sync.run());
```

Work handed to another thread stays in the same trace:

```java
executor.submit(ApiCalls.carry(() -> fetchOne(id)));
```

With the tools off, all of these simply run the work and record nothing.

## API docs: Swagger UI

Swagger UI is at **`/swagger-ui.html`** and the OpenAPI document at `/v3/api-docs`. Only the `/api/...` URLs are
listed. See [REST API and errors](api.md) for how to document an app's endpoints.

## The log

- From an IDE or `mvn spring-boot:run`, the log goes to the console.
- In desktop mode, it goes to `~/.<publisher>/<app>/app.log`. Settings shows its path.

Log names and times. Never log keys, SQL values or response bodies.

## "Restart needed"

While you're developing, the pages check `GET /api/app/status` and show **Restart needed** once Java code,
`application.yaml` or `pom.xml` changes. Templates and static files reload on their own.

## Grafana (later)

The trace is built on Micrometer Observation, Spring's standard. If the app is ever deployed, the same observations
can be sent to Grafana Cloud (or any OpenTelemetry backend) by adding an exporter, without changing the app's code.
