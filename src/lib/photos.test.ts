// Run: pnpm test
import assert from 'node:assert/strict';

import { test } from 'vite-plus/test';

import { imageFormat, isPhotoId, isWidth, photoSrcSet, purgeDate, shift } from './photos.ts';

test('serves only the listed sizes', () => {
  assert.ok(isWidth(800));
  assert.ok(!isWidth(801));
  assert.ok(!isWidth(Number.NaN));
});

test('picks the smallest format the browser accepts', () => {
  assert.equal(imageFormat('image/avif,image/webp,*/*'), 'image/avif');
  assert.equal(imageFormat('image/webp,*/*'), 'image/webp');
  assert.equal(imageFormat('*/*'), 'image/jpeg');
  assert.equal(imageFormat(null), 'image/jpeg');
});

test('only accepts UUID photo ids', () => {
  assert.ok(isPhotoId(crypto.randomUUID()));
  assert.ok(!isPhotoId('../secrets'));
  assert.ok(!isPhotoId(''));
});

test('srcset lists every size', () => {
  const id = crypto.randomUUID();
  assert.equal(photoSrcSet(id), `/img/${id}?w=400 400w, /img/${id}?w=800 800w, /img/${id}?w=1200 1200w`);
});

test('removed photos are deleted 30 days later', () => {
  assert.equal(purgeDate('2026-01-01T12:00:00.000Z').toISOString(), '2026-01-31T12:00:00.000Z');
});

test('moving swaps with the neighbour, and stops at the ends', () => {
  assert.deepEqual(shift(['a', 'b', 'c'], 'b', -1), ['b', 'a', 'c']);
  assert.deepEqual(shift(['a', 'b', 'c'], 'b', 1), ['a', 'c', 'b']);
  assert.deepEqual(shift(['a', 'b', 'c'], 'a', -1), ['a', 'b', 'c']);
  assert.deepEqual(shift(['a', 'b', 'c'], 'c', 1), ['a', 'b', 'c']);
  assert.deepEqual(shift(['a', 'b'], 'x', 1), ['a', 'b']);
});
