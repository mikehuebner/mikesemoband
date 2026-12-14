-- The band's song list, from the song-choices spreadsheet (December 2026).
-- Copied from migrations/0004_songs.sql. On a fresh database the switch-off step below does nothing;
-- it's kept so both copies stay identical.
-- Songs on the spreadsheet's "Backburner" list are left out on purpose.

INSERT OR IGNORE INTO songs (title) VALUES
  ('Basket Case'),
  ('Bleed American'),
  ('Check Yes, Juliet'),
  ('Dammit'),
  ('Dance, Dance'),
  ('Dear Maria, Count Me In'),
  ('Empty Space'),
  ('Girl''s Not Grey'),
  ('Hands Down'),
  ('Helena'),
  ('I Write Sins Not Tragedies'),
  ('If You Can''t Hang'),
  ('In Circles'),
  ('In Too Deep'),
  ('Jamie All Over'),
  ('King for a Day'),
  ('MakeDamnSure'),
  ('Misery Business'),
  ('Mr. Brightside'),
  ('My Friends Over You'),
  ('Ocean Avenue'),
  ('One Armed Scissor'),
  ('Reinventing Your Exit'),
  ('Rock Lobster'),
  ('Savior'),
  ('Stacy''s Mom'),
  ('Sweetness'),
  ('The Anthem'),
  ('The Kill'),
  ('The Quiet Things That No One Ever Knows'),
  ('Understanding in a Car Crash'),
  ('Until the Day I Die');

UPDATE songs SET active = (title IN (
  'Basket Case', 'Bleed American', 'Check Yes, Juliet', 'Dammit', 'Dance, Dance',
  'Dear Maria, Count Me In', 'Empty Space', 'Girl''s Not Grey', 'Hands Down', 'Helena',
  'I Write Sins Not Tragedies', 'If You Can''t Hang', 'In Circles', 'In Too Deep', 'Jamie All Over',
  'King for a Day', 'MakeDamnSure', 'Misery Business', 'Mr. Brightside', 'My Friends Over You',
  'Ocean Avenue', 'One Armed Scissor', 'Reinventing Your Exit', 'Rock Lobster', 'Savior',
  'Stacy''s Mom', 'Sweetness', 'The Anthem', 'The Kill', 'The Quiet Things That No One Ever Knows',
  'Understanding in a Car Crash', 'Until the Day I Die'
));
