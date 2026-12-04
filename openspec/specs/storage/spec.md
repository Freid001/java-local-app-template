# storage Specification

## Purpose
Everything an app saves, in one SQLite file the user picks, kept safe across upgrades and moves: the DataSource,
Flyway migrations, repositories and the Storage actions.

## Requirements

### Requirement: One file the user picks
All data SHALL be in one SQLite file in a place the user picks. Until one is picked, data SHALL be kept in memory and copied into the file once it's chosen. The location SHALL be kept in the per-user registry, never in a file beside the app.

Checked by: `StoreTest`

#### Scenario: Picked later
- **WHEN** notes are saved before a place is picked, then `Documents/Notes/notes.db` is chosen
- **THEN** the notes are in that file and its path is under the app's registry node

### Requirement: Moving keeps working
Moving the storage SHALL copy the data to the new file and switch to it without a restart, and the app's `JdbcClient`, repositories and transactions SHALL follow it.

Checked by: `StoreTest`

#### Scenario: Move
- **WHEN** the file moves from Documents to OneDrive while the app runs
- **THEN** the next query reads the OneDrive file and the data is all there

### Requirement: Flyway migrations, two histories
Tables SHALL be made and upgraded by Flyway: the template's from `db/local-app` (`flyway_local_app_history`), the app's from `db/migration` (`flyway_app_history`). The file SHALL be copied before any pending migration runs, and a migration that fails SHALL change nothing.

Checked by: `StoreTest`

#### Scenario: Upgrade
- **WHEN** an app adds `V2__tags.sql` and an existing database is opened
- **THEN** a copy of the file is made, then V2 runs once and is recorded in `flyway_app_history`

### Requirement: Older databases carry on
A database from before Flyway (an app's `AppSchema`) SHALL be brought up to date and baselined with no data lost, and a database from a newer app version SHALL NOT be opened.

Checked by: `StoreTest`

#### Scenario: Pre-Flyway file
- **WHEN** a database at AppSchema version 10 is opened by an app with `V1__tables.sql`
- **THEN** its rows are kept, it's baselined, and later V-files run

### Requirement: One connection, no self-deadlock
There SHALL be one connection. A repository call SHALL keep it for the whole call, so a call inside a call never waits on itself, and a transaction's writes SHALL all happen or none.

Checked by: `StoreTest`

#### Scenario: Nested
- **WHEN** a repository call reads another repository inside a transaction
- **THEN** it completes, and an exception rolls back both writes

### Requirement: Clear and Delete
Clear Data SHALL empty every table except settings, API keys, API call counts, Steward's tables (allowances and what actions' runs cost), migration history and the app's kept tables, and SHALL publish `Store.DataCleared`. Delete Local Storage SHALL delete the file and send the app back to Setup.

Checked by: `StoreTest`, `SettingsControllerTest`

#### Scenario: Clear
- **WHEN** Clear Data runs in an app that keeps `favourites`
- **THEN** games are empty, favourites and the API key remain, and caches hear DataCleared

### Requirement: Booleans and times stored one way
SQL run with `JdbcClient` SHALL be able to store values as `Store` does, through `Sql.values`: `true` / `false` as `1` / `0`, an `Instant` as ISO-8601 text in UTC, everything else as given.

Checked by: `SqlTest`

#### Scenario: A pinned note saved now
- **WHEN** a repository saves `Sql.values(true, Instant.parse("2026-12-03T18:00:00Z"))`
- **THEN** the row holds `1` and `"2026-12-03T18:00:00Z"`
