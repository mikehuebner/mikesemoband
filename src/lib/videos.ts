// YouTube video rules shared by the pages and the server. Storage: src/server/videos.ts.

const ID = /^[A-Za-z0-9_-]{11}$/;

export const isVideoId = (id: string) => ID.test(id);

// The video id from whatever the band pastes: a watch, share, Shorts, live or embed link, or
// the bare id. Null if it isn't a YouTube video.
export function youtubeId(input: string) {
  const text = input.trim();
  if (isVideoId(text)) return text;
  let url: URL;
  try {
    url = new URL(text.includes('://') ? text : `https://${text}`);
  } catch {
    return null;
  }
  const host = url.hostname.replace(/^(www|m|music)\./, '');
  const path = url.pathname.split('/').filter(Boolean);
  let id: string | null = null;
  if (host === 'youtu.be') id = path[0] ?? null;
  else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    if (path[0] === 'watch') id = url.searchParams.get('v');
    else if (['shorts', 'live', 'embed', 'v'].includes(path[0] ?? '')) id = path[1] ?? null;
  }
  return id && isVideoId(id) ? id : null;
}

export const watchUrl = (id: string) => `https://www.youtube.com/watch?v=${id}`;
// 480×360 with black bars top and bottom, which a 16:9 crop hides. Every video has this size;
// the bigger ones are missing for some uploads.
export const thumbnailUrl = (id: string) => `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
// The no-cookie host sets no tracking cookies until someone presses play.
export const embedUrl = (id: string) => `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`;
