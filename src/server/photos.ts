// Band members and photos: details in D1 (migrations/0003_photos.sql), images in the PHOTOS
// R2 bucket under each photo's id, resized on the way out by the Images binding.
// The server functions the pages call are in src/server/photos.functions.ts.
import { env, waitUntil } from 'cloudflare:workers';

import { imageFormat, isPhotoId, isWidth, MAX_UPLOAD, shift, TRASH_DAYS } from '@/lib/photos';

export type Photo = { id: string; caption: string; alt: string; placeholder: string | null };
export type Member = { id: number; name: string; role: string; photo: string | null; placeholder: string | null };
export type Removed = { id: string; caption: string; removedAt: string };
export type Result = { ok: true } | { ok: false; error: string };

const NOW = `strftime('%Y-%m-%dT%H:%M:%fZ', 'now')`;
const PILE = 'member_id IS NULL AND removed_at IS NULL';

const pileQuery = () =>
  env.DB.prepare(`SELECT id, caption, alt, placeholder FROM photos WHERE ${PILE} ORDER BY position, created_at DESC`);
const membersQuery = () =>
  env.DB.prepare(
    `SELECT m.id, m.name, m.role, p.id AS photo, p.placeholder FROM members m
     LEFT JOIN photos p ON p.member_id = m.id AND p.removed_at IS NULL
     ORDER BY m.position, m.id`,
  );

// What the home page shows. If D1 fails, the rest of the home page still loads, with a blank
// polaroid where the photos go.
export async function homeMedia() {
  try {
    const [pile, members] = await env.DB.batch([pileQuery(), membersQuery()]);
    return { photos: pile.results as Photo[], members: members.results as Member[] };
  } catch (error) {
    console.error('Home photos and members failed to load', error);
    return { photos: [], members: [] };
  }
}

export async function backstagePhotos() {
  await purge();
  waitUntil(fillPlaceholders().catch((error: unknown) => console.error('Filling in placeholders failed', error)));
  const [pile, removed] = await env.DB.batch([
    pileQuery(),
    env.DB.prepare(
      `SELECT id, caption, removed_at AS removedAt FROM photos WHERE removed_at IS NOT NULL ORDER BY removed_at DESC`,
    ),
  ]);
  return { photos: pile.results as Photo[], removed: removed.results as Removed[] };
}

export async function backstageMembers() {
  const { results } = await membersQuery().all<Member>();
  return results;
}

// Deletes photos that have been in the trash longer than TRASH_DAYS. Runs whenever the band
// opens the Photos tab, which is often enough; nothing else needs the space back sooner.
// The rows go first, in one statement, so a restore can't slip in between and a failure can't
// leave rows pointing at deleted images. If R2 fails, the images are just left behind unused.
async function purge() {
  const cutoff = new Date(Date.now() - TRASH_DAYS * 24 * 60 * 60 * 1000).toISOString();
  const { results } = await env.DB.prepare(`DELETE FROM photos WHERE removed_at < ? RETURNING id`)
    .bind(cutoff)
    .all<{ id: string }>();
  const ids = results.map((r) => r.id);
  try {
    // R2 takes at most 1,000 keys per delete.
    for (let i = 0; i < ids.length; i += 1000) await env.PHOTOS.delete(ids.slice(i, i + 1000));
  } catch (error) {
    console.error('Deleting trashed images from R2 failed', error);
  }
}

// ---- Placeholders ----

// A 16px copy of the photo, cropped like the real one, small enough (a couple hundred bytes) to
// send inside the page. Blurred on screen, it stands in until the photo arrives. Made once per
// photo, so it costs one of Images' free 5,000 a month only in the month it's made. If Images
// fails, the photo still goes up; the Photos tab tries again later.
async function placeholderFor(id: string, bytes: ArrayBuffer) {
  try {
    const out = await env.IMAGES.input(new Blob([bytes]).stream())
      .transform({ width: 16, height: 16, fit: 'cover', gravity: 'face' })
      .output({ format: 'image/webp', quality: 50 });
    const tiny = new Uint8Array(await out.response().arrayBuffer());
    return `data:image/webp;base64,${btoa(String.fromCharCode(...tiny))}`;
  } catch (error) {
    console.error('Placeholder failed', id, error);
    return null;
  }
}

