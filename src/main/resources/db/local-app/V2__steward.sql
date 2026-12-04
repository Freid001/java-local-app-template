-- Steward's table (D22): each outside API's allowance as last known. Steward owns it; Quartermaster runs it with its
-- own migrations and keeps it on Clear Data (Steward depends on nothing in Quartermaster).
CREATE TABLE IF NOT EXISTS steward_allowance (
    api        TEXT PRIMARY KEY,
    call_limit INTEGER,           -- what a period gives, as the API last said (null: as declared)
    remaining  INTEGER,           -- left, as the API last said less what's been spent since (null: not said)
    resets_at  TEXT,              -- ISO-8601 UTC: when it starts again
    checked_at TEXT,              -- when the API last said
    spent      INTEGER NOT NULL DEFAULT 0   -- spent this period
);
