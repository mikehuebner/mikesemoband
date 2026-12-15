-- YouTube videos on the home page, managed from /backstage/videos (src/server/videos.ts).
-- youtube_id: the 11-character id from the link the band pasted.
-- position: order on the home page, lowest first.
CREATE TABLE videos (
  id INTEGER PRIMARY KEY,
  youtube_id TEXT NOT NULL,
  caption TEXT NOT NULL DEFAULT '',
  position INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
