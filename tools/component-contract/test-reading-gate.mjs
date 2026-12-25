#!/usr/bin/env node
// tools/component-contract/reading-gate.mjs: the land's gate on the self and second legs. Its parts (the components
// accepted, a fall, what a project gives a reading), then the gate live in a copy of the toolkit as its own repo, its
// reader stood in for by an eval.mjs that reads a count per component without Chrome: a change to it that raises a
// count is refused until a commit names it by alias, and a land over one base reads the base once.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync, execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { acceptedOf, fallsOf, unmeasured, notJudged, inputsOf, READER, staleOf, staleLine, gapText, baseLayoutError, gapsSaid, NOT_READ, pruneKept, KEEP_DAYS, missSaid, countsKey, lastBySet, notReadIn, outsideFalls, heldCountExcuses, judgeFalls, baseUsable , takeBase } from './reading-gate.mjs';
import { worse } from './eval.mjs';
import { installedChrome } from '../shared/cdp.mjs';
import { codeFiles } from './offline-figma.mjs';
import { notBuilt } from '../shared/built.mjs';
import { always, gives } from '../shared/fixtures/answers.mjs';
const chrome = installedChrome();

let n = 0;
const ok = (name, cond, detail) => { n++; if (!cond && detail !== undefined) console.error(detail); assert.ok(cond, name); console.log('ok', name); };
const HERE = path.dirname(fileURLToPath(import.meta.url));
// a held-out row holding a whole part is judged by the fields it moved in, never as one row that cannot be told (2026-12-23)
{ const { judgedByField, judgeHeld } = await import('./reading-gate.mjs'), said = judgedByField || (() => 'none');
  const design = { kind: 'text', width: 'hug', color: 'C/a' }, row = (drawn, more = {}) => ({ at: 'label', library: design, drawn, ...more });
  const was = row({ kind: 'text', width: 'fill', color: 'C/b' }), nearer = row({ kind: 'text', width: 'hug', color: 'C/b' }), other = row({ kind: 'text', width: 40, color: 'C/b' });
  const code = (drawn) => ({ at: 'extra', library: null, drawn }), bare = code({ kind: 'text' }), shrinks = code({ kind: 'text', flexShrink: 1, cursor: 'pointer' });
  ok('a whole part\'s row that now says what the design says in each field it moved in got no worse: no row moved', said(nearer, [was], 'browser') === null, said(nearer, [was], 'browser'));
  ok('…one a field of which moved to another value still unlike the design\'s stays a row of no kind', said(other, [was], 'browser') === other && !other.kind);
  ok('…one the code alone draws, gaining only fields Figma has none for, is of that kind on the browser leg alone', (said(shrinks, [bare], 'browser') || {}).kind === 'no-figma-field' && said(shrinks, [bare], 'self') === shrinks);
  const mixed = code({ kind: 'text', flexShrink: 1, width: 40 }), changed = code({ kind: 'text', flexShrink: 2 });
  ok('…never where another field moved with them, or one it already stated changed', said(mixed, [bare], 'browser') === mixed && said(changed, [code({ kind: 'text', flexShrink: 1 })], 'browser') === changed);
  ok('…and one with no single row before it at its place, holding the same on the other side, stands as it is', [[], [was, was], [{ ...was, library: { kind: 'text' } }]].every((b) => said(nearer, b, 'browser') === nearer));
  const props = (drawn) => ({ at: 'props', library: JSON.stringify({ more: 'boolean' }), drawn: JSON.stringify(drawn) });
  ok('…a props row the same: a prop the design has too is nearer, one it has not is no kind, whatever its name', said(props({ more: 'boolean', x: 'text' }), [props({ x: 'text' })], 'browser') === null && !(said(props({ cursor: 'text' }), [props({})], 'browser') || { kind: 1 }).kind);
  const fall = [{ leg: 'browser strict', component: 'c', was: 9, now: 8 }], judge = (now) => judgeHeld('p', fall, { browser: { c: [bare] } }, { browser: { c: now } }, new Map([['no-figma-field', 'a reason']]));
  ok('…and the held-out judge takes its word: excused where every row moved in is of a named kind, refused where one is not', judge([shrinks]).unexcused === 0 && judge([mixed]).unexcused === 1, JSON.stringify([judge([shrinks]), judge([mixed])]));
  const two = judgeHeld('p', fall, { browser: { c: [was] } }, { browser: { c: [nearer, row({ kind: 'text', width: 'fill', color: 'C/a' })] } }, new Map([['no-figma-field', 'a reason']]));
  ok('…two rows at a place that held one are both said, never each the one before it got nearer', two.unexcused === 1 && /no kind 2/.test(two.lines[0]), JSON.stringify(two));
  ok('…nor each of the one kind that would excuse it alone', judge([shrinks, code({ kind: 'text', flexShrink: 2 })]).unexcused === 1 && judge([shrinks]).unexcused === 0);
}
const R = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'reading-gate-test-')));
// (the alias key and the roots file, the test's own, never this machine's)
process.env.TOOLKIT_ALIAS_KEY_FILE = path.join(R, 'alias-key');
const { aliasOf, maskHeld } = (await import('node:module')).createRequire(import.meta.url)('../shared/privacy.cjs');

