// Run: pnpm test
import assert from 'node:assert/strict';

import { test } from 'vite-plus/test';

import { wrap } from './motion.ts';

// The band tapes loop by keeping their scroll position around the middle copy.
test('wrap keeps a position within half a copy of the middle', () => {
  const w = 1000;
  for (const [pos, want] of [
    [0, 1000],
    [499.5, 1499.5],
    [500, 500],
    [1000, 1000],
    [1499.5, 1499.5],
    [1500, 500],
    [2400, 1400],
  ]) {
    assert.equal(wrap(pos, w), want, `wrap(${pos})`);
  }
});
