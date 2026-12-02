-- The template's own tables (every app has them). Written to be harmless twice: a database from before Flyway
-- already has them, and is baselined at 0 so this still runs.

-- The settings: one value each (API keys too, as key/<name>), or a list's values in order in setting_values
CREATE TABLE IF NOT EXISTS settings (name TEXT PRIMARY KEY, value TEXT);
CREATE TABLE IF NOT EXISTS setting_values (setting TEXT NOT NULL, position INTEGER NOT NULL, value TEXT NOT NULL,
    PRIMARY KEY (setting, value));

-- When things last finished (e.g. a refresh), and each outside API's calls left
CREATE TABLE IF NOT EXISTS refreshes (name TEXT PRIMARY KEY, finished_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS api_usage (api TEXT PRIMARY KEY, call_limit TEXT, remaining TEXT, resets TEXT, checked_at TEXT);

-- Gone: the API Map's tables (a debug page tried and removed)
DROP TABLE IF EXISTS api_map;
DROP TABLE IF EXISTS api_map_links;
