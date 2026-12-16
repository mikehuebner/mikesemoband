// Run: pnpm test
import assert from 'node:assert/strict';

import { test } from 'vite-plus/test';

import { youtubeId } from './videos.ts';

test('reads the video id from any YouTube link', () => {
  const id = 'dQw4w9WgXcQ';
  for (const link of [
    id,
    `https://www.youtube.com/watch?v=${id}`,
    `https://www.youtube.com/watch?v=${id}&t=42s`,
    `https://m.youtube.com/watch?v=${id}`,
    `youtube.com/watch?v=${id}`,
    `https://youtu.be/${id}?si=abc`,
    `https://www.youtube.com/shorts/${id}`,
    `https://www.youtube.com/live/${id}`,
    `https://www.youtube.com/embed/${id}`,
    `  https://youtu.be/${id}  `,
  ])
    assert.equal(youtubeId(link), id, link);
});

test('refuses anything that is not a YouTube video', () => {
  for (const link of [
    '',
    'not a link',
    'https://vimeo.com/123456789',
    'https://www.youtube.com/@mikesemoband',
    'https://www.youtube.com/watch?v=short',
    'https://evil.example/watch?v=dQw4w9WgXcQ',
  ])
    assert.equal(youtubeId(link), null, link);
});
