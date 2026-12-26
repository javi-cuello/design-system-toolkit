#!/usr/bin/env node
// from-code-run.mjs's parts that need no browser: what one render asks of the page, counted on a stand-in tab; and the
// window each breakpoint value is read at, and a story mounted anew at each change of its args, in Chrome.
// Run: node tools/component-contract/test-from-code-run.mjs
import * as run from './from-code-run.mjs';
import { EventEmitter } from 'node:events';
import { tokenTable } from './from-code-looks.mjs';
import { call } from '../shared/cdp.mjs';
import { gives } from '../shared/fixtures/answers.mjs';
import { heard } from './fixtures/cases.mjs';
import { assistsOf } from './from-code-boxes.mjs';
import { saysNothing, put } from './fixtures/page-stand-ins.mjs';

let n = 0, failed = 0;
const ok = (what, cond, more = '') => { n++; if (!cond) failed++; console.log(`${cond ? 'ok' : 'FAIL'} ${what}${!cond && more ? ` — ${more}` : ''}`); };

// a placed instance's props as the run reads them: what it takes as the first of several alike is tagged where it stands
{ const btn = { component: 'Btn', props: { tone: { type: 'enum', figma: 'Tone', values: ['red', 'loud'] }, icon: { type: 'instance', figma: 'Icon', swaps: ['icon'] } }, variants: [], anatomy: { root: { kind: 'container' }, icon: { kind: 'instance', parent: 'root', component: 'x' } } };
  const read = (attrs, glyphs = []) => { const A = assistsOf(), at = run.placedPropsOf({ A, C: { forwarded: new Map() }, L: { axesOf: () => ({ Tone: { Red: { danger: true }, Loud: { loud: true } } }) }, official: new Map([['btn', btn]]), props: {}, raw: [], figmaContract: null, swapSpelling: String });
    const { w } = at('b', { slug: 'btn', attrs, glyphs, layerGlyphs: glyphs.length ? [['icon', glyphs]] : [] }); return JSON.stringify([w, A.out()]); };
  const two = read({ danger: '', loud: '' }), glyphs = read({ danger: '' }, ['Star', 'Bin']);
  ok('a value read as the first of several an element fits is tagged on that prop; the one it fits is not', two === '[{"Tone":"Red"},{"first-value":["anatomy.b.with.Tone"]}]' && read({ danger: '' }) === '[{"Tone":"Red"},{}]', two);
  ok('…and a glyph read as the first of several drawn', glyphs === '[{"Tone":"Red","Icon":"Star"},{"first-glyph":["anatomy.b.with.Icon"]}]', glyphs); }

// (2026-12-26: a list's last item, its divider hidden, read its divider's kind as the component's name in code, where every item that draws one read it as the design spells it)
{ const item = { props: { showRule: { type: 'boolean', default: false, figma: 'Show rule', shows: ['rule'] }, ruleKind: { type: 'instance', figma: 'Rule kind', swaps: ['rule'] } }, anatomy: { root: { kind: 'container' } }, variants: [{ when: { showRule: true }, add: { rule: { kind: 'instance', parent: 'root', component: 'Rules/Flat/Inset' } } }] };
  const { figmaNameIn } = await import('./from-code-props.mjs'), spell = figmaNameIn([{ component: 'Rules/Flat/Inset', figma: { name: 'Flat/Inset' } }]);
  const read = (kind) => run.placedPropsOf({ A: assistsOf(), C: { forwarded: new Map() }, L: { carriedAttr: (k) => k.toLowerCase() }, official: new Map([['item', item]]), props: {}, raw: [], figmaContract: null, swapSpelling: spell })('i', { slug: 'item', attrs: { rulekind: kind }, glyphs: [], layerGlyphs: [] }).w['Rule kind'];
  ok('a hidden layer\'s swap, carried on its element by the component\'s name, is read as the design spells it, as a drawn one is; a name the library does not hold stands as written', read('Rules/Flat/Inset') === 'Flat/Inset' && read('Flat/Inset') === 'Flat/Inset' && read('Elsewhere/Dot') === 'Elsewhere/Dot', [read('Rules/Flat/Inset'), read('Elsewhere/Dot')]); }

