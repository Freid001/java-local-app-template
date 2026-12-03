# Settings and API keys

[← Specs](README.md) · How: [extending.md](../docs/extending.md), [configuration.md](../docs/configuration.md) · Why: D2, D4

**For:** the user sets the app up their way and enters their own API keys, safely, with nothing in files.

## Settings

| Id | Requirement | Checked by |
|---|---|---|
| SETG-1 | Settings has General (Preferences: theme, mode and the app's settings; Debugging), Storage, API Keys, then the app's own cards. | PagesTest |
| SETG-2 | Seven colour themes, and light, dark or auto mode (auto follows the computer). A page starts in the saved mode before it draws, with no white flash. | SettingsTest, PagesTest |
| SETG-3 | An `AppSetting` declared in one line is saved, served in `GET /api/settings`, drawn in General (or wherever `.placed()` puts it), changed through `POST /api/settings/app/{key}`, and reset. | AppSettingsTest, PagesTest |
| SETG-4 | A change to an `AppSetting` is announced (`AppSettings.Changed`), so whatever keeps it in memory can update. | **no test yet** |
| SETG-5 | Every setting's default can be overridden in `application.yaml` under `settings.defaults`. Defaults are saved into a new database. | SettingsTest |
| SETG-6 | Reset Default Settings puts every setting back to its default but keeps the API keys. | SettingsTest |
| SETG-7 | Settings and keys are read only through the template's services (`Settings`, `AppSettings`, `ApiKeys`), never straight from the table. | review |

## API keys

| Id | Requirement | Checked by |
|---|---|---|
| KEY-1 | Each `ApiKey` bean gets a masked box with Show, Save and Remove, and an ⓘ pop-up with what it's used for, its plans and where to get a key. | PagesTest |
| KEY-2 | Save tries the key first. A key that doesn't work isn't kept, and the old one stays (422, with the reason). | ApiKeysTest, SettingsControllerTest |
| KEY-3 | Keys are kept only in the local database (`key/<name>`). They never appear in a file, log, trace or error message. | SettingsTest (stored as `key/<name>`); not in traces: ApiCallsTest |
| KEY-4 | A new key works at once, with no restart: it's read on each use. | **no test yet** |
| KEY-5 | Each API's calls left (limit, remaining, resets) are recorded and shown as usage bars. | by hand |

## Not yet

- When deployed: send only the masked preview, never the full key (D16).
- Keys per user (D17).
