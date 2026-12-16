// Run: pnpm test
import assert from 'node:assert/strict';

import { test } from 'vite-plus/test';

import { coveredBands } from './site.ts';

// The B-52s never show up by name. The home page winks at our Rock Lobster cover instead.
test('coveredBands never names the B-52s', () => {
  for (const band of coveredBands) assert.doesNotMatch(band, /b-?52/i);
});
