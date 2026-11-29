// tools/shared/slug.mjs: the one slug, and every reader that names a thing by it.
import { createRequire } from 'node:module';
import { slug } from './slug.mjs';
import { ascii, accented, scripts, joined } from './fixtures/slug-corpus.mjs';
import { kebab } from '../component-contract/layers.mjs';
import { slug as auditSlug } from '../figma-audit/rows.mjs';
const require = createRequire(import.meta.url);
const spec = require('../snapshot/spec.cjs'), DTCG = require('../tokens/dtcg.js'), store = require('../snapshot/store.cjs');
let failed = 0;
const ok = (what, cond) => { if (!cond) failed++; console.log(`${cond ? 'ok' : 'FAIL'}  ${what}`); };

// every ASCII name slugs byte for byte as the old ASCII-only rule did, so no stored folder, token or value id moves
const old = (s) => String(s).trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const oldCamel = (s) => String(s).replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
// (the names every copy of the slug is held to: fixtures/slug-corpus.mjs)
// (a punctuation-only name is said as it slugs empty: quiet here, that line is its own case below)
const loud = console.warn; console.warn = () => {};
ok('an ASCII name, emoji and their selectors beside it, slugs as it always did, plain and camel-split', ascii.every((s) => slug(s) === old(s) && slug(s, { camel: true }) === oldCamel(s.trim())));
console.warn = loud;
ok('…and every reader slugs through it: a component\'s folder, a value id, an audit row, a token path', ['Button', 'رنگ اصلی', 'Größe'].every((s) => spec.slug(s) === slug(s) && kebab(s) === slug(s) && auditSlug(s) === slug(s) && store.folderOf(s) === slug(s)) && DTCG.pathFor('رنگ', 'اصلی/Größe').join('.') === 'رنگ.اصلی.größe');

// a name in another script keeps its letters, marks and digits, where the old rule left nothing or one sibling's slug
ok('a name in another script keeps its letters, a mark with its letter, its digits', slug('دکمه اصلی') === 'دکمه-اصلی' && slug('बटन') === 'बटन' && slug('按钮 ٢') === '按钮-٢' && slug('Größe Klein') === 'größe-klein');
ok('…so two such names no longer collide (both were empty)', slug('دکمه') !== slug('برچسب') && slug('دکمه') !== '');
ok('…and a lossy-rename report no longer flags a letter it keeps', !DTCG.isLossy('رنگ') && DTCG.isLossy('a.b'));
// accented Latin is the one break: the old rule cut a letter with a diacritic out as a separator (Größe gr-e, Café
// caf); every real project's token names were slugged both ways and none moved (2026-11-29)
const before = ['gr-e', 'caf-cr-me', 'se-al-and', 're-ble', 'd', 'na-ve-r-sum', 'stra-e'];
ok('accented Latin keeps its letters, where the old rule cut them out', accented.every((s, i) => old(s) === before[i] && slug(s) === s.normalize('NFC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '')));
ok('…every name in another script keeps a slug of its own', new Set(scripts.map((s) => slug(s))).size === scripts.length && scripts.every((s) => slug(s)));
ok('a name composed or typed as base and mark slugs alike; a zero-width joiner is gone, never a hyphen', slug(joined[0]) === slug(joined[1]) && slug(joined[2]) === 'میخواهم' && !slug(joined[3]).includes('-'));
{ const warn = console.warn, heard = []; console.warn = (l) => heard.push(l);
  const a = slug('—'), b = slug('—'), c = slug('');
  console.warn = warn;
  ok('a name with no letter or digit is said, once, its slug empty; an empty name says nothing', a === '' && b === '' && c === '' && heard.length === 1 && /slug: "—" has no letter or digit/.test(heard[0])); }
process.exit(failed ? 1 : 0);
