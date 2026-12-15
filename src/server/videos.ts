// YouTube videos for the home page, in D1 (migrations/0006_videos.sql). Only the id and a
// caption are stored; YouTube hosts the video and its thumbnail.
// The server functions the pages call are in src/server/videos.functions.ts.
import { env } from 'cloudflare:workers';

import { shift } from '@/lib/photos';
import type { Result } from '@/server/photos';

export type Video = { id: number; youtubeId: string; caption: string };

const listQuery = () => env.DB.prepare(`SELECT id, youtube_id AS youtubeId, caption FROM videos ORDER BY position, id`);

// If D1 fails, the rest of the home page still loads, with placeholders where the videos go.
export async function homeVideos() {
  try {
    const { results } = await listQuery().all<Video>();
    return results;
  } catch (error) {
    console.error('Home videos failed to load', error);
    return [];
  }
}

export async function backstageVideos() {
  const { results } = await listQuery().all<Video>();
  return results;
}

export async function addVideo(youtubeId: string, caption: string): Promise<Result> {
  await env.DB.prepare(
    `INSERT INTO videos (youtube_id, caption, position) VALUES (?, ?, (SELECT coalesce(max(position), 0) + 1 FROM videos))`,
  )
    .bind(youtubeId, caption)
    .run();
  return { ok: true };
}

export async function editVideo(id: number, youtubeId: string, caption: string): Promise<Result> {
  await env.DB.prepare(`UPDATE videos SET youtube_id = ?, caption = ? WHERE id = ?`).bind(youtubeId, caption, id).run();
  return { ok: true };
}

export async function moveVideo(id: number, by: 1 | -1): Promise<Result> {
  const videos = await backstageVideos();
  if (!videos.some((v) => v.id === id)) return { ok: true };
  const order = shift(
    videos.map((v) => v.id),
    id,
    by,
  );
  await env.DB.batch(order.map((vid, i) => env.DB.prepare(`UPDATE videos SET position = ? WHERE id = ?`).bind(i, vid)));
  return { ok: true };
}

// No trash: putting a video back is just pasting its link again.
export async function removeVideo(id: number): Promise<Result> {
  await env.DB.prepare(`DELETE FROM videos WHERE id = ?`).bind(id).run();
  return { ok: true };
}
