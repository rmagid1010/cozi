-- Reference only: the Worker creates this table itself on first use.
-- One row per saved answer (long format). Pivot by session_id + field.
CREATE TABLE IF NOT EXISTS answers (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  app_version TEXT NOT NULL,
  batch_id    TEXT NOT NULL,
  seq         INTEGER NOT NULL,
  session_id  TEXT NOT NULL,
  invite_code TEXT NOT NULL,
  step        TEXT NOT NULL,
  field       TEXT NOT NULL,
  value       TEXT,
  UNIQUE (batch_id, seq)
);
CREATE INDEX IF NOT EXISTS answers_session ON answers (session_id);
CREATE INDEX IF NOT EXISTS answers_field ON answers (field);
