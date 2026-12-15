-- vote_on: whether fans get a vote at this show. Off until the band switches it on backstage.
ALTER TABLE shows ADD COLUMN vote_on INTEGER NOT NULL DEFAULT 0;

-- Shows that already have a ballot or votes keep their vote.
UPDATE shows SET vote_on = 1 WHERE song_ids IS NOT NULL OR id IN (SELECT show_id FROM votes);
