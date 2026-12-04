-- One row per saved answer. Long format: pivot by session_id + field in a spreadsheet.
CREATE TABLE IF NOT EXISTS results (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  batch_id    TEXT NOT NULL,
  seq         INTEGER NOT NULL,
  session_id  TEXT NOT NULL,
  invite_code TEXT NOT NULL,
  first_idea  TEXT,
  idea        TEXT NOT NULL,
  step        TEXT NOT NULL,
  field       TEXT NOT NULL,
  value       TEXT,
  UNIQUE (batch_id, seq)
);
CREATE INDEX IF NOT EXISTS results_session ON results (session_id);
