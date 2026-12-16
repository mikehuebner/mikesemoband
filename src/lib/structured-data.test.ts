// Run: pnpm test
import assert from 'node:assert/strict';

import { test } from 'vite-plus/test';

import { jsonLd } from './structured-data.ts';

test('jsonLd keeps text in the data from closing the script tag', () => {
  const tag = jsonLd({ name: '</script><script>alert(1)</script>' });
  assert.doesNotMatch(tag.children, /</);
  assert.equal(JSON.parse(tag.children).name, '</script><script>alert(1)</script>');
});
