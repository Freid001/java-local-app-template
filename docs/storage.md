# Storage: database, migrations, repositories

[← Contents](../README.md)

## The database

Everything an app saves goes in **one SQLite file**. The user picks where in Setup or Settings → Storage. Until
then, data is kept in memory and copied into the file once it's chosen.

`Store` (in `repository`) owns the file. It provides the app's `DataSource`, which Spring Boot uses to build the
`JdbcClient` and the transaction manager. An app never opens a connection of its own.

```mermaid
flowchart LR
    R[App's @Repository] --> J[JdbcClient]
    J --> DS["DataSource (switches files)"]
    DS --> H["Hikari: 1 connection"]
    H --> F[(notes.db)]
    S[Settings → Storage: Move] -. switchTo .-> DS
```

Design points:

- **One connection.** SQLite has one writer at a time, so whatever holds the connection (a transaction or a
  repository call) keeps it until it's done, and other work waits its turn.
- **The file can move while the app runs.** The DataSource switches to the new file, and the code using it doesn't
  notice.
- **A backup before each upgrade.** If any migration is pending, the file is copied first.

## Tables: Flyway migrations

An app's tables are numbered SQL files in `src/main/resources/db/migration`:

```
db/migration/
  V1__tables.sql
  V2__note_tags.sql
```

```sql
-- V1__tables.sql
CREATE TABLE notes (id INTEGER PRIMARY KEY, title TEXT NOT NULL, body TEXT, saved_at TEXT NOT NULL);
CREATE INDEX notes_by_date ON notes (saved_at);

-- V2__note_tags.sql
ALTER TABLE notes ADD COLUMN tags TEXT;
```

Rules:

- Never edit a file once it has shipped. A change is always a new file with the next number.
- The template's own migrations live in `db/local-app`, with a separate history table
  (`flyway_local_app_history`). The app's history table is `flyway_app_history`, so their numbers never clash.
- The template's tables are made first: `settings`, `setting_values`, `refreshes` and `api_usage`.

### Apps from before Flyway: `AppSchema`

Older apps declared their tables in an `AppSchema` bean, versioned with SQLite's `user_version`. That still works.
It runs first, then Flyway carries on. To move an app to Flyway:

1. Put its current tables in `db/migration/V1__tables.sql`, written so they're harmless to run twice
   (`CREATE TABLE IF NOT EXISTS`).
2. Make the `AppSchema` return `newDatabases() == false`. It then only brings an old database up to its last
   version.

Flyway is set to `baselineOnMigrate` at version 0, so an existing database still gets `V1`.

## Repositories

All SQL lives in `@Repository` classes in the app's `repository` package, one per area, using Spring's `JdbcClient`:

```java
@Repository
public class NoteRepository {
    private final JdbcClient db;

    public NoteRepository(JdbcClient db) {
        this.db = db;
    }

    public List<Note> recent(int limit) {
        return db.sql("SELECT id, title, body, saved_at FROM notes ORDER BY saved_at DESC LIMIT :limit")
                .param("limit", limit)
                .query(Note.class)          // maps columns to the record's components
                .list();
    }

    public Optional<Note> find(long id) {
        return db.sql("SELECT id, title, body, saved_at FROM notes WHERE id = ?")
                .param(id)
                .query(Note.class)
                .optional();
    }

    public void save(Note n) {
        db.sql("INSERT OR REPLACE INTO notes (id, title, body, saved_at) VALUES (?, ?, ?, ?)")
                .params(n.id(), n.title(), n.body(), n.savedAt())
                .update();
    }
}
```

```java
public record Note(long id, String title, String body, String savedAt) {
}
```

With no extra code, every `@Repository` gets these from `RepositorySupport`:

- **The connection is kept for the whole call.** A repository that calls another, or a query run while reading
  another's rows, doesn't wait on itself.
- **Each call is traced by its name,** e.g. `NoteRepository.recent (0.4 ms)`. The SQL and its values are never
  traced. See [Debugging](debugging.md).

The template's own `SettingsRepository` is a working example.

Repositories hold SQL only. Rules and combining data belong in a service.

## Transactions

When several writes must all happen or none of them, run them in one transaction:

```java
store.transaction(() -> {
    notes.save(note);
    tags.replace(note.id(), note.tags());
});
```

Settings has the same thing for settings that go together: `settings.transaction(() -> { ... })`.

Keep transactions short. While one runs, it holds the only connection.

## Clear Data, Delete, Move

Settings → Storage offers:

| Action | What happens |
|---|---|
| **Move** | Copies the database to the new place and switches to it |
| **Clear Data** | Empties every table except the settings, API keys, today's API call counts, the migration history, and what the app keeps |
| **Delete Local Storage** | Deletes the file. The app goes back to Setup |

To keep some of the app's tables through Clear Data (e.g. favourites), return them from an `AppSchema`'s
`keptOnClear()`.

Anything the app holds in memory should forget it when the data is cleared:

```java
@EventListener
void cleared(Store.DataCleared e) {
    cache.clear();
}
```

## Small helpers

`Store` also records when something last finished, and an API's remaining calls:

```java
store.markRefreshed("notes-sync", Instant.now());
store.refreshedAt("notes-sync");          // Optional<Instant>
store.saveUsage("weather-api", Map.of("remaining", "940", "limit", "1000"));
```

**Booleans and times:** SQLite has no boolean or time types, so `Sql.values(...)` stores them one way, the way
`Store` keeps its own: `true` / `false` as `1` / `0`, an `Instant` as ISO-8601 text in UTC. `Sql.map` turns a row
reader into a `RowMapper`, and `Sql.first` gives a query's first row, if any:

```java
db.sql("UPDATE notes SET pinned = ?, saved_at = ? WHERE id = ?").params(Sql.values(true, Instant.now(), id)).update();
Optional<String> title = Sql.first(db.sql("SELECT title FROM notes WHERE id = ?").params(Sql.values(id))
        .query(Sql.map(rs -> rs.getString(1))).list());
```

The older `store.update / query / first` helpers are **internal since 0.2.0** (they were deprecated in 0.1.0): `Store` uses them for its own tables only. An app runs all its SQL in repositories with `JdbcClient`.
