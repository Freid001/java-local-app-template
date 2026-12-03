# Storage

[← Specs](README.md) · How: [storage.md](../docs/storage.md) · Why: D3, D9, D10

**For:** everything the app saves is in one file the user chooses, kept safe across upgrades and moves.

## Requirements

| Id | Requirement | Checked by |
|---|---|---|
| STO-1 | All data is in one SQLite file in a place the user picks: Documents, OneDrive, or anywhere through the app's own folder picker. | StorageServiceTest |
| STO-2 | Until a place is chosen, data is kept in memory, then copied into the file once one is chosen. | StoreTest |
| STO-3 | The file's location is kept in the per-user registry (Java Preferences), never in a file beside the app. | StoreTest |
| STO-4 | Moving the storage copies the data and switches to the new file without a restart. | StoreTest |
| STO-5 | Tables are made and upgraded by Flyway: the template's from `db/local-app`, the app's from `db/migration`, each with its own history table. | StoreTest |
| STO-6 | The file is copied before any pending migration runs. | StoreTest |
| STO-7 | A database from before Flyway (an app's `AppSchema`) is brought up to date and baselined, with no data lost. | StoreTest |
| STO-8 | Clear Data empties every table except settings, API keys, API call counts, migration history and the tables the app keeps. Whatever caches data hears `Store.DataCleared`. | StoreTest, SettingsControllerTest |
| STO-9 | Delete Local Storage deletes the file, and the app goes back to Setup. | StoreTest (the file); back to Setup by hand |
| STO-10 | One connection. A repository call keeps it for the whole call, so a call inside a call never waits on itself. | StoreTest |
| STO-11 | The app's SQL goes through the `DataSource` (`JdbcClient`, repositories, transactions), and it follows the file when it moves. | StoreTest |
| STO-12 | A transaction's writes all happen or none do. | StoreTest |

## Not yet

- Cloud Backup (Settings → Storage shows it as Coming Later).
- Postgres for server mode (D16).
