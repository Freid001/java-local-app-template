# settings-and-keys Specification

## Purpose
The template's settings (theme, mode, the app's declared settings) and API keys: saved locally, served to the pages,
reset to defaults, and never written anywhere else.

## Requirements

### Requirement: Theme and mode
There SHALL be seven colour themes and a light, dark or auto mode (auto follows the computer). A page SHALL start in the saved mode before it draws.

Checked by: `SettingsTest`, `PagesTest`

#### Scenario: Dark
- **WHEN** mode is set to dark
- **THEN** the next page is dark from its first paint

### Requirement: Settings declared in one line
An `AppSetting` bean SHALL be saved, served in `GET /api/settings`, drawn in General (or where `.placed()` puts it), changed through `POST /api/settings/app/{key}`, and reset by Reset Default Settings. A change SHALL publish `AppSettings.Changed`.

Checked by: `AppSettingsTest`, `PagesTest`

#### Scenario: Toggle
- **WHEN** `POST /api/settings/app/sounds?value=off`
- **THEN** the answer is `{key: sounds, value: off}` and `isOn("sounds")` is false

### Requirement: Defaults from config
Every setting's default SHALL be overridable under `settings.defaults`. Defaults SHALL be saved into a new database, and Reset Default Settings SHALL put them back while keeping API keys.

Checked by: `SettingsTest`

#### Scenario: Blue by default
- **WHEN** `settings.defaults.theme: blue` and the user picked red
- **THEN** Reset makes it blue, and the saved key is still there

### Requirement: Keys tried before they're kept
Saving an API key SHALL try it first. A key that fails SHALL NOT be kept (422 with the reason), and the old key SHALL stay.

Checked by: `ApiKeysTest`, `SettingsControllerTest`

#### Scenario: Bad key
- **WHEN** a key is saved whose `check()` fails with "401 unauthorised"
- **THEN** the answer is 422 "That key didn't work, so it wasn't saved: 401 unauthorised" and the previous key remains

### Requirement: Keys stay local
API keys SHALL be kept only in the local database as `key/<name>`, read on each use (a new key works with no restart), and SHALL NOT appear in a file, log, trace or error message.

Checked by: `SettingsTest`, `ApiCallsTest`, `ApiKeysTest`

#### Scenario: Traced call
- **WHEN** an external call with `?key=abc123` is traced
- **THEN** the trace shows the path only, with no query and no key

### Requirement: Calls left
Each API's calls left (limit, remaining, reset) SHALL be recorded and shown as a usage bar.

Checked by: `settings.test.js`, `ui.test.js` (the bar); the betting app's `GoalApiClientTest` (calls left read from each answer)

#### Scenario: After a call
- **WHEN** an answer has `X-RateLimit-Remaining: 940` of 1,000
- **THEN** the usage bar shows 60 of 1,000 used
