-- opens_before: how many minutes before the show voting opens, if the band picked that (negative: after
-- it starts). Unset, voting opens two hours before.
ALTER TABLE shows ADD COLUMN opens_before INTEGER;
