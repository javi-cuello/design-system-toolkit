// tools/shared/slug.mjs: the one slug, and every reader that names a thing by it.
import { createRequire } from 'node:module';
import { slug } from './slug.mjs';
import { kebab } from '../component-contract/layers.mjs';
import { slug as auditSlug } from '../figma-audit/rows.mjs';
const require = createRequire(import.meta.url);
const spec = require('../snapshot/spec.cjs'), DTCG = require('../tokens/dtcg.js'), store = require('../snapshot/store.cjs');
let failed = 0;
const ok = (what, cond) => { if (!cond) failed++; console.log(`${cond ? 'ok' : 'FAIL'}  ${what}`); };

// every ASCII name slugs byte for byte as the old ASCII-only rule did, so no stored folder, token or value id moves
const old = (s) => String(s).trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const oldCamel = (s) => String(s).replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
const ascii = ['Button', '_Tag close button', 'Size=Large, Icon=True', '  x--y  ', 'Colour/textStrong', 'a.b_c', '2xl', '🌮 Spacing', '-1', String.fromCodePoint(0x26d4, 0xfe0f) + ' Deprecated', String.fromCodePoint(0x31, 0xfe0f, 0x20e3) + ' One'];
for (let i = 0; i < 2000; i++) ascii.push(Array.from({ length: 1 + (i % 12) }, (_, j) => String.fromCharCode(32 + ((i * 31 + j * 17) % 95))).join(''));
ok('an ASCII name, emoji and their selectors beside it, slugs as it always did, plain and camel-split', ascii.every((s) => slug(s) === old(s) && slug(s, { camel: true }) === oldCamel(s.trim())));
ok('…and every reader slugs through it: a component\'s folder, a value id, an audit row, a token path', ['Button', 'رنگ اصلی', 'Größe'].every((s) => spec.slug(s) === slug(s) && kebab(s) === slug(s) && auditSlug(s) === slug(s) && store.folderOf(s) === slug(s)) && DTCG.pathFor('رنگ', 'اصلی/Größe').join('.') === 'رنگ.اصلی.größe');

// a name in another script keeps its letters, marks and digits, where the old rule left nothing or one sibling's slug
ok('a name in another script keeps its letters, a mark with its letter, its digits', slug('دکمه اصلی') === 'دکمه-اصلی' && slug('बटन') === 'बटन' && slug('按钮 ٢') === '按钮-٢' && slug('Größe Klein') === 'größe-klein');
ok('…so two such names no longer collide (both were empty)', slug('دکمه') !== slug('برچسب') && slug('دکمه') !== '');
ok('…and a lossy-rename report no longer flags a letter it keeps', !DTCG.isLossy('رنگ') && DTCG.isLossy('a.b'));
process.exit(failed ? 1 : 0);
