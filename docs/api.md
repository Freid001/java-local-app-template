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

## Answers are records

Every endpoint returns a record, and never a `Map`. Jackson writes the record as JSON, and Swagger shows its fields.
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
