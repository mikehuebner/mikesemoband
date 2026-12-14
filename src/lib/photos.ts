// Photo rules shared by the pages and the server. Storage and the /img route: src/server/photos.ts.

// The only sizes /img serves. Each photo × size counts once a month against Cloudflare
// Images' free 5,000, so a fixed short list keeps anyone from burning through it.
const WIDTHS = [400, 800, 1200] as const;
type Width = (typeof WIDTHS)[number];
export const isWidth = (n: number): n is Width => WIDTHS.some((w) => w === n);

// Removed photos can be restored for this long, then they're deleted for good.
export const TRASH_DAYS = 30;

// Uploads are shrunk on the phone first (src/components/PhotoPicker.tsx), so anything
// near this is not one of ours.
export const MAX_UPLOAD = 8 * 1024 * 1024;
export const MAX_TEXT = 200;

// Photo ids are crypto.randomUUID().
export const isPhotoId = (id: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(id);

export const photoSrc = (id: string, w: Width = 800) => `/img/${id}?w=${w}`;
export const photoSrcSet = (id: string) => WIDTHS.map((w) => `${photoSrc(id, w)} ${w}w`).join(', ');

// The smallest format the browser says it can show.
export function imageFormat(accept: string | null) {
  if (accept?.includes('image/avif')) return 'image/avif';
  if (accept?.includes('image/webp')) return 'image/webp';
  return 'image/jpeg';
}

// When a removed photo is deleted for good.
export function purgeDate(removedAt: string) {
  return new Date(new Date(removedAt).getTime() + TRASH_DAYS * 24 * 60 * 60 * 1000);
}

// Moves `id` one place along `ids`, for the up and down arrows. At either end it stays put.
export function shift<T>(ids: T[], id: T, by: 1 | -1) {
  const from = ids.indexOf(id);
  const to = from + by;
  if (from < 0 || to < 0 || to >= ids.length) return ids;
  const out = [...ids];
  [out[from], out[to]] = [out[to], out[from]];
  return out;
}
