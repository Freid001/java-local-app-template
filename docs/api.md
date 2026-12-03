# REST API and errors

[← Contents](../README.md)

The pages talk to the server through JSON endpoints under `/api`. Pages (HTML) aren't part of the API.

## The template's endpoints

| Method | Path | What it does |
|---|---|---|
| GET | `/api/settings` | Everything Setup and Settings show: theme, mode, keys, storage, the app's settings |
| POST | `/api/settings/keys/{name}` | Save an API key (tried first: 422 if it doesn't work) or remove it (blank) |
| POST | `/api/settings/keys/{name}/check` | Try the saved key: works or not, and calls left |
| POST | `/api/settings/theme?key=` | Pick the colour theme |
| POST | `/api/settings/mode?key=` | Light, dark or auto |
| POST | `/api/settings/reset` | Reset Default Settings |
| POST | `/api/settings/app/{key}?value=` | Change one of the app's `AppSetting`s |
| GET | `/api/settings/storage` | Where the data is kept, its size, whether it's set up |
| POST | `/api/settings/storage` | Choose or move the storage place |
| POST | `/api/settings/storage/clear` | Clear Data |
| POST | `/api/settings/storage/delete` | Delete Local Storage |
| GET | `/api/settings/storage/places` | Suggested places (Documents, OneDrive...) |
| GET / POST | `/api/settings/storage/folders` | The folder picker: list a folder, or make a new one |
| GET | `/api/app/status` | Whether code changed since start ("Restart needed", while developing) |

With the debug tools on, open **Swagger UI** at `/swagger-ui.html` to see every endpoint, including the app's own,
with its fields and examples, and to try them out. The raw OpenAPI document is at `/v3/api-docs`.

## One format for every answer

Every successful `/api` answer has the same top level (decision D21), in camelCase:

```json
{ "data": { "city": "Leeds", "highC": 9, "lowC": 3 },
  "meta": { "asOf": "2026-12-03T09:00:00Z", "source": "Example Weather API",
            "usage": { "spent": 2, "left": 478, "resetsAt": "2027-01-01T00:00:00Z" },
            "warnings": ["Stopped: no credits left this month"] } }
```

- **`data`** is always there, and always an object: a record, or for a list `{"items": [...]}` (`Items.of(list)`).
- **A list that pages** (`Page.of(...)`) also has Google's paging names beside `items`: `totalItems`, `itemsPerPage`,
  `pageIndex` (from 1) and `totalPages`. Ask for a page with `?pageIndex=2&itemsPerPage=50` (at most 500).
- **`meta`** says only what applies, and is left out when there's nothing: `asOf` (when the data was fetched),
  `source` (where from), `usage` (calls spent, left, and when they reset), `warnings` (why it's only part of what
  was asked).
- **No `status`** in the body: the HTTP status says it. **Errors** aren't answers: they're Problem Details (below).

In a controller, return `ApiAnswer<YourRecord>`, so Swagger shows the record's shape inside `data`:

```java
@GetMapping("/api/forecast/{city}")
public ApiAnswer<Forecast> forecast(@PathVariable String city) {
    Saved<Forecast> f = forecasts.saved(city);
    return ApiAnswer.of(f.value(), Meta.none().source("Example Weather API").asOf(f.fetchedAt()));
}
```

Every `ApiAnswer` carries the `Api-Answer: 1` header. The kit's `App.getJson` / `App.sendJson` hand the page the
`data`, and `App.getAnswer` gives `{data, meta}` (for a footer's "Updated 2 minutes ago · Source: Example Weather API"). An
answer not in the format yet (an app still moving) comes through as it is. `ApiDocsTest` fails on an `/api` endpoint
that doesn't answer an `ApiAnswer`.

**Why this way:** one predictable top level, in the style of Google's JSON Style Guide (`data`, `items`, its paging
names), with errors in the newer standard Spring already produces; `meta` instead of envelope fields nobody reads.
No API versioning while the pages and the API ship together; Spring Framework 7's built-in versioning when there are
outside callers.

## Answers are records

Every answer's `data` is a record (or `Items` / `Page` of records), and never a `Map` or JSON put together by hand
(Spring's Jackson writes it; Quartermaster's own `Json` was removed in 0.4.0). `GET /api/settings` is the one exception: its `data` is a map,
since apps add their own parts to it. Jackson writes the record as JSON, and Swagger shows its fields.
The template's are in `model/SettingsApi`. Put an app's records next to its controller, or in its `model` package.

```java
@Schema(description = "A note as the page shows it")
public record NoteView(
        @Schema(example = "42") long id,
        @Schema(example = "Shopping") String title,
        @Schema(description = "When it was last saved", example = "2026-12-03T09:15:00Z") String savedAt) {
}
```

To add a field to an existing answer and keep the JSON flat, use `@JsonUnwrapped`:

```java
public record KeySaved(@JsonUnwrapped KeyStatus key, boolean ready) { }
// {"name":"goal-api","label":"GOAL API",...,"ready":true}
```

## Documenting a controller

Give each controller a `@Tag`, and each endpoint an `@Operation` with a summary, a description and example values:

```java
@RestController
@Tag(name = "Notes", description = "The user's notes: list, read and save them.")
public class NotesApiController {
    private final NoteService notes;

    public NotesApiController(NoteService notes) {
        this.notes = notes;
    }

    @Operation(summary = "Recent notes", description = "Newest first.",
            parameters = @Parameter(name = "limit", description = "How many", example = "20"))
    @GetMapping("/api/notes")
    public List<NoteView> recent(@RequestParam(defaultValue = "20") int limit) {
        return notes.recent(limit);
    }

    @Operation(summary = "One note", description = "404 if there's no such note.")
    @GetMapping("/api/notes/{id}")
    public NoteView one(@PathVariable long id) {
        return notes.find(id);
    }
}
```

## Errors: ProblemDetail

Errors use the standard format (RFC 9457, `application/problem+json`):

```json
{"type": "about:blank", "title": "Bad Request", "status": 400,
 "detail": "Invalid id: ../x", "instance": "/api/notes/../x"}
```

`ApiErrors` maps exceptions to responses, so controllers only throw:

| Throw | Status | When |
|---|---|---|
| `IllegalArgumentException` | 400 | Bad input: an unknown code, a malformed id |
| `IllegalStateException` | 503 | An outside API refused or is down |
| `ErrorResponseException` | its own | Anything else, with its own status and message |

```java
public NoteView find(long id) {
    return repository.find(id).map(NoteView::of).orElseThrow(() ->
            new ErrorResponseException(HttpStatus.NOT_FOUND,
                    ProblemDetail.forStatusAndDetail(HttpStatus.NOT_FOUND, "No note " + id), null));
}
```

The page script reads `detail` and shows it in a toast: `App.sendJson(...)` rejects with that message.

Error messages say what went wrong in plain words. They never contain keys, SQL or a stack trace.
