// The server functions the home page and /backstage/videos call. The work is in
// src/server/videos.ts; this file checks who's asking and the input shapes.
import { createServerFn } from '@tanstack/react-start';

import { MAX_TEXT } from '@/lib/photos';
import { youtubeId } from '@/lib/videos';
import { band, sameOrigin } from '@/server/guard';
import type { Result } from '@/server/photos';
import { addVideo, backstageVideos, editVideo, homeVideos, moveVideo, removeVideo } from '@/server/videos';

const bad = () => new Error('Malformed request.');
const obj = (d: unknown) => {
  if (typeof d !== 'object' || d === null) throw bad();
  return d as Record<string, unknown>;
};
const text = (v: unknown) => {
  if (typeof v !== 'string' || v.length > MAX_TEXT) throw bad();
  return v.trim();
};
const rowId = (v: unknown) => {
  if (!Number.isInteger(v)) throw bad();
  return v as number;
};

export const homeVideosFn = createServerFn({ method: 'GET' }).handler(() => homeVideos());

export const videosFn = createServerFn({ method: 'GET' }).handler(async () => {
  await band();
  return backstageVideos();
});

// `link` is whatever the band pasted; the handler turns it into a YouTube id or says why not.
export type VideoChange =
  | { link: string; caption: string }
  | { id: number; link: string; caption: string }
  | { id: number; move: 1 | -1 }
  | { id: number; remove: true };

export const saveVideoFn = createServerFn({ method: 'POST' })
  .validator((d: unknown): VideoChange => {
    const o = obj(d);
    if (!('id' in o)) return linked(o);
    const id = rowId(o.id);
    if ('link' in o) return { id, ...linked(o) };
    if (o.move === 1 || o.move === -1) return { id, move: o.move };
    if (o.remove === true) return { id, remove: true };
    throw bad();
  })
  .handler(async ({ data }): Promise<Result> => {
    sameOrigin();
    await band();
    if ('move' in data) return moveVideo(data.id, data.move);
    if ('remove' in data) return removeVideo(data.id);
    const yt = youtubeId(data.link);
    if (!yt) return { ok: false, error: "That isn't a YouTube video link." };
    if ('id' in data) return editVideo(data.id, yt, data.caption);
    return addVideo(yt, data.caption);
  });

function linked(o: Record<string, unknown>) {
  return { link: text(o.link), caption: text(o.caption) };
}
