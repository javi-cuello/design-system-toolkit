#!/usr/bin/env node
// from-code-run.mjs's parts that need no browser: what one render asks of the page, counted on a stand-in tab; and the
// window each breakpoint value is read at, in Chrome.
// Run: node tools/component-contract/test-from-code-run.mjs
import * as run from './from-code-run.mjs';
import { EventEmitter } from 'node:events';
import { tokenTable } from './from-code-looks.mjs';
import { call } from '../shared/cdp.mjs';
import { gives } from '../shared/fixtures/answers.mjs';
import { heard } from './fixtures/cases.mjs';
import { saysNothing } from './fixtures/page-stand-ins.mjs';

let n = 0, failed = 0;
const ok = (what, cond, more = '') => { n++; if (!cond) failed++; console.log(`${cond ? 'ok' : 'FAIL'} ${what}${!cond && more ? ` — ${more}` : ''}`); };

// Report: d701cae8 — an element's direction was asked again at each value read of it, 440 commands for 12 answers
{ const asked = [], given = [];
  // (the page: #row runs right to left, #root left to right)
  const tab = { evaluate: async (expr) => { asked.push(expr); return expr.includes('"#row"'); } };
  const read = () => run.tokenNamer({ tab, call, styles: new Map(), styledAt: (id) => `#${id}`, table: tokenTable({ _meta: {} }, null), prefixed: new Set(), tokenNames: { kept: new Set(), slugs: null }, drawnHere: saysNothing, heldAt: [],
    authoredVars: gives([]), authoredLayerVars: gives([]), authoredStrokeVars: gives([]), authoredValue: gives(null),
    authoredSideVars: async (_tab, at, p, rtl) => { given.push([at, p, rtl]); return []; } });
  const SIDES = ['padding-top', 'padding-right', 'padding-bottom', 'padding-left'];
  const render = async () => { const tok = read(), out = [];
    for (const id of ['root', 'row']) out.push(...await Promise.all(SIDES.map((p, i) => tok('space', i, `${id}.padding`, [p]))), await tok('radius', 8, `${id}.radius`, ['border-top-left-radius']));
    return out.join(); };
  const first = await render();
  ok('a render asks an element\'s direction once, however many of its sides are read, at once or in turn', asked.length === 2, `${asked.length} commands`);
  ok('every side is still read by its own element\'s direction, each value as it was', given.length === 10 && given.every(([at, , rtl]) => rtl === (at === '#row')) && first === '0,1,2,3,8,0,1,2,3,8', JSON.stringify([given, first]));
  const before = asked.length; await render();
  ok('the next render asks again: no direction is carried from one combination to the next', asked.length === before + 2, `${asked.length - before} commands`);
}

// Report: a6e56424 — a read stopped from outside ended without a word, and left its browser open: no exit handler ran
{ const proc = new EventEmitter(), { said, say } = heard(), left = []; proc.exit = (rc) => left.push(rc);
  const at = run.sayWhereStopped ? run.sayWhereStopped('tag', { proc, say }) : () => {};
  proc.emit('SIGTERM'); at('reading {"size":"sm"}'); proc.emit('SIGTERM');
  ok('a read stopped from outside says where it was, and exits, so its browser is closed', said.join('|') === 'tag: stopped while opening its source|tag: stopped while reading {"size":"sm"}' && left.join() === '143,143', JSON.stringify([said, left]));
}

