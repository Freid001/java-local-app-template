-- Steward's second table (D22): what each run of an action really cost, so its likely cost is learnt. Steward owns it;
-- Quartermaster runs it with its own migrations and keeps it on Clear Data.
CREATE TABLE IF NOT EXISTS steward_run (
    api      TEXT NOT NULL,
    action   TEXT NOT NULL,
    settings TEXT NOT NULL,       -- the app's settings it ran under, as the app names them ('' : none)
    cost     INTEGER NOT NULL,    -- what the run spent
    ran_at   TEXT NOT NULL        -- ISO-8601 UTC
);

CREATE INDEX IF NOT EXISTS steward_run_by_action ON steward_run (api, action, settings, ran_at);