// Report: 1c0af3e0 — an assist on a prop was excused by its mark alone, and a declared reading an assist took over went unsaid
{ const B = await import('./from-code.mjs'), { takeDesignNames } = await import('./from-code-paint.mjs'), proofs = B.assistProofs || (() => ({})), pageOf = B.codeProps || (() => new Map());
  const read = () => ({ props: { checked: { type: 'boolean', default: false, code: 'checked' }, busy: { type: 'boolean', default: false, code: 'busy' }, status: { type: 'string', code: 'status' }, showStatus: { type: 'boolean', default: true, code: 'status' }, body: { type: 'slot', code: 'body' } },
    anatomy: { root: { kind: 'container' }, label: { kind: 'text', parent: 'root', content: '{status}' }, inner: { kind: 'slot', parent: 'root', content: '{body}' } },
    variants: [{ when: { checked: true }, set: { 'root.radius': 4 } }, { when: { showStatus: false }, remove: ['label'] }, { when: { busy: false, checked: true }, set: { 'root.gap': 2 } }] });
  const args = { checked: { type: 'boolean' }, busy: { control: 'boolean' }, status: { type: 'string' }, body: {} }, now = { selected: { code: 'checked' }, loading: { code: 'busy' }, showStatus: { code: 'status' }, words: { code: 'body' } };
  const marks = { 'joined-prop': ['props.selected', 'props.loading'], 'empty-shows': ['props.showStatus', 'props.gone.type'], 'design-prop-for-words': ['props.words'], 'design-swaps': ['props.other'] };
  const said = proofs(marks, now, pageOf(read(), args)), kinds = (o) => JSON.stringify(Object.fromEntries(Object.entries(o).map(([k, l]) => [k, l.map((x) => x.from).join()])));
  ok('what proves an assist on a prop is kept beside it: the code\'s declaration, what the page draws otherwise with it off its default, and where its words are drawn; none found is said as none',
    kinds(said) === '{"props.gone":"","props.loading":"code","props.selected":"code,moves","props.showStatus":"code,moves,words","props.words":"code,words"}' && JSON.stringify(said['props.selected'][1]) === '{"from":"moves","prop":"checked","parts":["root"]}', JSON.stringify(said));
  ok('…with no declaration where the host does not say the code\'s props (a mapping\'s `controls`): only what the page draws', kinds(proofs(marks, now, pageOf(read(), null))) === '{"props.gone":"","props.loading":"","props.selected":"moves","props.showStatus":"moves,words","props.words":"words"}', '');
  // (planted: a module's label says one thing of an argument and the design another)
  const take = (fromCode, design, labels, map = {}) => { const A = assistsOf(), notes = []; takeDesignNames({ name: 'x', L: { governed: true, self: true, m: {}, value: String, figmaOf: () => ({ props: labels }) }, official: new Map(), settings: {}, figmaContract: design, contracts: [], ownIcon: new Set(), boxKept: new Set(), boxGone: new Set(), inherited: new Set(), A, notes, keyOfPlaced: {}, keyFromCode: {}, declared: new Set(), base: { drawn: {} }, fromCode, compare: [], side: { map: { props: map } } }); return { notes, by: A.out(), props: fromCode.props }; };
  const root = { root: { kind: 'container' } }, slotted = (key, kind = 'slot') => ({ component: 'X', props: { [key]: kind === 'slot' ? { type: 'slot', figma: 'Content', settings: { minChildren: 2 } } : { type: 'string', figma: 'Label', default: 'Go' } }, anatomy: { ...root, box: { kind, parent: 'root', content: `{${key}}` } }, variants: [] });
  const code = (kind = 'slot') => ({ component: 'X', props: { body: { type: 'slot', code: 'body', required: true } }, anatomy: { ...root, box: { kind, parent: 'root', content: '{body}' } }, variants: [] });
  const lost = (r, rule, ...words) => r.by[rule] && r.notes.filter((x) => x.includes(rule) && words.every((w) => x.includes(w))).length === 1;
  const other = take(code(), slotted('body'), { body: { slot: 'Content', settings: { minChildren: 1 } } }), named = take(code(), slotted('content'), { body: { slot: 'Body' } }), text = take(code('text'), slotted('label', 'text'), { body: { slot: 'Body' } });
  const flag = take({ component: 'X', props: { on: { type: 'boolean', default: false, code: 'on' } }, anatomy: { ...root }, variants: [] }, { component: 'X', props: { selected: { type: 'boolean', default: false, figma: 'Selected' } }, anatomy: { ...root }, variants: [] }, { on: 'Checked' }, { selected: { arg: 'on', values: { true: true, false: false } } });
  ok('a reading the module declares and an assist takes over is said, with both: a slot\'s settings, a slot\'s name, a text\'s, a joined prop\'s',
    lost(other, 'design-prop-for-words', 'settings', '"minChildren":1', '"minChildren":2') && lost(named, 'design-prop-for-words', '"Body"', '"Content"') && lost(text, 'design-prop-for-words', '"Body"') && lost(flag, 'joined-prop', '"Checked"', '"Selected"'), JSON.stringify([other, named, text, flag]));
  ok('…a text keeps that the code requires it, as a slot does', text.props.label.required === true && named.props.content.required === true, JSON.stringify([text.props, named.props]));
  const same = take(code(), slotted('content'), { body: { slot: 'Content' } }), later = take({ ...code('text'), props: { body: { type: 'string', code: 'body' } } }, slotted('label', 'text'), { body: 'Text' });
  ok('…and nothing where the two agree, or the module\'s name is the one the reading ends with', same.by['design-prop-for-words'] && !same.notes.length && later.props.label.figma === 'Text' && !later.notes.length, JSON.stringify([same, later])); }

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