// Report: 32a5e39c — every fragment was read at one window, so a design's small-breakpoint variants were held to a
// desktop reading and called different. A sheet that rounds the box from 64rem, read through the project's own source
{ const { findChrome } = await import('../shared/cdp.mjs'), fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path');
  if (!fs.existsSync(findChrome())) ok('Chrome is here to read the windows in (none found: install Chrome, the one browser these tests use)', false);
  else {
    const { createServer } = await import('node:http'), { governedSource } = await import('./from-code-sources.mjs'), { compareWithDesign } = await import('./from-code-paint.mjs'), X = await import('../parity/external.mjs');
    let pages = 0;
    const site = createServer((q, r) => { const css = q.url.startsWith('/main.css'); r.setHeader('content-type', css ? 'text/css' : 'text/html');
      if (q.url.startsWith('/ds/')) pages++;
      r.end(css ? '.box { width: 200px; height: 40px; border-radius: 0 } @media (min-width: 64rem) { .box { border-radius: 24px } }' : '<div class="box"></div>'); });
    await new Promise((res) => site.listen(0, '127.0.0.1', res));
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'windows-')), sizes = { md: 1100, sm: 300 };
    try {
      const names = { md: 'Breakpoint=md', sm: 'Breakpoint=sm' };
      const spec = { name: 'Box', props: { Breakpoint: { type: 'VARIANT', default: 'md', options: ['md', 'sm'] } }, variants: Object.values(names).map((name) => ({ name, type: 'COMPONENT', w: sizes[name.slice(11)], h: 40, sizing: 'FIXED/FIXED', children: [] })) };
      fs.mkdirSync(path.join(dir, 'box')); fs.writeFileSync(path.join(dir, 'box', 'figma.json'), JSON.stringify(spec));
      const design = { component: 'Box', props: { breakpoint: { type: 'enum', values: ['md', 'sm'], default: 'md', figma: 'Breakpoint' } }, anatomy: { root: { kind: 'container', radius: 24 } }, variants: [{ when: { breakpoint: 'sm' }, set: { 'root.radius': 0 } }] };
      const readAt = async (breakpoints) => {
        const t = { kind: 'component', name: 'box', folder: 'box', spec, mapping: { root: '.box', controls: { tone: { type: 'text', default: 'plain' } } }, variants: new Map(Object.values(names).map((v) => [v, { args: {}, layers: {} }])) };
        const project = { targets: [t], config: { project: 'windows-case' }, lib: {}, repo: dir, paths: { components: dir }, where: { parity: dir }, snapshot: { collections: {} }, limits: { viewportWidth: 1280, componentWindowHeight: 900 },
          parity: { tiers: ['light'], host: { kind: 'fragments', base: `http://127.0.0.1:${site.address().port}`, url: '/ds/{component}', stylesheets: ['/main.css'] }, ...(breakpoints && { breakpoints }) } };
        const L = await governedSource(project, 'box'), widths = [], compare = [];
        try {
          const read = async (args) => { await L.render(args); const [w, radius] = await call(L.tab, () => [innerWidth, parseFloat(getComputedStyle(document.querySelector('.box')).borderTopLeftRadius)]); widths.push([w, radius]); return Object.assign({ root: { kind: 'container', radius } }, { drawn: { root: {} } }); };
          const base = await read({});
          await compareWithDesign({ judge: X.judge, whyUnread: X.whyUnread, elementIn: X.elementIn, invisibleBorder: X.invisibleBorder, call, L, m: { elements: { root: {} }, props: { breakpoint: { fixed: 'md', missing: true } } }, layered: new Set(), props: {}, defaults: {}, read, base, fromCode: { anatomy: {} }, compare, structure: [], whens: [{}], side: { map: {} }, figma: design });
          await read({});
        } finally { L.close(); }
        return { widths, rows: compare.map((r) => [r.when.breakpoint || 'md', r.verdict, r.codeValue]), why: compare.map((r) => r.why).filter(Boolean) };
      };
      const stated = await readAt({ axis: 'Breakpoint', windows: { md: { atLeast: 1024 }, sm: { atMost: 402 } } });
      ok('a design\'s Breakpoint values are each read at the window the project states: a radius the sheet changes at 64rem is 24 and 0',
        JSON.stringify(stated.rows) === '[["md","same token",24],["sm","same token",0]]', JSON.stringify(stated));
      ok('…the window its variant is drawn in, held to the project\'s bound, and the next read is back at the default one', JSON.stringify(stated.widths) === '[[1280,24],[1100,24],[300,0],[1280,24]]', JSON.stringify(stated.widths));
      const none = await readAt(null);
      ok('a project that states no window keeps the row of an axis the code is sent nothing for, as nothing says that axis is the window\'s: it differs, with the reason', JSON.stringify(none.rows) === '[["md","same token",24],["sm","differs",24]]' && none.why.length === 1 && /nothing new for Breakpoint=sm.*no setting says.*parity\.breakpoints/.test(none.why[0]), JSON.stringify(none));
      const other = await readAt({ axis: 'Screen', windows: { sm: { atMost: 402 } } });
      ok('…so does one whose stated axis is another, read at the default window alone', other.widths.every(([w]) => w === 1280) && other.rows[1][1] === 'differs' && /no setting says/.test(other.why[0]), JSON.stringify(other));
      const unsized = await readAt({ axis: 'Breakpoint', windows: { md: { atLeast: 1024 } } });
      ok('…and one the project says is the window\'s, with no window stated for that value, is not compared, and says so', JSON.stringify(unsized.rows.map(([k, v]) => [k, v])) === '[["md","same token"],["sm","not compared"]]' && /no window for that Breakpoint/.test(unsized.why[0]), JSON.stringify(unsized));
      ok('…with the default\'s own stated window told from the default one it was read at', /at the default window, not the one parity\.breakpoints states for Breakpoint=md/.test(unsized.why[0]) && / is, at one window;/.test(other.why[0]) && / is, at one window;/.test(none.why[0]), JSON.stringify([unsized.why, other.why]));
    } finally { site.close(); fs.rmSync(dir, { recursive: true, force: true }); }
  }
}

console.log(failed ? `${failed} of ${n} failed` : `${n}/${n} passed`);
process.exit(failed ? 1 : 0);
