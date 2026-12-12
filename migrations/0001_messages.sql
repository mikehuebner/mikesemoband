-- Every booking form message that passed validation and Turnstile.
-- answers: the form's choices as JSON (kind, when, where).
-- status: pending (saved, email not attempted yet) → sent | failed (error holds the reason).
CREATE TABLE messages (
  id TEXT PRIMARY KEY,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  message TEXT NOT NULL,
  answers TEXT,
  country TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'sent', 'failed')),
  error TEXT
);

CREATE INDEX messages_created_at ON messages (created_at);
