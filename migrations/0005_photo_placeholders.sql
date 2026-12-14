-- placeholder: a tiny blurred stand-in for the photo, as a data: URL, shown while the real one
-- loads (src/components/Scrapbook.tsx). Made at upload; NULL for photos from before this, which
-- get one the next time the band opens the Photos tab (src/server/photos.ts).
ALTER TABLE photos ADD COLUMN placeholder TEXT;
