-- Band members and photos, managed from /backstage (src/server/photos.ts).
-- Each photo's image is in the PHOTOS R2 bucket under the photo's id.

-- position: order on the home page, lowest first.
CREATE TABLE members (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  role TEXT NOT NULL,
  position INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

INSERT INTO members (name, role, position) VALUES
  ('Kit Paul', 'Vocals', 1),
  ('Jess Hope', 'Vocals', 2),
  ('Daniel Mould', 'Guitar', 3),
  ('David Glass', 'Guitar', 4),
  ('Bret Neuman', 'Bass', 5),
  ('Mike Huebner', 'Drums', 6);

-- member_id NULL: one of the pile of photos at the top of the home page, ordered by position.
-- Otherwise that member's photo; a member has at most one that isn't removed.
-- alt: what's in the photo, for screen readers and search engines.
-- removed_at: in the trash. Restorable for 30 days, then the row and the image are deleted.
CREATE TABLE photos (
  id TEXT PRIMARY KEY,
  member_id INTEGER REFERENCES members (id) ON DELETE SET NULL,
  caption TEXT NOT NULL DEFAULT '',
  alt TEXT NOT NULL DEFAULT '',
  position INTEGER NOT NULL DEFAULT 0,
  removed_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX photos_member ON photos (member_id, removed_at);
