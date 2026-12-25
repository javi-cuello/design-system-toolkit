// The slug written into Figma's scripts answers as its owner, and a block that differs is refused (sync-mode-slug.mjs).
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { FILES, TEXT, written } from './sync-mode-slug.mjs';

const { slug } = createRequire(import.meta.url)('./modes.cjs'), mine = new Function(`${TEXT} return modeSlug;`)();
const names = ['Dark', 'dark', 'High contrast', 'highContrast', 'high-contrast', '-1', '- 1', 'ÉTÉ', '🌮 Dark', 'Default - 2', 'a\u200Db', 'x\uFE0Fy', '!'];
assert.deepEqual(names.map((n) => mine(n)), names.map((n) => slug(n) || ''), 'each name slugs as modes.cjs slugs it');
const held = '/* mode-slug generated start */ stale /* mode-slug generated end */';
assert.ok(written(held).includes(TEXT) && written(written(held)) === written(held), 'a stale block is written over, a current one left');
for (const src of ['no block', held + held]) assert.throws(() => written(src), /not one mode-slug block/);
assert.equal(new Set(FILES).size, FILES.length);
console.log('sync-mode-slug: all passed');
