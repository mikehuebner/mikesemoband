-- Show-night vote (src/server/vote.ts), in its own database so booking messages and photos
-- live apart from fan data. Moved here from migrations/0002_vote.sql.
-- Times ending in _at are UTC ISO strings; starts_at and set_time are venue-local, the way
-- Bandsintown gives them.

-- The band's song list. Inactive songs stay for history but aren't offered.
CREATE TABLE songs (
  id INTEGER PRIMARY KEY,
  title TEXT NOT NULL UNIQUE COLLATE NOCASE,
  active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

-- One row per Bandsintown event a fan or the band has opened.
-- song_ids: JSON array of songs.id on the ballot (NULL until picked, by the band or at random).
-- setlist: JSON array of songs.id the band is playing anyway, in order. Random ballots skip them.
-- set_time: when voting closes, if the band picked a time (the name is from when it held the
-- band's stage time). Unset, voting closes an hour after starts_at.
-- closed_at: when the band tapped Close.
CREATE TABLE shows (
  id TEXT PRIMARY KEY,
  starts_at TEXT NOT NULL,
  venue TEXT NOT NULL,
  city TEXT NOT NULL,
  song_ids TEXT,
  setlist TEXT,
  set_time TEXT,
  closed_at TEXT,
  crowd INTEGER,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

-- device: a random ID in the fan's cookie. One vote per phone per show, final.
CREATE TABLE votes (
  show_id TEXT NOT NULL REFERENCES shows (id),
  device TEXT NOT NULL,
  song_id INTEGER NOT NULL REFERENCES songs (id),
  source TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  PRIMARY KEY (show_id, device)
);

-- "Not on the list? Suggest a song." Never counted as votes. One per phone per show;
-- a new one replaces the old. key: the cleaned-up text suggestions are counted by.
CREATE TABLE suggestions (
  show_id TEXT NOT NULL REFERENCES shows (id),
  device TEXT NOT NULL,
  text TEXT NOT NULL,
  key TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  PRIMARY KEY (show_id, device)
);
CREATE INDEX suggestions_key ON suggestions (key);

-- First time each phone opened a show's page, and from where (?from=qr, ig, ...).
CREATE TABLE visits (
  show_id TEXT NOT NULL REFERENCES shows (id),
  device TEXT NOT NULL,
  source TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  PRIMARY KEY (show_id, device)
);
