// node --test tools/tokens/test-from-css.mjs — a project's stylesheets as its tokens file.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { fromCss } from './from-css.mjs';
import { writeDtcg } from './from-snapshot.mjs';
import { tokensPlan } from '../component-contract/to-figma-tokens.mjs';

const of = (...css) => fromCss(css.map((text, i) => ({ name: `${i}.css`, text })));
const at = (t, prop) => { for (const [collection, c] of Object.entries(t.collections)) if (c.types[prop.slice(2)]) return { collection, type: c.types[prop.slice(2)], values: Object.fromEntries(c.modes.map((m) => [m, c.values[m][prop.slice(2)]])), alias: Object.fromEntries(c.modes.filter((m) => c.alias[m][prop.slice(2)]).map((m) => [m, c.alias[m][prop.slice(2)]])) }; return null; };
const gap = (r, prop) => r.gaps.filter((g) => g.at === prop).map((g) => g.why).join(' | ');
const has = (r, prop, re) => { assert.equal(at(r.tokens, prop), null, `${prop} written`); assert.match(gap(r, prop), re); };

test('root tokens: the type each value states, the name as the code writes it, no group guessed', () => {
  const r = of(':root { --color-ink: #161616; --veil: rgb(0 0 0 / 50%); --space-4: 16px; --lead: 1.5; --gap: 1.5rem; --face: "Inter" }');
  assert.deepEqual(at(r.tokens, '--color-ink'), { collection: ':root', type: 'COLOR', values: { ':root': '#161616' }, alias: {} });
  assert.equal(at(r.tokens, '--veil').values[':root'], 'rgb(0 0 0 / 0.5)');
  assert.deepEqual(['--space-4', '--lead', '--gap'].map((p) => at(r.tokens, p).values[':root']), [16, 1.5, 24]);
  assert.deepEqual([at(r.tokens, '--face').type, at(r.tokens, '--face').values[':root']], ['STRING', 'Inter']);
  assert.deepEqual(r.tokens.collections[':root'].codeSyntax['color-ink'], { WEB: 'var(--color-ink)' });
  // (the file's FLOAT holds no unit, and the token build writes one as a length: a plain number is said)
  assert.deepEqual(r.gaps.map((g) => [g.at, g.kind]), [['--lead', 'number']]);
});

test('a value whose type its CSS does not state is a named gap; @property states it', () => {
  const r = of('@property --w { syntax: "<length>"; inherits: true; initial-value: 4px } @property --n { syntax: "<number>"; inherits: true; initial-value: 0 } :root { --fonts: Inter, sans-serif; --t: 200ms; --p: 50%; --n: 4px; --sum: calc(1px + 2px); --e: }');
  for (const p of ['--fonts', '--t', '--p', '--sum', '--e']) has(r, p, /type/);
  has(r, '--n', /<number>/);
  assert.deepEqual(r.tokens._meta.unstated, { gaps: r.gaps, assisted: {} });
  assert.equal(at(r.tokens, '--w').values[':root'], 4);
});

test('var() is an alias with the value it comes to; a cycle and a missing target are named gaps', () => {
  const r = of(':root { --a: var(--b); --b: var( --c ); --c: #fff; --x: var(--y); --y: var(--x); --z: var(--x); --m: var(--nope); --f: var(--c, red); --k: calc(var(--c) * 2) }');
  assert.deepEqual(at(r.tokens, '--a'), { collection: ':root', type: 'COLOR', values: { ':root': '#ffffff' }, alias: { ':root': 'b' } });
  has(r, '--x', /cycle/); has(r, '--y', /cycle/); has(r, '--z', /--x/); has(r, '--m', /--nope/); has(r, '--k', /type/);
  assert.deepEqual(at(r.tokens, '--f').alias, { ':root': 'c' });
  assert.match(gap(r, '--f'), /fallback/);
});

test('a colour scheme and an attribute of one theme are one collection, its modes the code\'s', () => {
  const r = of(':root { --bg: #fff; --ink: #000; --s: 4px; --on: var(--bg) } @media (prefers-color-scheme: dark) { :root:not([data-theme="light"]) { --bg: #111 } } [data-theme="dark"] { --bg: #111 }');
  assert.deepEqual(at(r.tokens, '--bg'), { collection: 'theme', type: 'COLOR', values: { light: '#ffffff', dark: '#111111' }, alias: {} });
  assert.equal(r.tokens.collections.theme.defaultMode, 'light');
  assert.equal(at(r.tokens, '--ink').collection, ':root');
  assert.deepEqual(at(r.tokens, '--on').alias, { ':root': 'bg' });
});

