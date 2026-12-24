#!/usr/bin/env node
// tools/component-contract/edge-store.mjs through to-code.mjs: what a sheet asks of the components placing it, and what is
// kept of it between runs (the sheets themselves are test-to-code.mjs's).
import { isDeepStrictEqual } from 'node:util';
import fs from 'node:fs';
import path from 'node:path';
import { HOUSE } from './to-code.mjs';
import { always } from '../shared/fixtures/answers.mjs';
import { ok, passed } from './fixtures/to-code-cases.mjs';
import { put as putFile } from './fixtures/page-stand-ins.mjs';

// Report: 091e55a8 — a sheet costs what it and the components placing it cost, never the whole library, and nothing twice:
// what each component sets on what it places is asked of those alone and kept between runs (edge-store.mjs), each sheet
// the same whatever is kept. Counted by the files kept, one per component worked out, in a temporary folder of the test's own
{
  const { spawnSync } = await import('node:child_process'), os = await import('node:os');
  const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'to-code-asked-')), tmp = path.join(repo, 'tmp'), kept = path.join(tmp, 'toolkit-self-drawn');
  const text = (parent, color) => ({ kind: 'text', parent, color, content: 'x' }), inst = (parent, component) => ({ kind: 'instance', parent, component, with: {} });
  const C = (component, parts) => ({ contract: 1, component, props: {}, anatomy: { root: { kind: 'container' }, ...parts }, variants: [] });
  const lib = { tag: C('Tag', { text: text('root', 'C/strong') }), card: C('Card', { tag: inst('root', 'Tag'), 'tag/text': text('tag', 'C/danger') }),
    page: C('Page', { card: inst('root', 'Card'), 'card/tag': inst('card', 'Tag'), 'card/tag/text': text('card/tag', 'C/info') }),
    leaf: C('Leaf', { text: text('root', 'C/strong') }), far: C('Far', { leaf: inst('root', 'Leaf'), 'leaf/text': text('leaf', 'C/danger') }) };
  try {
    const put = (f, x) => putFile(path.join(repo, f), x);
    put('snapshot.config.json', { paths: { components: 'components', componentStyles: 'styles' }, styles: { naming: { kind: 'class', prefix: 'ds-', part: '__' } } });
    for (const [f, x] of Object.entries(lib)) put(`components/${f}/contract.json`, x);
    fs.mkdirSync(tmp);
    const files = () => (fs.existsSync(kept) ? fs.readdirSync(kept).filter((x) => x.endsWith('.edge.json')).sort() : []);
    const stamp = () => files().map((x) => `${x} ${fs.statSync(path.join(kept, x)).ino}`).join();
    const wipe = () => fs.rmSync(kept, { recursive: true, force: true });
    const run = (names, env = {}) => {
      const base = { ...process.env, TMPDIR: tmp, ...env }; if (!('TOOLKIT_SELF_DRAWN_CACHE' in env)) delete base.TOOLKIT_SELF_DRAWN_CACHE;
      fs.rmSync(path.join(repo, 'styles'), { recursive: true, force: true });
      const r = spawnSync(process.execPath, [new URL('./to-code.mjs', import.meta.url).pathname, '--repo', repo, ...names], { encoding: 'utf8', env: base });
      const dir = path.join(repo, 'styles');
      return r.status === 0 ? Object.fromEntries(fs.readdirSync(dir).sort().map((x) => [x, fs.readFileSync(path.join(dir, x), 'utf8')])) : { failed: r.stderr };
    };
    // (Far and Page asked: Far alone places Leaf; Card and Page place Tag)
    const counts = [['far'], ['leaf'], ['tag'], ['page']].map((names) => { wipe(); run(names); return files().length; });
    ok('one component asked: only it and the components placing it are worked out', counts.join() === '1,1,2,2', counts.join());
    wipe(); const first = run(['tag']), was = stamp(), again = run(['tag']);
    ok('a second run with nothing changed works out none', was !== '' && stamp() === was && isDeepStrictEqual(first, again), `${was}\n${stamp()}`);
    put('components/card/contract.json', { ...lib.card, anatomy: { ...lib.card.anatomy, 'tag/text': text('tag', 'C/other') } });
    run(['tag']); const moved = files().length;
    put('components/card/contract.json', lib.card);
    ok('a changed contract is worked out again, with each that places it', moved === 4, String(moved));
    // (every ask, with nothing kept, all of it kept, a kept file that does not read or holds no rows, none written, and off)
    const same = [], hooked = [];
    for (const names of [['tag'], ['card'], ['page'], ['far', 'leaf'], []]) {
      const off = run(names, { TOOLKIT_SELF_DRAWN_CACHE: '0' }); wipe(); const empty = run(names), full = run(names);
      for (const [i, f] of files().entries()) fs.writeFileSync(path.join(kept, f), i % 2 ? '{"rows":[]}' : '[["part"');
      const bad = run(names); wipe(); fs.writeFileSync(kept, ''); const unwritten = run(names); wipe();
      same.push(!off.failed && [empty, full, bad, unwritten].every((x) => isDeepStrictEqual(x, off)));
      if (off['tag.css']) hooked.push(/color: var\(--ds-tag__text__color, var\(--c-strong\)\)/.test(off['tag.css']));
    }
    const whole = run([]), alone = ['tag', 'card', 'page', 'leaf', 'far'].map((f) => run([f])[`${f}.css`] === whole[`${f}.css`]);
    ok('the sheets are the same with nothing kept, all kept, a kept file that does not read, none writable, and off; one asked alone is the whole library\'s, its rule from its caller\'s demand in it',
      same.every(Boolean) && alone.every(Boolean) && hooked.length > 1 && hooked.every(Boolean), JSON.stringify([same, alone, hooked]));
  } finally { fs.rmSync(repo, { recursive: true, force: true }); }

  // (what is kept is keyed by the code that runs, hashed before anything of the library is read: hashed after, a file
  // saved meanwhile would file the old code's answer under the new code's key. Node's own loader reads the code too, so
  // only the store's reads of it count)
  {
    const { spawnSync: spawned } = await import('node:child_process');
    const at = fs.mkdtempSync(path.join(os.tmpdir(), 'to-code-order-'));
    try {
      const spy = "import fs from 'node:fs'; const read = fs.readFileSync, seen = []; fs.readFileSync = (f, ...a) => { const m = /(rules\\.mjs|contract\\.json)$/.exec(String(f)); if (m && (m[1] !== 'rules.mjs' || /edge-store/.test(new Error().stack))) seen.push(m[1]); return read(f, ...a); }; process.on('exit', () => console.log('READ ' + seen.join()));";
      fs.writeFileSync(path.join(at, 'snapshot.config.json'), JSON.stringify({ paths: { components: 'components', componentStyles: 'styles' } }));
      for (const [folder, c] of Object.entries(lib)) { fs.mkdirSync(path.join(at, 'components', folder), { recursive: true }); fs.writeFileSync(path.join(at, 'components', folder, 'contract.json'), JSON.stringify(c)); }
      const r = spawned(process.execPath, ['--import', `data:text/javascript,${encodeURIComponent(spy)}`, new URL('./to-code.mjs', import.meta.url).pathname, '--repo', at], { encoding: 'utf8', env: { ...process.env, TMPDIR: at } });
      const order = ((/READ (.*)/.exec(r.stdout) || [])[1] || '').split(',');
      ok('the code a kept answer is keyed by is hashed before the library is read, never after', order.includes('rules.mjs') && order.includes('contract.json') && order.lastIndexOf('rules.mjs') < order.indexOf('contract.json'), JSON.stringify([order.slice(0, 12), r.status, r.stderr.slice(0, 200)]));
    } finally { fs.rmSync(at, { recursive: true, force: true }); }
  }

  // (what a component's kind asks of it: the knowledge page its row names and WAI-ARIA's words, each read by a path no
  // import names. Each run is a process of its own, as a page is read once for each; an edit is a file read as edited)
  {
    const at = fs.mkdtempSync(path.join(os.tmpdir(), 'edge-store-kinds-')), url = (f) => JSON.stringify(new URL(f, import.meta.url).href);
    const script = `import fs from 'node:fs'; import { createRequire } from 'node:module';
      const [end, from, to] = JSON.parse(process.env.EDITED), read = fs.readFileSync;
      fs.readFileSync = (f, ...a) => { const x = read(f, ...a); if (!end || !String(f).endsWith(end)) return x; const s = String(x).replace(from, to); if (s === String(x)) throw new Error('nothing edited in ' + end); return typeof x === 'string' ? s : Buffer.from(s); };
      const { edgeStore } = await import(${url('./edge-store.mjs')}), P = createRequire(${url('./edge-store.mjs')})('../snapshot/projects.cjs');
      const kinds = Object.fromEntries([['Card', 'switch'], ['Tag', 'badge'], ['Far', 'link']].map(([k, kind]) => [k, { kind, part: null, name: null, states: [] }])), asked = [];
      const library = Object.fromEntries(Object.entries(${JSON.stringify(lib)}).map(([folder, x]) => { const c = { ...x, folder }; P.recordSettings(c, P.flatSettings({}, {}, {}, null, kinds)); return [x.component, c]; }));
      edgeStore(library, { dir: ${JSON.stringify(at)}, work: (c) => { asked.push(c.folder); return []; } }).hooks();
      console.log('ASKED ' + asked.join());`;
    const asked = (...edit) => { const r = spawnSync(process.execPath, ['--input-type=module', '-e', script], { encoding: 'utf8', env: { ...process.env, EDITED: JSON.stringify(edit) } }); return (/ASKED (.*)/.exec(r.stdout) || [null, r.stderr.slice(-300)])[1]; };
    try {
      const first = [asked(), asked()];
      ok('(the store keeps what it worked out where no page moved)', first.join('|') === 'card,page,far|', first.join('|'));
      const pages = [asked('components/switch.md', '":checked", ', ''), asked('components/link.md', '":visited", ', ''), asked('components/badge.md', '"generic"', '"note"'), asked('components/slider.md', '"slider"', '"meter"')];
      ok('an edited knowledge page works out again each component whose kind, or whose placed one\'s kind, it is, and no other', pages.join('|') === 'card,page|far|card,page|', pages.join('|'));
      const words = [asked('kb-facts-vocab.json', '{', '{ '), asked('html-content.json', '{', '{ '), asked('aria-roles.json', '{', '{ ')];
      ok('WAI-ARIA\'s words and roles and HTML\'s index, edited, each work out every component again', words.join('|') === Array(3).fill('card,page,far').join('|'), words.join('|'));
    } finally { fs.rmSync(at, { recursive: true, force: true }); }
  }

  // (what else a key holds, each counted by what is worked out)
  const { edgeStore } = await import('./edge-store.mjs').catch(() => ({}));
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'edge-store-'));
  try {
    const worked = (more = {}, library = Object.fromEntries(Object.entries(lib).map(([folder, x]) => [x.component, { ...x, folder }]))) => {
      if (!edgeStore) return 'no store';
      const asked = []; edgeStore(library, { settingsOf: always(HOUSE), dir, work: (c) => { asked.push(c.folder); return [['part', 'tag', 'text', 'color']]; }, ...more }).hooks(new Set(['tag'])); return asked.join();
    };
    const all = Object.fromEntries(Object.entries(lib).map(([folder, x]) => [x.component, { ...x, folder }])), other = { ...HOUSE, vectorSvg: false };
    const keyed = { ...all, Card: { ...all.Card, anatomy: { ...all.Card.anatomy, icon: { ...inst('root', 'Gone'), key: 'k1' } } } }, glyph = (g) => ({ ...keyed, Leaf: { ...all.Leaf, glyphs: [{ key: 'k1', glyph: g }] } });
    const seen = [worked(), worked(), worked({ settingsOf: always(other) }), worked({ sheetSettings: (c) => (c.folder === 'card' ? other : HOUSE) }), worked({ sheetSettings: always(HOUSE) }), worked({ generator: 'another' }),
      worked({}, { ...all, 'tag-2': { ...all.Tag, folder: 'tag-2' } }), worked({}, glyph('C/a')), worked({}, glyph('C/a')), worked({}, glyph('C/b')), worked()];
    ok('a changed setting, a sheet\'s own setting, a changed generator, a second component of a placed one\'s name, and an icon\'s colour recorded elsewhere each work out again; what is kept is not',
      seen.join('|') === 'card,page||card,page|card,page|card|card,page|card,page|card,page||card,page|', seen.join('|'));
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}
passed();