// Photos without a placeholder: ones from before placeholders, or where Images failed at upload.
// Runs in the background when the band opens the Photos tab, a few at a time, so the tab never
// waits on it. Anything it misses is tried again next time.
async function fillPlaceholders() {
  const { results } = await env.DB.prepare(
    `SELECT id FROM photos WHERE placeholder IS NULL ORDER BY created_at DESC LIMIT 10`,
  ).all<{
    id: string;
  }>();
  for (const { id } of results) {
    const original = await env.PHOTOS.get(id);
    if (!original) continue;
    const placeholder = await placeholderFor(id, await original.arrayBuffer());
    if (placeholder) await env.DB.prepare(`UPDATE photos SET placeholder = ? WHERE id = ?`).bind(placeholder, id).run();
  }
}

// ---- Photos ----

// A new pile photo goes on top. A new member photo replaces theirs, which goes to the trash.
export async function addPhoto(file: File, memberId: number | null): Promise<Result> {
  if (file.size > MAX_UPLOAD) return { ok: false, error: 'That photo is too big.' };
  const info = await env.IMAGES.info(file.stream()).catch(() => null);
  if (!info || info.format !== 'image/jpeg') return { ok: false, error: "That file isn't a photo we can use." };

  let caption = '';
  if (memberId !== null) {
    const member = await env.DB.prepare(`SELECT name FROM members WHERE id = ?`)
      .bind(memberId)
      .first<{ name: string }>();
    if (!member) return { ok: false, error: "We couldn't find that member." };
    // Not shown on the site; it's how the photo is listed in the trash.
    caption = member.name;
  }

  const id = crypto.randomUUID();
  const bytes = await file.arrayBuffer();
  await env.PHOTOS.put(id, bytes, { httpMetadata: { contentType: 'image/jpeg' } });
  const insert = env.DB.prepare(
    `INSERT INTO photos (id, member_id, caption, placeholder, position)
     VALUES (?, ?, ?, ?, (SELECT coalesce(min(position), 0) - 1 FROM photos WHERE ${PILE}))`,
  ).bind(id, memberId, caption, await placeholderFor(id, bytes));
  const replaced = env.DB.prepare(
    `UPDATE photos SET removed_at = ${NOW} WHERE member_id = ? AND removed_at IS NULL`,
  ).bind(memberId);
  try {
    await env.DB.batch(memberId === null ? [insert] : [replaced, insert]);
  } catch (error) {
    // No row points at the image, so nothing would ever delete it.
    await env.PHOTOS.delete(id);
    throw error;
  }
  return { ok: true };
}

export async function editPhoto(id: string, caption: string, alt: string): Promise<Result> {
  await env.DB.prepare(`UPDATE photos SET caption = ?, alt = ? WHERE id = ?`).bind(caption, alt, id).run();
  return { ok: true };
}

export async function movePhoto(id: string, by: 1 | -1): Promise<Result> {
  const { results } = await pileQuery().all<Photo>();
  // A stale page can ask to move a photo that's gone.
  if (!results.some((p) => p.id === id)) return { ok: true };
  const order = shift(
    results.map((p) => p.id),
    id,
    by,
  );
  await env.DB.batch(order.map((pid, i) => env.DB.prepare(`UPDATE photos SET position = ? WHERE id = ?`).bind(i, pid)));
  return { ok: true };
}

export async function removePhoto(id: string): Promise<Result> {
  await env.DB.prepare(`UPDATE photos SET removed_at = ${NOW} WHERE id = ? AND removed_at IS NULL`).bind(id).run();
  return { ok: true };
}

// Puts a photo back where it was: on top of the pile, or as its member's photo again
// (sending the one that replaced it to the trash).
export async function restorePhoto(id: string): Promise<Result> {
  const photo = await env.DB.prepare(`SELECT member_id FROM photos WHERE id = ? AND removed_at IS NOT NULL`)
    .bind(id)
    .first<{ member_id: number | null }>();
  if (!photo) return { ok: false, error: 'That photo is already gone.' };
  const restore = env.DB.prepare(
    `UPDATE photos SET removed_at = NULL,
       position = (SELECT coalesce(min(position), 0) - 1 FROM photos WHERE ${PILE})
     WHERE id = ?`,
  ).bind(id);
  if (photo.member_id === null) await restore.run();
  else
    await env.DB.batch([
      env.DB.prepare(`UPDATE photos SET removed_at = ${NOW} WHERE member_id = ? AND removed_at IS NULL`).bind(
        photo.member_id,
      ),
      restore,
    ]);
  return { ok: true };
}

