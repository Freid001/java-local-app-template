-- api_usage held each API's calls left. Steward keeps those now (D22, its own tables), and nothing reads or writes
-- this one any more.
DROP TABLE IF EXISTS api_usage;