// Storybook draws a change of args in place, so a prop a component takes only as it mounts (`open`, by no name that says so)
// drew alike at every value, and lost its variants or became a swap unsaid. A component read whole through the CLI from a
// stand-in story: one element made at mount from `open` and `side`, drawn again in place from `size` alone; `tag` changes
// nothing however it is mounted (2026-12-23)
{ const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path'), { spawn } = await import('node:child_process'), { createServer } = await import('node:http');
  const { findChrome } = await import('../shared/cdp.mjs');
  if (!fs.existsSync(findChrome())) ok('Chrome is here to read a story in (none found: install Chrome, the one browser these tests use)', false);
  else {
    const ENUMS = { side: ['left', 'right', 'top'], size: ['sm', 'lg'], tag: ['a', 'b', 'c'], edge: ['round', 'square'], tone: ['calm', 'loud'], start: ['near', 'far'] };
    const story = (types) => `<!doctype html><html data-theme="light"><style>body { margin: 0 } .box { width: 40px; height: 20px; background: rgb(1, 2, 3) }</style><body><div id="storybook-root"></div><script>
      const argTypes = ${JSON.stringify(types)}, initialArgs = Object.fromEntries(Object.entries(argTypes).map(([k, t]) => [k, t.table.defaultValue ? t.table.defaultValue.summary === 'false' ? false : t.table.defaultValue.summary : t.options[0]]));
      const given = Object.fromEntries((new URLSearchParams(location.search).get('args') || '').split(';').filter(Boolean).map((x) => { const i = x.indexOf(':'), v = x.slice(i + 1); return [x.slice(0, i), { '!true': true, '!false': false, '!undefined': undefined, '!null': null }[v] ?? v]; }));
      let args = { ...initialArgs, ...given }, box, held; const on = {}, root = document.getElementById('storybook-root');
      const mount = () => { box = document.createElement('div'); box.className = 'box';
      // (at mount alone)
      if (args.open === true) box.style.height = '80px';
      if (args.side) box.style.borderTopLeftRadius = { left: 0, right: 4, top: 8 }[args.side] + 'px';
      if (args.edge === 'round') box.style.borderBottomLeftRadius = '6px';
      if (args.expanded === true) box.style.borderTopRightRadius = '12px';
      if (args.shown === true) box.style.borderBottomRightRadius = '9px';
      // (a part of it at mount, a part in place)
      if (args.tone === 'loud') box.style.height = '60px';
      // (measured as it mounts, from another prop's value; and a starting value shown only while another prop is on)
      if (args.panel === true && args.size === 'lg') box.style.height = '200px';
      held = args.start;
      // (measured as it mounts, from the room it is given)
      if (args.late === true && root.clientWidth < 500) box.style.height = '90px';
      draw(); root.replaceChildren(box); };
      const draw = () => { box.style.width = args.size === 'lg' ? '90px' : '40px'; box.style.backgroundColor = args.tone === 'loud' ? 'rgb(9, 8, 7)' : '';
        // (taken away in place, never given)
        if (args.shown !== true) box.style.borderBottomRightRadius = '';
        if ('start' in args) box.style.paddingTop = args.reveal === true ? { near: '10px', far: '30px' }[held] : ''; };
      mount(); document.body.className = 'sb-show-main';
      window.__STORYBOOK_STORY_STORE__ = { args: { get argsByStoryId() { return { s: args }; } } };
      // (a render goes on 50 ms after its word that it drew, as a story's afterEach does; a remount asked meanwhile reloads the page)
      let pending = false;
      window.__STORYBOOK_PREVIEW__ = { currentRender: { id: 's', story: { initialArgs, argTypes }, isPending: () => pending }, storyStoreValue: { args: { get: () => args, update: (id, more) => { args = { ...args, ...more }; } } },
        channel: { on: (e, f) => { on[e] = (on[e] || []).concat(f); }, off: (e, f) => { on[e] = (on[e] || []).filter((x) => x !== f); },
          emit: (e, d) => { if (e === 'updateStoryArgs') args = { ...args, ...d.updatedArgs }; else if (e !== 'forceRemount') return; if (pending && e === 'forceRemount') return location.reload(); pending = true; setTimeout(() => { (e === 'forceRemount' ? mount : draw)(); (on.storyRendered || []).forEach((f) => f()); setTimeout(() => { pending = false; }, 50); }, 5); } } };
    </script></body></html>`;
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'mounted-')), tree = (name) => ({ name, type: 'COMPONENT', w: 40, h: 20, sizing: 'FIXED/FIXED', children: [] });
    // (the CLI holds the measuring lock: one of this case's own, never the real one)
    const locks = path.join(home, 'locks'); fs.mkdirSync(locks);
    // one component read from its story: `names` its props; its contract, and how many pages the reading opened
    const readStory = async (label, names, design = { props: {}, variants: [] }) => {
      const types = Object.fromEntries(names.map((k) => [k, ENUMS[k] ? { options: ENUMS[k], control: { type: 'select' }, table: k === 'edge' ? {} : { defaultValue: { summary: ENUMS[k][0] } }, type: { name: 'enum' } } : { control: { type: 'boolean' }, table: { defaultValue: { summary: 'false' } }, type: { name: 'boolean' } }]));
      let pages = 0;
      const drawnAs = design.axes ? Object.entries(design.axes).flatMap(([k, v]) => Object.keys(v).map((o) => `${k}=${o}`)) : ['Box'];
      const site = createServer((q, r) => { if (q.url.startsWith('/iframe.html')) pages++; r.setHeader('content-type', 'text/html'); r.end(q.url.startsWith('/iframe.html') ? story(types) : ''); });
      await new Promise((res) => site.listen(0, '127.0.0.1', res));
      const repo = path.join(home, label), comps = path.join(repo, 'figma-design-system', 'snapshot', 'components');
      try {
        put(path.join(repo, 'snapshot.config.json'), { toolkit: path.resolve(import.meta.dirname, '..', '..'), project: label, paths: { tokens: 'figma-design-system/snapshot/tokens.json', components: 'figma-design-system/snapshot/components', styles: 'styles', graphics: false, storybook: { themeGlobal: 'theme' } },
          parity: { tiers: ['light'], host: { kind: 'storybook', base: `http://127.0.0.1:${site.address().port}`, frameGlobal: 'frame' }, mappings: { components: { module: 'parts/*/parity.mjs' } } } });
        put(path.join(repo, 'styles', '_tokens.scss'), ':root { --x: 0; }\n');
        put(path.join(repo, 'figma-design-system', 'snapshot', 'tokens.json'), {});
        put(path.join(repo, 'figma-design-system', 'design-system-context.md'), `# ${label}\n\n\`\`\`json audit-settings\n${JSON.stringify({ language: 'en-US', libraries: { K: { name: 'P' } } })}\n\`\`\`\n\n\`\`\`json snapshot-routing\n${JSON.stringify({ repo, files: { library: [{ key: 'K', roles: ['tokens', 'components'] }] } })}\n\`\`\`\n`);
        put(path.join(repo, 'parts', 'box', 'parity.mjs'), "export const parity = { storyId: 's', root: '.box', " + (design.axes ? 'axes: ' + JSON.stringify(design.axes) : 'variants: { Box: {} }') + " };\nexport default parity;\n");
        put(path.join(comps, 'box', 'contract.json'), { contract: 1, component: 'Box', props: design.props, anatomy: { root: { kind: 'container', width: design.width || 40, height: 20, background: '#010203' } }, variants: design.variants });
        put(path.join(comps, 'box', 'figma.json'), { name: 'Box', id: '1:1', page: 'P', description: '', props: Object.fromEntries(Object.entries(design.axes || {}).map(([k, v]) => [k, { type: 'VARIANT', default: Object.keys(v)[0], options: Object.keys(v) }])), key: 'k1', default: tree(drawnAs[0]), variants: drawnAs.map(tree) });
        const r = await new Promise((res) => { const p = spawn(process.execPath, [new URL('./from-code.mjs', import.meta.url).pathname, '--project', label, 'box'], { env: { ...process.env, TOOLKIT_PROJECTS_ROOT: home, TOOLKIT_LOCK_DIR: locks } }); let err = ''; p.stderr.on('data', (d) => { err += d; }); p.stdout.on('data', (d) => { err += d; }); p.on('close', (status) => res({ status, err })); });
        const find = (d) => fs.existsSync(d) ? fs.readdirSync(d, { recursive: true }).filter((f) => /from-code[\\/]box\.json$/.test(f)).map((f) => path.join(d, f))[0] : null, out = find(path.join(repo, 'figma-design-system'));
        return { pages, why: r.err.slice(-1500), ...(out && (({ contract, assisted, stated }) => ({ contract, assisted, stated }))(JSON.parse(fs.readFileSync(out, 'utf8')))) };
      } finally { site.close(); }
    };
    try {
      const got = await readStory('mounted', ['open', 'side', 'size', 'tag']), c = got.contract || { props: {}, variants: [] };
      const at = (k) => c.variants.filter((v) => k in v.when).map((v) => [v.when, v.set]), type = (k) => (c.props[k] || {}).type;
      ok('a boolean a story takes only as it mounts keeps its variant: each value is read from a fresh mount', JSON.stringify(at('open')) === '[[{"open":true},{"root.height":80}]]', JSON.stringify([at('open'), got.why]));
      ok('…and so does an enum taken so, no swap', type('side') === 'enum' && at('side').length === 2, JSON.stringify([type('side'), at('side'), got.why]));
      ok('…a prop drawn in place is read as before', type('size') === 'enum' && JSON.stringify(at('size')) === '[[{"size":"lg"},{"root.width":90}]]', JSON.stringify(at('size')));
      ok('…and one whose values draw alike however mounted is still a swap', type('tag') === 'swap' && !at('tag').length, JSON.stringify([type('tag'), at('tag')]));
      // (final review of 2026-12-23: the second such prop was read by the first one's mount, never asked itself, and its look
      // stayed on what was read after it)
      const two = await readStory('two', ['open', 'expanded', 'size']), of = (r, k) => ((r.contract || {}).variants || []).filter((v) => k in v.when).map((v) => [v.when, Object.keys(v.set).sort()]);
      ok('a second prop taken only at mount is asked by itself, and leaves nothing on the prop read after it', JSON.stringify([of(two, 'expanded').length, of(two, 'size')]) === '[1,[[{"size":"lg"},["root.width"]]]]', JSON.stringify([(two.contract || {}).variants, two.why]));
      const part = await readStory('part', ['tone', 'size']);
      ok('a prop drawn partly in place and partly as it mounts keeps both parts', JSON.stringify(of(part, 'tone')) === '[[{"tone":"loud"},["root.background","root.height"]]]' && of(part, 'size').length === 1, JSON.stringify([(part.contract || {}).variants, part.why]));
      const oneWay = await readStory('one-way', ['shown', 'size']);
      ok('…and one that can be taken away in place and not given back is read from a mount wherever it is on', of(oneWay, 'shown').length === 1 && of(oneWay, 'size').length === 1, JSON.stringify([(oneWay.contract || {}).variants, oneWay.why]));
      // (an enum with no default said starts where it draws unset, asked of a fresh mount too: the story starts it round)
      const unset = await readStory('unset', ['edge']);
      ok('…and one with no default said takes the value it draws unset as it mounts, not the one the story started it at', !!unset.contract && unset.contract.props.edge.default === 'square', JSON.stringify([(unset.contract || { props: {} }).props, unset.why]));
      // (short review of 2026-12-23: what a prop does at mount was asked of it alone, so what it does with another was lost)
      const panel = await readStory('panel', ['panel', 'size']), both = (r, a, b) => ((r.contract || {}).variants || []).filter((v) => a in v.when && b in v.when).map((v) => v.set);
      ok('a size a component measures only as it mounts, with another prop on, is read at the two together', both(panel, 'panel', 'size').length === 1, JSON.stringify([(panel.contract || {}).variants, panel.why]));
      const start = await readStory('start', ['start', 'reveal']);
      ok('…and so is a starting value shown only while another prop is on', both(start, 'start', 'reveal').length === 1, JSON.stringify([(start.contract || {}).variants, start.why]));
      // (short review of 2026-12-23: the room one value was read in stayed on the page for the next, whose design states none)
      const room = await readStory('room', ['size', 'late'], { width: 'hug', props: { size: { type: 'enum', values: ['sm', 'lg'], default: 'sm' }, late: { type: 'boolean', default: false } }, variants: [{ when: { size: 'lg' }, set: { 'root.width': 404 } }] });
      ok('the width one value is read in is gone from the page before the next one mounts', !!room.contract && of(room, 'size').length === 1 && !of(room, 'late').length, JSON.stringify([(room.contract || {}).variants, room.why]));
      // (report 1c0af3e0, end to end: a story's `open` the mapping joins to the design's Selected)
      const joined = await readStory('joined', ['open', 'size'], { props: { selected: { type: 'boolean', default: false, axis: true, figma: 'Selected' } }, variants: [{ when: { selected: true }, set: { 'root.height': 80 } }],
        axes: { Selected: { False: {}, True: { open: true } } } });
      ok('a prop the mapping joins to the design\'s keeps what proves it: the story declares it, and the page draws it otherwise', JSON.stringify([(joined.assisted || {})['joined-prop'], (joined.stated || {})['props.selected']]) === '[["props.selected"],[{"from":"code","prop":"open"},{"from":"moves","prop":"open","parts":["root"]}]]', JSON.stringify([joined.assisted, joined.stated, joined.contract, joined.why]));
      // what it costs: no page more, each value mounted anew on the one it is open on
      const [plain, quiet] = [await readStory('plain', ['size']), await readStory('quiet', ['tag'])];
      ok('…on the page the story is open on, no reload for a value', quiet.pages === plain.pages, JSON.stringify([plain.pages, quiet.pages, got.pages]));
    } finally { fs.rmSync(home, { recursive: true, force: true }); }
  }
}

console.log(failed ? `${failed} of ${n} failed` : `${n}/${n} passed`);
process.exit(failed ? 1 : 0);