// ---- Members ----

export async function addMember(name: string, role: string): Promise<Result> {
  await env.DB.prepare(
    `INSERT INTO members (name, role, position) VALUES (?, ?, (SELECT coalesce(max(position), 0) + 1 FROM members))`,
  )
    .bind(name, role)
    .run();
  return { ok: true };
}

export async function editMember(id: number, name: string, role: string): Promise<Result> {
  await env.DB.prepare(`UPDATE members SET name = ?, role = ? WHERE id = ?`).bind(name, role, id).run();
  return { ok: true };
}

export async function moveMember(id: number, by: 1 | -1): Promise<Result> {
  const members = await backstageMembers();
  if (!members.some((m) => m.id === id)) return { ok: true };
  const order = shift(
    members.map((m) => m.id),
    id,
    by,
  );
  await env.DB.batch(
    order.map((mid, i) => env.DB.prepare(`UPDATE members SET position = ? WHERE id = ?`).bind(i, mid)),
  );
  return { ok: true };
}

// Their photo goes to the trash, and restoring it later puts it on the pile.
export async function removeMember(id: number): Promise<Result> {
  await env.DB.batch([
    env.DB.prepare(
      `UPDATE photos SET removed_at = coalesce(removed_at, ${NOW}), member_id = NULL WHERE member_id = ?`,
    ).bind(id),
    env.DB.prepare(`DELETE FROM members WHERE id = ?`).bind(id),
  ]);
  return { ok: true };
}

// ---- GET /img/:id?w= ----

// A day, not forever: once a photo is deleted for good, copies in browsers and this Worker's
// cache are gone within a day. Resizing again doesn't count again against the free tier,
// which counts each photo and size once a month. The Worker's own cache only stores public
// responses; what goes to the browser is private (see sendVaried).
const CACHE = 'public, max-age=86400';

// A square crop centred on faces, in the best format the browser takes. Removed photos still
// load, for the trash.
export async function servePhoto(request: Request, id: string) {
  const url = new URL(request.url);
  const width = Number(url.searchParams.get('w'));
  if (!isPhotoId(id) || !isWidth(width)) return new Response('Not found', { status: 404 });

  const format = imageFormat(request.headers.get('Accept'));
  const key = new Request(`${url.origin}/img/${id}?w=${width}&f=${encodeURIComponent(format)}`);
  const cache = await caches.open('photos');
  const cached = await cache.match(key);
  if (cached) return sendVaried(cached);

  const original = await env.PHOTOS.get(id);
  if (!original) return new Response('Not found', { status: 404 });
  const bytes = await original.arrayBuffer();

  try {
    const out = await env.IMAGES.input(new Blob([bytes]).stream())
      .transform({ width, height: width, fit: 'cover', gravity: 'face' })
      .output({ format, quality: 80 });
    const res = out.response({ headers: { 'Cache-Control': CACHE } });
    await cache.put(key, res.clone());
    return sendVaried(res);
  } catch (error) {
    // Past the free monthly limit, or Images is having a moment: send the stored copy, briefly
    // cached, rather than a broken picture.
    console.error('Image resize failed', id, width, error);
    return new Response(bytes, { headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'public, max-age=3600' } });
  }
}

// The format depends on the browser's Accept header but the URL doesn't say which, and shared
// caches (Cloudflare's included) ignore Vary: Accept. So only the browser may keep a copy.
function sendVaried(res: Response) {
  const out = new Response(res.body, res);
  out.headers.set('Vary', 'Accept');
  // Immutable: an id and width always give the same picture (a new photo gets a new id), so a
  // reload needn't ask again.
  out.headers.set('Cache-Control', 'private, max-age=86400, immutable');
  return out;
}