{ // which refused reads are the machine's, by the words eval really ends with (review of 03556c6ff: two of its three readers)
  const { unopened } = await import('./reading-gate.mjs');
  const said = { 'Error: /p/_tokens.scss could not be read: EMFILE: too many open files, open': true, 'Error: /p/x/figma.json does not parse: EMFILE: too many open files, open': true, 'Error: EMFILE: too many open files, open': true, 'Error: spawn EAGAIN': true, 'Error: spawnSync git EMFILE': true, 'Error: /p/_tokens.scss could not be read: ENOMEM: not enough memory, read': true, 'Error: /p/x/figma.json could not be read: ETIMEDOUT: connection timed out, read': true, 'Error: ENOSPC: no space left on device, write': true, 'Error: /p/_tokens.scss could not be read: EISDIR: illegal operation on a directory, read': false, 'Error: /p/_tokens.scss could not be read: EACCES: permission denied, open': false, 'Error: /p/x/figma.json does not parse: Unexpected end of JSON input': false, '': false,
    'EBUSY: resource busy, a warning\n/p/x.mjs:3\n  f();\n  ^\n\nTypeError: f is not a function\n    at x (/p/x.mjs:3:3)\n\nNode.js v24.0.0': false, 'Error: Command failed: git log\nfatal: ETIMEDOUT: connection timed out\n    at x (/p/x.mjs:3:3)': false, 'TypeError: cannot read EBUSY of undefined': false, '/p/x.mjs:3\n  ^\n\nError: EMFILE: too many open files, open\n    at x (/p/x.mjs:3:3) {\n  errno: -24,\n  code: \'EMFILE\'\n}\n\nNode.js v24.0.0': true };
  const wrong = Object.entries(said).filter(([m, is]) => !!unopened(m) !== is).map(([m]) => m);
  ok('a read the machine refused is told by the code of the error that ended it, whatever its reader says before it; a project\'s own broken file, a warning before the error and a child\'s own code are not one', !wrong.length, wrong);
}
{ // (whose a lost component is, a project's two sides: that component's own readings, on that leg)
  const { notOwn, BASE_UNREAD } = await import('./reading-gate.mjs'), side = (lost, counts) => ({ counts, lost }), a = side({ self: { a: 'x' } }, { self: { b: 1 } }), b = side({ self: { b: 'x' } }, { self: { a: 1 } }), whole = side({ self: {} }, { self: { a: 1, b: 1 } }), died = (leg) => ({ error: 'x', again: 'EMFILE', leg });
  const own = [[[a, a], [whole], 'self'], [[a, a], [b], 'self'], [[died('self'), died('self')], [whole], 'self']], not = { 'its two tries ended in two ways': [[died(), a], [whole], 'self'], "the base's reading ended before it was read": [[a, a], [died('self')], 'self'], 'lost on one try alone': [[b, a], [whole], 'self'], "the base's reading lost it too": [[a, a], [a], 'self'], [BASE_UNREAD]: [[a, a], [], 'self'], 'read once, no time for a second': [[a], [whole], 'self'] };
  ok('notOwn: a component is this change\'s own where its side lost it on every try and the base read it; one read on a try, lost at the base too, not read there, tried once or beside a try that ended whole is not, each said', own.every(([h, t, leg]) => notOwn(h, t, leg, 'a') === null) && Object.entries(not).every(([why, [h, t, leg]]) => notOwn(h, t, leg, 'a') === why));
  ok('…and a reading that died on its browser leg is held to the base\'s browser reading, never its self one', notOwn([died('browser'), died('browser')], [whole], 'browser', 'a') === BASE_UNREAD && notOwn([died('browser'), died('browser')], [whole], 'self', 'a') !== null);
}
{ // (a panel file the machine would not open was said not to parse, its code in brackets and lost)
  const { unopened } = await import('./reading-gate.mjs'), { readPanel, readDrawSet, readHeldOut: heldOut, panelFile, acceptedFile, heldOutFile } = await import('./panel.mjs'), h = fs.mkdtempSync(path.join(R, 'panel-')), real = fs.readFileSync;
  fs.mkdirSync(path.join(h, 'round-trip'));
  const thrown = [[readPanel, panelFile], [readDrawSet, acceptedFile], [heldOut, heldOutFile]].map(([read, at]) => { fs.writeFileSync(at(h), '{'); const say = () => { try { read(h); return ''; } catch (e) { return e.stack; } }; const broken = say(); fs.readFileSync = () => { throw Object.assign(new Error(`EMFILE: too many open files, open '${at(h)}'`), { code: 'EMFILE' }); }; let full; try { full = say(); } finally { fs.readFileSync = real; } fs.rmSync(at(h)); return [unopened(full), unopened(broken), /does not parse/.test(broken)]; });
  ok('a panel, accepted or held-out file the machine would not open keeps its code; one that does not parse has none', thrown.every(([full, broken, said]) => full === 'EMFILE' && !broken && said), JSON.stringify(thrown));
}
{ // (report 2d2bdf5e: a Chrome that did not answer was the project's own broken data)
  const { unopened } = await import('./reading-gate.mjs'), { chromeUnread, CHROME_FAULTS } = await import('../shared/cdp.mjs');
  ok('a Chrome that did not answer in time is the machine refusing, as one broken or not there', unopened(chromeUnread().stack) && chromeUnread().code === CHROME_FAULTS.unread && !unopened('Error: its contract could not be read'));
  const n = notReadIn(`a: not read — Error: ${CHROME_FAULTS.gone}: the browser closed the DevTools connection mid-run\nb: not read — it threw`);
  ok('notReadIn: a component whose browser went away is lost by the machine, one that threw broke by itself', Object.keys(n.lost).join() === 'a' && n.broke.join() === 'b', JSON.stringify(n));
}
{ // an outside library's reading kept by every input (report 48ec009a)
  const was = process.env.TOOLKIT_READING_GATE_CACHE;
  process.env.TOOLKIT_READING_GATE_CACHE = path.join(R, 'outside-cache');
  const { outsideParts, outsideKey, readKept, copyOf, GATE } = await import('./reading-gate.mjs');
  const base = { side: 'head', label: 'lib', code: { 'tools/component-contract/eval.mjs': 'a1', 'tools/component-contract/derive.cjs': 'd1' }, copy: 'c1', last: { panel: { sameSet: ['x'] } }, held: ['h'], runner: 'r1' };
  let reads = 0;
  const read = async () => { reads++; return { now: { panel: { sameSet: ['x', 'y'] } }, whole: true }; };
  const first = await readKept(outsideParts(base), read);
  ok('outside cache: a miss is read in full, as today', reads === 1 && !first.kept && first.now.panel.sameSet.length === 2, [reads, first]);
  const second = await readKept(outsideParts(base), read);
  ok('outside cache: a hit, every input the same, is reused unread', reads === 1 && second.kept && JSON.stringify(second.now) === JSON.stringify(first.now), [reads, second]);
  await readKept(outsideParts(base), async () => { reads++; return { error: 'broke' }; });
  const moved = { side: 'base', label: 'other', code: { ...base.code, 'tools/component-contract/eval.mjs': 'a2' }, copy: 'c2', last: { panel: { sameSet: ['z'] } }, held: ['h', 'i'], runner: 'r2', chrome: 1, node: 'v0', system: 'other 1', env: { jobs: 1, readCache: '' } };
  for (const [k, v] of Object.entries(moved)) ok(`outside cache: a moved ${k} moves the key`, outsideKey(outsideParts({ ...base, [k]: v })) !== outsideKey(outsideParts(base)));
  ok('outside cache: a failed reading is never kept', reads === 1);
  await readKept(outsideParts({ ...base, copy: 'part' }), async () => { reads++; return { now: { panel: { sameSet: [] } }, whole: false }; });
  await readKept(outsideParts({ ...base, copy: 'part' }), async () => { reads++; return { now: { panel: { sameSet: [] } }, whole: false }; });
  ok('outside cache: a reading not whole (an eval exit 1, a component not read) is never kept', reads === 3, [reads]);
  { // (its key moved as it was read: kept, it was handed to every later land of that code, each red on 39 of 39)
    let taken = 0;
    const stale = async () => { taken++; return { now: { panel: { sameSet: [], stale: 1, staleSet: ['x'] } }, whole: true }; };
    for (let i = 0; i < 2; i++) await readKept(outsideParts({ ...base, copy: 'stale' }), stale);
    ok('outside cache: a reading its round calls stale is never kept', taken === 2, [taken]);
  }
  ok('outside cache: the Chrome major is in the key, as the counts\' is', outsideParts(base).chrome === chrome && outsideKey(outsideParts({ ...base, chrome: chrome + 1 })) !== outsideKey(outsideParts(base)));
  { // (a stand-in Chrome that fails its first call and gives its version at the second)
    const slow = path.join(R, 'slow-chrome'), had = process.env.CHROME;
    fs.writeFileSync(slow, '#!/bin/sh\n[ -e "$0.asked" ] || { : > "$0.asked"; exit 1; }\necho "Google Chrome 158.0.1"\n', { mode: 0o755 });
    process.env.CHROME = slow;
    try { const got = outsideParts(base).chrome; ok('outside cache: a Chrome that gave no version at first is asked once more', got === 158, got); }
    finally { if (had == null) delete process.env.CHROME; else process.env.CHROME = had; }
  }
  const after = await readKept(outsideParts({ ...base, copy: 'c9' }), read);
  ok('outside cache: a moved input reads again', reads === 4 && !after.kept, [reads]);
  let edited = 0;
  const midway = async () => { edited++; return { now: { panel: { sameSet: ['x'] } }, whole: true }; };
  for (let i = 0; i < 2; i++) await readKept(outsideParts({ ...base, copy: 'midway' }), midway, always(false));
  ok('outside cache: a reading whose inputs moved while it was read is never kept', edited === 2, [edited]);
  { // (the data files a reading opens by path are its inputs too: a page, a tool's json, a standard's)
    const { sideCodes } = await import('./reading-gate.mjs');
    const kr = path.join(R, 'data-repo'), page = 'knowledge/ui/components/button.md', roles = 'tools/ui-check/vendor/roles.json', other = 'tools/unread/facts.json';
    const facts = (kind, prose = '') => `# ${kind}\n${prose}\n\`\`\`kb-facts\n${JSON.stringify({ kind })}\n\`\`\`\n`;
    const put = (f, s) => { fs.mkdirSync(path.dirname(path.join(kr, f)), { recursive: true }); fs.writeFileSync(path.join(kr, f), s); };
    const g = (...a) => execFileSync('git', ['-C', kr, '-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'commit.gpgsign=false', ...a], { stdio: 'pipe' });
    for (const [f, s] of [[page, facts('button')], [roles, '{}\n'], [other, '{}\n'], ['standards/settings.json', '{}\n'], ['tools/ui-check/README.md', 'r\n']]) put(f, s);
    g('init', '-q'); g('add', '.'); g('commit', '-q', '-m', 'b');
    const code = () => ({ 'tools/ui-check/reader.mjs': 'c1' }), sides = (o = {}) => sideCodes(kr, 'HEAD', { head: code, base: code, ...o });
    const keyOf = (c) => outsideKey(outsideParts({ ...base, code: c }));
    const was = sides();
    ok('outside cache: a tool folder\'s data, the standards\' and the pages are in the key, on both sides alike', [page, roles, 'standards/settings.json'].every((f) => was.head[f]) && keyOf(was.head) === keyOf(was.base), was);
    ok('…prose, and a folder no reader code runs from, are not', !was.head['tools/ui-check/README.md'] && !was.head[other], was);
    for (const f of [page, roles, 'standards/settings.json']) {
      const old = fs.readFileSync(path.join(kr, f), 'utf8');
      put(f, f === page ? facts('moved') : 'moved\n');
      const now = sides();
      ok(`outside cache: ${f} changed moves the change's key, never the base's`, keyOf(now.head) !== keyOf(was.head) && keyOf(now.base) === keyOf(was.base), now);
      fs.rmSync(path.join(kr, f));
      ok(`outside cache: ${f} deleted moves the change's key`, keyOf(sides().head) !== keyOf(was.head));
      put(f, old);
    }
    put(page, facts('button', 'A line of prose.'));
    ok('outside cache: a page whose prose alone changed keeps the change\'s key: the judgement reads its facts block alone', keyOf(sides().head) === keyOf(was.head), sides());
    put(page, '# button\n\n```kb-facts\n{ not json\n```\n');
    ok('…and one whose block does not parse moves it', keyOf(sides().head) !== keyOf(was.head) && !!sides().head[page], sides());
    g('commit', '-qam', 'a broken block');
    { const both = sides(); ok('…the same broken page on both sides counted as moved', both.head[page] && both.base[page] && both.head[page] !== both.base[page], both); }
    g('reset', '-q', '--hard', 'HEAD^');
    let read = 0;
    const count = async () => { read++; return { now: { panel: { sameSet: ['x'] } }, whole: true }; };
    await readKept(outsideParts({ ...base, code: sides().head }), count); await readKept(outsideParts({ ...base, code: sides().head }), count);
    put('knowledge/ui/components/tabs.md', facts('tabs'));
    await readKept(outsideParts({ ...base, code: sides().head }), count);
    ok('outside cache: a page added is read again, and the base\'s key stays', read === 2 && keyOf(sides().base) === keyOf(was.base), [read]);
    const noBase = sides({ base: () => { throw new Error('git'); } });
    ok('outside cache: a side whose code cannot be read is unkept, the other keeps its data files', noBase.base === null && noBase.head[page], noBase);
    const noRev = sideCodes(kr, 'no-such-rev', { head: code, base: code });
    ok('outside cache: data git cannot name leaves both sides unkept', noRev.head === null && noRev.base === null, noRev);
  }
  // (derive.cjs is in the gate's code, so a batch touching it always misses)
  const gateFiles = codeFiles(HERE, GATE).map((f) => path.relative(path.join(HERE, '..', '..'), f));
  ok('outside cache: derive.cjs is in the code the key holds', gateFiles.includes('tools/component-contract/derive.cjs'), gateFiles);
  ok('outside cache: a change to derive.cjs moves the key', outsideKey(outsideParts({ ...base, code: { ...base.code, 'tools/component-contract/derive.cjs': 'd2' } })) !== outsideKey(outsideParts(base)));
  // (the re-derived copy hashed whole, round-trip/ too, but .git; two copies of it alike wherever they were made)
  const mk = (d) => { fs.mkdirSync(path.join(d, 'p', 'round-trip'), { recursive: true }); fs.mkdirSync(path.join(d, '.git'), { recursive: true }); fs.writeFileSync(path.join(d, 'p', 'c.json'), `{"at":"${d}"}`); fs.writeFileSync(path.join(d, 'p', 'round-trip', 'rounds.jsonl'), 'l1\n'); fs.writeFileSync(path.join(d, '.git', 'index'), String(Math.random())); return d; };
  const c1 = mk(path.join(R, 'copy-1')), c2 = mk(path.join(R, 'copy-2'));
  ok('outside cache: two copies of one library hash alike, .git aside', copyOf(c1, c1) === copyOf(c2, c2));
  const before = copyOf(c1, c1);
  fs.writeFileSync(path.join(c1, 'p', 'round-trip', 'rounds.jsonl'), 'l1\nl2\n');
  ok('outside cache: a moved round-trip file moves the copy\'s hash', copyOf(c1, c1) !== before);
  fs.writeFileSync(path.join(c1, 'p', 'c.json'), '{"re-derived":1}');
  ok('outside cache: a re-derived contract moves the copy\'s hash', copyOf(c1, c1) !== copyOf(c2, c2));
  if (was === undefined) delete process.env.TOOLKIT_READING_GATE_CACHE; else process.env.TOOLKIT_READING_GATE_CACHE = was;
}

{ // a private project's accessibility: what its counts already say of a component is never said twice, and a base with none holds nothing
  const { judgeQuality } = await import('./reading-gate.mjs');
  const lost = judgeQuality('x', { a: {}, b: {} }, { a: {} }, { counted: new Set(['a']) });
  ok('judgeQuality: a component this change did not count is the counts\' to judge, not said again', !lost.failed && lost.unjudged === 0 && !lost.lines.some((l) => l.startsWith('skip:')), lost);
  { const { outsideFalls: O } = await import('./reading-gate.mjs'), R = ['css:x', 'svg:refused'], ran = { rules: R }, j = (b, n, gb, gn) => judgeQuality('x', { a: b }, { a: n }, { counted: new Set(['a']), gates: { base: gb, now: gn } });
    const grew = j({}, { 'css:x': 1 }, ran, ran), fresh = j({}, { 'css:x': 1 }, null, ran), there = j({}, { 'css:x': 1 }, { rules: R, notRun: { a: ['css:x'] } }, ran), axe = j({}, { name: 1 }, null, ran), gone = j({ 'css:x': 1 }, {}, ran, { rules: R, notRun: { a: ['css:x'] } });
    ok('judgeQuality: a gate\'s finding is worse only where the base ran that gate there; an accessibility one always is', grew.failed && !fresh.failed && !there.failed && axe.failed && fresh.lines.some((l) => /gate\(s\) the base did not run: nothing to hold them to: css:x on 1, svg:refused on 1/.test(l)), [grew, fresh, there, axe]);
    ok('judgeQuality: a gate that stopped running is not judged, never a fix', gone.unjudged === 1 && gone.lines.some((l) => /^skip: x: self: gate\(s\) that ran at the base and not on this change, so not judged: css:x on 1/.test(l)), gone);
    const line = (quality, more) => ({ panel: { sameSet: ['a'], read: { a: '1' }, a11y: { commit: 'abc', quality: { a: quality }, ...more } } }), out = (b, n) => JSON.stringify(O('lib', b, n));
    ok('outsideFalls: the same, by the rules each ledger line names', /worse on accessibility/.test(out(line({}, ran), line({ 'css:x': 1 }, ran))) && /nothing to hold them to: css:x on 1/.test(out(line({}), line({ 'css:x': 1 }, ran))) && /no component worse on accessibility/.test(out(line({}), line({ 'css:x': 1 }, ran))), [out(line({}, ran), line({ 'css:x': 1 }, ran)), out(line({}), line({ 'css:x': 1 }, ran))]); }
  const none = judgeQuality('x', null, null);
  ok('…and where neither side judged any and no count is given, nothing is said', !none.failed && none.unjudged === 0 && !none.lines.length, none);
  const dark = judgeQuality('x', { a: {} }, { a: {} }, { counted: new Set(['a', 'b', 'h']), held: ['h'] });
  ok('…one counted that neither side judged is said as not judged, a held-out one as a count, and is no fall', !dark.failed && dark.lines.includes('x: self: 2 component(s) not judged on accessibility on either side: b, 1 held-out'), dark);
  const blank = judgeQuality('x', null, null, { counted: new Set(['a']) });
  ok('…and so where neither side judged any at all: said, never passed over', !blank.failed && blank.lines.join() === 'x: self: 1 component(s) not judged on accessibility on either side: a', blank);
  const two = judgeQuality('x', { h: {}, i: {} }, { h: { r: 1 }, i: { r: 1 } }, { held: ['h', 'i'], heldExcuse: { n: 1, why: 'r: meant' } });
  { const was = { a: {}, h: {} }, now = { a: { 'axe:button-name': 1, x: 1 }, h: { 'axe:button-name': 1 } }, by = (why, held) => judgeQuality('x', was, now, { held: ['h'], excusedFor: () => why, heldExcuse: { n: 1, why: held } });
    const row = by('its width follows the frame now', 'a width follows the frame'), part = by('axe:button-name: the label is the page\'s', 'axe:button-name: the page names it'), all = by('axe:button-name, x: the label is the page\'s', 'axe:button-name: the page names it'), two = by('a width moved\nx: a ruling\naxe:button-name: the page\'s', 'axe:button-name: the page names it'), empty = by('axe:button-name, x: <why>', 'axe:button-name: tbd');
    ok('judgeQuality: a trailer about a row, one naming some of the rules, or one with no why excuses no finding; each rule named does, in one trailer or two', row.failed && part.failed && empty.failed && !all.failed && !two.failed && row.lines.includes('  the trailer, where it is meant: Reading: x/a: axe:button-name, x: <why>') && row.lines.some((l) => /which its Reading trailer does not name$/.test(l)), [row, part, all, two, empty]);
    ok('…and a held-out count excuses only the rules it names, the refusal saying them and never the component', row.lines.some((l) => l.endsWith('Reading-held-out: x: 1: axe:button-name: <why>')) && !part.lines.some((l) => /Reading-held-out/.test(l)) && !/\bh\b/.test(row.lines.join('\n')), row.lines); }
  ok('…and a trailer that states fewer held-out components than are worse excuses none', two.failed && !/\b[hi]\b/.test(two.lines.join(' ').replace('held-out', '')), two);
}
{ // a leg's held-out line is over that leg's own components, whichever legs are read beside it (report 62f802c6)
  const { readSide, shareBar, runOf } = await import('./reading-gate.mjs'), at = path.join(R, 'own-legs'), tools = path.join(at, 'tools'), put = (f, text) => { fs.mkdirSync(path.dirname(path.join(tools, f)), { recursive: true }); fs.writeFileSync(path.join(tools, f), text); };
  put('snapshot/projects.cjs', 'exports.layout = (_, label) => ({ projectDir: label });\n');
  // (READ: { leg: { component: rows, or null for one not read } }; eval's round line is its own, whatever the leg's list)
  put('component-contract/eval.mjs', `export { roundLines } from ${JSON.stringify(new URL('./eval-legs.mjs', import.meta.url).href)};
const read = JSON.parse(process.env.READ);
export const todayOf = async () => ({});
export const measure = (w, names, t, { legs }) => ({ legs: Object.fromEntries(legs.map((l) => [l, Object.fromEntries(names.map((c) => [c, (read[l] || {})[c] ? { rows: read[l][c], left: [], unsaid: [], assisted: {}, kinds: [] } : { skipped: 'no reading' }]))])) });
export const withKinds = (w, m) => m;
export const counts = () => ({});
`);
  const row = [{ at: 'x', library: 1, drawn: 2 }], barOf = async (read, legs, { components = { self: ['a', 'b'], browser: ['a', 'c'] }, own, set = 'held-out', held = ['a', 'b', 'c'] } = {}) => { process.env.READ = JSON.stringify(read); const work = fs.mkdtempSync(path.join(at, 'w-')); try { return Object.fromEntries(Object.entries((await readSide(tools, at, 'lib', components, { work, legs, own, held })).bars).map(([leg, sets]) => [leg, sets[set]])); } finally { delete process.env.READ; } };
  const good = { self: { a: [], b: [] }, browser: { a: [], c: [] } }, alone = await barOf(good, ['self']), beside = await barOf(good, ['self', 'browser']);
  ok('a component accepted on another leg alone is in no share of this one, read alone or beside it', alone.self && alone.self.of === 2 && alone.self.same === 2 && JSON.stringify(beside.self) === JSON.stringify(alone.self) && beside.browser.of === 2, { alone, beside });
  const second = runOf({ accepted: { self: { a: 0, b: 0 }, second: { a: 0, c: 0 } } }, ['self', 'second']), round = await barOf({ self: { a: [], b: [] }, second: { a: [], c: [] } }, second.legs, second);
  ok('and one the self leg reads for the second leg alone is read, and in no share of the self leg', second.components.self.join() === 'a,b,c' && JSON.stringify(round.self) === JSON.stringify(alone.self), { second, round });
  const fell = await barOf({ ...good, self: { a: [], b: row } }, ['self', 'browser']), gone = await barOf({ ...good, self: { a: [] } }, ['self', 'browser']), line = (n) => ({ ...alone.self, strictly: n, apartFromGaps: n }), judge = (b, set = 'held-out') => shareBar('lib', set, 'self', { ...b.self, strictly: b.self.same, apartFromGaps: b.self.same }, [line(2)]);
  const known = { set: 'known', held: ['c'] }, whole = await barOf(good, ['self', 'browser'], known), lost = await barOf({ ...good, self: { a: [] } }, ['self', 'browser'], known);
  ok('the known components are in a share of their own, over the leg they are accepted on, and one not read lowers it', whole.self.of === 2 && whole.self.same === 2 && whole.browser.of === 1 && judge(lost, 'known').failed && !judge(whole, 'known').failed, { whole, lost });
  ok('and one accepted on this leg that fell, or was not read, is still refused', judge(fell).failed && judge(gone).failed && gone.self.of === 2 && !judge(beside).failed, { fell, gone });
}
{ // a held-out set held at every land to its known components' bar (principle D3): counted, never named
  const { shareBar } = await import('./reading-gate.mjs'), { MEASURES } = await import('../shared/status.mjs'), bar = MEASURES.S2.target;
  const line = (n, more = {}) => ({ apartFromGaps: n, strictly: n, measured: 20, stale: 0, of: 20, definition: 1, sameSet: ['h1'], ...more }), at = (n, ...b) => shareBar('lib', 'held-out', 'self', line(n), b), known = (n, ...b) => shareBar('lib', 'known', 'self', line(n), b);
  const under = at(18, line(20));
  ok('shareBar: a change that takes a held-out share under the bar its known ones are held to is refused, counted', under.failed && under.lines.join() === `lib: held-out self: 18 of 20 (90%), under the ${bar}% its known components are held to; 20 of 20 at the base: refused, and no trailer excuses it`, under);
  const kept = [at(20, line(20)), at(19, line(20))];
  ok('…one still at the bar is not', kept.every((r) => !r.failed && !r.lines.length), kept);
  const mains = at(18, line(18)), lower = at(17, line(18)), two = at(18, line(20), line(18));
  ok('…one already under it at the base, by either of its lines, is said with its number and never refused; one taken lower is', !mains.failed && /18 of 20 at the base: not this change's$/.test(mains.lines[0]) && lower.failed && !two.failed && two.lines.length === 1, { mains, lower, two });
  const other = [at(18, line(20, { definition: 2 })), at(18)];
  ok('…with no base line of its definition it is said, not refused', other.every((r) => !r.failed && /no share at the base/.test(r.lines[0])), other);
  const unknown = [{ cut: 'x' }, { stale: 2 }, { unchecked: ['a11y'] }].map((more) => shareBar('lib', 'known', 'self', line(20, more), [line(20)]));
  ok('…a known line cut short, with stale readings or in part unchecked has no share, and is refused, not passed in silence', unknown.every((r) => r.failed && /its share is not known: refused/.test(r.lines[0])), unknown);
  const none = [line(0, { measured: 0, of: 0 }), line(0, { measured: 0 }), undefined], lost = none.map((l) => shareBar('lib', 'known', 'self', l, [line(20)])), never = none.map((l) => shareBar('lib', 'known', 'self', l, [undefined]));
  ok('…a known set nothing was read of is refused where the base had a share, and said where it had none', lost.every((r) => r.failed && /nothing read, so its share is not known; 20 of 20 at the base: refused/.test(r.lines[0])) && never.every((r) => !r.failed && /nothing read/.test(r.lines[0])), { lost, never });
  const worn = [line(20, { stale: 2 }), line(20, { cut: 'x' }), line(20, { unchecked: ['a11y'] })].flatMap((b) => none.map((l) => shareBar('lib', 'known', 'self', l, [b])));
  ok('…and refused where the base was read and its own line is stale, cut short or in part unchecked', worn.every((r) => r.failed && /its share is not known; read at the base, stale, cut short or in part unchecked there: refused/.test(r.lines[0])), worn);
  const unread = [line(3, { cut: 'x' }), line(3, { stale: 2 }), ...none].map((l) => shareBar('lib', 'held-out', 'self', l, [line(20)]));
  ok('…a held-out line with no share is said where the base had one, and not refused', unread.every((r) => !r.failed && r.lines.length === 1 && /held-out self: .*its share is not known; 20 of 20 at the base$/.test(r.lines[0])), unread);
  const quiet = [shareBar('lib', 'held-out', 'self', line(3, { cut: 'x' }), [undefined]), ...['known', 'held-out'].map((set) => shareBar('lib', set, 'browser', line(3), [line(20)]))];
  ok('…a held-out line with no share here or at the base, and a leg no stage has a bar for, say nothing', quiet.every((r) => !r.failed && !r.lines.length), quiet);
  const last = { 'held-out': { commit: 'abc123456', ...line(20, { sameSet: ['h1', 'h2'] }) } }, trailer = new Map([['lib', { n: 1, why: 'a reason of its own' }]]);
  const fell = outsideFalls('lib', last, { 'held-out': line(18, { sameSet: ['h1'] }) }, new Map(), trailer);
  ok('…and an outside library\'s is refused though a trailer excuses the fall, naming no component', fell.failed && fell.lines.some((l) => /under the \d+% its known/.test(l)) && !fell.lines.some((l) => /\bh[12]\b/.test(l)), fell.lines);
  const knownUnder = known(18, line(20)), knownNew = [known(18, line(20, { definition: 2 })), known(18)], knownOwn = [known(18, line(18)), known(18, line(17))], knownMet = known(19, line(20));
  ok('shareBar: known components a change takes under the bar are refused, a changed count or no base line excusing none', knownUnder.failed && knownUnder.lines.join() === `lib: known self: 18 of 20 (90%), under the ${bar}% every land keeps; 20 of 20 at the base: refused, and no trailer excuses it` && knownNew.every((r) => r.failed), [knownUnder, knownNew]);
  ok('…one no lower than the base is said and not refused, and a share that meets the bar is said beside the base\'s', knownOwn.every((r) => !r.failed && /not this change's$/.test(r.lines[0])) && !knownMet.failed && knownMet.lines.join() === 'lib: known self: 19 of 20 (95%), 20 of 20 at the base', [knownOwn, knownMet]);
  const names = Array.from({ length: 20 }, (_, i) => `c${i}`), panelLast = { panel: { commit: 'abc123456', ...line(20, { sameSet: names }) } }, all = new Map(names.map((c) => [`lib/${c}`, 'a width follows the frame now']));
  const excusedFall = outsideFalls('lib', panelLast, { panel: line(11, { sameSet: names.slice(0, 11) }) }, all, new Map()), small = outsideFalls('lib', panelLast, { panel: line(19, { sameSet: names.slice(0, 19) }) }, all, new Map());
  ok('…and an outside library\'s known components under the bar are refused though a Reading trailer excuses each fall; the same trailers pass one still at the bar', excusedFall.failed && excusedFall.open.includes('its known share, under the bar') && !small.failed, [excusedFall.lines, small.lines]);
}
{ // the outside libraries held to their rounds ledger (report 181bb66f; round-trip's rulings, 2026-12-18)
  const line = (o) => JSON.stringify({ commit: 'abc123456789', leg: 'self', sameSet: [], ...o });
  const text = [line({ sameSet: ['old'] }), line({ sameSet: ['a', 'b', 'c'] }), line({ set: 'held-out', sameSet: ['h1', 'h2'] }), line({ leg: 'second', sameSet: ['z'] }), 'not json'].join('\n');
  const last = lastBySet(text);
  ok('lastBySet: the newest self line per set, the panel\'s and the held-out set\'s; another leg and a line that does not parse left out', last.panel.sameSet.join() === 'a,b,c' && last['held-out'].sameSet.join() === 'h1,h2' && Object.keys(last).length === 2);
  const onBase = (c) => c === 'abc123456789';
  const based = lastBySet([text, line({ commit: 'branch0000', sameSet: ['branch'] }), line({ sameSet: ['part'], partial: true }), line({ sameSet: ['unj'], unjudged: true }), line({ sameSet: ['st'], stale: 2 })].join('\n'), { onBase });
  ok('…held to the base, a line a branch, a part of the set, an unjudged round or stale readings wrote is never the base line (eval.mjs figmaBase\'s rule)', based.panel.sameSet.join() === 'a,b,c', JSON.stringify(based));
  const same = outsideFalls('lib', last, { panel: { sameSet: ['a', 'b', 'c', 'd'] }, 'held-out': { sameSet: ['h1', 'h2'] } });
  ok('outsideFalls: nothing left out of either sameSet is no fall (one that became the same is none either)', !same.failed && !same.skipped && same.lines.filter((l) => !/: not judged on accessibility: |: nothing read, so its share is not known, here or at the base$/.test(l)).every((l) => /as at the ledger's last self line on the base, abc123456/.test(l)), same.lines.join('\n'));
  const fell = outsideFalls('lib', last, { panel: { sameSet: ['a'] }, 'held-out': { sameSet: ['h1'] } });
  ok('a panel component no longer the same is red, named; a held-out one red, counted, never named', fell.failed && fell.lines.some((l) => l === "outside: lib: 2 panel component(s) the same at the ledger's last self line on the base, abc123456, no longer the same: b, c") && fell.lines.some((l) => /1 held-out component\(s\) the same at/.test(l)) && !fell.lines.join().includes('h2'), fell.lines.join('\n'));
  const excused = outsideFalls('lib', last, { panel: { sameSet: ['a'] }, 'held-out': { sameSet: ['h1'] } }, new Map([['lib/b', 'its gap moved'], ['lib/c', 'meant too']]), new Map([['lib', { n: 1, why: 'honestly different now' }]]));
  ok('…each panel fall a Reading trailer names, and a held-out count a Reading-held-out trailer states exactly, pass, said', !excused.failed && excused.lines.filter((l) => /as the change says/.test(l)).length === 3, excused.lines.join('\n'));
  const wrong = outsideFalls('lib', last, { panel: { sameSet: ['a', 'b', 'c'] }, 'held-out': { sameSet: [] } }, new Map(), new Map([['lib', { n: 1, why: 'one moved' }]]));
  ok('…a held-out count that is not the count that fell stays red, the stated count said', wrong.failed && wrong.lines.some((l) => /2 held-out component\(s\).*its Reading-held-out trailer says 1/.test(l)), wrong.lines.join('\n'));
  const unwritten = outsideFalls('lib', last, { panel: { sameSet: ['a', 'b', 'c'] } });
  ok('a set whose line the copy did not write is a skip, said, never a pass', unwritten.skipped && !unwritten.failed && unwritten.lines.some((l) => /^skip: outside: lib: its held-out set's self line was not written/.test(l)), unwritten.lines.join('\n'));
  { // (S3's first gate: a component a generated reading finds more wrong with, held to the set's accessibility line)
    const { qualityWorse } = await import('./reading-gate.mjs');
    const q = qualityWorse({ a: {}, b: { 'axe:button-name': 1, x: 2 }, c: { x: 1 }, gone: {} }, { a: { 'axe:button-name': 1 }, b: { 'axe:button-name': 2 }, c: {}, fresh: { x: 9 } });
    ok('qualityWorse: a new rule and a higher count are worse, by component and rule; fewer is not, and a component one side alone read is said apart, neither better nor worse', JSON.stringify(q) === JSON.stringify({ worse: { a: { 'axe:button-name': [0, 1] }, b: { 'axe:button-name': [1, 2] } }, onlyBase: ['gone'], onlyNow: ['fresh'] }), JSON.stringify(q));
    const ax = (quality, o = {}) => line({ leg: 'a11y', quality, ...o }), self = [line({ sameSet: ['a', 'b'] }), line({ set: 'held-out', sameSet: ['h1', 'h2'] })];
    const read = (panel, held) => lastBySet([...self, ...(panel ? [ax(panel)] : []), ...(held ? [ax(held, { set: 'held-out' })] : [])].join('\n'));
    const clean = { a: {}, b: { x: 1 } }, bad = { a: { 'axe:button-name': 1 }, b: { x: 1 } }, hs = { h1: {}, h2: {} }, h1 = { h1: { x: 1 }, h2: {} };
    const why = new Map([['lib/a', 'axe:button-name: meant']]), n = (k, w = 'x: meant') => new Map([['lib', { n: k, why: w }]]), text = (r) => r.lines.join('\n');
    const red = outsideFalls('lib', read(clean, hs), read(bad, hs));
    ok('a component that gains axe:button-name is refused, named with its rule and counts', red.failed && red.falls === 1 && red.lines.some((l) => /^outside: lib: 1 panel component\(s\) worse on accessibility than .*abc123456: a \(axe:button-name 0 → 1\)$/.test(l)), text(red));
    const meant = outsideFalls('lib', read(clean, hs), read(bad, hs), why);
    ok('…and passes with a Reading trailer that names it, said', !meant.failed && meant.lines.some((l) => /^outside: lib\/a: worse on accessibility \(axe:button-name 0 → 1\), as the change says: meant$/.test(l)), text(meant));
    const row = outsideFalls('lib', read(clean, hs), read(bad, h1), new Map([['lib/a', 'its width moved']]), n(1, 'a width moved')), saidRow = text(row);
    ok('…a trailer about a row excuses neither it nor a held-out finding: the rule to name is said, the held-out component never', row.failed && row.open.length === 2 && row.lines.includes('  the trailer, where it is meant: Reading: lib/a: axe:button-name: <why>') && row.lines.includes('  the trailer, where it is meant: Reading-held-out: lib: 1: x: <why>') && !/h1/.test(saidRow), saidRow);
    { // (the mirror: a why that names accessibility rules alone says nothing of a row that moved)
      const gone = read(clean, hs); gone.panel = { ...gone.panel, sameSet: ['b'] }; gone['held-out'] = { ...gone['held-out'], sameSet: ['h2'] };
      const by = (why, held) => outsideFalls('lib', read(clean, hs), gone, new Map([['lib/a', why]]), n(1, held)), rule = by('axe:button-name: meant', 'x: meant'), semi = by('axe:button-name: darker; as the page asks', 'a width moved'), both = by('axe:button-name: meant\nits width moved', 'a width moved'), bare = ['color-contrast', 'color-contrast : the page asks', 'axe:button-name:meant so', 'x, y'].map((w) => by(w, w));
      ok('…and a trailer naming rules alone excuses no fallen row, the panel\'s or a held-out one, whatever its why holds; one about the row beside it does', rule.failed && rule.open.length === 2 && /lib\/a names accessibility rules alone/.test(text(rule)) && /Reading-held-out trailer of lib names accessibility rules alone/.test(text(rule)) && semi.failed && semi.open.join() === 'a' && bare.every((r) => r.failed && r.open.length === 2) && !both.failed && /lib\/a: no longer the same, as the change says: its width moved$/m.test(text(both)), [rule, semi, both].map(text).join('\n--\n')); }
    const gapped = read(clean, hs); gapped.panel = { ...gapped.panel, sameSet: ['a', 'b', 'c'] }; gapped['held-out'] = { ...gapped['held-out'], sameSet: ['h1', 'h2', 'h3'] };
    const gap = outsideFalls('lib', read(clean, hs), gapped), fresh = outsideFalls('lib', { panel: read(clean, hs).panel }, read(clean, hs));
    ok('…one read and judged on neither side is said, a held-out one counted, beside how many were compared; a set the base has no line for is said', !gap.failed && gap.lines.includes('outside: lib: 1 panel component(s) not judged on accessibility on either side: c') && gap.lines.includes('outside: lib: 1 held-out component(s) not judged on accessibility on either side') && /panel: no component worse on accessibility than at abc123456 \(2 held to it\)/.test(text(gap)) && !/h3/.test(text(gap)) && /held-out: not judged: 2 the same on the copy, no self line on the base/.test(text(fresh)), text(gap) + text(fresh));
    const fixed = outsideFalls('lib', read(bad, hs), read(clean, hs));
    ok('…a finding removed passes', !fixed.failed && !fixed.skipped && fixed.falls === 0, text(fixed));
    const heldRed = outsideFalls('lib', read(clean, hs), read(clean, h1)), heldMeant = outsideFalls('lib', read(clean, hs), read(clean, h1), new Map(), n(1)), heldWrong = outsideFalls('lib', read(clean, hs), read(clean, h1), new Map(), n(2));
    ok('…a held-out one is counted, never named, and excused only by a trailer stating the count', heldRed.failed && !heldMeant.failed && heldWrong.failed && !/h1|h2/.test([heldRed, heldMeant, heldWrong].map(text).join()), text(heldRed));
    const both = read(clean, h1); both['held-out'] = { ...both['held-out'], sameSet: ['h2'] };
    const two = read(clean, h1); two['held-out'] = { ...two['held-out'], sameSet: ['h1'] };
    ok('…that count each component once, whether it is no longer the same, worse, or both', !outsideFalls('lib', read(clean, hs), both, new Map(), n(1)).failed && !outsideFalls('lib', read(clean, hs), two, new Map(), n(2)).failed && outsideFalls('lib', read(clean, hs), two, new Map(), n(1)).failed);
    const none = outsideFalls('lib', read(), read()), onlyNow = outsideFalls('lib', read(), read(bad, hs)), onlyWas = outsideFalls('lib', read(clean, hs), read());
    ok('no accessibility line on either side is said as not judged, and refuses nothing; the change\'s alone is said and holds nothing; the base\'s alone is a skip, never a pass', ['panel', 'held-out'].every((set) => none.lines.includes(`outside: lib: ${set}: not judged on accessibility: no accessibility line on the base nor on the copy`)) && !none.skipped && !none.failed && !onlyNow.failed && !onlyNow.skipped && /panel: an accessibility line on the change's side alone/.test(text(onlyNow)) && !onlyWas.failed && onlyWas.skipped && /^skip: outside: lib: its panel set's accessibility line was not written/m.test(text(onlyWas)), [none, onlyNow, onlyWas].map(text).join('\n--\n'));
    const lost = outsideFalls('lib', read(clean, hs), read({ b: { x: 1 } }, { h1: {} }));
    ok('…a component the change\'s side did not read for it is a skip, the panel\'s named, a held-out one counted', !lost.failed && lost.skipped && /^skip: .*1 panel component\(s\) .*: a$/m.test(text(lost)) && /^skip: .*1 held-out component\(s\)/m.test(text(lost)) && !/h2/.test(text(lost)), text(lost));
    const base = (panel) => judgeFalls('lib', read(clean, hs), read(bad, hs), { readBase: async () => ({ now: read(panel, panel && hs) }) });
    const mains = await base(bad), ours = await base(clean), mute = await base(null);
    ok('judgeFalls: a finding the base read again holds too is main\'s, said, never the change\'s; one it does not hold, or cannot tell, stays red', !mains.failed && /already worse on main/.test(text(mains)) && ours.failed && mute.failed && /no accessibility line on the base read again/.test(text(mute)), [mains, ours, mute].map(text).join('\n--\n'));
  }
  // (report 08cc3b82: a reading stopped for its time; each state a component can be in: the same, fallen, an older
  // reading's, none)
  const cutAt = (o) => ({ cut: '1736 s', staleSet: [], read: {}, ...o });
  const cut = outsideFalls('lib', last, { panel: cutAt({ sameSet: ['a'], staleSet: ['b'], read: { a: '1', b: '2' } }), 'held-out': cutAt({ sameSet: ['h1'], read: { h1: '1' } }) });
  ok('a reading stopped for its time judges what it read: one not reached is said, the panel\'s named, and is no fall; its share is not known, so the land is refused (a skip let it pass until 2026-12-23)', cut.failed && cut.skipped && cut.lines.some((l) => /its share is not known: refused/.test(l)) && cut.falls === 0 && cut.lines.includes('skip: outside: lib: 2 panel component(s) not read in its 1736 s: not judged: b, c') && cut.lines.includes('skip: outside: lib: 1 held-out component(s) not read in its 1736 s: not judged') && cut.lines.some((l) => /^outside: lib: panel: 1 the same/.test(l)) && !cut.lines.join().includes('h2'), cut.lines.join('\n'));
  const cutFell = outsideFalls('lib', last, { panel: cutAt({ sameSet: ['a'], staleSet: ['c'], read: { a: '1', b: '2', c: '3' } }), 'held-out': cutAt({ sameSet: ['h1', 'h2'], read: { h1: '1', h2: '2' } }) });
  ok('…and one it read that fell is red all the same', cutFell.failed && cutFell.falls === 1 && cutFell.lines.some((l) => /no longer the same: b$/.test(l)), cutFell.lines.join('\n'));
  // (review of c12a9a111: tried and broken before the stop, a held-out count the cut leaves open, a base with no time left)
  const cutBroke = outsideFalls('lib', last, { panel: cutAt({ sameSet: ['a'], read: { a: '1' }, broke: ['b'] }), 'held-out': cutAt({ sameSet: ['h1', 'h2'], read: { h1: '1', h2: '2' } }) });
  ok('…one it tried and could not read fell; only one it never reached is not judged', cutBroke.failed && cutBroke.lines.some((l) => /no longer the same: b$/.test(l)) && cutBroke.lines.some((l) => /1 panel component\(s\) not read .*: c$/.test(l)), cutBroke.lines.join('\n'));
  ok('notReadIn: each component a leg says it could not read, once; one read, and a line that only holds the words, are none', notReadIn('a: strictly the same\nb: not read — boom: not read — x\nc d: not read — y\nb: not read — z\n not read — q').broke.join() === 'b,c d' && notReadIn(null).broke.length === 0);
  { const l3 = { 'held-out': { ...last['held-out'], sameSet: ['h1', 'h2', 'h3'] } }, n3 = { 'held-out': cutAt({ sameSet: ['h1'], read: { h1: '1', h2: '2' } }) }, by = (n) => outsideFalls('lib', l3, n3, new Map(), new Map([['lib', { n, why: 'meant so' }]]));
    ok('…a held-out count is held between those fallen and those with the ones not read; outside that it is red', !by(1).failed && !by(2).failed && by(2).skipped && by(0).failed && by(3).failed, by(2).lines.join('\n')); }
  { const noBase = () => judgeFalls('lib', last, { panel: cutAt({ sameSet: ['a'], read: { a: '1', b: '2', c: '3' } }), 'held-out': cutAt({ sameSet: ['h1', 'h2'], read: { h1: '1', h2: '2' } }) }, { readBase: async () => ({ error: 'no time' }) });
    const r = await noBase(), whole = await judgeFalls('lib', last, { panel: { sameSet: ['a'] }, 'held-out': { sameSet: ['h1', 'h2'] } }, { readBase: async () => ({ error: 'no time' }) });
    ok('judgeFalls: cut short with no base reading, what fell is said and the land refused, its share not known; a whole reading stays red', r.failed && /no longer the same: b, c$/m.test(r.lines.join('\n')) && /its share is not known: refused/.test(r.lines.join('\n')) && whole.failed && !whole.skipped, r.lines.join('\n'));
    const broke = (set) => judgeFalls('lib', last, { panel: cutAt({ sameSet: ['a'], read: { a: '1' }, broke: set === 'panel' ? ['b'] : [] }), 'held-out': cutAt({ sameSet: ['h1'], read: { h1: '1' }, broke: set === 'panel' ? [] : ['h2'] }) }, { readBase: async () => ({ error: 'no time' }) });
    const p = await broke('panel'), h = await broke('held-out');
    ok('…but one that could not be read at all is red, of either set, a held-out one never named', p.failed && h.failed && !h.lines.join().includes('h2'), [...p.lines, ...h.lines].join('\n'));
    const heldCut = await judgeFalls('lib', last, { panel: cutAt({ sameSet: ['a', 'b', 'c'] }), 'held-out': cutAt({ sameSet: ['h1'], read: { h1: '1', h2: '2' } }) }, { readBase: async () => ({ error: 'no time' }) });
    ok('…and a held-out fall is counted, never named', /1 held-out/.test(heldCut.lines.join('\n')) && heldCut.failed && !heldCut.lines.join().includes('h2'), heldCut.lines.join('\n')); }
  { // (a cut reading whose round wrote no line for a set: what broke is red, the rest not judged, the held-out never named)
    const { cutLines, inTime, readKept: kept, outsideParts: parts } = await import('./reading-gate.mjs');
    const none = outsideFalls('lib', last, cutLines({}, '1736 s', ['b', 'h1']));
    ok('cutLines: a set with no line of its own still says what broke, red, the rest not judged', none.failed && none.broken && none.falls === 2 && none.skipped && none.lines.some((l) => /1 panel component\(s\) the same at .*no longer the same: b$/.test(l)) && !/line was not written/.test(none.lines.join()) && !none.lines.join().includes('h1'), none.lines.join('\n'));
    const had = cutLines({ panel: { sameSet: ['a'], read: { a: '1' } } }, '9 s', []);
    ok('…a line it has is kept, marked cut', had.panel.sameSet.join() === 'a' && had.panel.read.a === '1' && had.panel.cut === '9 s' && had['held-out'].sameSet.length === 0);
    const was = process.env.TOOLKIT_READING_GATE_CACHE; process.env.TOOLKIT_READING_GATE_CACHE = fs.mkdtempSync(path.join(os.tmpdir(), 'in-time-'));
    try {
      const p = parts({ side: 'base', label: 'lib', code: 'c', copy: 'k', last: {}, held: [] }), whole = async () => ({ now: { panel: { sameSet: ['a'] } }, whole: true });
      const late = await kept(p, inTime(Date.now() + 1000, whole)); await kept(p, inTime(Date.now() + 600000, whole));
      const again = await kept(p, inTime(Date.now() + 1000, whole));
      ok('inTime: under a minute left takes no fresh base reading, and a kept one is still used', /too little/.test(late.error || '') && again.kept && again.now.panel.sameSet.join() === 'a', JSON.stringify([late, again]));
    } finally { fs.rmSync(process.env.TOOLKIT_READING_GATE_CACHE, { recursive: true, force: true }); if (was === undefined) delete process.env.TOOLKIT_READING_GATE_CACHE; else process.env.TOOLKIT_READING_GATE_CACHE = was; }
  }
  { // (readOutside itself, over an eval whose leg and round each end every way: what broke on the leg is red in all of them)
    const { readOutside, cutLines, judgeFalls, waited } = await import('./reading-gate.mjs');
    { const t = Date.now(), never = new Promise(() => {}); await waited(never, 50); await waited(never, -5); await waited(Promise.resolve(), 60000); ok('waited: a reading never waits past the time kept for it, nor longer than what it waits for', Date.now() - t < 30000); }
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cut-round-'));
    try {
      const hang = 'setTimeout(() => {}, 60000);', wrong = [];
      // (`ms`: what a step that hangs is given; the first leg's is long enough for node to start on a loaded machine)
      const taken = async (said, leg, round, ms, whole = false) => { const at = fs.mkdtempSync(path.join(dir, 'c-')), led = path.join(at, 'rounds.jsonl'), ev = path.join(at, 'eval.mjs'); fs.writeFileSync(led, ''); fs.writeFileSync(ev, `if (process.argv.includes('--round')) { ${round} } else { console.log(${JSON.stringify(said)}); ${leg} }\n`); const r = await readOutside(ev, at, 'lib', led, { left: () => ms, budget: '2 s', whole }); return { r, j: r.now ? outsideFalls('lib', last, r.now) : null }; };
      const kill = "process.kill(process.pid, 'SIGKILL');", died = ['exit 2', 'killed'];
      const legs = { cut: hang, 'exit 1': 'process.exitCode = 1;', 'exit 2': "console.error('no such file'); process.exitCode = 2;", killed: `setTimeout(() => { ${kill} }, 100);` };
      // (a round that lives here writes no line: nothing of the set was read)
      const rounds = { over: hang, 'exit 2': 'process.exit(2);', killed: kill, 'exit 0': '', 'exit 1': 'process.exitCode = 1;' };
      // (a leg that died takes no round)
      const pairs = Object.keys(legs).flatMap((a) => Object.keys(rounds).map((b) => [a, b])).filter(([a, b]) => !died.includes(a) || b === 'exit 0');
      await Promise.all(pairs.map(async ([a, b]) => {
        const y = await taken('b: not read — it threw', legs[a], rounds[b], 7500), n = await taken('b: 2 props', legs[a], rounds[b], 1500);
        if (!y.j || y.r.whole || !y.j.failed || !y.j.broken) wrong.push([a, b, 'broke', y.r, y.j && y.j.lines]);
        if (a === 'exit 2' && !/no such file/.test(y.r.now?.panel.cut)) wrong.push([a, b, 'why it died is not said', y.r]);
        // (which step ended it, and how: a kill says nothing of its own, and its last line is not the reason)
        const how = a === 'killed' ? 'its leg was killed' : b === 'killed' ? 'its round was killed' : b === 'over' ? 'its round was stopped at its 2 s' : null;
        if (how && !y.r.now?.panel.cut.endsWith(`, which broke: ${how}`)) wrong.push([a, b, 'the step that died is not named', y.r]);
        const dead = died.includes(a) || !['exit 0', 'exit 1'].includes(b);
        if (dead ? !n.r.error || n.r.now : !n.j || n.j.broken || n.j.failed !== !!n.r.now?.panel?.cut || !n.j.skipped) wrong.push([a, b, 'nothing broke', n.r, n.j]);
      }));
      ok('readOutside: however the leg and its round end, what broke on the leg is red, and with nothing broken a dead one is an error to say, a living one cut short refused as not known, not as broken', !wrong.length, JSON.stringify(wrong));
      // (report 878afe1a: a round that wrote one set's line keeps it beside what broke in the other)
      const writes = (...ls) => `(await import('node:fs')).appendFileSync(new URL('./rounds.jsonl', import.meta.url), ${JSON.stringify(ls.map((l) => `${line(l)}\n`).join(''))});`;
      const half = await taken('h1: not read — it threw', legs['exit 1'], writes({ sameSet: ['a'] }), 7500);
      ok('…a held-out component broken and a round that wrote only the panel\'s line, with a fall: both red, the held-out one never named', half.j.failed && half.j.broken && half.j.whole && half.j.lines.some((l) => /2 panel component\(s\) the same at .*no longer the same: b, c$/.test(l)) && half.j.lines.some((l) => /1 held-out component\(s\) the same at .*no longer the same$/.test(l)) && !half.j.lines.join().includes('h1'), JSON.stringify(half));
      // (report 5a96ad93: a leg that stopped itself after three failures, its round alive or not: what broke fell, what it
      // never reached is said as not read, and the set stays red even where nothing that broke was the same before)
      const halt = (...cs) => [...cs.map((c) => `${c}: not read — it threw`), 'three failures in a row: stopped'].join('\n'), exit1 = legs['exit 1'], some = writes({ sameSet: ['a'], read: { a: '1' } }, { set: 'held-out', sameSet: ['h1'], read: { h1: '1' } });
      const [one, none, dead] = await Promise.all([taken(halt('x', 'y', 'b'), exit1, some, 7500), taken(halt('x', 'y', 'z'), exit1, some, 7500), taken(halt('x', 'y', 'z'), exit1, 'process.exit(2);', 7500)]);
      const unreached = (t, cs) => t.j.lines.some((l) => l.startsWith('outside: lib: ') && l.endsWith(`panel component(s) not read in its reading, which stopped itself after three failures in a row: refused, not judged: ${cs}`));
      ok('a leg that stopped itself: what broke is no longer the same, what it never reached is not read, never fallen, a held-out one counted', one.j.failed && one.j.lines.some((l) => /1 panel component\(s\) the same at .*no longer the same: b$/.test(l)) && unreached(one, 'c') && one.j.lines.some((l) => /1 held-out component\(s\) not read in /.test(l)) && !one.j.lines.join().includes('h2'), JSON.stringify(one));
      // (a component lost to a coded fault, and a leg that died: each read again once, the rest of the set still judged)
      const goneSaid = 'b: not read — Error: ECHROMEGONE: the browser closed the DevTools connection mid-run', [alone, beside, theirs, noChrome, died2] = await Promise.all([taken(goneSaid, exit1, some, 7500), taken(`${goneSaid}\nc: not read — it threw`, exit1, some, 7500), taken(`${goneSaid}\nc: not read — it threw`, exit1, some, 7500, true), taken('', "console.error('Error: ECHROMEUNREAD: no version'); process.exitCode = 2;", some, 7500), taken('', legs['exit 2'], some, 7500)]);
      ok('readOutside: a component lost to a coded fault is said beside the rest, both sides\', to be read again as a leg that died is', [alone, beside, theirs].every((x) => x.r.again === 'ECHROMEGONE' && x.r.now && Object.keys(x.r.lost.self).join() === 'b' && !x.r.whole) && beside.r.broke.join() === 'c,b' && !noChrome.r.now && noChrome.r.again === 'ECHROMEUNREAD' && died2.r.again === 'broke', JSON.stringify([alone, beside, theirs, noChrome, died2]));
      const { lostSides, readAgain } = await import('./reading-gate.mjs'), twice = await readAgain(Infinity, async () => alone.r), read = { now: { panel: { sameSet: ['a', 'b'], read: { a: '1', b: '2' } } } }, whose = (b, h = twice) => { const x = lostSides(h, b); return `${x.mine.map(([c]) => c)}|${x.gone.map(([c]) => c)}`; };
      ok('lostSides: a component lost twice is this change\'s where the base\'s reading lost none so; the base\'s sharing the fault, a base not read, or one try alone leaves it not judged', whose(read) === 'b|' && whose(theirs.r) === '|b' && whose({ error: 'no time' }) === '|b' && whose(noChrome.r) === '|b' && whose(read, alone.r) === '|b', [whose(read), whose(theirs.r), whose({ error: 'no time' }), whose(read, alone.r)]);
      const late = await (async (reads) => readAgain(Infinity, async () => reads.shift()))([{ error: 'killed', again: 'killed' }, { error: 'took over its time', slow: true }]);
      ok('readAgain: a second try that ran out of time leaves the first, said as out of time', late.error === 'killed' && late.slow === true, JSON.stringify(late));
      // (one kind of fault on both sides, or on both tries, is not one component's: each is held to its own readings)
      const gone_ = 'Error: ECHROMEGONE: the browser closed the DevTools connection mid-run', losing = (...cs) => ({ now: { panel: { sameSet: ['a', 'b', 'c', 'z'].filter((c) => !cs.includes(c)), read: Object.fromEntries(['a', 'b', 'c', 'z'].filter((c) => !cs.includes(c)).map((c) => [c, '1'])) } }, lost: { self: Object.fromEntries(cs.map((c) => [c, gone_])) }, again: cs.length ? 'ECHROMEGONE' : null }), tried = (...ts) => readAgain(Infinity, async () => ts.shift());
      const three = whose(losing('z'), await tried(losing('a', 'b', 'c'), losing('a', 'b', 'c'))), apart = whose(losing(), await tried(losing('a'), losing('b')));
      ok('…three lost twice are this change\'s though the base lost another so', three === 'a,b,c|', three);
      ok('…and one lost on the second try alone is not, another lost on the first', apart === '|b', apart);
      ok('…nor is one the base\'s counts were kept for, not read in this run', whose({ ...losing(), kept: true }) === '|b');
      ok('…red too where none that broke was the same before, no component said as fallen', none.j.failed && none.j.broken && none.j.falls === 0 && unreached(none, 'b, c') && !/no longer the same/.test(none.j.lines.join()), JSON.stringify(none));
      ok('…and where its round died as well', dead.j.failed && dead.j.broken, JSON.stringify(dead));
      const all = { panel: { sameSet: ['a', 'b', 'c'] }, 'held-out': { sameSet: ['h1', 'h2'] } }, gone = { panel: { sameSet: ['a'] }, 'held-out': { sameSet: ['h1'] } };
      const held = await Promise.all([async () => ({ error: 'no time' }), async () => ({ now: all }), async () => ({ now: gone })].map((readBase) => judgeFalls('lib', last, none.r.now, { readBase })));
      ok('…no base reading turns it green, its share not known; what moved on main is still said as main\'s', held.every((h) => h.failed) && held[2].lines.some((l) => /already moved on main since abc123456: .*: b, c$/.test(l)), JSON.stringify(held));
      // (report ef3d2f06: the base's own reading, each ending of its leg and its round: only one that ended by itself, its
      // round whole, says what broke there; one that died, was stopped or stopped itself, or says nothing broke, is none)
      const y = 'b: not read — it threw', base = await Promise.all([[y, exit1, some], [y, '', some], ['b: 2 props', exit1, some], [halt('x', 'y', 'b'), exit1, some], [y, legs['exit 2'], some], [y, legs.killed, some], [y, exit1, `${some} process.exitCode = 1;`], [y, exit1, 'process.exit(2);'], [y, exit1, '']].map(([x, l, d]) => taken(x, l, d, 7500, true)));
      const over = await Promise.all([[y, hang, some], [y, exit1, hang]].map(([x, l, d]) => taken(x, l, d, 3000, true)));
      ok('readOutside, the base\'s: one that ended by itself carries what broke, never kept as whole; one that died, was stopped or stopped itself excuses nothing, and a set with no line is none', base[0].r.now?.panel.broke?.join() === 'b' && base[0].r.now.panel.sameSet.join() === 'a' && !base[0].r.whole && [...base.slice(2, 8), ...over].every((t) => t.r.error && !t.r.now) && !!baseUsable(last, base[8].r.now), JSON.stringify([base, over]));
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
    { const half = { panel: { sameSet: ['a'] }, 'held-out': cutLines({}, 'reading, which broke', ['z'])['held-out'] }, j = await judgeFalls('lib', last, half, { readBase: async () => ({ error: 'it died' }) });
      ok('judgeFalls: a fall in a set read whole stays red beside a set that was not, the base unread', j.failed && j.whole && !j.broken, JSON.stringify(j)); }
    ok('…and the base\'s reading there is asked for its minute only when taken fresh (inTime, inside readKept)', /inTime\(until, \(\) => readOutside\(/.test(fs.readFileSync(new URL('./reading-gate.mjs', import.meta.url), 'utf8')));
  }
  { // (report ef3d2f06: one component, b, in every state on the change's side by every one on the base's)
    const at = (o) => ({ panel: { sameSet: ['a', 'c'], read: { a: '1', c: '3' }, ...o }, 'held-out': { sameSet: ['h1', 'h2'], read: { h1: '1', h2: '2' } } }), same = { sameSet: ['a', 'b', 'c'], read: { a: '1', b: '2', c: '3' } };
    const heads = { same: at(same), fell: at({ read: same.read }), broke: at({ broke: ['b'], cut: 'reading, which broke' }), 'not reached': at({ cut: '9 s' }), 'left by a leg that stopped itself': at({ cut: 'reading', broke: ['x'], stopped: true }), 'fell, its leg stopped itself on others': at({ read: same.read, cut: 'reading', broke: ['x'], stopped: true }), 'fell, its leg cut for its time': at({ read: same.read, cut: '9 s' }) };
    const bases = { same: { now: at(same) }, fell: { now: at({ read: same.read }) }, broke: { now: at({ broke: ['b'] }) }, 'broke, an older reading the same': { now: at({ ...same, broke: ['b'] }) }, died: { error: 'it died' } };
    // (a base is read only where something is red: the same, or cut with nothing fallen, is judged without one)
    const none = (x) => Object.fromEntries(Object.keys(bases).map((k) => [k, x])), mains = { same: 'red', fell: 'green', broke: 'red', 'broke, an older reading the same': 'red', died: 'red' };
    // (a leg cut short leaves the share unknown: red whatever the base says; a skip let it land until 2026-12-23)
    const want = { ...Object.fromEntries(Object.keys(heads).map((h) => [h, none('red')])), same: none('green'), fell: mains }, got = {};
    for (const [h, now] of Object.entries(heads)) { got[h] = {}; for (const [b, r] of Object.entries(bases)) { const j = await judgeFalls('lib', last, now, { readBase: gives(r) }); got[h][b] = j.failed ? 'red' : j.skipped ? 'skip' : 'green'; } }
    ok('judgeFalls: every state of a component on the change by every state on the base: what fell on main is main\'s, and a component the base could not read, or a base that died, excuses nothing', JSON.stringify(got) === JSON.stringify(want), JSON.stringify(got));
    const other = await judgeFalls('lib', last, at({ sameSet: ['a'], read: same.read }), { readBase: async () => bases.broke });
    ok('…it is said as not read there, and the rest is still judged against that base', other.failed && other.lines.some((l) => /not read on the base: b$/.test(l)) && !other.lines.some((l) => /already moved on main/.test(l)) && other.lines.some((l) => /on the base read again where it could be read, no longer the same: b, c$/.test(l)), JSON.stringify(other));
    const rest = await judgeFalls('lib', last, at({ sameSet: ['a', 'b'], read: same.read }), { readBase: async () => ({ now: at({ sameSet: ['a'], read: same.read, broke: ['b'] }) }) });
    ok('…so what main moved is green beside one it could not read, which the change reads the same', !rest.failed && rest.lines.some((l) => /already moved on main since .*: c$/.test(l)), JSON.stringify(rest));
  }
  const wholeStale = outsideFalls('lib', last, { panel: { sameSet: ['a', 'b'], staleSet: ['c'], read: { a: '1', b: '2', c: '3' } }, 'held-out': { sameSet: ['h1', 'h2'] } });
  ok('…while a stale component of a reading that was not stopped is a fall, as before', wholeStale.failed && !wholeStale.skipped);
  // (report 71729e4e: the ledger's line older than main's own move, a reader commit since or the library's data retaken:
  // the base read again holds what is main's apart, said, and the change is held to what is the same in both)
  const mainMoved = outsideFalls('lib', last, { panel: { sameSet: ['a'] }, 'held-out': { sameSet: ['h1'] } }, new Map(), new Map(), { panel: { sameSet: ['a'] }, 'held-out': { sameSet: ['h1'] } });
  ok('outsideFalls onBase: a fall the base\'s own reading shows too is main\'s, said with a re-read owed, never the change\'s red; a held-out one counted, never named', !mainMoved.failed && mainMoved.lines.includes("outside: lib: 2 panel component(s) already moved on main since abc123456: main's, re-read owed (eval.mjs --refresh): b, c") && mainMoved.lines.includes("outside: lib: 1 held-out component(s) already moved on main since abc123456: main's, re-read owed (eval.mjs --refresh)") && !mainMoved.lines.join().includes('h2'), mainMoved.lines.join('\n'));
  const both = outsideFalls('lib', last, { panel: { sameSet: ['a'] }, 'held-out': { sameSet: ['h1', 'h2'] } }, new Map(), new Map(), { panel: { sameSet: ['a', 'b'] }, 'held-out': { sameSet: ['h1', 'h2'] } });
  ok('…and a component the same on the base that the change leaves out stays red, named, beside main\'s', both.failed && both.lines.some((l) => /^outside: lib: 1 panel component\(s\) the same at .*and on the base read again, no longer the same: b$/.test(l)) && both.lines.some((l) => /already moved on main since abc123456: .*: c$/.test(l)), both.lines.join('\n'));
  // (review of 905f4b0ca: the base read only where something fell; a Reading-held-out count held to what fell against both)
  let reads = 0;
  const readBase = (lines) => async () => { reads++; return { now: lines }; };
  const green = await judgeFalls('lib', last, { panel: { sameSet: ['a', 'b', 'c'] }, 'held-out': { sameSet: ['h1', 'h2'] } }, { readBase: readBase({}) });
  ok('judgeFalls: a run where nothing fell reads no base', !green.failed && reads === 0, green.lines.join('\n'));
  const held3 = { panel: last.panel, 'held-out': { ...last['held-out'], sameSet: ['h1', 'h2', 'h3'] } };
  const trailer = await judgeFalls('lib', held3, { panel: { sameSet: ['a', 'b', 'c'] }, 'held-out': { sameSet: ['h1'] } }, { heldExcused: new Map([['lib', { n: 2, why: 'two moved by this change' }]]), readBase: readBase({ panel: { sameSet: ['a', 'b', 'c'] }, 'held-out': { sameSet: ['h1', 'h2'] } }) });
  ok('…a Reading-held-out count is held to the count that fell against the base read again, never the ledger line\'s', trailer.failed && reads === 1 && trailer.lines.some((l) => /1 held-out component\(s\) the same at .*and on the base read again, no longer the same \(its Reading-held-out trailer says 2\)/.test(l)), trailer.lines.join('\n'));
  ok('baseUsable: a whole, judged base line no shorter than the ledger\'s is taken; a part of the set, unjudged, stale, empty, short or missing set refused', baseUsable({ panel: { sameSet: ['a'], of: 3 } }, { panel: { sameSet: ['a'], of: 3 } }) === null && [{ partial: true }, { unjudged: 'x' }, { stale: 1 }, { sameSet: [] }, { of: 2 }].every((x) => baseUsable({ panel: { sameSet: ['a'], of: 3 } }, { panel: { sameSet: ['a'], of: 3, ...x } })) && /held-out set's line was not written/.test(baseUsable(last, { panel: { sameSet: ['a'] } })));
  const T = fs.mkdtempSync(path.join(R, 'held-trailers-')), tg = (...a) => spawnSync('git', ['-C', T, '-c', 'user.email=t@t', '-c', 'user.name=t', ...a], { encoding: 'utf8' });
  tg('init', '-q', '-b', 'main'); tg('commit', '-q', '--allow-empty', '-m', 'base');
  tg('commit', '-q', '--allow-empty', '-m', 'older\n\nReading-held-out: lib: 5: an older count, since corrected');
  tg('commit', '-q', '--allow-empty', '-m', 'x\n\nReading-held-out: lib: 2: two were the same by luck\nReading-held-out: other: two\nReading-held-out: third: 1: tbd');
  const h = heldCountExcuses(T, 'HEAD~1');
  ok('heldCountExcuses: <library>: <n>: <why> read, the newest commit\'s count for a library; a count not a number or a why that is a placeholder refused, said', h.named.get('lib').n === 2 && h.named.size === 1 && h.refused.length === 2, JSON.stringify([...h.named, h.refused]));
}

{ // what the gate reads, for land.mjs's blame (--reads; report cc0e6ef0): the reader's code, the gate's own and the re-derive's
  const g = spawnSync(process.execPath, [path.join(HERE, 'reading-gate.mjs'), '--reads', 'HEAD'], { encoding: 'utf8' });
  const reads = g.stdout.split('\n').filter(Boolean);
  const want = ['tools/component-contract/from-code.mjs', 'tools/component-contract/eval.mjs', 'tools/component-contract/reading-gate.mjs', 'tools/component-contract/write.cjs', 'tools/snapshot/check-specs.cjs', 'tools/parity/hosts.mjs', 'tools/shared/cdp.mjs', 'standards/audit-settings.json', 'tools/parity/aria-exceptions.json', 'tools/ui-check/vendor/axe.min.js', 'plugins/design-system-snapshot/code.js'];
  ok('--reads: the files that can move a reading, paths from the repo\'s top', g.status === 0 && want.every((f) => reads.includes(f)), { status: g.status, stderr: g.stderr, missing: want.filter((f) => !reads.includes(f)) });
  ok('…never a file beside them it does not read (its README, its tests)', !reads.some((f) => /README|\/test-/.test(f)), reads.filter((f) => /README|\/test-/.test(f)));
  ok('…and a rev that is no commit is refused (1), never an empty list', spawnSync(process.execPath, [path.join(HERE, 'reading-gate.mjs'), '--reads', 'no-such-rev'], { encoding: 'utf8' }).status === 1);
}
{ // the parts
  const home = path.join(R, 'parts');
  fs.mkdirSync(path.join(home, 'round-trip'), { recursive: true });
  ok('no accepted file: no reading to hold', acceptedOf(home) === null);
  fs.writeFileSync(path.join(home, 'round-trip', 'accepted.json'), JSON.stringify({ self: { a: 0, b: 2 }, figma: { a: 0 } }));
  const lone = acceptedOf(home);
  ok('a self leg accepted with no second: that leg judged alone, the Figma leg left out', JSON.stringify(lone.legs) === '["self"]' && !lone.accepted.figma && JSON.stringify(lone.components) === '["a","b"]', lone);
  fs.writeFileSync(path.join(home, 'round-trip', 'accepted.json'), JSON.stringify({ self: { a: 0, b: 2 }, 'self predicted': { a: 0 }, 'self strict': { b: 3 }, second: { a: 0, c: 1 }, browser: { z: 3 } }));
  const a = acceptedOf(home);
  ok('three legs accepted: the components of any, every count of theirs held (left, predicted, strict), the browser leg too (S0 F6)', JSON.stringify(a.components) === '["a","b","c","z"]' && JSON.stringify(a.legs) === '["self","second","browser"]' && a.accepted.browser && a.accepted['self predicted'] && a.accepted['self strict'] && a.hash, a);
  fs.writeFileSync(path.join(home, 'round-trip', 'accepted.json'), JSON.stringify({ browser: { z: 3 }, 'browser predicted': { z: 0 }, figma: { a: 0 } }));
  ok('a browser leg accepted alone is judged alone', JSON.stringify(acceptedOf(home).legs) === '["browser"]');
  fs.writeFileSync(path.join(home, 'round-trip', 'accepted.json'), JSON.stringify({ self: { a: 0, b: 2 }, 'self predicted': { a: 0 }, 'self strict': { b: 3 }, second: { a: 0, c: 1 }, browser: { z: 3 } }));
  const f = fallsOf({ self: { a: 0, b: 2 }, second: { a: 0, c: 1 } }, { self: { a: 1, b: 1 }, second: { a: 0 } }, a.accepted);
  ok('a fall: a count that rose, or a reading the base measured and HEAD does not; one that fell is none', JSON.stringify(f) === JSON.stringify([{ leg: 'second', component: 'c', was: 1, now: null }, { leg: 'self', component: 'a', was: 0, now: 1 }]), f);
  const p = fallsOf({ self: { a: 2 }, 'self predicted': { a: 0 } }, { self: { a: 1 }, 'self predicted': { a: 3 } }, { self: { a: 2 }, 'self predicted': { a: 0 } });
  ok('…a predicted count that rose while the rows fell is a fall, by eval.mjs\'s own rule', JSON.stringify(p) === JSON.stringify([{ leg: 'self predicted', component: 'a', was: 0, now: 3 }]), p);
  ok('…a strict count the project never accepted is none (worse()\'s derived-only rule)', fallsOf({ self: { a: 0 }, 'self strict': { a: 0 } }, { self: { a: 0 }, 'self strict': { a: 5 } }, { self: { a: 0 } }).length === 0);
  ok('a component accepted under a derived count alone is read too', JSON.stringify(acceptedOf((() => { const h = path.join(R, 'derived'); fs.mkdirSync(path.join(h, 'round-trip'), { recursive: true }); fs.writeFileSync(path.join(h, 'round-trip', 'accepted.json'), JSON.stringify({ self: { a: 0 }, 'self left': { z: 1 } })); return h; })()).components) === '["a","z"]');
  ok('…and one accepted under a derived count that neither side gives is not judged, named', JSON.stringify(notJudged({ self: { a: 0 } }, { self: { a: 0 } }, { self: { a: 0 }, 'self left': { a: 0, z: 1 } }).map(gapText)) === '["self left a","self left z"]');
  ok('…while one the change now gives there is judged (worseRows: newly measured)', JSON.stringify(notJudged({ self: { a: 0 } }, { self: { a: 0 }, 'self left': { a: 2 } }, { self: { a: 0 }, 'self left': { a: 0 } })) === '[]');
  ok('worse() keeps its wording for an accepted null', JSON.stringify(worse({ self: { a: 2 } }, { self: { a: null } })) === '["self a: null → 2"]', worse({ self: { a: 2 } }, { self: { a: null } }));
  ok('an accepted component a side gave no count is named, leg and component', JSON.stringify(unmeasured({ self: { b: 1 } }, { self: { a: 0, b: 1 }, 'self left': { a: 0 } }).map(gapText)) === '["self a"]');
  // (a component the base refused as a finding, the same way this change does: stale, not unjudged)
  const R1 = { kind: 'unsaid-why', message: 'bx: say why' }, gp = [['browser', 'bx'], ['browser predicted', 'bx'], ['browser', 'bz'], ['browser', 'by'], ['browser', 'bw'], ['browser', 'bm']].map(([key, component]) => ({ key, component }));
  const sg = staleOf(gp, { browser: { bx: R1, bz: { kind: 'no-story', message: 'm' }, by: R1, bw: R1, bm: R1 } }, { browser: { bx: R1, bz: { kind: 'other', message: 'm' }, bw: R1, bm: { kind: 'unsaid-why', message: 'bm: other words' } } }, { browser: { bw: 1 } });
  ok('the same kind and message at both sides with no count now is stale (its derived counts too); another kind, another message, none said at the head, or a count now is still a gap', JSON.stringify(sg.stale.map(gapText)) === '["browser bx","browser predicted bx"]' && JSON.stringify(sg.open.map(gapText)) === '["browser bz","browser by","browser bw","browser bm"]', sg);
  // (PS3b, round-trip's ruling: neither side counts it and neither refuses it: unmoved, stale; a count now is still a gap, so a
  // moved reading never passes unsaid. A time stop or a broken run never reaches here: its side is a skip or a failure)
  ok('…and a gap both sides say they did not read, in the same words, is stale; one this change counts is still a gap; one neither side says anything about, or with no refusals known, stays open', (() => { const nr = { browser: Object.fromEntries(['bx', 'bz', 'by', 'bw', 'bm'].map((c) => [c, { kind: NOT_READ, message: 'no reading' }])) }; return staleOf(gp, nr, nr, {}).stale.length === gp.length && JSON.stringify(staleOf(gp, nr, nr, { browser: { bx: 1 } }).open.map(gapText)) === '["browser bx"]' && staleOf(gp, { browser: {} }, { browser: {} }, {}).stale.length === 0 && staleOf(gp, undefined, undefined, {}).stale.length === 0; })());
  ok('…its stale line says neither side reads it', staleLine('p-1', [{ key: 'self', component: 'a' }], { self: { a: { kind: NOT_READ, message: 'no reading' } } }) === 'stale: p-1: accepted self readings the base cannot read (not read: a): find why neither side reads them');
  ok('the stale line: one per project, leg, kind and components', staleLine('p-1', sg.stale, { browser: { bx: R1 } }) === 'stale: p-1: accepted browser readings the base cannot read (unsaid-why: bx): re-accept them or fix what refuses');
  // (a held-out component is never named in any line the gate prints, skip and stale lines too: counted, never named)
  const hg = [['self', 'hx'], ['self left', 'hx'], ['self', 'ay'], ['browser', 'hz']].map(([key, component]) => ({ key, component }));
  ok('a skip\'s gaps name the panel\'s components and count the held-out ones', gapsSaid(hg, ['hx', 'hz']) === 'self ay, 3 held-out reading(s)' && gapsSaid(hg) === hg.map(gapText).join(', '));
  ok('the stale line counts its held-out components by kind, never names them', staleLine('p-1', [{ key: 'browser', component: 'bx' }, { key: 'browser', component: 'hx' }], { browser: { bx: R1, hx: R1 } }, ['hx']) === 'stale: p-1: accepted browser readings the base cannot read (unsaid-why: bx, 1 held-out): re-accept them or fix what refuses');
  ok('a free-text line (a reader\'s error, a re-derived folder) names no held-out component, a longer name kept whole', maskHeld('write.cjs did not re-derive text-input, text-input-group (text-input: no default)', ['text-input']) === 'write.cjs did not re-derive a held-out component, text-input-group (a held-out component: no default)');
  const x = inputsOf(home);
  fs.writeFileSync(path.join(home, 'round-trip', 'self.json'), '{}');
  ok('the inputs leave the readings out: a reading written changes nothing', inputsOf(home) === x);
  fs.writeFileSync(path.join(home, 'context.md'), '# x\n');
  ok('…and any other file moves them', inputsOf(home) !== x);
  // (two copies of one project, each routing to the folder it was made into, as trial.cjs copy writes them)
  const copies = ['one', 'two'].map((k) => { const d = path.join(R, 'copies', k); fs.mkdirSync(d, { recursive: true }); fs.writeFileSync(path.join(d, 'context.md'), `"repo": "${d}/p"\n`); return d; });
  ok('two copies of one project, each naming its own folder, give the same inputs: the base\'s counts are found again', inputsOf(copies[0]) === inputsOf(copies[1]));
  ok('the self legs\' code holds the reader and the measure, not the Figma gate\'s own module', codeFiles(HERE, READER).some((p) => p.endsWith('/from-code.mjs')) && codeFiles(HERE, READER).some((p) => p.endsWith('/to-markup.mjs')) && !codeFiles(HERE, READER).some((p) => p.endsWith('/offline-figma.mjs')));
}

// the gate, live: a copy of the toolkit as its own repo; its eval.mjs stood in for by one that "reads" each accepted
// component as its accepted count plus BIAS (written into the project's round-trip folder, as a reading is) and
// measures what it read. A project p under the default root (the folder the copy sits in), its own git repo.
{
  const repo = path.join(R, 'tk');
  for (const d of ['tools', 'standards']) fs.cpSync(path.join(HERE, '..', '..', d), path.join(repo, d), { recursive: true, filter: notBuilt });
  // (the plugin's code.js, which eval.mjs reads by path: in the gate's code (GATE), so the outside readings are kept by it)
  fs.mkdirSync(path.join(repo, 'plugins', 'design-system-snapshot'), { recursive: true }); fs.copyFileSync(path.join(HERE, '..', '..', 'plugins', 'design-system-snapshot', 'code.js'), path.join(repo, 'plugins', 'design-system-snapshot', 'code.js'));
  // (a component page of the knowledge base, which the accessibility leg reads by path)
  const page = path.join(repo, 'knowledge', 'ui', 'components', 'box.md');
  fs.mkdirSync(path.dirname(page), { recursive: true }); const factsOf = (kind, name = 'content') => `# ${kind}\n\n\`\`\`kb-facts\n${JSON.stringify({ kind, parts: [{ part: 'root', element: 'button', role: null, name: [name], aria: [], pseudo: [], keys: [] }], sources: [] })}\n\`\`\`\n`;
  fs.writeFileSync(page, factsOf('box'));
  const evalFile = path.join(repo, 'tools', 'component-contract', 'eval.mjs');
  // (the rule of a fall stays eval.mjs's own: the stub hands on the real one's worseRows, kept beside it)
  fs.copyFileSync(evalFile, path.join(repo, 'tools', 'component-contract', 'eval-real.mjs'));
  // (the static gates stood in as accessibilityOf is: STATIC_BASE, STATIC_HEAD { component: { rule: n } }; a side given none ran none)
  fs.writeFileSync(path.join(repo, 'tools', 'component-contract', 'static-gates.mjs'), `const got = process.env.TOOLKIT_PROJECTS_ROOT.endsWith('/head') ? process.env.STATIC_HEAD : process.env.STATIC_BASE;
export const STATIC_RULES = got ? ['css:x'] : [];
export async function staticOfProject(where, folders) { return { quality: Object.fromEntries(Object.entries(JSON.parse(got || '{}')).filter(([c]) => folders.includes(c))), notRun: {}, notJudged: {} }; }
`);
  const stub = (bias) => `import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
export const BIAS = ${JSON.stringify(bias)};
const req = createRequire(import.meta.url);
const file = (where) => path.join(where.projectDir, 'round-trip', 'read.json');
const rowsFile = (where) => path.join(where.projectDir, 'round-trip', 'read-rows.json');
export async function todayOf() { return {}; }
// (ROWS_BASE, ROWS_HEAD: { leg: { component: [row] } }, a component's rows at each side, its count kept beside them)
export function measure(where) {
  const legs = JSON.parse(fs.readFileSync(file(where), 'utf8'));
  let rows = {}; try { rows = JSON.parse(fs.readFileSync(rowsFile(where), 'utf8')); } catch (e) { if (e.code !== 'ENOENT') throw e; /* no rows given: counts alone */ }
  for (const [leg, cs] of Object.entries(rows)) for (const [c, rs] of Object.entries(cs)) if (legs[leg] && c in legs[leg]) legs[leg][c] = { n: legs[leg][c], rows: rs.filter((r) => !r.unsaid), unsaid: rs.filter((r) => r.unsaid).map((r) => ({ at: r.at, kind: r.unsaid })) };
  // (FAILED_READ: a component each side reads and fails on, said as eval says it (skipped, its read failed): no count, no refusal)
  for (const c of (process.env.FAILED_READ || '').split(',').filter(Boolean)) for (const leg of Object.keys(legs)) if (!leg.includes(' ')) legs[leg][c] = { skipped: 'its read failed (a stand-in)' + ((process.env.TOOLKIT_PROJECTS_ROOT || '').endsWith(path.sep + 'head') ? process.env.FAILED_READ_WORDS_HEAD || '' : '') };
  // (PLACED: \`component:placed\`s, a placed component's browser reading taken from the copy as eval.mjs ownRowsOf takes it:
  // where none is there, the rows it would own stay the placing component's, one more)
  for (const pair of (process.env.PLACED || '').split(',').filter(Boolean)) { const [c, p] = pair.split(':'); if (legs.browser && typeof legs.browser[c] === 'number' && !fs.existsSync(path.join(where.projectDir, 'parity', 'from-code', p + '.json'))) legs.browser[c] += 1; }
  return { legs };
}
export const counts = (legs) => Object.fromEntries(Object.entries(legs).map(([k, cs]) => [k, Object.fromEntries(Object.entries(cs).map(([c, x]) => [c, x && typeof x === 'object' ? x.n : x]))]));
// (a row's kind, as eval.mjs's rowKinds tags it from the store's facts, never from the row's move: here STORE_KINDS
// stands in for the store, { at: kind }; an entry of the reading's gap list, given it, generator-unsaid)
export const rowKinds = (where, folder, rows, unsaid = []) => { const k = JSON.parse(process.env.STORE_KINDS || '{}'); return rows.map((r) => k[r.at] || (r.unsaid && unsaid.some((u) => u.at === r.at && u.kind === r.unsaid) ? 'generator-unsaid' : null)); };
export { worseRows, ROW_KINDS, roundsFile, noFigmaField } from './eval-real.mjs';
// (QUALITY_BASE, QUALITY_HEAD: { component: { rule: n } }, a side's self leg judged for accessibility, as eval's accessibilityOf
// gives it for the folders asked, a rule the gate's waivers name left out; none given, none judged)
export async function accessibilityOf(readings, folders, contractOf, waiversOf) { const waived = (c, rule) => Object.keys(waiversOf(c) || {}).some((k) => k.endsWith('a11y:' + rule)), q = (process.env.TOOLKIT_PROJECTS_ROOT || '').endsWith(path.sep + 'head') ? process.env.QUALITY_HEAD : process.env.QUALITY_BASE; return { self: q ? { quality: Object.fromEntries(Object.entries(JSON.parse(q)).filter(([c]) => folders.includes(c)).map(([c, rules]) => [c, Object.fromEntries(Object.entries(rules).filter(([rule]) => !waived(c, rule)))])) } : {} }; }
// (BIAS: one number for every count, or one per count key with a default)
const biasOf = (k) => (typeof BIAS === 'number' ? BIAS : BIAS[k] ?? BIAS.default ?? 0);
// (HANG_MEASURE: this change's measure, which imports this file, hangs)
// (MEASURE_MS: this change's measure takes so long)
if (process.env.MEASURE_MS && path.basename(process.argv[1] || '') === 'measure.mjs' && (process.env.TOOLKIT_PROJECTS_ROOT || '').endsWith(path.sep + 'head')) await new Promise((r) => setTimeout(r, Number(process.env.MEASURE_MS)));
if (process.env.HANG_MEASURE && path.basename(process.argv[1] || '') === 'measure.mjs' && (process.env.TOOLKIT_PROJECTS_ROOT || '').endsWith(path.sep + 'head')) await new Promise(() => setInterval(() => {}, 1000));
if (process.argv[1] && fileURLToPath(import.meta.url) === fs.realpathSync(process.argv[1])) {
  // (SLOW: a reading that starts a child writing later, then hangs: the gate must stop both; SLOW_ONLY: one library's alone)
  if (process.env.DELAY_MS) await new Promise((r) => setTimeout(r, Number(process.env.DELAY_MS)));
  // (STARTS: each reading started, one line, the side by the folder it reads from)
  if (process.env.STARTS) fs.appendFileSync(process.env.STARTS, \`\${process.env.TOOLKIT_PROJECTS_ROOT}\\n\`);
  // (BOTH: the faults below on the base's side too)
  // (this change's own reading of a private project: HEAD_MS, takes so long; HEAD_REFUSED, the machine gives it no Chrome;
  // HEAD_LOST, a component whose browser goes away; each time, or once where ONCE names a file that is not there yet)
  const at_ = process.env.TOOLKIT_PROJECTS_ROOT || '', headRead = at_.endsWith(path.sep + 'head') || (process.env.BOTH && /[\\\\/]base(-again)?$/.test(at_)), once = () => { if (!process.env.ONCE) return true; if (fs.existsSync(process.env.ONCE)) return false; fs.writeFileSync(process.env.ONCE, ''); return true; };
  if (headRead && process.env.HEAD_MS) await new Promise((r) => setTimeout(r, Number(process.env.HEAD_MS)));
  if (headRead && process.env.HEAD_REFUSED && once()) { console.error('eval.mjs: ' + (await import('../shared/cdp.mjs')).chromeUnread().stack); process.exit(2); }
  // (BASE_REFUSED: the base's first reading alone, noted in the file it names)
  if (process.env.BASE_REFUSED && at_.endsWith(path.sep + 'base') && !fs.existsSync(process.env.BASE_REFUSED)) { fs.writeFileSync(process.env.BASE_REFUSED, ''); console.error('eval.mjs: ' + (await import('../shared/cdp.mjs')).chromeUnread().stack); process.exit(2); }
  const lostNow = headRead && process.env.HEAD_LOST && once() ? process.env.HEAD_LOST.split(',') : [];
  for (const c of lostNow) { console.log(c + ': not read — Error: ECHROMEGONE: the browser closed the DevTools connection mid-run'); process.exitCode = 1; }
  // (OUTSIDE_LOST: a component an outside library's leg loses its browser on, this change's side, or the base's too with BOTH)
  const outLost = at_.includes(path.sep + 'outside' + path.sep) && (process.env.BOTH || !fileURLToPath(import.meta.url).includes(path.sep + 'base-code' + path.sep)) && process.env.OUTSIDE_LOST || '';
  if (outLost && process.argv.includes('--self')) { console.log(outLost + ': not read — Error: ECHROMEGONE: the browser closed the DevTools connection mid-run'); process.exitCode = 1; }
  // (SLOW_ONCE: the first reading started alone hangs, as one under load; the file says it did)
  if (process.env.SLOW_ONCE && !fs.existsSync(process.env.SLOW_ONCE)) { fs.writeFileSync(process.env.SLOW_ONCE, ''); await new Promise(() => setInterval(() => {}, 1000)); }
  if (process.env.SLOW && (!process.env.SLOW_ONLY || process.argv.includes(process.env.SLOW_ONLY))) { process.on('SIGTERM', () => {}); (await import('node:child_process')).spawn(process.execPath, ['-e', \`setTimeout(() => require('fs').writeFileSync(\${JSON.stringify(process.env.SLOW)}, 'late'), 3000)\`], { stdio: 'ignore' }); await new Promise(() => setInterval(() => {}, 1000)); }
  const a = process.argv.slice(2), leg = a.includes('--self') ? 'self' : a.includes('--browser') ? 'browser' : 'second', where = req('../snapshot/projects.cjs').layout(null, a[a.indexOf('--project') + 1]);
  // (a store its contracts are not what its specs derive now is refused, as eval.mjs refuses it: its own staleContracts)
  const old = (await import('./eval-real.mjs')).staleContracts(where.paths.components);
  if (old.length) { console.error(\`\${old.length} official contract(s) are not what their specs derive now (\${old.join(', ')})\`); process.exit(2); }
  const acc = JSON.parse(fs.readFileSync(path.join(where.projectDir, 'round-trip', 'accepted.json'), 'utf8'));
  // (an outside library read on the base again: BASE_EXIT, its self reading's exit status; BASE_ROUND, fields its round
  // line takes over, a part of the set or nothing the same)
  const outsideBase = fileURLToPath(import.meta.url).includes(path.sep + 'base-code' + path.sep) && (process.env.TOOLKIT_PROJECTS_ROOT || '').includes(path.sep + 'outside' + path.sep);
  if (outsideBase && process.env.BASE_EXIT && a.includes('--self')) process.exit(Number(process.env.BASE_EXIT));
  // (HEAD_EXIT: this change's own self reading of an outside library exits so, a component not read)
  if (!outsideBase && (process.env.TOOLKIT_PROJECTS_ROOT || '').includes(path.sep + 'outside' + path.sep) && process.env.HEAD_EXIT && a.includes('--self')) process.exit(Number(process.env.HEAD_EXIT));
  // (--round: the self line eval.mjs appends to the rounds ledger, every accepted self component the same but
  // OUTSIDE_FALL's, this change's alone (the base's own reader, taken out into base-code, drops none), its commit the
  // reader's own)
  if (a.includes('--round')) { const cp = await import('node:child_process'), fell = ((fileURLToPath(import.meta.url).includes(\`\${path.sep}base-code\${path.sep}\`) ? '' : process.env.OUTSIDE_FALL) || '').split(','); fs.appendFileSync(path.join(where.projectDir, 'round-trip', 'rounds.jsonl'), JSON.stringify({ leg: 'self', sameSet: Object.keys(acc.self || {}).filter((c) => !fell.includes(c) && c !== outLost), ...(outsideBase && JSON.parse(process.env.BASE_ROUND || '{}')), commit: (() => { try { return cp.execFileSync('git', ['-C', path.dirname(fileURLToPath(import.meta.url)), 'rev-parse', 'HEAD'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch { return null; } })() }) + '\\n'); process.exit(0); }
  // (--refusals: the refusals that need no browser, written to --outcomes as eval writes them: REFUSE over the accepted
  // browser components given)
  if (a.includes('--refusals') && process.env.EVAL_FAIL) process.exit(4); // (a failing eval: staleAccepted says it, never passes over it)
  if (a.includes('--refusals')) { const r = Object.fromEntries((process.env.REFUSE || '').split(',').filter((x) => x.includes('=')).map((x) => x.split('='))), out = {}; for (const c of a.filter((x, i) => !x.startsWith('--') && !['--project', '--outcomes'].includes(a[i - 1]))) if (r[c] && acc.browser && c in acc.browser) out[c] = { kind: r[c], message: c + ': the mapping says no why' }; fs.writeFileSync(a[a.indexOf('--outcomes') + 1], JSON.stringify(out)); process.exit(0); }
  // (the components the run was given, eval's own arguments; each reading written where eval writes it: the browser
  // leg's in parity/from-code, the self leg's in round-trip/self/from-code, which --second goes round from)
  const comps = a.filter((x, i) => !x.startsWith('--') && !['--project', '--jobs', '--outcomes'].includes(a[i - 1]));
  const readings = leg === 'browser' ? path.join(where.projectDir, 'parity', 'from-code') : leg === 'self' ? path.join(where.projectDir, 'round-trip', 'self', 'from-code') : null;
  if (readings) { fs.mkdirSync(readings, { recursive: true }); for (const c of comps) fs.writeFileSync(path.join(readings, c + '.json'), '{}'); }
  // (SECOND_NEEDS_SELF: a second reading goes round from the copy's self reading, none where it is not there)
  const noFirst = (c) => !!process.env.SECOND_NEEDS_SELF && leg === 'second' && !fs.existsSync(path.join(where.projectDir, 'round-trip', 'self', 'from-code', c + '.json'));
  let was = {}; try { was = JSON.parse(fs.readFileSync(file(where), 'utf8')); } catch (e) { if (e.code !== 'ENOENT') throw e; /* no counts kept yet: this project's first read */ }
  // (every count of the leg accepted, the rows and the derived ones; MISS: a component neither side counts; MISS_BASE: one
  // only the base gives no count for, which this change counts)
  // (REFUSE: \`component=kind\`s the base and this change both refuse, as from-code's exit 3, written to --outcomes as eval writes it;
  // REFUSE_HEAD: this change's own instead, '-' none; REFUSE_WORDS_HEAD: the words this change's refusal says)
  const root = process.env.TOOLKIT_PROJECTS_ROOT || '', head = root.endsWith(path.sep + 'head');
  // (BREAK_BASE: the base's own code cannot read the project's data, as a contract its derive no longer makes)
  if (process.env.BREAK_BASE === 'signal' && !head) process.kill(process.pid, 'SIGKILL');
  if (process.env.BREAK_BASE === 'unopened' && !head) { console.error('eval.mjs: Error: /p/specs/ax/figma.json does not parse: EMFILE: too many open files, open /p/specs/ax/figma.json'); process.exit(2); }
  // (MADE_BY_BASE: the base reads only contracts its own write.cjs made, which leaves its mark)
  if (process.env.MADE_BY_BASE && !head && !fs.existsSync(path.join(root, 'made-by-base'))) { console.error('1 official contract(s) are not what their specs derive now (bx): derive.cjs changed since the store was written'); process.exit(2); }
  if (process.env.BREAK_BASE && !head) { console.error('1 official contract(s) are not what their specs derive now (bx): derive.cjs changed since the store was written'); process.exit(2); }
  const refuse = Object.fromEntries(((head && process.env.REFUSE_HEAD !== undefined ? process.env.REFUSE_HEAD : process.env.REFUSE) || '').split(',').filter((x) => x.includes('=')).map((x) => x.split('=')));
  const said = {};
  for (const [c, k] of Object.entries(refuse)) if (acc[leg] && c in acc[leg]) { said[c] = { kind: k, message: \`\${c}: the mapping says no why\${head ? process.env.REFUSE_WORDS_HEAD || '' : ''}\` }; process.exitCode = 1; }
  if (a.includes('--outcomes')) fs.writeFileSync(a[a.indexOf('--outcomes') + 1], JSON.stringify(said));
  for (const [key, cs] of Object.entries(acc)) if (key === leg || key.startsWith(leg + ' ')) was[key] = Object.fromEntries(Object.entries(cs).filter(([c]) => c !== process.env.MISS && !(!head && c === process.env.MISS_BASE) && !(c in refuse) && !noFirst(c) && !lostNow.includes(c)).map(([c, k]) => [c, k + biasOf(key)]));
  fs.writeFileSync(file(where), JSON.stringify(was));
  const given = head ? process.env.ROWS_HEAD : process.env.ROWS_BASE;
  if (given) fs.writeFileSync(rowsFile(where), given);
}
`;
  fs.writeFileSync(evalFile, stub(0));
  // (WRITE_WAIT_MS: the base's own re-derive, run to hold this change's hang to, takes so long)
  { const f = path.join(repo, 'tools', 'component-contract', 'write.cjs'); fs.writeFileSync(f, fs.readFileSync(f, 'utf8').replace(/^(#!.*\n)?/, (m) => `${m}if (process.env.MADE_BY_BASE && (process.env.TOOLKIT_PROJECTS_ROOT || '').endsWith('/base')) require('fs').writeFileSync(require('path').join(process.env.TOOLKIT_PROJECTS_ROOT, 'made-by-base'), '');\nif (process.env.WRITE_WAIT_MS && (process.env.TOOLKIT_PROJECTS_ROOT || '').endsWith('/rederive')) { const t = Date.now() + Number(process.env.WRITE_WAIT_MS); while (Date.now() < t); }\n`)); }
  const home = path.join(R, 'p', 'figma-design-system');
  fs.mkdirSync(path.join(home, 'round-trip'), { recursive: true });
  fs.writeFileSync(path.join(home, 'design-system-context.md'), '# p\n');
  fs.writeFileSync(path.join(home, 'round-trip', 'accepted.json'), JSON.stringify({ self: { box: 0, rule: 2 }, second: { box: 0, rule: 2 } }));
  const pgit = (...a) => spawnSync('git', ['-C', path.join(R, 'p'), '-c', 'user.email=t@t', '-c', 'user.name=t', ...a], { encoding: 'utf8' });
  pgit('init', '-q', '-b', 'main'); pgit('add', '.'); pgit('commit', '-qm', 'p');
  const git = (...a) => spawnSync('git', ['-C', repo, '-c', 'user.email=t@t', '-c', 'user.name=t', ...a], { encoding: 'utf8' });
  git('init', '-q', '-b', 'main'); git('add', '.'); git('commit', '-qm', 'base');
  git('checkout', '-q', '-b', 'work');
  const cache = path.join(R, 'cache');
  const env = { ...process.env, TOOLKIT_ROUND_TRIP_ROOTS: path.join(R, 'roots'), TOOLKIT_READING_GATE_CACHE: cache, TOOLKIT_CHECK_SPECS_CACHE: path.join(R, 'specs-cache'), TOOLKIT_ALIAS_KEY_FILE: process.env.TOOLKIT_ALIAS_KEY_FILE };
  delete env.TOOLKIT_PROJECTS_ROOT;
  // (a run's words on what is owed a judging: whether each names its library unjudged)
  const wordsTo = (name) => ({ TOOLKIT_OWED_FILE: path.join(R, `words-${name}`) }), owedIn = (name) => { try { return fs.readFileSync(path.join(R, `words-${name}`), 'utf8').trim().split('\n').map((l) => JSON.parse(l).slow).join(); } catch { return 'none said'; } };
  const gate = (more = {}) => spawnSync(process.execPath, [path.join(repo, 'tools', 'component-contract', 'reading-gate.mjs'), '--check-registered'], { encoding: 'utf8', env: { ...env, ...more }, timeout: 60000 });
  const said = (r) => r.stdout + r.stderr;
  const untouched = () => pgit('status', '--porcelain').stdout === '' && !fs.existsSync(path.join(home, 'round-trip', 'read.json'));

  fs.appendFileSync(path.join(repo, 'tools', 'component-contract', 'README.md'), '\nA line.\n'); git('commit', '-qam', 'docs');
  const unrelated = gate();
  ok('an unrelated land: the self legs\' code is its base\'s, so nothing is read and it passes', unrelated.status === 0 && /the self legs' code is its base's/.test(unrelated.stdout) && !fs.existsSync(cache), said(unrelated));
  { // (report 851858ef: a reading stopped under load refused a land after 29 min, no code at fault)
    const at = git('rev-parse', 'HEAD').stdout.trim(), startsAt = path.join(R, 'starts-again'), sidesRead = () => fs.readFileSync(startsAt, 'utf8').trim().split('\n').map((l) => path.basename(l)).join(' ');
    fs.appendFileSync(evalFile, '\n// read again\n'); git('commit', '-qam', 'the reader touched');
    const again = gate({ TOOLKIT_READING_GATE_CACHE: path.join(R, 'cache-again'), STARTS: startsAt, SLOW_ONCE: path.join(R, 'slow-once'), TOOLKIT_READING_GATE_TIMEOUT_S: '12', TOOLKIT_READING_GATE_GRACE_MS: '300' });
    ok('a reading stopped for its time is read again once, alone, and its project judged', again.status === 0 && /its self reading took over 12 s and was stopped.*: read again, once, alone/.test(again.stdout) && !/^skip: /m.test(again.stdout) && sidesRead() === 'base base base head head', `${sidesRead()}\n${said(again)}`);
    const hung = gate({ TOOLKIT_READING_GATE_CACHE: path.join(R, 'cache-hung'), HANG_MEASURE: '1', TOOLKIT_READING_GATE_TIMEOUT_S: '12', TOOLKIT_READING_GATE_GRACE_MS: '300' });
    ok('a measure of this change that hangs alone too fails it, never a skip', hung.status === 1 && /read again, once, alone/.test(hung.stdout) && /its measure took over 12 s and was stopped, read again alone, while the base's ended within its limit: a hang of this change's$/m.test(hung.stdout) && !/^skip: /m.test(hung.stdout), said(hung));
    const quick = (name, more) => gate({ TOOLKIT_READING_GATE_CACHE: path.join(R, `cache-${name}`), TOOLKIT_READING_GATE_GRACE_MS: '300', ...more }), last = (r, re) => re.test(r.stdout.split('\n').filter((l) => l.startsWith(`${aliasOf('p')}: `) || l.startsWith(`skip: ${aliasOf('p')}: `)).at(-1) || '');
    const reads = quick('hung-read', { HEAD_MS: '60000', TOOLKIT_READING_GATE_TIMEOUT_S: '6' });
    ok('a reading of this change that hangs alone too, the base read within its limit, fails it, never a skip', reads.status === 1 && /this change's reading: its self reading took over 6 s and was stopped, read again alone, while the base's ended/.test(reads.stdout) && !/^skip: /m.test(reads.stdout), said(reads));
    const own = quick('own-limit', { HEAD_MS: '3500', MEASURE_MS: '7000', TOOLKIT_READING_GATE_TIMEOUT_S: '12' });
    ok('a measure has a limit of its own, never what its reading left', own.status === 0 && !/took over/.test(own.stdout), said(own));
    const refused = quick('refused', { HEAD_REFUSED: '1' }), refusedOnce = quick('refused-once', { HEAD_REFUSED: '1', ONCE: path.join(R, 'refused-once'), ...wordsTo('refused-once') });
    ok('a reading of this change that no Chrome gives its version twice, the base read whole, is this change\'s: red, never a skip', refused.status === 1 && /read again, once, alone/.test(refused.stdout) && last(refused, /this change's reading: .*version could not be read.*, read again alone, while the base's did not fail so: this change's$/) && !/^skip: /m.test(refused.stdout), said(refused));
    const refusedBoth = quick('refused-both', { HEAD_REFUSED: '1', BOTH: '1', ...wordsTo('refused-both') });
    ok('…and a skip where the base\'s side is refused so too', refusedBoth.status === 77 && last(refusedBoth, /^skip: .*version could not be read/), said(refusedBoth));
    ok('…and judged where the second reading is given one', refusedOnce.status === 0 && /read again, once, alone/.test(refusedOnce.stdout) && !/^skip: /m.test(refusedOnce.stdout), said(refusedOnce));
    const gone = quick('lost', { HEAD_LOST: 'box' }), goneOnce = quick('lost-once', { HEAD_LOST: 'box', ONCE: path.join(R, 'lost-once') });
    ok('a component whose browser went away in both this change\'s readings and not in the base\'s is this change\'s: red, said why', gone.status === 1 && /read again, once, alone/.test(gone.stdout) && /lost in both this change's readings and not in the base's, so this change's: second box, self box \(ECHROMEGONE/.test(gone.stdout) && /self box: 0 → not measured/.test(gone.stdout) && !/^skip: /m.test(gone.stdout), said(gone));
    const goneBoth = quick('lost-both', { HEAD_LOST: 'box', BOTH: '1', ...wordsTo('lost-both') });
    ok('…and a skip naming it where the base\'s lost it so too, never a fall', goneBoth.status === 77 && /^skip: .*not judged, lost in this change's reading, the base's reading lost it too: second box, self box \(ECHROMEGONE/m.test(goneBoth.stdout) && !/not measured/.test(goneBoth.stdout), said(goneBoth));
    ok('…what the machine kept from being judged is owed, a component of a project judged for the rest too; one judged on its second try is not', owedIn('refused-both') === 'true' && owedIn('lost-both') === 'true' && owedIn('refused-once') === 'false', ['refused-both', 'lost-both', 'refused-once'].map(owedIn));
    // (the refused run's cache again: the base's counts kept, this change's never)
    const keptStarts = path.join(R, 'starts-kept'), kept = quick('refused', { HEAD_REFUSED: '1', STARTS: keptStarts }), keptBoth = quick('refused', { HEAD_REFUSED: '1', BOTH: '1' });
    ok('a reading refused twice over base counts kept from another run is held to the base read in this one: red where it reads', kept.status === 1 && /the base's did not fail so: this change's$/m.test(kept.stdout) && fs.readFileSync(keptStarts, 'utf8').includes(`${path.sep}base-again\n`), said(kept));
    ok('…and a skip where the base is refused so too', keptBoth.status === 77 && last(keptBoth, /^skip: .*version could not be read.*\(the base's reading ended before it was read\)$/), said(keptBoth));
    const late = quick('base-late', { BASE_REFUSED: path.join(R, 'base-refused'), HEAD_LOST: 'box' });
    ok('a side never read on the first try, its base refused, has its own second try before it is judged', late.status === 1 && (late.stdout.match(/: read again, once, /g) || []).length === 2 && /lost in both this change's readings and not in the base's, so this change's: second box, self box/.test(late.stdout), said(late));
    ok('…and judged where the second reading keeps its browser', goneOnce.status === 0 && !/^skip: /m.test(goneOnce.stdout), said(goneOnce));
    fs.rmSync(startsAt);
    const noRoom = gate({ TOOLKIT_READING_GATE_CACHE: path.join(R, 'cache-no-room'), STARTS: startsAt, SLOW: path.join(R, 'late-no-room'), TOOLKIT_READING_GATE_TIMEOUT_S: '2', TOOLKIT_READING_GATE_GRACE_MS: '300', TOOLKIT_STEP_STARTED: String(Date.now() / 1000), TOOLKIT_CHECK_STEP_CEILING_MS: '2000' });
    ok('a reading stopped with none of its step left is not started again, said', noRoom.status === 77 && /^skip: .*was stopped; not read again: none of the step.s time is left$/m.test(noRoom.stdout) && sidesRead() === 'base', `${sidesRead()}\n${said(noRoom)}`);
    git('reset', '-q', '--hard', at);
  }
  { // (report 65cce3bd: the project edited between the copy the key was hashed from and the copy the base read; the
    // stand-in Chrome, asked its version between the two, makes the edit)
    const at = git('rev-parse', 'HEAD').stdout.trim(), doc = path.join(home, 'design-system-context.md'), was = fs.readFileSync(doc, 'utf8'), kept = { TOOLKIT_READING_GATE_CACHE: path.join(R, 'cache-edited') };
    const chromeAt = (name, first) => { const f = path.join(R, name); fs.writeFileSync(f, `#!/bin/sh\n${first}\necho "Google Chrome 158.0.1"\n`, { mode: 0o755 }); return f; };
    fs.appendFileSync(evalFile, '\n// the base read of an edited copy\n'); git('commit', '-qam', 'the reader touched');
    const between = gate({ ...kept, CHROME: chromeAt('chrome-edits', `grep -q edited "${doc}" || echo "# edited" >> "${doc}"`) });
    ok('a project edited between its two copies is judged again, never one copy against the other', between.status === 0 && /the project was edited between its two copies: read again, once, alone/.test(between.stdout), said(between));
    const edited = fs.readFileSync(doc, 'utf8'), plain = chromeAt('chrome-plain', ':');
    fs.writeFileSync(doc, was);
    const back = gate({ ...kept, CHROME: plain });
    ok('a base read of a project edited since its key was hashed is kept by what it read, never for the project before', edited !== was && back.status === 0 && /the base's self counts not kept/.test(back.stdout), said(back));
    // (and a compared library's pinned build, rebuilt under the tag it had: the browser leg's counts are of the build before)
    const accFile = path.join(home, 'round-trip', 'accepted.json'), accWas = fs.readFileSync(accFile, 'utf8'), fence = (kind, o) => `\n\`\`\`json ${kind}\n${JSON.stringify(o)}\n\`\`\`\n`;
    const outside = path.join(R, 'pinned-build'), index = (x) => { fs.mkdirSync(outside, { recursive: true }); fs.writeFileSync(path.join(outside, 'index.json'), JSON.stringify({ entries: { [x]: {} } })); };
    index('one'); fs.writeFileSync(accFile, JSON.stringify({ self: { box: 0 }, browser: { bx: 1 } }));
    fs.writeFileSync(doc, `# p\n${fence('snapshot-routing', { files: { library: [{ key: 'KEYA', id: 'IDA', roles: ['components', 'tokens'] }] } })}${fence('audit-settings', { libraries: { KEYA: { code: { parity: { host: { kind: 'storybook', dir: outside, tag: 'v1' } } } } } })}`);
    fs.appendFileSync(path.join(repo, 'tools', 'component-contract', 'from-code.mjs'), '\n// the browser read touched\n'); git('commit', '-qam', 'the browser read touched');
    const built = { TOOLKIT_READING_GATE_CACHE: path.join(R, 'cache-built'), CHROME: plain }, b1 = gate(built), b2 = gate(built); index('two'); const b3 = gate(built); fs.writeFileSync(path.join(outside, 'main.css'), '.bx { gap: 2px }'); const b4 = gate(built);
    ok('a pinned build rebuilt under its tag is read again, on the browser leg alone, and one unchanged is not', b1.status === 0 && /the base's counts reused/.test(b2.stdout) && /the base's browser counts not kept: the nearest kept differs in build$/m.test(b3.stdout) && /the base's self counts reused, browser read/.test(b3.stdout), said(b1) + said(b2) + said(b3));
    ok('…and so is one whose styles alone the rebuild changed, its stories the same', b4.status === 0 && /the base's browser counts not kept: the nearest kept differs in build$/m.test(b4.stdout), said(b4));
    fs.writeFileSync(accFile, accWas); fs.writeFileSync(doc, was);
    git('reset', '-q', '--hard', at);
  }
  { // (report 270148ef: a kind that says itself its cause was never measured)
    const at = git('rev-parse', 'HEAD').stdout.trim(), heldFile = path.join(home, 'round-trip', 'held-out.json'), row = (x) => ({ at: x, library: 'a', drawn: 'b' }), side = (...r) => JSON.stringify({ self: { rule: r }, second: { rule: r } });
    fs.writeFileSync(heldFile, JSON.stringify({ components: ['rule'] })); fs.writeFileSync(evalFile, stub(1));
    git('commit', '-qam', `one row more\n\nReading: ${aliasOf('p')}/box: one more row\nReading-cause: text-width-unmeasured: the texts round`);
    const r = gate({ TOOLKIT_READING_GATE_CACHE: path.join(R, 'cache-unmeasured'), STORE_KINDS: JSON.stringify({ 'b.width': 'text-width-unmeasured' }), ROWS_BASE: side(row('a.color')), ROWS_HEAD: side(row('a.color'), row('b.width')) });
    ok('a kind that names a possibility and no cause excuses no held-out move', r.status === 1 && /^refused: Reading-cause: text-width-unmeasured: .*names a possibility, no cause/m.test(r.stdout) && !/the trailer, where each is meant: Reading-cause/.test(r.stdout), said(r));
    fs.rmSync(heldFile); git('reset', '-q', '--hard', at);
  }
  fs.rmSync(cache, { recursive: true, force: true });
  // (a component page's facts block judges the self legs' accessibility: a block changed, added or taken away moves a
  // reading, and its page is among the files a red gate is blamed on (report 002818f4: a land of a page alone was "no
  // reading can move"). Its prose judges nothing: a land of wording read every library and project again)
  const rulePage = path.join(path.dirname(page), 'rule.md');
  for (const [how, moves, file, move] of [
    ['whose facts changed', true, 'box', () => fs.writeFileSync(page, factsOf('box', 'aria-label'))],
    ['added with facts', true, 'rule', () => fs.writeFileSync(rulePage, factsOf('rule'))],
    ['with facts, taken away,', true, 'box', () => fs.rmSync(page)],
    ['whose facts block no longer parses', true, 'box', () => fs.writeFileSync(page, factsOf('box').replace('{"kind"', '{"kind'))],
    ['whose prose changed', false, 'box', () => fs.appendFileSync(page, 'A rule.\n')],
    ['added with no facts', false, 'rule', () => fs.writeFileSync(rulePage, '# Rule\n')],
  ]) {
    const at = git('rev-parse', 'HEAD').stdout.trim(); move(); git('add', 'knowledge'); git('commit', '-qm', `a page ${how}`);
    const paged = gate(), still = /the self legs' code is its base's \([0-9a-f]+\): no reading can move/.test(paged.stdout);
    ok(`a land of a component page ${how} and nothing else ${moves ? 'reads: the self legs\' code is not its base\'s' : 'reads nothing: no reading can move'}`, paged.status === 0 && (moves ? !still && !/the gate's own code moved/.test(paged.stdout) && /for 1 of 1 project/.test(paged.stdout) : still && !fs.existsSync(cache)), said(paged));
    const reads = spawnSync(process.execPath, [path.join(repo, 'tools', 'component-contract', 'reading-gate.mjs'), '--reads', 'main', 'HEAD'], { encoding: 'utf8', cwd: repo, env });
    ok(`…and the page ${how} is ${moves ? 'among' : 'not among'} the files --reads names`, reads.status === 0 && reads.stdout.split('\n').includes(`knowledge/ui/components/${file}.md`) === moves, said(reads));
    git('reset', '-q', '--hard', at); fs.rmSync(cache, { recursive: true, force: true });
  }
  { // (a private project's accessibility, held to its base's by component and rule as an outside library's is: one finding
    // gained and another lost is a gain, whatever the counts say. e53e0fa99 held the outside libraries alone)
    const at = git('rev-parse', 'HEAD').stdout.trim(), p = aliasOf('p'), q = JSON.stringify, heldFile = path.join(home, 'round-trip', 'held-out.json');
    fs.appendFileSync(evalFile, '\n// a change to the reader\n'); git('commit', '-qam', 'the reader touched');
    let qn = 0; const qg = (was, now, more = {}) => gate({ TOOLKIT_READING_GATE_CACHE: path.join(R, `cache-q-${++qn}`), ...(was && { QUALITY_BASE: q(was) }), ...(now && { QUALITY_HEAD: q(now) }), ...more });
    const same = qg({ box: { a: 1 }, rule: {} }, { box: { a: 1 }, rule: {} });
    ok('private accessibility: the findings the base has pass, said', same.status === 0 && same.stdout.includes(`${p}: self: no component worse on accessibility than at the base (2 held to it)`), said(same));
    const gated = qg({ box: {} }, { box: {} }, { STATIC_BASE: q({ box: {} }), STATIC_HEAD: q({ box: { 'css:x': 1 } }) }), first = qg({ box: {} }, { box: {} }, { STATIC_HEAD: q({ box: { 'css:x': 1 } }) });
    ok('private static gates: a finding the base has not is refused where the base ran the gate, and held to nothing, said, where it did not', gated.status === 1 && gated.stdout.includes('box: worse on accessibility (css:x 0 → 1)') && first.status === 0 && first.stdout.includes('gate(s) the base did not run: nothing to hold them to: css:x on 1'), said(gated) + said(first));
    const swap = qg({ box: { a: 1 }, rule: {} }, { box: { b: 1 }, rule: {} });
    ok('private accessibility: one finding lost and another gained is refused, by its rule, with the trailer that says it is meant', swap.status === 1 && swap.stdout.includes('box: worse on accessibility (b 0 → 1)') && swap.stdout.includes(`Reading: ${p}/box: b: <why>`), said(swap));
    const again = gate({ TOOLKIT_READING_GATE_CACHE: path.join(R, `cache-q-${qn}`), QUALITY_BASE: q({}), QUALITY_HEAD: q({}) });
    ok('…and is refused again from the counts kept: the findings are kept with them', again.status === 1 && /the base's counts reused, this change's counts reused/.test(again.stdout) && again.stdout.includes('b 0 → 1'), said(again));
    const fewer = qg({ box: { a: 2 }, rule: { c: 1 } }, { box: { a: 1 }, rule: {} });
    ok('private accessibility: fewer findings pass', fewer.status === 0, said(fewer));
    const old = qg(null, { box: { a: 1 }, rule: {} });
    ok('private accessibility: a base that judged none holds this change to nothing, said', old.status === 0 && /accessibility judged on this change alone/.test(old.stdout), said(old));
    const lost = qg({ box: {}, rule: {} }, { box: {} });
    ok('private accessibility: a component the base judged and this change did not is a skip, named', lost.status === 77 && /^skip: .*not judged on accessibility.*: rule$/m.test(lost.stdout), said(lost));
    ok('…the project named by its alias alone, wherever it is said', !/(^|[\s"'`])p[/:]/m.test(said(swap)) && !said(swap).includes(home), said(swap));
    const fresh = qg({ box: {} }, { box: {}, rule: { b: 1 } });
    ok('private accessibility: a component this change alone judged has nothing to be held to, said, never a fall', fresh.status === 0 && /1 component\(s\) judged on accessibility by this change alone: nothing to hold them to: rule$/m.test(fresh.stdout) && !/worse on accessibility \(/.test(fresh.stdout), said(fresh));
    const neither = qg({ box: {} }, { box: {} });
    ok('private accessibility: a component read with no accessibility part on either side is said as not judged', neither.status === 0 && /1 component\(s\) not judged on accessibility on either side: rule$/m.test(neither.stdout), said(neither));
    for (const [how, more] of [['on either side', { MISS: 'rule' }], ['at the base', { MISS_BASE: 'rule' }]]) {
      const gone = qg({ box: {}, rule: {} }, { box: {}, rule: { b: 1 } }, more);
      ok(`private accessibility: a component with no count ${how} (none stored, or stale) is said as not judged, never a fall on accessibility`, /^(skip|stale): .*\brule\b/m.test(gone.stdout) && gone.status !== 1 && !/worse on accessibility \(/.test(gone.stdout), said(gone));
    }
    { // (a waiver the project's parity mapping records, read by the real loadParity from each side's copy)
      const req = createRequire(path.join(repo, 'tools', 'snapshot', 'x.cjs')), comps = path.join(home, 'snapshot', 'components', 'box'), pAt = pgit('rev-parse', 'HEAD').stdout.trim();
      const spec = req('./spec.cjs').compact({ name: 'Box', type: 'COMPONENT_SET', componentPropertyDefinitions: { Size: { type: 'VARIANT', defaultValue: 'md', variantOptions: ['md'] } }, variants: [{ name: 'Size=md', type: 'COMPONENT', layoutMode: 'HORIZONTAL' }] });
      fs.mkdirSync(comps, { recursive: true }); fs.writeFileSync(path.join(comps, 'figma.json'), JSON.stringify(spec));
      fs.writeFileSync(path.join(comps, 'contract.json'), JSON.stringify(req('../component-contract/derive.cjs').derive(spec, [spec.name], { release: null /* none recorded in this store */ })));
      const parity = { host: { kind: 'fragments', base: 'http://localhost:1', url: '/c/{component}' }, tiers: ['light'], mappings: { components: { json: 'parity.json' } } };
      const block = req('../snapshot/projects.cjs').jsonBlock;
      fs.writeFileSync(path.join(home, 'design-system-context.md'), `# p\n\n${block('audit-settings', { language: 'en-US', libraries: { PpPpPpPpPp12: { name: 'P', code: { repo: path.join(R, 'p'), parity } } } })}\n${block('snapshot-routing', { files: { library: { key: 'PpPpPpPpPp12', id: 'PpPpPpPpPp12', roles: ['components', 'tokens'] } } })}`);
      const mapped = (waivers) => { fs.writeFileSync(path.join(home, 'parity.json'), JSON.stringify({ box: { waivers } })); pgit('add', '.'); pgit('commit', '-qm', 'mapped'); return qg({ box: { a: 1 }, rule: {} }, { box: { b: 1 }, rule: {} }); };
      const waived = mapped({ 'Size=md :: a11y:b': { reason: 'r', decision: true } });
      ok('private accessibility: a finding the project\'s parity mapping waives is none', waived.status === 0 && waived.stdout.includes('no component worse on accessibility'), said(waived));
      const other = mapped({ 'Size=md :: a11y:a': { reason: 'r', decision: true } });
      ok('…and a waiver of another rule excuses nothing', other.status === 1 && other.stdout.includes('b 0 → 1'), said(other));
      pgit('reset', '-q', '--hard', pAt);
    }
    git('commit', '-q', '--allow-empty', '-m', `a row\n\nReading: ${p}/box: its width moves now`);
    const row = qg({ box: { a: 1 }, rule: {} }, { box: { b: 1 }, rule: {} });
    ok('private accessibility: a Reading trailer that names no rule excuses no finding', row.status === 1 && /b 0 → 1\), which its Reading trailer does not name/.test(row.stdout), said(row));
    git('commit', '-q', '--allow-empty', '-m', `meant\n\nReading: ${p}/box: b: the page asks for it now`);
    const meant = qg({ box: { a: 1 }, rule: {} }, { box: { b: 1 }, rule: {} });
    ok('private accessibility: a Reading trailer naming the component and its rule excuses it, one about a row beside it, said with why', meant.status === 0 && /box: worse on accessibility \(b 0 → 1\), as the change says: the page asks for it now/.test(meant.stdout), said(meant));
    // (a held-out component: counted, never named, and excused by its count alone)
    fs.writeFileSync(heldFile, JSON.stringify({ components: ['rule'] })); pgit('add', '.'); pgit('commit', '-qm', 'held out');
    const hid = qg({ box: {}, rule: {} }, { box: {}, rule: { b: 1 } });
    ok('private accessibility: a held-out component worse is refused as a count, never named', hid.status === 1 && /1 held-out component\(s\) worse on accessibility/.test(hid.stdout) && !/[ /]rule\b/.test(hid.stdout.replace(/eval\.mjs's own rule|a fall's rule/g, '')), said(hid));
    git('commit', '-q', '--allow-empty', '-m', `meant\n\nReading-held-out: ${p}: 1: b: the page asks for it now`);
    const counted = qg({ box: {}, rule: {} }, { box: {}, rule: { b: 1 } });
    ok('…and passes where a Reading-held-out trailer states that count', counted.status === 0, said(counted));
    pgit('reset', '-q', '--hard', 'HEAD~1'); git('reset', '-q', '--hard', at);
  }
  // (a change to the gate alone runs it once: report 181bb66f's outside read reached main never run inside a land)
  const onlyGateFile = path.join(repo, 'tools', 'component-contract', 'reading-gate.mjs'), onlyGateWas = fs.readFileSync(onlyGateFile, 'utf8');
  fs.appendFileSync(onlyGateFile, '\n// a gate change\n'); git('commit', '-qam', 'gate');
  const gateOnly = gate();
  ok('a land that changes the gate alone runs it once, said, and judges its project green, owing no re-pin', gateOnly.status === 0 && !/re-pin owed/.test(gateOnly.stdout) && /the gate's own code moved since its base/.test(gateOnly.stdout) && !/the self legs' code is its base's/.test(gateOnly.stdout) && /for 1 of 1 project/.test(gateOnly.stdout) && fs.existsSync(cache), said(gateOnly));
  fs.writeFileSync(onlyGateFile, onlyGateWas); git('commit', '-qam', 'gate back'); fs.rmSync(cache, { recursive: true, force: true });

  // (a public root, registered and marked: its library q, accepted on both legs, is never judged as a private project;
  // its ledger's self line on the base holds it instead, read on a copy: judgeOutside)
  const pub = path.join(R, 'public');
  fs.cpSync(path.join(R, 'p'), path.join(pub, 'q'), { recursive: true });
  fs.writeFileSync(path.join(pub, 'q', 'figma-design-system', 'round-trip', 'rounds.jsonl'), JSON.stringify({ leg: 'self', sameSet: ['box', 'rule'], commit: git('rev-parse', 'main').stdout.trim() }) + '\n' + JSON.stringify({ leg: 'self', sameSet: ['box'], commit: '0000000000000000000000000000000000000000' }) + '\n');
  spawnSync('git', ['-C', path.join(pub, 'q'), 'add', '.'], { encoding: 'utf8' }); spawnSync('git', ['-C', path.join(pub, 'q'), '-c', 'user.email=t@t', '-c', 'user.name=t', 'commit', '-qm', 'its ledger'], { encoding: 'utf8' });
  fs.writeFileSync(path.join(pub, '.round-trip-public'), '');
  fs.writeFileSync(env.TOOLKIT_ROUND_TRIP_ROOTS, `${pub}\n`);
  fs.appendFileSync(evalFile, '\n// a note the reader never runs\n'); git('commit', '-qam', 'a note');
  // (w, a private project its context document says is archived, accepted on both legs: said, never read nor counted)
  fs.cpSync(path.join(R, 'p'), path.join(R, 'w'), { recursive: true });
  fs.writeFileSync(path.join(R, 'w', 'figma-design-system', 'design-system-context.md'), '# w\n\n```json project\n{ "name": "W", "phase": "archived" }\n```\n');
  // (the stand-in eval reads by its env, never its inputs: each outside run its own kept readings, report 48ec009a)
  let ogN = 0; const og = (e = {}) => gate({ ...e, TOOLKIT_READING_GATE_CACHE: path.join(R, `cache-out-${++ogN}`) });
  const same = gate();
  fs.rmSync(path.join(R, 'w'), { recursive: true, force: true });
  ok('only the private roots\' projects are judged: a public root\'s library is not read', /for 1 of 1 project\(s\)/.test(same.stdout) && !same.stdout.includes(aliasOf('q')) && !/^q:/m.test(same.stdout), said(same));
  ok('…nor an archived project\'s, said by its alias', new RegExp(`^archived: ${aliasOf('w')}: its accepted readings are not judged$`, 'm').test(same.stdout) && !/^w:/m.test(same.stdout), said(same));
  ok('an outside library is held to its ledger\'s self line on the base, read on a copy, its live ledger untouched; a line no base commit wrote is not its base', /^outside: the self leg alone \(second leg not read at land\), every library at once$/m.test(same.stdout) && /^outside: q: panel: 2 the same, as at the ledger's last self line on the base/m.test(same.stdout) && fs.readFileSync(path.join(pub, 'q', 'figma-design-system', 'round-trip', 'rounds.jsonl'), 'utf8').trim().split('\n').length === 2, said(same));
  const outFall = og({ OUTSIDE_FALL: 'rule' });
  ok('…a panel component the change leaves out of its sameSet is red, named by the library\'s label', outFall.status === 1 && /^outside: q: 1 panel component\(s\) the same at .*, no longer the same: rule$/m.test(outFall.stdout), said(outFall));
  // (one component lost twice hid every other fall of its library, and a change that breaks Chrome was a skip)
  const outLost = og({ OUTSIDE_LOST: 'box' }), outBoth = og({ OUTSIDE_LOST: 'box', BOTH: '1', ...wordsTo('out-both') }), outOther = og({ OUTSIDE_LOST: 'box', BOTH: '1', OUTSIDE_FALL: 'rule' }), outDied = og({ HEAD_EXIT: '2' });
  ok('an outside component this change\'s readings lost twice and the base\'s did not is red, said why', outLost.status === 1 && /^outside: q: lost in both this change's readings and not in the base's, so this change's: box \(ECHROMEGONE/m.test(outLost.stdout) && /no longer the same: box$/m.test(outLost.stdout), said(outLost));
  ok('…one the base\'s lost so too is not judged, named, the rest of the library judged', outBoth.status === 77 && /^skip: outside: q: not judged, lost in this change's reading, the base's reading lost it too: box \(/m.test(outBoth.stdout) && /^outside: q: panel: 1 the same/m.test(outBoth.stdout), said(outBoth));
  ok('…and the library is owed for it', owedIn('out-both').split(',').includes('true'), owedIn('out-both'));
  ok('…and another component\'s fall beside it is still red', outOther.status === 1 && /^skip: outside: q: not judged, lost .*: box \(/m.test(outOther.stdout) && /no longer the same: rule$/m.test(outOther.stdout), said(outOther));
  ok('an outside reading of this change that dies twice, the base\'s read, is red', outDied.status === 1 && /^outside: q: this change's reading died, and what it lost on both its tries the base's read, so this change's: /m.test(outDied.stdout), said(outDied));
  git('commit', '-q', '--allow-empty', '-m', 'meant\n\nReading: q/rule: the rule is drawn as a part now');
  const outMeant = og({ OUTSIDE_FALL: 'rule' });
  git('reset', '-q', '--hard', 'HEAD~1');
  // (review of 905f4b0ca: a fall is read on the base again; one the base does not share stays red, and a run where nothing
  // fell reads no base)
  const startsFile = path.join(R, 'outside-starts'), basesRead = () => { try { return fs.readFileSync(startsFile, 'utf8').split('\n').filter((l) => /-base(\/|$)/.test(l)).length; } catch { return 0; } };
  fs.rmSync(startsFile, { force: true });
  const notShared = og({ OUTSIDE_FALL: 'rule', STARTS: startsFile });
  ok('a fall the base read again does not share stays red, named, held to the line and the base', notShared.status === 1 && /^outside: q: 1 panel component\(s\) the same at .*and on the base read again, no longer the same: rule$/m.test(notShared.stdout) && !/already moved on main/.test(notShared.stdout) && basesRead() > 0, said(notShared));
  fs.rmSync(startsFile, { force: true });
  const greenRun = og({ STARTS: startsFile });
  // (report 48ec009a: --warm, then the gate on the same tree and cache: the warmed reading is a hit, never read again;
  // a head reading that exits 1 is never kept, so the next run reads it again)
  const outsideReads = (f) => { try { return fs.readFileSync(f, 'utf8').split('\n').filter((l) => l.includes(`${path.sep}outside${path.sep}`) && !/-base(\/|$)/.test(l)).length; } catch { return 0; } };
  const warmCache = { TOOLKIT_READING_GATE_CACHE: path.join(R, 'cache-warm') }, warmStarts = path.join(R, 'warm-starts');
  const warmed = spawnSync(process.execPath, [path.join(repo, 'tools', 'component-contract', 'reading-gate.mjs'), '--warm'], { encoding: 'utf8', env: { ...env, ...warmCache, STARTS: warmStarts }, timeout: 60000 });
  const warmedReads = outsideReads(warmStarts); fs.rmSync(warmStarts, { force: true });
  const afterWarm = gate({ ...warmCache, STARTS: warmStarts });
  ok('a warmed outside reading is a hit when the gate runs: read once, by the warm, judged as before', warmed.status === 0 && warmedReads > 0 && outsideReads(warmStarts) === 0 && afterWarm.status === 0 && /^outside: q: panel: 2 the same/m.test(afterWarm.stdout), [said(warmed), warmedReads, said(afterWarm)]);
  { // (a stopped --warm, as land.mjs stops it: SIGTERM to its group; every reading's group ended, its temp folder gone)
    const tmpd = path.join(R, 'warm-tmp'), late = path.join(R, 'warm-late'), st = path.join(R, 'warm-stop-starts'); fs.mkdirSync(tmpd);
    const w = spawn(process.execPath, [path.join(repo, 'tools', 'component-contract', 'reading-gate.mjs'), '--warm'], { env: { ...env, TOOLKIT_READING_GATE_CACHE: path.join(R, 'cache-stop'), TMPDIR: tmpd, SLOW: late, STARTS: st }, stdio: 'ignore', detached: true });
    const exited = new Promise((r) => w.on('close', r));
    for (let i = 0; i < 1200 && !outsideReads(st); i++) await new Promise((r) => setTimeout(r, 100));
    const began = outsideReads(st) > 0, leftBefore = fs.readdirSync(tmpd).filter((f) => f.startsWith('reading-gate-warm-')).length;
    process.kill(-w.pid, 'SIGTERM'); await exited;
    await new Promise((r) => setTimeout(r, 3500));
    ok('a stopped warm leaves no reading alive (its late write never lands) and no temp folder', began && leftBefore === 1 && !fs.existsSync(late) && fs.readdirSync(tmpd).filter((f) => f.startsWith('reading-gate-warm-')).length === 0, [began, leftBefore, fs.existsSync(late), fs.readdirSync(tmpd)]);
  }
  const partCache = { TOOLKIT_READING_GATE_CACHE: path.join(R, 'cache-part') }, partStarts = path.join(R, 'part-starts');
  gate({ ...partCache, HEAD_EXIT: '1' }); gate({ ...partCache, STARTS: partStarts });
  ok('a head outside reading that exits 1 is never kept: the next run reads it again', outsideReads(partStarts) > 0);
  ok('…and a run where nothing fell reads no base', greenRun.status === 0 && /^outside: q: panel: 2 the same/m.test(greenRun.stdout) && basesRead() === 0 && fs.existsSync(startsFile), said(greenRun));
  ok('…and passes where a Reading trailer names it, said', outMeant.status === 0 && /^outside: q\/rule: no longer the same, as the change says: the rule is drawn as a part now$/m.test(outMeant.stdout), said(outMeant));
  // (the step's ceiling bounds it: a step begun 29 minutes ago leaves less than a minute past the margin, so each outside
  // library is a skip said, never the step killed at its ceiling; 2026-12-18, a carbon land's gate killed at 30 min)
  const owedWords = path.join(R, 'owed-outside');
  const ceilingLate = og({ TOOLKIT_STEP_STARTED: String(Date.now() / 1000 - 29 * 60), TOOLKIT_CHECK_STEP_CEILING_MS: '1800000', TOOLKIT_OWED_FILE: owedWords });
  ok('an outside library the step\'s ceiling leaves too little time for is a skip said, never read', ceilingLate.status === 77 && /^skip: outside: q: too little of the step's ceiling is left to read it/m.test(ceilingLate.stdout) && !/^outside: q: panel/m.test(ceilingLate.stdout), said(ceilingLate));
  const owes = fs.existsSync(owedWords) ? fs.readFileSync(owedWords, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)) : [];
  ok('…and is said to the land as owed, from the base it was not judged from', owes.some((w) => w.library === 'q' && w.slow === true && w.base === git('merge-base', 'HEAD', 'main').stdout.trim()), JSON.stringify(owes));
  // (two libraries read at once, each in its own copy, each said; and one whose held-out set cannot be read is a skip)
  fs.cpSync(path.join(pub, 'q'), path.join(pub, 'r'), { recursive: true });
  const two = og();
  ok('two outside libraries are read at once, each held to its own ledger and said', two.status === 0 && /^outside: q: panel: 2 the same/m.test(two.stdout) && /^outside: r: panel: 2 the same/m.test(two.stdout), said(two));
  { // (a warm stopped once q is read, r still reading, as land.mjs stops it at the lock: q kept, r with no entry, so the
    // gate under the lock reads r alone; the cache is per library, written only for a reading returned whole)
    const oc = path.join(R, 'cache-cut'), st = path.join(R, 'cut-starts'), after = path.join(R, 'cut-after');
    const kept = () => { try { return fs.readdirSync(oc).filter((x) => x.endsWith('.json')).length; } catch { return 0; } };
    const w = spawn(process.execPath, [path.join(repo, 'tools', 'component-contract', 'reading-gate.mjs'), '--warm'], { env: { ...env, TOOLKIT_READING_GATE_CACHE: oc, SLOW: path.join(R, 'cut-late'), SLOW_ONLY: 'r', STARTS: st }, stdio: 'ignore', detached: true });
    const exited = new Promise((r) => w.on('close', r));
    for (let i = 0; i < 1200 && !(kept() >= 1 && outsideReads(st) >= 3); i++) await new Promise((r) => setTimeout(r, 100));
    const keptAtStop = kept();
    process.kill(-w.pid, 'SIGTERM'); await exited;
    const cut = gate({ TOOLKIT_READING_GATE_CACHE: oc, STARTS: after });
    ok('a warm stopped after one library is done leaves that library kept, and the gate reads only the rest', keptAtStop === 1 && outsideReads(after) === 2 && cut.status === 0 && /^outside: q: panel: 2 the same/m.test(cut.stdout) && /^outside: r: panel: 2 the same/m.test(cut.stdout), [keptAtStop, outsideReads(after), said(cut)]);
  }
  fs.writeFileSync(path.join(pub, 'r', 'figma-design-system', 'round-trip', 'held-out.json'), '{ not json');
  const unreadable = og();
  ok('…one whose held-out set cannot be read is a skip, said with no name, never a pass', unreadable.status === 77 && /^skip: outside: r: its held-out set cannot be read: not judged$/m.test(unreadable.stdout) && /^outside: q: panel: 2 the same/m.test(unreadable.stdout), said(unreadable));
  fs.rmSync(path.join(pub, 'r'), { recursive: true, force: true });
  // (report 71729e4e: main moved q's rule after the ledger's line, never re-read; the batch's own files touch none of it.
  // Main's move is said as main's, never the batch's red; a component the batch itself moves stays red)
  const workWas = git('rev-parse', 'HEAD').stdout.trim(), dropsBy = (d) => fs.writeFileSync(evalFile, fs.readFileSync(evalFile, 'utf8').replace(/: process\.env\.OUTSIDE_FALL\) \|\| '[^']*'\)/, `: process.env.OUTSIDE_FALL) || '${d}')`));
  git('checkout', '-q', 'main'); dropsBy('rule'); git('commit', '-qam', 'main moves rule'); git('checkout', '-q', 'work'); git('merge', '-q', '--no-edit', 'main');
  const mainMove = og();
  ok('an outside fall main made since the ledger\'s line is main\'s: said with the re-read owed, the land green', mainMove.status === 0 && /^outside: q: 1 panel component\(s\) already moved on main since .*: main's, re-read owed \(eval\.mjs --refresh\): rule$/m.test(mainMove.stdout) && /^outside: q: panel: 1 the same, as at .*and on the base read again$/m.test(mainMove.stdout), said(mainMove));
  // (review of 905f4b0ca: a base reading that is a part of the set, holds nothing the same, or did not read a component
  // never excuses: the red stays, held to the ledger's line, said with why)
  const basePartial = og({ BASE_ROUND: '{"partial":true}' });
  ok('a base reading that is a part of the set excuses nothing: red, held to the ledger\'s line, said', basePartial.status === 1 && /^outside: q: not read on the base too \(its panel line is a part of the set\): held to the ledger's line alone$/m.test(basePartial.stdout) && /^outside: q: 1 panel component\(s\) the same at the ledger's last self line on the base, [0-9a-f]+, no longer the same: rule$/m.test(basePartial.stdout), said(basePartial));
  const baseEmpty = og({ BASE_ROUND: '{"sameSet":[]}' });
  ok('…nor one holding nothing the same', baseEmpty.status === 1 && /^outside: q: not read on the base too \(its panel line holds nothing the same\)/m.test(baseEmpty.stdout), said(baseEmpty));
  const baseShort = og({ BASE_EXIT: '1' });
  ok('…nor one whose reading exits 1, a component not read', baseShort.status === 1 && /^outside: q: not read on the base too \(eval --self .* exited 1/m.test(baseShort.stdout), said(baseShort));
  dropsBy('rule,box'); git('commit', '-qam', 'the batch moves box');
  const batchMove = og();
  ok('…and beside it, a component the batch itself moves is red, named, main\'s said apart', batchMove.status === 1 && /^outside: q: 1 panel component\(s\) the same at .*and on the base read again, no longer the same: box$/m.test(batchMove.stdout) && /already moved on main since .*: rule$/m.test(batchMove.stdout), said(batchMove));
  git('checkout', '-q', 'main'); git('reset', '-q', '--hard', 'HEAD~1'); git('checkout', '-q', 'work'); git('reset', '-q', '--hard', workWas);
  // (the gate's later cases count the readings it starts: q's ledger leaves, so q is read no more)
  fs.rmSync(path.join(pub, 'q', 'figma-design-system', 'round-trip', 'rounds.jsonl'));
  ok('a land that touches the reader and reads the same passes, the base read', same.status === 0 && new RegExp(`^${aliasOf('p')}: every accepted self and second reading as at the base \\(2 of 2, .*the base's read\\)`, 'm').test(same.stdout), said(same));
  ok('…its lines name the project by its alias, never its label', !/^p:/m.test(same.stdout) && !/ p\//.test(same.stdout), said(same));
  // (S0 F6b: a project's push holds its readings to the toolkit commit they were read on, so the gate names each project
  // this change moves, by its alias: the re-pin it owes, its readings read again on the landed commit)
  ok('a land that moves the self legs\' code names each project it moves as owing a re-pin, by its alias', new RegExp(`^re-pin owed: ${aliasOf('p')}: `, 'm').test(same.stdout) && !/^re-pin owed: p:/m.test(same.stdout), said(same));
  ok('…and one that leaves that code as its base\'s owes none', !/re-pin owed/.test(unrelated.stdout), said(unrelated));
  ok('…and the project\'s own tree is untouched: every reading went into a copy', untouched(), pgit('status', '--porcelain').stdout);
  // (--stale-registered, staleAccepted: s, a private project with an accepted browser reading its mapping now refuses with
  // no browser, is warned by its alias with the commands that re-accept it; one not refused, and an archived one, are not)
  fs.cpSync(path.join(R, 'p'), path.join(R, 's'), { recursive: true });
  fs.writeFileSync(path.join(R, 's', 'figma-design-system', 'round-trip', 'accepted.json'), JSON.stringify({ browser: { bx: 1 } }));
  const stale = (more = {}) => spawnSync(process.execPath, [path.join(repo, 'tools', 'component-contract', 'reading-gate.mjs'), '--stale-registered'], { encoding: 'utf8', env: { ...env, ...more }, timeout: 60000 });
  const refused = stale({ REFUSE: 'bx=unsaid-why' }), notRefused = stale();
  const tmpd = fs.mkdtempSync(path.join(os.tmpdir(), 'stale-tmp-')), evalFailed = stale({ REFUSE: 'bx=unsaid-why', EVAL_FAIL: '1', TMPDIR: tmpd }), leaked = fs.readdirSync(tmpd);
  fs.writeFileSync(path.join(R, 's', 'figma-design-system', 'design-system-context.md'), '# s\n\n```json project\n{ "name": "S", "phase": "archived" }\n```\n');
  const archivedStale = stale({ REFUSE: 'bx=unsaid-why' });
  fs.rmSync(path.join(R, 's'), { recursive: true, force: true });
  ok('--stale-registered warns of an accepted browser reading that cannot be read now, by its alias, with the commands that re-accept it', refused.status === 0 && new RegExp(`^stale: ${aliasOf('s')}: accepted browser readings that cannot be read now \\(unsaid-why: bx\\): fix what refuses, read them again, then accept: node tools/component-contract/eval\\.mjs --project s --browser bx; node tools/component-contract/eval\\.mjs --project s --accept$`, 'm').test(refused.stdout) && !/^s:/m.test(refused.stdout), said(refused));
  ok('…none where the mapping refuses nothing', notRefused.status === 0 && notRefused.stdout.trim() === '', said(notRefused));
  ok('…and an eval that fails is said as not checked, by its alias, its temp folder removed', evalFailed.status === 0 && new RegExp(`^not checked: ${aliasOf('s')}'s accepted browser readings: eval exited 4;`, 'm').test(evalFailed.stdout) && !leaked.length, said(evalFailed) + `\nleft in its temp folder: ${leaked.join(', ')}`);
  ok('…nor for an archived project', archivedStale.status === 0 && archivedStale.stdout.trim() === '', said(archivedStale));
  // (the gate's own runner changed, in the working tree: the counts it kept were measured by another)
  const gateFile = path.join(repo, 'tools', 'component-contract', 'reading-gate.mjs'), gateWas = fs.readFileSync(gateFile, 'utf8');
  fs.writeFileSync(gateFile, gateWas.replace("const names = only.split(',');", "const names = only.split(',');\n// a runner changed"));
  const runnerMoved = gate();
  fs.writeFileSync(gateFile, gateWas);
  ok('each side read says its time per leg, so a slow land is read from the line', new RegExp(`^${aliasOf('p')}: read times: base self [0-9.]+s, second [0-9.]+s; this change self [0-9.]+s, second [0-9.]+s$`, 'm').test(same.stdout), said(same));
  ok('a change to the gate\'s own runner reads the base again, never serves counts another runner made', runnerMoved.status === 0 && /the base's read/.test(runnerMoved.stdout), said(runnerMoved));
  // (each base leg read says why it was not kept, by the part of its key that moved, never a value: a cold base is read
  // from the land's line, 2026-12-16)
  ok('a base leg never kept says so', new RegExp(`^${aliasOf('p')}: the base's self counts not kept: none kept for it$`, 'm').test(same.stdout), said(same));
  ok('…and one kept under another runner names the runner as what moved, nothing else', new RegExp(`^${aliasOf('p')}: the base's self counts not kept: the nearest kept differs in runner$`, 'm').test(runnerMoved.stdout) && new RegExp(`^${aliasOf('p')}: the base's second counts not kept: the nearest kept differs in runner$`, 'm').test(runnerMoved.stdout), said(runnerMoved));
  const twice = gate();
  ok('the next land over that base and those inputs reuses the base\'s counts, reading only its own', twice.status === 0 && /the base's counts reused/.test(twice.stdout), said(twice));
  ok('…and a base kept is read on no leg: no base time is said', twice.status === 0 && !/read times: base/.test(twice.stdout), said(twice));

  // (a component both sides refuse the same way, on the self and second legs: stale, said once, neither a skip nor a refusal; eval's own --outcomes record is what says it)
  const kept = (k) => ({ TOOLKIT_READING_GATE_CACHE: path.join(R, `cache-stale-${k}`), STARTS: path.join(R, `starts-${k}`) });
  const staleSelf = gate({ ...kept('self'), REFUSE: 'box=unsaid-why' });
  ok('a self and second component both sides refuse the same way is stale, one line, and the gate passes', staleSelf.status === 0 && new RegExp(`^stale: ${aliasOf('p')}: accepted second/self readings the base cannot read \\(unsaid-why: box\\): re-accept them or fix what refuses$`, 'm').test(staleSelf.stdout) && !/^skip:|^refused:/m.test(staleSelf.stdout) && /1 of 2|\(1 of 2/.test(staleSelf.stdout), said(staleSelf));
  const startsBefore = fs.readFileSync(path.join(R, 'starts-self'), 'utf8').split('\n').length;
  const staleAgain = gate({ ...kept('self'), REFUSE: 'box=unsaid-why' });
  ok('…and a land of the same tree again is served from the cache, refusals kept beside the counts: nothing is read, the stale line stays', staleAgain.status === 0 && /the base's counts reused, this change's counts reused/.test(staleAgain.stdout) && new RegExp(`^stale: ${aliasOf('p')}: `, 'm').test(staleAgain.stdout) && fs.readFileSync(path.join(R, 'starts-self'), 'utf8').split('\n').length === startsBefore, said(staleAgain));
  const words = gate({ ...kept('words'), REFUSE: 'box=unsaid-why', REFUSE_WORDS_HEAD: ' (now another mapping)' });
  ok('…while the same kind with another message (another mapping refused) is judged as a gap: a skip, never stale', words.status === 77 && !/^stale:/m.test(words.stdout) && new RegExp(`^skip: ${aliasOf('p')}: not judged, the base .* gave no count: .*self box`, 'm').test(words.stdout), said(words));
  const counts = gate({ ...kept('counts'), REFUSE: 'box=unsaid-why', REFUSE_HEAD: '-' });
  ok('…and a base that refuses where this change reads a count is judged as a gap too: a skip', counts.status === 77 && !/^stale:/m.test(counts.stdout) && new RegExp(`^skip: ${aliasOf('p')}: not judged, the base .* gave no count: .*self box`, 'm').test(counts.stdout), said(counts));

  // (a project a session left on a local branch is judged at its default branch's tip, said in a line; its own work on
  // the default branch, uncommitted, is judged as it stands. 2026-12-11: a contract and an acceptance on one project's
  // local branch, which the base could not read, refused every toolkit land for 2.5 h)
  const accFile = path.join(home, 'round-trip', 'accepted.json'), accWas = fs.readFileSync(accFile, 'utf8');
  pgit('checkout', '-q', '-b', 'local/redraw');
  fs.writeFileSync(accFile, JSON.stringify({ ...JSON.parse(accWas), self: { ...JSON.parse(accWas).self, ghost: 0 } })); pgit('commit', '-qam', 'WIP, not for push');
  const sideGate = gate({ MISS: 'ghost', TOOLKIT_READING_GATE_CACHE: path.join(R, 'cache-side') });
  ok('a project checked out on a side branch is judged at its default branch: the side branch\'s acceptance unread, the gate passes, said in a line', sideGate.status === 0 && !/ghost/.test(sideGate.stdout) && new RegExp(`^${aliasOf('p')}: judged at its default branch main \\([0-9a-f]{8}\\), not the checkout's local/redraw$`, 'm').test(sideGate.stdout), said(sideGate));
  ok('…and its checkout is left on that branch, nothing written', pgit('symbolic-ref', '--short', 'HEAD').stdout.trim() === 'local/redraw' && untouched(), pgit('status', '--porcelain').stdout);
  pgit('checkout', '-q', 'main');
  fs.writeFileSync(accFile, JSON.stringify({ ...JSON.parse(accWas), self: { ...JSON.parse(accWas).self, ghost: 0 } }));
  // (the base gives it no count, this change does: a gap, the skip; neither counting it would be stale, PS3b)
  const ownGate = gate({ MISS_BASE: 'ghost', TOOLKIT_READING_GATE_CACHE: path.join(R, 'cache-own') });
  ok('…while on its default branch its uncommitted acceptance is judged as it stands: the component the base gives no count is a skip', ownGate.status === 77 && new RegExp(`^skip: ${aliasOf('p')}: not judged, the base .* gave no count: self ghost`, 'm').test(ownGate.stdout) && !/judged at its default branch/.test(ownGate.stdout), said(ownGate));
  fs.writeFileSync(accFile, accWas); pgit('branch', '-q', '-D', 'local/redraw');

  const lostNow = gate({ ...kept('lost'), REFUSE_HEAD: 'box=read-stopped' });
  ok('a reading this change could not measure says why, from eval\'s own record of its refusal', lostNow.status === 1 && /self box: 0 → not measured \(box: the mapping says no why\)/.test(lostNow.stdout), said(lostNow));

  fs.writeFileSync(evalFile, stub(1)); git('commit', '-qam', 'every reading one row more');
  const fell = gate();
  ok('a land whose reader raises an accepted count is refused, naming each leg and component', fell.status === 1 && /this change moves 4 accepted reading\(s\), 4 not named/.test(fell.stdout) && /self box: 0 → 1/.test(fell.stdout) && /second rule: 2 → 3/.test(fell.stdout), said(fell));
  ok('…a project whose readings moved unsaid is refused, never named as owing a re-pin', !/re-pin owed/.test(fell.stdout), said(fell));
  ok('…the trailer it suggests names the project by its alias', fell.stdout.includes(`Reading: ${aliasOf('p')}/box, ${aliasOf('p')}/rule: <why>`), said(fell));
  const fellStale = gate({ ...kept('fell'), REFUSE: 'box=unsaid-why' });
  ok('a stale component does not mask a real fall on another component of its project: the fall is refused, the stale one said apart', fellStale.status === 1 && /^stale: .*\(unsaid-why: box\)/m.test(fellStale.stdout) && /self rule: 2 → 3/.test(fellStale.stdout) && !/ self box:/.test(fellStale.stdout), said(fellStale));
  git('commit', '-q', '--amend', '-m', 'every reading one row more\n\nReading: p/box, p/rule: the reader now reads one more row');
  // (a private project with no accepted readings: its label is still never a trailer's name)
  fs.mkdirSync(path.join(R, 'r', 'figma-design-system'), { recursive: true }); fs.writeFileSync(path.join(R, 'r', 'figma-design-system', 'design-system-context.md'), '# r\n');
  const labelled = gate();
  ok('…a trailer naming it by its label is refused, pointing to its alias, and excuses nothing', labelled.status === 1 && new RegExp(`^refused: Reading: p/box, p/rule: .*named by its alias, ${aliasOf('p')}, never its label`, 'm').test(labelled.stdout), said(labelled));
  git('commit', '-q', '--amend', '-m', 'every reading one row more\n\nReading: r/box: the reader now reads one more row');
  const other = gate();
  ok('…as is one naming by its label a private project that accepted nothing', new RegExp(`^refused: Reading: r/box: .*named by its alias, ${aliasOf('r')}, never its label`, 'm').test(other.stdout), said(other));
  git('commit', '-q', '--amend', '-m', `every reading one row more\n\nReading: ${aliasOf('p')}/box: the reader now reads one more row`);
  const half = gate();
  ok('…one naming a single component excuses it alone', half.status === 1 && /4 accepted reading\(s\), 2 not named/.test(half.stdout) && /self box: 0 → 1, as the change says/.test(half.stdout), said(half));
  git('commit', '-q', '--amend', '-m', `every reading one row more\n\nReading: ${aliasOf('p')}/box, ${aliasOf('p')}/rule: color-contrast: the page asks for it`);
  { const rules = gate(); ok('…and one naming an accessibility rule alone excuses no moved reading, and says how to', rules.status === 1 && /names accessibility rules alone/.test(rules.stdout), said(rules)); }
  git('commit', '-q', '--amend', '-m', `every reading one row more\n\nReading: ${aliasOf('p')}/box, ${aliasOf('p')}/rule: the reader now reads one more row`);
  const meant = gate();
  ok('…and with every moved component named with why, it passes, the falls still printed', meant.status === 0 && /second rule: 2 → 3, as the change says/.test(meant.stdout) && /the base's counts reused/.test(meant.stdout), said(meant));
  ok('…the project untouched throughout', untouched());
  // (2026-12-03: every land over a base whose reader had just moved read that base afresh, past 900 s; this change's
  // counts are kept where the next land's base looks them up)
  const again = gate();
  ok('the same tree landed again reads neither side: both sides\' counts reused', again.status === 0 && /the base's counts reused, this change's counts reused/.test(again.stdout), said(again));
  // (round-trip's ruling, 2026-12-15: a held-out component's move passes by mechanism, never by name. rule held out: a
  // Reading trailer naming it is refused, and its falls are judged by the kinds of the rows they moved by, as eval.mjs's
  // rowKinds tags them, against the kinds a Reading-cause trailer names; the output says counts per kind, never its name)
  {
    const heldFile = path.join(home, 'round-trip', 'held-out.json'), msgWas = git('log', '-1', '--format=%B').stdout;
    fs.writeFileSync(heldFile, JSON.stringify({ components: ['rule'] }));
    const row = (at) => ({ at, library: '{title}', drawn: 'Title' });
    const rows = (extra) => ({ STORE_KINDS: JSON.stringify({ 'title.content': 'text-default-unrecorded' }), ROWS_BASE: JSON.stringify({ self: { rule: [row('a.color')] }, second: { rule: [row('a.color')] } }), ROWS_HEAD: JSON.stringify({ self: { rule: [row('a.color'), row('title.content'), ...extra] }, second: { rule: [row('a.color'), row('title.content')] } }) });
    const hcache = (k) => ({ TOOLKIT_READING_GATE_CACHE: path.join(R, `cache-held-${k}`) });
    const noName = (r) => !/[ /]rule\b/.test(r.stdout.replace(/eval\.mjs's own rule|a fall's rule/g, ''));
    git('commit', '-q', '--amend', '-m', `every reading one row more\n\nReading: ${aliasOf('p')}/box: the reader now reads one more row\nReading-cause: text-default-unrecorded: the walk records no text default`);
    const byKind = gate({ ...hcache('named'), ...rows([]) });
    ok('a held-out move whose every moved row is of a kind a Reading-cause trailer names passes', byKind.status === 0 && new RegExp(`^${aliasOf('p')}: held-out: this change moves 2 accepted reading\\(s\\) of held-out components, 0 not by a cause .*text-default-unrecorded 2, as the change says`, 'm').test(byKind.stdout), said(byKind));
    ok('…and its lines never name the held-out component', noName(byKind), said(byKind));
    const other = gate({ ...hcache('other'), ...rows([row('b.width')]) });
    ok('one that moved by any row of no named kind is refused, counted per kind', other.status === 1 && /held-out: this change moves 2 accepted reading\(s\) of held-out components, 1 not by a cause/.test(other.stdout) && /no kind 1/.test(other.stdout) && /^ {2}1 row\(s\) of no kind/m.test(other.stdout), said(other));
    ok('…its lines naming no held-out component either', noName(other), said(other));
    git('commit', '-q', '--amend', '-m', `every reading one row more\n\nReading: ${aliasOf('p')}/box: the reader now reads one more row\nReading-cause: slot-layers-unrecorded: the walk records no slot layers`);
    const unnamed = gate({ ...hcache('unnamed'), ...rows([]) });
    ok('…as is one whose rows are of a kind no trailer names, the trailer it wants said by kind', unnamed.status === 1 && /^ {2}the trailer, where each is meant: Reading-cause: text-default-unrecorded: <why>$/m.test(unnamed.stdout) && noName(unnamed), said(unnamed));
    git('commit', '-q', '--amend', '-m', `every reading one row more\n\nReading: ${aliasOf('p')}/box, ${aliasOf('p')}/rule: the reader now reads one more row\nReading-cause: made-up-kind: a reason`);
    const byName = gate({ ...hcache('name'), ...rows([]) });
    ok('…and a trailer naming the held-out component, or a kind eval.mjs does not tag, is refused and excuses nothing', byName.status === 1 && /^refused: Reading: .*held-out components are measured, never fixed by name/m.test(byName.stdout) && /^refused: Reading-cause: made-up-kind: a reason \(made-up-kind: no kind eval\.mjs tags/m.test(byName.stdout), said(byName));
    // (S2 NG-b: a held-out reading whose strict count moved by its gap list alone, the generated file's unsaid entries
    // (eval.mjs measure's `unsaid`), moved by those entries, each generator-unsaid: never "moved by no row")
    git('commit', '-q', '--amend', '-m', `every reading one row more\n\nReading: ${aliasOf('p')}/box: the reader now reads one more row\nReading-cause: generator-unsaid: the generator leaves unwritten what no source states`);
    const gap = { at: 'title', unsaid: 'no-default' };
    const unsaidOnly = gate({ ...hcache('unsaid'), ROWS_BASE: JSON.stringify({ self: { rule: [row('a.color')] }, second: { rule: [row('a.color')] } }), ROWS_HEAD: JSON.stringify({ self: { rule: [row('a.color'), gap] }, second: { rule: [row('a.color'), gap] } }) });
    ok('a held-out move by the generated file\'s gap list alone is judged by its entries, generator-unsaid, and passes where a Reading-cause names it', unsaidOnly.status === 0 && /held-out: this change moves 2 accepted reading\(s\) of held-out components, 0 not by a cause .*generator-unsaid 2, as the change says/.test(unsaidOnly.stdout) && !/moved by no row/.test(unsaidOnly.stdout) && noName(unsaidOnly), said(unsaidOnly));
    fs.rmSync(heldFile); git('commit', '-q', '--amend', '-m', msgWas.trim());
  }
  const mainWas = git('rev-parse', 'main').stdout.trim();
  git('branch', '-f', 'main', 'work'); git('checkout', '-q', '-b', 'next');
  fs.appendFileSync(evalFile, '\n// the next change to the reader\n'); git('commit', '-qam', 'the next change');
  const next = gate();
  ok('…and once it has landed, the next land\'s base is the reading it made: reused, only the new change read', next.status === 0 && /the base's counts reused\)/.test(next.stdout), said(next));
  git('checkout', '-q', 'work'); git('branch', '-f', 'main', mainWas); git('branch', '-q', '-D', 'next');

  // (a stored contract, as the store writes one, and a branch whose derive rewrites it: bin/land re-derives the project
  // after its push, so the change's reading is of the project as it will stand, the base's of it as stored)
  const req = createRequire(path.join(repo, 'tools', 'snapshot', 'x.cjs'));
  const comps = path.join(home, 'snapshot', 'components'), spec = req('./spec.cjs').compact({ name: 'Button', type: 'COMPONENT_SET', componentPropertyDefinitions: { Size: { type: 'VARIANT', defaultValue: 'md', variantOptions: ['md', 'lg'] } }, variants: ['md', 'lg'].map((s) => ({ name: `Size=${s}`, type: 'COMPONENT', layoutMode: 'HORIZONTAL', paddingLeft: s === 'md' ? 12 : 16 })) });
  fs.mkdirSync(path.join(comps, 'button'), { recursive: true });
  fs.writeFileSync(path.join(comps, 'button', 'figma.json'), JSON.stringify(spec, null, 2));
  fs.writeFileSync(path.join(comps, 'button', 'contract.json'), JSON.stringify(req('../component-contract/derive.cjs').derive(spec, [spec.name], { release: null /* none recorded in this store */ }), null, 2));
  // (routed, as a real project is: write.cjs writes only a store a project registers)
  fs.writeFileSync(path.join(home, 'design-system-context.md'), `# p\n\n\`\`\`json snapshot-routing\n${JSON.stringify({ files: { library: { key: 'PpPpPpPpPp12', id: 'PpPpPpPpPp12', roles: ['components', 'tokens'] } } })}\n\`\`\`\n`);
  pgit('add', '.'); pgit('commit', '-qm', 'a stored contract');
  fs.appendFileSync(path.join(repo, 'tools', 'component-contract', 'derive.cjs'), '\nconst derive0 = module.exports.derive;\nmodule.exports.derive = (...a) => ({ ...derive0(...a), movedByTheChange: true });\n');
  git('commit', '-qam', 'derive writes one field more');
  const rederived = gate();
  ok('a branch whose derive rewrites a stored contract reads the project as the land leaves it (re-derived on its copy), never "broke"', rederived.status === 0 && !/broke|failed/.test(rederived.stdout) && /re-derived on its copy, as the land will: button/.test(rederived.stdout), said(rederived));
  // (a re-derive past its own limit: its check stood in for by one that waits, in the working tree)
  const specsFile = path.join(repo, 'tools', 'snapshot', 'check-specs.cjs'), specsWas = fs.readFileSync(specsFile, 'utf8');
  fs.writeFileSync(specsFile, specsWas.replace(/^(#!.*\n)?/, (m) => `${m}if (process.argv.includes('--against') && process.env.SPECS_WAIT_MS) { const t = Date.now() + Number(process.env.SPECS_WAIT_MS); while (Date.now() < t); }\nif (process.argv.includes('--against') && process.env.SPECS_LONG) { const json = JSON.stringify; JSON.stringify = (x, ...a) => { const s = json(x, ...a); return s && s.includes('"rederive"') ? s.replace(/\}$/, () => ',"long":"' + 'x'.repeat(Number(process.env.SPECS_LONG)) + '"}') : s; }; }\n`));
  const long = gate({ SPECS_LONG: '1200000', TOOLKIT_READING_GATE_CACHE: path.join(R, 'cache-long') });
  ok('a contract check whose answer is over 1 MB is read whole', long.status === 0 && /re-derived on its copy, as the land will: button/.test(long.stdout), said(long));
  const slowDerive = { SPECS_WAIT_MS: '20000', TOOLKIT_READING_GATE_REDERIVE_TIMEOUT_S: '6', TOOLKIT_READING_GATE_GRACE_MS: '300' }, ownHang = gate(slowDerive), hung = gate({ ...slowDerive, WRITE_WAIT_MS: '20000' });
  ok('a re-derive of this change past its limit twice, the base\'s own ended within it, is a hang of this change\'s: red', ownHang.status === 1 && /re-derived as the land will: its contracts' check against the base took over 6 s and was stopped, read again alone, while the base's ended within its limit: a hang of this change's$/m.test(ownHang.stdout), said(ownHang));
  ok('…and one the base\'s own takes as long over is a skip said as slow and the base\'s too, never red', hung.status === 77 && /^skip: .*re-derived as the land will: its contracts' check against the base took over 6 s and was stopped \(the base's own re-derive was stopped or failed too\)/m.test(hung.stdout), said(hung));
  ok('…and a project not judged owes no re-pin: none is named', !/re-pin owed/.test(hung.stdout), said(hung));
  // (2026-12-03: the re-derive and the reading shared one budget, so which ran over was a matter of load; the re-derive
  // now has a limit of its own and never spends the reading's: one that takes most of the reading's time leaves it whole)
  const both = gate({ SPECS_WAIT_MS: '2500', TOOLKIT_READING_GATE_TIMEOUT_S: '3', TOOLKIT_READING_GATE_REDERIVE_TIMEOUT_S: '10', TOOLKIT_READING_GATE_GRACE_MS: '300' });
  fs.writeFileSync(specsFile, specsWas);
  ok('…and a re-derive within its own limit spends none of the reading\'s, which is judged as usual', both.status === 0 && !/took over/.test(both.stdout) && /re-derived on its copy, as the land will: button/.test(both.stdout), said(both));
  ok('…the project\'s own store untouched: the re-derive wrote the copy', untouched() && !fs.readFileSync(path.join(comps, 'button', 'contract.json'), 'utf8').includes('movedByTheChange'));

  // (a third component, accepted on a predicted count too: the reader now reads one row fewer and predicts one more)
  fs.writeFileSync(path.join(home, 'round-trip', 'accepted.json'), JSON.stringify({ self: { box: 0, rule: 2, cell: 1 }, 'self predicted': { cell: 0 }, second: { box: 0, rule: 2 } }));
  pgit('commit', '-qam', 'cell accepted');
  fs.writeFileSync(evalFile, stub({ self: -1, 'self predicted': 1, default: 0 })); git('commit', '-qam', 'one row fewer, one combination more predicted');
  const predicted = gate();
  ok('a land whose reader raises an accepted predicted count while the rows fall is refused (every accepted count judged)', predicted.status === 1 && /self predicted cell: 0 → 1/.test(predicted.stdout) && !/ self cell:/.test(predicted.stdout) && /1 not named/.test(predicted.stdout), said(predicted));
  ok('…the project\'s accepted.json moved, so the base was read again, not served counts kept for the old one', /the base's read/.test(predicted.stdout), said(predicted));
  ok('…said as the accepted counts that moved, and on the self leg the components it accepted', new RegExp(`^${aliasOf('p')}: the base's second counts not kept: the nearest kept differs in accepted$`, 'm').test(predicted.stdout) && new RegExp(`^${aliasOf('p')}: the base's self counts not kept: the nearest kept differs in components, accepted$`, 'm').test(predicted.stdout), said(predicted));
  // (a cache of its own: the base's counts kept above are whole)
  // (the base gives it no count, this change does: a moved reading, never passed unsaid)
  const miss = { MISS_BASE: 'cell', TOOLKIT_READING_GATE_CACHE: path.join(R, 'cache-miss') };
  // (the limit, said in the README: a trailer names a component, not a leg or a commit, so in a land of several
  // branches one branch's trailer excuses another's fall of that component, on either leg)
  git('commit', '-q', '--allow-empty', '-m', `another branch\n\nReading: ${aliasOf('p')}/cell: another branch's reason`);
  const batched = gate();
  ok('a trailer anywhere since the base excuses its component on every leg, whichever commit moved it', batched.status === 0 && /self predicted cell: 0 → 1, as the change says: another branch's reason/.test(batched.stdout), said(batched));
  const missing = gate(miss);
  ok('an accepted component the base gives no count is a skip naming it, and the gate a skip, never a pass', missing.status === 77 && new RegExp(`^skip: ${aliasOf('p')}: not judged, the base .* gave no count: self cell`, 'm').test(missing.stdout) && /^skip: not judged, each said above: 1 component\(s\); the rest as at the base/m.test(missing.stdout), said(missing));
  // (this change's side, whole, is kept where the next land's base looks it up: only the base's partial one is not)
  const missAgain = gate(miss);
  ok('…and the base\'s partial leg is not kept: the next land reads it again, its whole leg reused', /the base's second counts reused, self read\b/.test(missAgain.stdout), said(missAgain));
  // (PS3b, round-trip's ruling: neither side gives it a count, neither refusing it: unmoved, said stale, and the gate passes)
  const neither = gate({ MISS: 'cell', TOOLKIT_READING_GATE_CACHE: path.join(R, 'cache-neither') });
  // (PS3b's review: a component each side tried to read and failed on is not unmoved: its failure is no reading, so a gap)
  const failed = gate({ MISS: 'cell', FAILED_READ: 'cell', FAILED_READ_WORDS_HEAD: ' (another cause)', TOOLKIT_READING_GATE_CACHE: path.join(R, 'cache-failed') });
  ok('…while one each side failed to read for another cause is a gap, a skip, never stale', failed.status === 77 && !/^stale: /m.test(failed.stdout) && new RegExp(`^skip: ${aliasOf('p')}: not judged, the base .* gave no count: self cell`, 'm').test(failed.stdout), said(failed));
  // (the third review: a read each side failed in the same words, the machine's (a timeout), is never unmoved)
  const sameFail = gate({ MISS: 'cell', FAILED_READ: 'cell', TOOLKIT_READING_GATE_CACHE: path.join(R, 'cache-same-fail') });
  ok('…and one each side failed to read in the same words is a gap too, never stale', sameFail.status === 77 && !/^stale: /m.test(sameFail.stdout), said(sameFail));
  // (round-trip's note: a refusals record that names other components but not this one is "no count either side" too)
  ok('…a refusals record that does not name the component says nothing of it: open, absence never evidence', staleOf([{ key: 'self', component: 'q' }], { self: { other: { kind: 'unsaid-why', message: 'other: say why' } } }, { self: {} }, {}).open.length === 1);
  // (PS3b's review: a side whose refusals are unknown (an eval from before --outcomes, an unreadable record) leaves the gap open)
  ok('…and a side whose refusals are unknown leaves it open', staleOf([{ key: 'self', component: 'q' }], { self: null }, { self: {} }, {}).open.length === 1);
  ok('an accepted component neither side counts is stale, said, and the gate passes', neither.status === 0 && new RegExp(`^stale: ${aliasOf('p')}: accepted self readings the base cannot read \\(not read: cell\\)`, 'm').test(neither.stdout) && !/^skip: /m.test(neither.stdout), said(neither));

  const late = path.join(R, 'late');
  // (a cache of its own: every side above is kept, so nothing would be read)
  const starts = path.join(R, 'starts');
  const slow = gate({ STARTS: starts, SLOW: late, TOOLKIT_READING_GATE_TIMEOUT_S: '1', TOOLKIT_READING_GATE_GRACE_MS: '300', TOOLKIT_READING_GATE_CACHE: path.join(R, 'cache-slow') });
  await new Promise((r) => setTimeout(r, 4000));
  ok('a reading past its time, deaf to SIGTERM, is a skip that says so, killed with every process it started', slow.status === 77 && /^skip: .*reading took over 1 s and was stopped/m.test(slow.stdout) && !fs.existsSync(late), said(slow) + (fs.existsSync(late) ? ' (a child wrote after the stop)' : '') + (slow.error ? ` ${slow.error.message}` : ''));
  // (2026-12-03: a land spent 2703 s on this gate and judged nothing: three readings each stopped at 900 s, one of them
  // this change's, read after its project's base had already been stopped. A project with one side stopped is a skip
  // whatever the other reads, so the other is not started; the base, read first, is the one a land most often reads cold)
  // (the gate's own line says it read again: a reading stopped before its process logged a start leaves none here)
  const sides = fs.existsSync(starts) ? fs.readFileSync(starts, 'utf8').trim().split('\n') : [];
  ok('…its project\'s other side is never read: the base, read first and stopped, is the only reading started, twice (read again once)', sides.length <= 2 && sides.every((s) => /\/base$/.test(s)) && slow.stdout.match(/: read again, once, alone,/g)?.length === 1 && new RegExp(`^skip: ${aliasOf('p')}: the base .*: its self reading took over 1 s and was stopped`, 'm').test(slow.stdout), `${sides.join(', ')}\n${said(slow)}`);

  { // (report 7c078734: a project not read for want of time passed a land with a line said, and nothing ever judged that change)
    const words = path.join(R, 'owed'), wordsOf = () => { let t = ''; try { t = fs.readFileSync(words, 'utf8'); } catch { /* none said */ } fs.rmSync(words, { force: true }); return t.split('\n').filter(Boolean).map((l) => JSON.parse(l)); };
    const p = aliasOf('p'), record = path.join(repo, '.git', 'land-queue', '.owed.json'), from = git('merge-base', 'HEAD', 'main').stdout.trim(), was = git('rev-parse', 'main').stdout.trim();
    const passed = gate({ SLOW: path.join(R, 'late-owed'), TOOLKIT_READING_GATE_TIMEOUT_S: '1', TOOLKIT_READING_GATE_GRACE_MS: '300', TOOLKIT_READING_GATE_CACHE: path.join(R, 'cache-owed'), TOOLKIT_OWED_FILE: words }), one = wordsOf();
    ok('a project whose reading ran out of time is said to the land as owed, from that base', passed.status === 77 && one.length === 1 && one[0].library === p && one[0].slow === true && one[0].base === from, said(passed) + JSON.stringify(one));
    gate({ ...miss, TOOLKIT_OWED_FILE: words });
    ok('…while one with a component the base gave no count is judged, and owes nothing', wordsOf().every((w) => !w.slow));
    // (that change landed, unjudged; the next one moves no reader)
    fs.mkdirSync(path.dirname(record), { recursive: true });
    fs.writeFileSync(record, JSON.stringify([{ check: one[0].check, library: p, base: from }]));
    git('branch', '-f', 'main', 'work'); git('checkout', '-q', '-b', 'owed'); git('commit', '-q', '--allow-empty', '-m', 'moves no reader');
    const next = gate({ TOOLKIT_OWED_FILE: words }), two = wordsOf();
    ok('the next land judges an owed project from the base it is owed from, the unjudged change and its trailer in range', next.status === 0 && new RegExp(`^owed: ${p}: .*judged from ${from.slice(0, 9)}`, 'm').test(next.stdout) && /self predicted cell: 0 → 1, as the change says: another branch's reason/.test(next.stdout), said(next));
    ok('…and says it judged from there', two.length === 1 && two[0].slow === false && two[0].base === from, JSON.stringify(two));
    // (the land that owed it moved the derive too: its contracts are re-derived since, and the older base's reader refuses them)
    const moved_ = gate({ MADE_BY_BASE: '1', TOOLKIT_READING_GATE_CACHE: path.join(R, 'cache-owed-moved'), TOOLKIT_OWED_FILE: words }), three = wordsOf();
    ok('…its base reading contracts its own derive makes, whatever the land since left', moved_.status === 0 && three.length === 1 && three[0].slow === false && three[0].base === from, said(moved_) + JSON.stringify(three));
    const never = gate({ BREAK_BASE: '1', TOOLKIT_READING_GATE_CACHE: path.join(R, 'cache-owed-never'), TOOLKIT_OWED_FILE: words }), four = wordsOf();
    ok('…and one that base cannot read at all stays owed, this change judged on it from its own base', four.every((w) => w.base !== from) && /cannot read it, the project's own/.test(never.stdout) && /no reading can move/.test(never.stdout), said(never) + JSON.stringify(four));
    fs.rmSync(record); git('checkout', '-q', 'work'); git('branch', '-f', 'main', was); git('branch', '-q', '-D', 'owed');
  }

  // (S0 F6: the browser leg, read through Chrome, held as the self and second legs are, but only where its own code moved
  // (BROWSER_READER: from-code.mjs's closure, not eval.mjs). The reader back to reading each as accepted, a project that
  // accepted its self and browser readings (components no earlier trailer names), main moved up to here)
  fs.writeFileSync(evalFile, stub(0)); git('commit', '-qam', 'the reader reads each as accepted');
  fs.writeFileSync(path.join(home, 'round-trip', 'accepted.json'), JSON.stringify({ self: { box: 0 }, browser: { bx: 1, br: 2 }, 'browser predicted': { bx: 0 } }));
  pgit('commit', '-qam', 'browser accepted');
  // (derive as the base had it: the stored contract button is what it derives, as a base's own reading needs)
  fs.writeFileSync(path.join(repo, 'tools', 'component-contract', 'derive.cjs'), git('show', `${mainWas}:tools/component-contract/derive.cjs`).stdout); git('commit', '-qam', 'derive as it was');
  git('branch', '-f', 'main', 'work');
  const fcFile = path.join(repo, 'tools', 'component-contract', 'from-code.mjs');
  const bcache = (k) => ({ TOOLKIT_READING_GATE_CACHE: path.join(R, `cache-browser-${k}`) });
  // (a leg's kept counts removed from a cache, as a land that read the other set of legs leaves it)
  const dropLeg = (dir, leg) => { for (const f of fs.readdirSync(dir)) { try { if (JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')).parts.leg === leg) fs.rmSync(path.join(dir, f)); } catch { /* not a kept leg */ } } };
  // (only the self legs' code moved: the browser leg is not read, so a land without Chrome is not held by it)
  fs.appendFileSync(evalFile, '\n// the measure, touched\n'); git('commit', '-qam', 'eval touched, reading the same');
  const bnot = gate({ ...bcache('not'), CHROME: path.join(R, 'no-such-chrome') });
  ok('a change that leaves the browser read\'s code as its base\'s does not read the browser leg: only the self reading is judged, with no Chrome too', bnot.status === 0 && new RegExp(`^${aliasOf('p')}: every accepted self reading as at the base \\(1 of 1`, 'm').test(bnot.stdout) && !/every accepted[^\n]*browser|refused/.test(bnot.stdout), said(bnot));
  // (a self gap with no browser leg read: the skip it always was, the 77)
  const sgap = gate({ ...bcache('not'), MISS_BASE: 'box', TOOLKIT_READING_GATE_CACHE: path.join(R, 'cache-browser-sgap') });
  ok('…and a self component the base gives no count there is still a skip, 77, naming it', sgap.status === 77 && new RegExp(`^skip: ${aliasOf('p')}: not judged, the base .* gave no count: self box`, 'm').test(sgap.stdout), said(sgap));
  // (the browser read's own code moved: from-code.mjs)
  fs.appendFileSync(fcFile, '\n// the browser read, touched\n'); git('commit', '-qam', 'from-code touched, reading the same');
  const nochrome = gate({ ...bcache('nc'), CHROME: path.join(R, 'no-such-chrome') });
  ok('no Chrome with the browser read\'s code moved is refused, naming the project, never passed or left to a skip the land takes as green', nochrome.status === 1 && new RegExp(`^skip: ${aliasOf('p')}: .*browser.*Chrome`, 'm').test(nochrome.stdout) && new RegExp(`^refused: ${aliasOf('p')}: its browser readings were not judged`, 'm').test(nochrome.stdout) && !/as at the base/.test(nochrome.stdout) && !/re-pin owed/.test(nochrome.stdout), said(nochrome));
  // (the land's own handling: bin/check's step turns the gate's exit into a red, where a 77 would be a skip, green at land)
  fs.cpSync(path.join(HERE, '..', '..', 'bin'), path.join(repo, 'bin'), { recursive: true });
  const stepRun = spawnSync('sh', [path.join(repo, 'bin', 'check'), '--step', 's_reading_gate'], { cwd: repo, encoding: 'utf8', env: { ...env, ...bcache('nc'), CHROME: path.join(R, 'no-such-chrome'), CI: '', TOOLKIT_CHECK_STATE: path.join(R, 'step-state') }, timeout: 120000 });
  ok('…and bin/check\'s step for it, which the land runs, reads that as FAIL, not skip', /FAIL/.test(stepRun.stdout) && !/skip \(/.test(stepRun.stdout) && stepRun.status !== 0, stepRun.stdout + stepRun.stderr);
  fs.rmSync(path.join(repo, 'bin'), { recursive: true, force: true });
  if (chrome) {
    const bsame = gate(bcache('same'));
    ok('a change that moves the browser read\'s code but no browser reading passes: the accepted browser readings as at the base, the project owing a re-pin', bsame.status === 0 && new RegExp(`^${aliasOf('p')}: every accepted self and browser reading as at the base \\(3 of 3`, 'm').test(bsame.stdout) && new RegExp(`^re-pin owed: ${aliasOf('p')}: `, 'm').test(bsame.stdout), said(bsame));
    // (the base gives no browser count for a component, this change does: a moved reading, refused with the browser code moved)
    const nobaseStarts = path.join(R, 'starts-nobase');
    const nobase = gate({ ...bcache('miss'), MISS_BASE: 'bx', STARTS: nobaseStarts });
    ok('a browser component the base gives no count (an unsaid-why refusal) is a skip line naming it, and with the browser code moved the gate refuses (1), never passes', nobase.status === 1 && new RegExp(`^skip: ${aliasOf('p')}: not judged, the base .* gave no count: browser bx$`, 'm').test(nobase.stdout) && new RegExp(`^refused: ${aliasOf('p')}: its browser readings were not judged`, 'm').test(nobase.stdout), said(nobase));
    // (PS3b: this change's side is always read, since it decides stale (no count there either) or a gap (a count there).
    // The 719 s a land once spent on such a side, 2026-12-11, is paid again where the base gives no count)
    const nobaseSides = fs.readFileSync(nobaseStarts, 'utf8').trim().split('\n');
    ok('…and this change\'s side is read: it decides stale or a gap', nobaseSides.some((s) => /\/head$/.test(s)) && !/this change's reading not started/.test(nobase.stdout), `${nobaseSides.join(', ')}\n${said(nobase)}`);
    // (a base that refuses it is not doomed: this change may refuse it the same way, stale, so its side is read)
    const refusedStarts = path.join(R, 'starts-refused');
    gate({ ...bcache('stale-starts'), REFUSE: 'bx=unsaid-why', STARTS: refusedStarts });
    ok('…while a gap the base refuses as a finding still reads this change\'s side, which may refuse it the same way', fs.readFileSync(refusedStarts, 'utf8').trim().split('\n').some((s) => /\/head$/.test(s)));
    // (the base's own code cannot read the project at all: the project's own red, the same on main, warned with its fix,
    // never a refusal of a land it is not this change's. 2026-12-11: a stale contract in one project refused every land
    // that moved the browser read)
    const broke = gate({ ...bcache('base-broke'), BREAK_BASE: '1' });
    ok('a base that cannot read the project (its own data) warns, naming the project, the cause and the fix, and never refuses the land', broke.status !== 1 && new RegExp(`^warn: ${aliasOf('p')}: the base \\([0-9a-f]{9}\\) cannot read it, the project's own .*not what their specs derive now.*: fix it in the project`, 'm').test(broke.stdout) && !/^refused:/m.test(broke.stdout) && !/as at the base/.test(broke.stdout), said(broke));
    // (a file the system would not open at the base excused the whole project, whatever fell: gate-says' closing review, 2026-12-22)
    const unopened = gate({ ...bcache('base-unopened'), BREAK_BASE: 'unopened' });
    ok('…while a base that could not open a file (the machine, not the project) is a skip, never the project\'s own red', unopened.status === 1 && new RegExp(`^skip: ${aliasOf('p')}: the base .*does not parse: EMFILE`, 'm').test(unopened.stdout) && !/^warn:/m.test(unopened.stdout), said(unopened));
    const killedWords = path.join(R, 'owed-killed'), killed = gate({ ...bcache('base-killed'), BREAK_BASE: 'signal', TOOLKIT_OWED_FILE: killedWords });
    ok('…and is owed by name, as a reading out of time is', fs.existsSync(killedWords) && fs.readFileSync(killedWords, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)).some((w) => w.library === aliasOf('p') && w.slow === true));
    ok('…while a base reading killed by a signal (the machine, not the project) stays a skip, and with the browser code moved, refused', killed.status === 1 && new RegExp(`^skip: ${aliasOf('p')}: the base .*broke`, 'm').test(killed.stdout) && !/^warn:/m.test(killed.stdout), said(killed));
    // (report 37cce45b: a project whose routing does not parse, its browser readings accepted, with the browser read's code
    // moved: its own data, which the base cannot read either, so a skip naming it; never a refusal, the other still judged)
    const uDir = path.join(R, 'u'), uHome = path.join(uDir, 'figma-design-system');
    fs.mkdirSync(path.join(uHome, 'round-trip'), { recursive: true });
    fs.writeFileSync(path.join(uHome, 'design-system-context.md'), '# u\n\n```json snapshot-routing\n{ not json\n```\n');
    fs.writeFileSync(path.join(uHome, 'round-trip', 'accepted.json'), JSON.stringify({ browser: { bx: 1 } }));
    spawnSync('git', ['-C', uDir, 'init', '-q', '-b', 'main']); spawnSync('git', ['-C', uDir, 'add', '.']); spawnSync('git', ['-C', uDir, '-c', 'user.email=t@t', '-c', 'user.name=t', 'commit', '-qm', 'u']);
    const unreadGate = gate(bcache('unread'));
    fs.rmSync(uDir, { recursive: true, force: true });
    ok('a project whose routing does not parse, at the base too, is a skip naming it by alias, never a refusal of the land (report 37cce45b)', unreadGate.status === 77 && new RegExp(`^skip: ${aliasOf('u')}: its own data, which its base cannot read either `, 'm').test(unreadGate.stdout) && !/^refused:/m.test(unreadGate.stdout) && !/^u:/m.test(unreadGate.stdout) && !unreadGate.stdout.includes(uDir), said(unreadGate));
    ok('…and the other project is still judged', new RegExp(`^${aliasOf('p')}: every accepted self and browser reading as at the base`, 'm').test(unreadGate.stdout), said(unreadGate));
    // (the other side of it: a layout its base reads and this change cannot is this change's, red, never a skip)
    const vDir = path.join(R, 'v'), vHome = path.join(vDir, 'figma-design-system');
    fs.mkdirSync(path.join(vHome, 'round-trip'), { recursive: true });
    fs.writeFileSync(path.join(vHome, 'design-system-context.md'), '# v\n');
    fs.writeFileSync(path.join(vHome, 'round-trip', 'accepted.json'), JSON.stringify({ browser: { bx: 1 } }));
    spawnSync('git', ['-C', vDir, 'init', '-q', '-b', 'main']); spawnSync('git', ['-C', vDir, 'add', '.']); spawnSync('git', ['-C', vDir, '-c', 'user.email=t@t', '-c', 'user.name=t', 'commit', '-qm', 'v']);
    const pjFile = path.join(repo, 'tools', 'snapshot', 'projects.cjs'), pjWas = fs.readFileSync(pjFile, 'utf8');
    fs.writeFileSync(pjFile, pjWas.replace(/^function layout\(projectsDir, label\) \{\n/m, (m) => `${m}  if (label === 'v') return { error: 'this change reads no layout for v' };\n`));
    git('commit', '-qam', 'this change cannot read v');
    const headUnread = gate(bcache('head-unread'));
    git('reset', '-q', '--hard', 'HEAD~1');
    fs.rmSync(vDir, { recursive: true, force: true });
    ok('a project whose layout its base reads and this change cannot is this change\'s: red, naming it by alias, never a skip', headUnread.status === 1 && new RegExp(`^${aliasOf('v')}: this change cannot read its layout \\(this change reads no layout for ${aliasOf('v')}\\); its base reads it`, 'm').test(headUnread.stdout) && !new RegExp(`^skip: ${aliasOf('v')}:`, 'm').test(headUnread.stdout), said(headUnread));
    // (review 2026-12-15, findings 2-4: this change cannot read v's layout, its error naming a repo under the home directory,
    // its held-out set readable beside it: no home path printed, a Reading trailer naming a held-out component refused, and
    // the red's advice its own, never "add a Reading: trailer")
    fs.mkdirSync(vDir, { recursive: true });
    fs.mkdirSync(path.join(vHome, 'round-trip'), { recursive: true });
    fs.writeFileSync(path.join(vHome, 'design-system-context.md'), '# v\n');
    fs.writeFileSync(path.join(vHome, 'round-trip', 'accepted.json'), JSON.stringify({ browser: { bx: 1 } }));
    fs.writeFileSync(path.join(vHome, 'round-trip', 'held-out.json'), JSON.stringify({ components: ['vx'] }));
    spawnSync('git', ['-C', vDir, 'init', '-q', '-b', 'main']); spawnSync('git', ['-C', vDir, 'add', '.']); spawnSync('git', ['-C', vDir, '-c', 'user.email=t@t', '-c', 'user.name=t', 'commit', '-qm', 'v']);
    const secret = path.join(os.homedir(), 'Private-Client', 'repo');
    fs.writeFileSync(pjFile, pjWas.replace(/^function layout\(projectsDir, label\) \{\n/m, (m) => `${m}  if (label === 'v') return { error: 'names repo ${secret} outside the root', projectDir: ${JSON.stringify(vHome)} };\n`));
    git('commit', '-qam', `this change cannot read v\n\nReading: ${aliasOf('v')}/vx: the reader moved`);
    const heldUnread = gate(bcache('held-unread'));
    git('reset', '-q', '--hard', 'HEAD~1');
    fs.rmSync(vDir, { recursive: true, force: true });
    ok('a layout error naming a path under the home directory prints no part of it', heldUnread.status === 1 && !said(heldUnread).includes('Private-Client') && !said(heldUnread).includes(os.homedir()) && /<path>/.test(said(heldUnread)), said(heldUnread));
    ok('…a Reading trailer naming a held-out component of an unreadable project is refused', /^refused: Reading: .*held-out components are measured, never fixed by name/m.test(heldUnread.stdout), said(heldUnread));
    ok('…and the layout red says what fixes it, never to add a Reading trailer for it', /a layout this change cannot read: no Reading: trailer excuses it/.test(heldUnread.stdout) && !/^a reading moved/m.test(heldUnread.stdout), said(heldUnread));
    // (a change that rewords projects.cjs's own error, the project unreadable at both sides: still its own data, a skip,
    // never this change's red for the wording alone)
    fs.mkdirSync(path.join(uHome, 'round-trip'), { recursive: true });
    fs.writeFileSync(path.join(uHome, 'design-system-context.md'), '# u\n\n```json snapshot-routing\n{ not json\n```\n');
    fs.writeFileSync(path.join(uHome, 'round-trip', 'accepted.json'), JSON.stringify({ browser: { bx: 1 } }));
    spawnSync('git', ['-C', uDir, 'init', '-q', '-b', 'main']); spawnSync('git', ['-C', uDir, 'add', '.']); spawnSync('git', ['-C', uDir, '-c', 'user.email=t@t', '-c', 'user.name=t', 'commit', '-qm', 'u']);
    fs.writeFileSync(pjFile, pjWas.replace(/^function layout\(projectsDir, label\) \{\n/m, (m) => `${m}  if (label === 'u') return { error: 'reworded: its routing does not read' };\n`));
    git('commit', '-qam', 'this change rewords the error');
    const reworded = gate(bcache('reworded'));
    git('reset', '-q', '--hard', 'HEAD~1');
    fs.rmSync(uDir, { recursive: true, force: true });
    ok('a project unreadable at both sides, its error reworded by this change, stays a skip naming both, never a red', reworded.status === 77 && new RegExp(`^skip: ${aliasOf('u')}: its own data, which its base cannot read either \\(reworded: its routing does not read; the base: `, 'm').test(reworded.stdout) && !new RegExp(`^${aliasOf('u')}: this change`, 'm').test(reworded.stdout), said(reworded));
    // (a base whose layout read itself breaks says its own last words, never only "Command failed")
    const brokeTools = path.join(R, 'broke-tools'); fs.mkdirSync(path.join(brokeTools, 'snapshot'), { recursive: true });
    fs.writeFileSync(path.join(brokeTools, 'snapshot', 'projects.cjs'), "process.stderr.write('the base cannot load its own routing reader\\n'); process.exit(3);\n");
    const broken = baseLayoutError(brokeTools, R, 'p');
    // (PS2 re-review: a crash's reason is its error line, never node's version footer; and a broken read is the base's
    // tooling, never the project's own data, so the head's red stays red: told apart from an error the base gives)
    fs.writeFileSync(path.join(brokeTools, 'snapshot', 'projects.cjs'), "throw new Error('the base reader crashed');\n");
    const crashed = baseLayoutError(brokeTools, R, 'p');
    fs.writeFileSync(path.join(brokeTools, 'snapshot', 'projects.cjs'), "exports.layout = () => ({ error: 'its routing does not parse' });\n");
    const dataErr = baseLayoutError(brokeTools, R, 'p');
    fs.rmSync(brokeTools, { recursive: true, force: true });
    ok('a base layout read that breaks says why, from its own stderr', broken && /its base's layout read broke \(the base cannot load its own routing reader/.test(broken.broke) && !broken.error, JSON.stringify(broken));
    ok('…a crash its error line, never node\'s version footer', crashed && /the base reader crashed/.test(crashed.broke) && !/Node\.js v/.test(crashed.broke), JSON.stringify(crashed));
    ok('…and an error the base gives is its data\'s, told apart from a read that broke', dataErr && dataErr.error === 'its routing does not parse' && !dataErr.broke, JSON.stringify(dataErr));
    // (the same refusal at both sides: the component is unmoved, said stale, and the gate is not a skip nor refused)
    const same = gate({ ...bcache('stale'), REFUSE: 'bx=unsaid-why' });
    ok('a browser component both sides refuse by one kind is stale, one line naming project, kind and component, and neither a skip nor a refusal', same.status === 0 && new RegExp(`^stale: ${aliasOf('p')}: accepted browser readings the base cannot read \\(unsaid-why: bx\\): re-accept them or fix what refuses$`, 'm').test(same.stdout) && !/^skip:|^refused:/m.test(same.stdout), said(same));
    const other = gate({ ...bcache('stale2'), REFUSE: 'bx=unsaid-why', REFUSE_HEAD: 'bx=no-story' });
    ok('…while a head that refuses it by another kind is judged as a gap: a skip, and with the browser code moved, refused', other.status === 1 && !/^stale:/m.test(other.stdout) && /^skip: .*gave no count: browser bx/m.test(other.stdout) && new RegExp(`^refused: ${aliasOf('p')}: its browser readings were not judged`, 'm').test(other.stdout), said(other));
    fs.writeFileSync(evalFile, stub({ browser: 1, default: 0 })); git('commit', '-qam', 'every browser count one higher');
    const bfell = gate(bcache('fell'));
    ok('a change that moves a browser reading is named, project by alias, leg and component, and refused unsaid', bfell.status === 1 && new RegExp(`^${aliasOf('p')}: this change moves 2 accepted reading\\(s\\), 2 not named`, 'm').test(bfell.stdout) && /browser bx: 1 → 2/.test(bfell.stdout) && /browser br: 2 → 3/.test(bfell.stdout) && !/ self box/.test(bfell.stdout) && !/re-pin owed/.test(bfell.stdout), said(bfell));
    git('commit', '-q', '--amend', '-m', `every browser count one higher\n\nReading: ${aliasOf('p')}/bx, ${aliasOf('p')}/br: the browser reader reads one more row`);
    const bmeant = gate(bcache('fell'));
    ok('…and with each moved component named in a Reading trailer it passes, the falls printed', bmeant.status === 0 && /browser br: 2 → 3, as the change says/.test(bmeant.stdout) && new RegExp(`^re-pin owed: ${aliasOf('p')}`, 'm').test(bmeant.stdout), said(bmeant));
    // (2026-12-08 to 12-15: 30 of 36 base reads that missed followed a land reading the other set of legs, the browser leg
    // read only where its own code moves. Each leg is kept apart, so a land finds the legs it shares with the last)
    const lcache = bcache('legs');
    const withBrowser = gate(lcache);
    ok('a land reading the self and browser legs reads both sides', withBrowser.status === 0 && /the base's read\)/.test(withBrowser.stdout) && /read times: base self [0-9.]+s, browser [0-9.]+s;/.test(withBrowser.stdout), said(withBrowser));
    git('branch', '-f', 'main', 'work');
    fs.appendFileSync(evalFile, '\n// the measure, touched once more\n'); git('commit', '-qam', 'eval touched again');
    const selfOnly = gate(lcache);
    ok('…once landed, the next land reading the self leg alone finds its base\'s self counts: none read at the base', selfOnly.status === 0 && /every accepted self reading as at the base \(1 of 1, .*the base's counts reused\)/.test(selfOnly.stdout) && !/read times: base/.test(selfOnly.stdout), said(selfOnly));
    git('branch', '-f', 'main', 'work');
    fs.appendFileSync(fcFile, '\n// the browser read, touched once more\n'); git('commit', '-qam', 'from-code touched again');
    const browserAgain = gate(lcache);
    ok('…and once that landed, a land reading the browser leg again reads only the base\'s browser leg, its self leg reused', browserAgain.status === 0 && /every accepted self and browser reading as at the base \(3 of 3, .*the base's self counts reused, browser read\)/.test(browserAgain.stdout) && /read times: base browser [0-9.]+s;/.test(browserAgain.stdout), said(browserAgain));
    ok('…the browser leg\'s miss said as the reader file that moved since it was kept', new RegExp(`^${aliasOf('p')}: the base's browser counts not kept: the nearest kept differs in code \\(1 file\\(s\\): tools/component-contract/eval\\.mjs\\)$`, 'm').test(browserAgain.stdout), said(browserAgain));
    { // (review 2026-12-16, finding 1: a placed component's browser reading is taken from the copy (eval.mjs ownRowsOf), so a
      // leg read with another leg's components counted otherwise, and a rise was cancelled under one key)
      const at = git('rev-parse', 'HEAD').stdout.trim();
      fs.writeFileSync(path.join(home, 'round-trip', 'accepted.json'), JSON.stringify({ self: { box: 0, pp: 0 }, browser: { bx: 1 } })); pgit('commit', '-qam', 'pp placed in bx');
      fs.writeFileSync(evalFile, stub(0)); fs.appendFileSync(fcFile, '\n// placed: base\n'); git('commit', '-qam', 'placed: base'); git('branch', '-f', 'main', 'work');
      fs.appendFileSync(fcFile, '\n// placed: a change\n'); git('commit', '-qam', 'placed: a change');
      const changeAt = git('rev-parse', 'HEAD').stdout.trim();
      const pc = { ...bcache('placed'), PLACED: 'bx:pp' };
      const p1 = gate(pc);
      ok('a placing component and the one it places, accepted on other legs: read and judged', p1.status === 0, said(p1));
      dropLeg(pc.TOOLKIT_READING_GATE_CACHE, 'browser');
      fs.writeFileSync(evalFile, stub({ browser: 1, default: 0 })); fs.appendFileSync(fcFile, '\n// placed: a rise\n'); git('commit', '-qam', 'placed: every browser count one higher');
      const rise = gate(pc);
      ok('a browser leg is read with its own components alone, whichever legs share the run: a rise is never cancelled by a placed component another leg had read', rise.status === 1 && /browser bx: 2 → 3/.test(rise.stdout), said(rise));
      git('reset', '-q', '--hard', changeAt);
      // (and the placed component's reading as stored, which the leg does not read, keys it: one the project read since moves it)
      fs.mkdirSync(path.join(home, 'parity', 'from-code'), { recursive: true }); fs.writeFileSync(path.join(home, 'parity', 'from-code', 'pp.json'), '{}'); pgit('add', '.'); pgit('commit', '-qm', 'pp read');
      const stored = gate(pc);
      ok('…a placed component\'s stored browser reading keys the leg: the base\'s browser leg read again, said by that part', stored.status === 0 && new RegExp(`^${aliasOf('p')}: the base's browser counts not kept: the nearest kept differs in readings$`, 'm').test(stored.stdout) && /the base's self counts reused, browser read/.test(stored.stdout), said(stored));
      fs.rmSync(path.join(home, 'parity'), { recursive: true, force: true }); pgit('add', '-A'); pgit('commit', '-qm', 'pp unread');
      // (review finding 3: a kept leg's refusals merged with a freshly read leg's)
      fs.writeFileSync(path.join(home, 'round-trip', 'accepted.json'), JSON.stringify({ self: { box: 0 }, browser: { bx: 1 } })); pgit('commit', '-qam', 'box and bx');
      const rc = { ...bcache('refusals'), REFUSE: 'box=unsaid-why,bx=unsaid-why' };
      gate(rc); dropLeg(rc.TOOLKIT_READING_GATE_CACHE, 'browser');
      const merged = gate(rc);
      ok('a kept leg\'s refusals merged with a freshly read leg\'s: both said stale in one line, and the gate passes', merged.status === 0 && new RegExp(`^stale: ${aliasOf('p')}: accepted browser/self readings the base cannot read \\(unsaid-why: box, bx\\)`, 'm').test(merged.stdout) && /the base's self counts reused, browser read/.test(merged.stdout) && !/^skip:/m.test(merged.stdout), said(merged));
      // (keptAt: a leg read from the cache is touched, so pruneKept ages out only what no land used)
      const old = new Date(Date.now() - (KEEP_DAYS - 1) * 86400000);
      for (const f of fs.readdirSync(rc.TOOLKIT_READING_GATE_CACHE)) fs.utimesSync(path.join(rc.TOOLKIT_READING_GATE_CACHE, f), old, old);
      const reused = gate(rc);
      const ages = fs.readdirSync(rc.TOOLKIT_READING_GATE_CACHE).map((f) => Date.now() - fs.statSync(path.join(rc.TOOLKIT_READING_GATE_CACHE, f)).mtimeMs);
      ok('a kept leg read again is touched: no entry a land just used is near its KEEP_DAYS', /the base's counts reused, this change's counts reused/.test(reused.stdout) && ages.length >= 4 && ages.every((t) => t < 3600000), `${ages}\n${said(reused)}`);
      git('reset', '-q', '--hard', at);
    }
  } else console.log('no Chrome here: the browser leg\'s reads were not run');
  { // (review 2026-12-16, finding 2: eval --second goes round from the copy's self reading, so a second leg read without its
    // self leg found none, and every second component was not read on every land)
    fs.writeFileSync(path.join(home, 'round-trip', 'accepted.json'), JSON.stringify({ self: { box: 0 }, second: { box: 0 } })); pgit('commit', '-qam', 'self and second accepted');
    fs.writeFileSync(evalFile, stub(0)); git('commit', '-qam', 'the reader as accepted'); git('branch', '-f', 'main', 'work');
    fs.appendFileSync(evalFile, '\n// a change the second leg reads\n'); git('commit', '-qam', 'eval touched for second');
    const sc = { TOOLKIT_READING_GATE_CACHE: path.join(R, 'cache-second'), SECOND_NEEDS_SELF: '1' };
    const first = gate(sc);
    ok('a self and second reading, the second going round from the self one: judged', first.status === 0 && new RegExp(`^${aliasOf('p')}: every accepted self and second reading as at the base \\(1 of 1`, 'm').test(first.stdout), said(first));
    fs.readdirSync(sc.TOOLKIT_READING_GATE_CACHE).forEach((f) => { try { if (JSON.parse(fs.readFileSync(path.join(sc.TOOLKIT_READING_GATE_CACHE, f), 'utf8')).parts.leg === 'second') fs.rmSync(path.join(sc.TOOLKIT_READING_GATE_CACHE, f)); } catch { /* not a kept leg */ } });
    const alone = gate(sc);
    ok('…and with the self leg kept and the second not, the self leg is read with it: judged, never not read', alone.status === 0 && new RegExp(`^${aliasOf('p')}: every accepted self and second reading as at the base \\(1 of 1`, 'm').test(alone.stdout) && !/^stale:|^skip:/m.test(alone.stdout) && /read times: base self [0-9.]+s, second/.test(alone.stdout), said(alone));
  }
  fs.rmSync(R, { recursive: true, force: true });
}
// the cache pruned as it is written: an entry unused for KEEP_DAYS and one in the format before leg-by-leg keeping go,
// a recent leg-kept entry stays
{
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'gate-prune-')), now = Date.now();
  const put = (f, body, ageDays) => { const p = path.join(d, f); fs.writeFileSync(p, JSON.stringify(body)); const t = new Date(now - ageDays * 86400000); fs.utimesSync(p, t, t); };
  process.env.TOOLKIT_READING_GATE_CACHE = d;
  const parts = (more = {}) => ({ code: { 'tools/a.mjs': '1' }, label: 'secret-label', inputs: 'i', chrome: 1, leg: 'self', components: ['hx', 'a'], accepted: 'h', runner: 'r', held: ['hx'], ...more });
  const fresh = path.basename(countsKey(parts())), old = path.basename(countsKey(parts({ inputs: 'j' })));
  put(fresh, { parts: parts(), counts: {} }, 1);
  put(old, { parts: parts({ inputs: 'j' }), counts: {} }, KEEP_DAYS + 1);
  put('legacy.json', { counts: {} }, 1);
  // (one kept before its name carried its project and leg: no key names it again)
  put('0123456789abcdef0123456789abcdef01234567.json', { parts: parts(), counts: {} }, 1);
  const n = pruneKept(d, now);
  ok('pruneKept: a leg-kept entry used within KEEP_DAYS stays; one older, one without parts and one named before its project and leg prefixed it are removed', n === 3 && fs.readdirSync(d).join() === fresh, fs.readdirSync(d));
  // (missSaid: part names only, never the label or a held-out name; and only the project's and leg's own entries read)
  const miss = missSaid(parts({ code: { 'tools/a.mjs': '2' }, components: ['hx', 'hy', 'a'], held: ['hx', 'hy'] }));
  ok('missSaid names the parts that moved, the code by its files, never the label or a held-out component', miss === 'the nearest kept differs in code (1 file(s): tools/a.mjs), components, held-out set' && !/secret-label|hx|hy/.test(miss), miss);
  put('0123456789abcdef0123456789abcdef01234567.json', { parts: parts({ leg: 'second' }), counts: {} }, 1);
  ok('…and reads only entries named for that project and leg: one under no such name is none kept', missSaid(parts({ leg: 'second' })) === 'none kept for it' && missSaid(parts({ label: 'other' })) === 'none kept for it');
  delete process.env.TOOLKIT_READING_GATE_CACHE;
  fs.rmSync(d, { recursive: true, force: true });
}
// takeBase: the base copy carries knowledge/ where the base has it (a reader reads knowledge/ui/components; without it an
// outside library's base read broke on ENOENT and a fall already on main was refused as the change's), and none where not
{
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'take-base-')), git = (...a) => spawnSync('git', ['-C', d, ...a], { encoding: 'utf8' });
  git('init', '-q');
  for (const f of ['tools/a.mjs', 'standards/s.md']) { fs.mkdirSync(path.dirname(path.join(d, f)), { recursive: true }); fs.writeFileSync(path.join(d, f), 'x'); }
  git('add', '.'); git('-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-qm', 'a');
  const bare = git('rev-parse', 'HEAD').stdout.trim();
  fs.mkdirSync(path.join(d, 'knowledge/ui/components'), { recursive: true }); fs.writeFileSync(path.join(d, 'knowledge/ui/components/button.md'), 'x');
  git('add', '.'); git('-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-qm', 'b');
  const withK = git('rev-parse', 'HEAD').stdout.trim();
  const t1 = takeBase(d, withK, path.join(d, 'out1')), t2 = takeBase(d, bare, path.join(d, 'out2'));
  ok('takeBase: a base with knowledge/ gives its pages beside tools', fs.existsSync(path.join(t1, '..', 'knowledge/ui/components/button.md')) && fs.existsSync(path.join(t1, 'a.mjs')));
  ok('takeBase: a base without knowledge/ is taken out all the same', fs.existsSync(path.join(t2, 'a.mjs')) && !fs.existsSync(path.join(t2, '..', 'knowledge')));
  fs.rmSync(d, { recursive: true, force: true });
}
console.log(`${n} passed`);
// (S0 F5's rule: a suite that could not run all of itself here exits 77, the skip code)
if (!chrome) { console.log('skip: no Chrome here, the browser leg\'s live reads did not run'); process.exit(77); }