test('an attribute that is no theme is a collection of its name; the root\'s mode is named only where the code names it', () => {
  const css = ':root, [data-density="cosy"] { --pad: 16px; --row: var(--pad) } [data-density="tight"] { --pad: 8px }';
  const r = of(css);
  assert.deepEqual(at(r.tokens, '--pad'), { collection: 'density', type: 'FLOAT', values: { cosy: 16, tight: 8 }, alias: {} });
  const bare = of(':root { --pad: 16px } [data-density="tight"] { --pad: 8px }');
  assert.deepEqual(at(bare.tokens, '--pad').values, { ':root': 16, tight: 8 });
  assert.match(gap(bare, 'density'), /no name/);
});

test('a class is a mode only where its rule states its color-scheme', () => {
  assert.deepEqual(at(of(':root{--bg:#fff} .night{color-scheme:dark;--bg:#000}').tokens, '--bg').values, { ':root': '#ffffff', dark: '#000000' });
  const r = of(':root{--bg:#fff} .night{--bg:#000}');
  assert.deepEqual(at(r.tokens, '--bg').values, { ':root': '#ffffff' });
  assert.match(gap(r, '--bg'), /\.night/);
});

test('the cascade: the later rule, the heavier selector, !important; layers and a contested mode are gaps', () => {
  const v = (css) => at(of(css).tokens, '--a')?.values[':root'];
  assert.equal(v(':root{--a:1px} :root{--a:2px}'), 2);
  assert.equal(v(':root{--a:1px} html{--a:2px}'), 1);
  assert.equal(v(':root{--a:1px !important} :root{--a:2px}'), 1);
  assert.equal(at(fromCss([{ name: 'a', text: ':root{--a:1px}' }, { name: 'b', text: ':root{--a:3px}' }]).tokens, '--a').values[':root'], 3);
  has(of('@layer x{:root{--a:1px}} @layer y{:root{--a:2px}}'), '--a', /layer/);
  has(of(':root{--a:1px} @media (prefers-color-scheme:dark){:root{--a:2px}} [data-theme="dark"]{--a:3px}'), '--a', /dark/);
  has(of('[data-theme="dark"]{--a:3px} :root{--a:1px}'), '--a', /outranks/);
});

test('what is not read is said, never dropped: another media query, two axes, an import, a mode with no root value', () => {
  const r = of('@import "x.css"; :root{--a:1px;--b:1px} @media (min-width:40em){:root{--a:2px}} [data-theme="dark"]{--b:2px;--c:3px} [data-density="tight"]{--b:3px}');
  assert.match(gap(r, '--a'), /min-width/); has(r, '--b', /two axes|theme and density/); has(r, '--c', /:root/);
  assert.match(gap(r, '0.css'), /@import/);
});

test('a rem is read at the root size the sheets state, and not where they leave it open', () => {
  assert.equal(at(of('html{font-size:62.5%} :root{--a:1rem}').tokens, '--a').values[':root'], 10);
  has(of('html{font-size:clamp(14px,1vw,18px)} :root{--a:1rem}'), '--a', /root font size/);
});

test('the same input gives the same bytes, and its readers take it: the token build and the draw', () => {
  const css = ':root{--ink:#000;--bg:#fff;--on:var(--bg)} [data-theme="dark"]{--bg:#111} [data-theme="light"]{--bg:#fff}';
  const a = of(css), b = of(css);
  assert.equal(JSON.stringify(a.tokens), JSON.stringify(b.tokens));
  const plan = tokensPlan(a.tokens);
  assert.deepEqual(plan.gaps, []);
  assert.deepEqual(plan.collections.map((c) => [c.name, c.modes, c.variables.map((v) => v.name)]), [[':root', [':root'], ['ink', 'on']], ['theme', ['light', 'dark'], ['bg']]]);
  const dir = mkdtempSync(join(tmpdir(), 'from-css-'));
  try { const r = writeDtcg(a.tokens, dir); assert.deepEqual(r.report.skipped || [], []); assert.ok(r.files.length >= 3); } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('the command: writes, writes the same again, and refuses a tokens file that is not its own', () => {
  const dir = mkdtempSync(join(tmpdir(), 'from-css-')), css = join(dir, 'a.css'), out = join(dir, 'tokens.json');
  const run = (...a) => spawnSync(process.execPath, [fileURLToPath(new URL('./from-css.mjs', import.meta.url)), ...a], { encoding: 'utf8' });
  try {
    writeFileSync(css, ':root{--a:1px;--b:red-ish}');
    const one = run(out, css); assert.equal(one.status, 0, one.stderr); assert.match(one.stdout, /--b/);
    const first = readFileSync(out, 'utf8'); assert.equal(run(out, css).status, 0); assert.equal(readFileSync(out, 'utf8'), first);
    for (const held of ['{"_meta":{"file":"Library","fileKey":"k"},"collections":{}}', 'not json']) {
      writeFileSync(out, held); const r = run(out, css);
      assert.equal(r.status, 4); assert.match(r.stderr, /not written/); assert.equal(readFileSync(out, 'utf8'), held);
    }
    const none = join(dir, 'none.json'); assert.equal(run(none, join(dir, 'a.scss')).status, 1); assert.ok(!existsSync(none));
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
