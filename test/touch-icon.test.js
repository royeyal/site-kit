import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { touchIcon } from '../src/vite/touch-icon.js';

test('the picture itself is in the page', async (t) => {
  const publicDir = await mkdtemp(join(tmpdir(), 'site-kit-'));
  t.after(() => rm(publicDir, { recursive: true }));
  await writeFile(join(publicDir, 'apple-touch-icon.png'), 'a picture');
  const plugin = touchIcon();
  plugin.configResolved({ publicDir });

  const page = '<link rel="apple-touch-icon" href="/apple-touch-icon.png" />';
  assert.equal(
    plugin.transformIndexHtml(page),
    `<link rel="apple-touch-icon" href="data:image/png;base64,${btoa('a picture')}" />`
  );
  assert.throws(() => plugin.transformIndexHtml('<p>'), /apple-touch-icon/);
});
