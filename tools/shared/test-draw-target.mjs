#!/usr/bin/env node
/*
 * node tools/shared/test-draw-target.mjs — the round trip draws components only into the project's scratch
 * file (draw-target.mjs): each refusal, what passes, which files count as registered, and each path of eval.mjs and
 * to-figma.mjs refusing with nothing started; the screens leg, looks.mjs and the two probes
 * are held to the same registered files. All run over made-up projects in the temp folder, under a preload that ends the process, saying STARTED, at the
 * first program it would start (git and the specs' input list apart), connection or fetch: no case reaches Figma, a
 * service or a lock, before the gate existed too.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import * as D from './draw-target.mjs';
import { screenTargetRefusal } from '../component-contract/to-figma.mjs';
import { gives, keeps } from './fixtures/answers.mjs';

const { drawTargetRefusal } = D;
const P = createRequire(import.meta.url)('../snapshot/projects.cjs');

const EVAL = fileURLToPath(new URL('../component-contract/eval.mjs', import.meta.url)), TO_FIGMA = fileURLToPath(new URL('../component-contract/to-figma.mjs', import.meta.url));
let n = 0; const failed = [];
const ok = (name, fn) => { try { fn(); n++; console.log(`ok ${name}`); } catch (e) { failed.push(name); console.log(`FAIL ${name}\n${e.message}`); } };
const okLater = async (name, fn) => { let bad = null; try { await fn(); } catch (e) { bad = e; } ok(name, () => { if (bad) throw bad; }); };

const facts = { into: 'SCRATCH', scratch: 'SCRATCH', libKey: 'LIB', registered: new Set(['LIB', 'SCREENS', 'OTHERLIB']) };
const why = (over) => drawTargetRefusal({ ...facts, ...over });
ok('control: the project\'s own scratch file passes', () => assert.equal(why({}), null));
ok('a project with no scratch file is refused, saying where to name one', () => assert.match(why({ scratch: undefined }) || '', /^no draw\.scratch in its library settings/));
ok('a file that is not the scratch file is refused, a registered one or not', () => { for (const into of ['LIB', 'UNKNOWN']) assert.match(why({ into }) || '', new RegExp(`^${into} is not its scratch file \\(draw\\.scratch, SCRATCH\\)`)); });
ok('a scratch file that is the project\'s library is refused', () => assert.match(why({ into: 'LIB', scratch: 'LIB' }) || '', /LIB is the project's own library/));
ok('…saying what drawing a published set again would do, as Figma was read to do it: each fact recorded and checked', () => {
  assert.match(why({ into: 'LIB', scratch: 'LIB' }) || '', /a published set drawn again under its name is a new component, and what uses the old one stays on it$/);
  const store = JSON.parse(fs.readFileSync(new URL('../component-contract/figma-facts.json', import.meta.url), 'utf8')).facts;
  for (const id of ['publish-keeps-keys', 'edit-in-place-keeps-keys', 'same-name-redraw-is-a-new-component', 'instance-stays-on-deleted-main']) assert.equal((store.find((f) => f.id === id) || {}).status, 'checked', `${id}: checked in figma-facts.json`);
});
ok('a scratch file any project registers is refused', () => { for (const k of ['SCREENS', 'OTHERLIB']) assert.match(why({ into: k, scratch: k }) || '', new RegExp(`${k} is a file a project registers`)); });
ok('a key that is not a bare file key is refused, for a component and for a screen, saying to write the key alone', () => {
  for (const key of ['https://www.figma.com/design/LIB/Kit', 'LIB ', ' LIB', 'LIB/branch/B']) {
    assert.match(why({ into: key, scratch: key }) || '', /write the file's key alone/);
    assert.match(screenTargetRefusal({ files: { library: [{ key: 'LIB' }] } }, 'good', key, { facts: { registered: facts.registered, unread: [] } }) || '', /write the file's key alone/);
  }
});
ok('the toolkit\'s own copy of a public library is drawn in place, and only by the library it is', () => {
  const toolkitLibraries = new Set(['LIB', 'OTHERLIB']);
  assert.equal(why({ into: 'LIB', scratch: 'LIB', toolkitLibraries }), null);
  assert.match(why({ into: 'OTHERLIB', scratch: 'OTHERLIB', toolkitLibraries }) || '', /a file a project registers/);
  assert.match(why({ into: 'LIB', toolkitLibraries }) || '', /is not its scratch file/);
});

// what any call into Figma says of itself (sendRefusal), asked by the two doors: server.mjs exec and cloud-draw.mjs cloudExec
{ const list = { registered: new Set(['LIB', 'SCREENS', 'KIT']), unread: [{ doc: 'broken.md', text: 'key: ODDLIB' }], toolkitLibraries: new Set(['KIT']) };
  const send = (key, say) => D.sendRefusal(key, { ...say, facts: () => list });
  ok('a call that does not say whether it reads or writes is refused, in any file', () => { for (const key of ['LIB', 'SCRATCH', null]) for (const does of [undefined, null, '', 'write', true]) assert.match(send(key, { does }) || '', /^refused: .*does: 'reads' or 'writes'/); assert.match(D.sendRefusal('SCRATCH') || '', /^refused: /); });
  ok('a write into a file a project registers is refused, and one a document that cannot be read may name', () => { for (const key of ['LIB', 'SCREENS']) assert.match(send(key, { does: 'writes' }) || '', new RegExp(`^refused: ${key} is a file a project registers`)); assert.match(send('ODDLIB', { does: 'writes' }) || '', /broken\.md, which cannot be read/); });
  ok('the same write passes where the person asked for it, said as one named act: a word of the caller\'s own, or a bare true, is refused, in any file', () => { for (const asked of D.ASKED.keys()) assert.equal(send('LIB', { does: 'writes', asked }), null, asked); for (const key of ['LIB', 'SCRATCH']) for (const asked of ['x', 'the person', 'constructor', true, '', ' ', 1]) assert.match(send(key, { does: 'writes', asked }) || '', /^refused: what the person asked for is one named act \(/, `${key} ${asked}`); });
  ok('…an act that writes in screens is refused in a file registered only as a library or a docs file, and passes in a screens file and a copy', () => { const facts = () => ({ ...list, notScreens: new Set(['LIB']) }), as = (key, asked) => D.sendRefusal(key, { does: 'writes', asked, facts }); for (const asked of ["the person's go on the dry run", 'the screen drawn in place, --in-place']) { assert.match(as('LIB', asked) || '', /^refused: LIB is registered as a library or a docs file/); for (const key of ['SCREENS', 'COPY']) assert.equal(as(key, asked), null); } assert.equal(as('LIB', "the contract editor's confirmed update"), null); });
  ok('…and the door says which act it was sent as, each time; a write nobody asked for is not told as one', () => { assert.equal(D.readNotice({ does: 'writes', asked: 'the fix the person ran' }), 'sent as a write: the fix the person ran'); assert.equal(D.readNotice({ does: 'writes' }), null); });
  const reads = (code, more) => D.sendRefusal('LIB', { does: 'reads', code, ...more, facts: () => { throw new Error('read'); } });
  ok('a read passes in any file, the registry never read', () => { for (const key of ['LIB', 'SCRATCH', null]) assert.equal(D.sendRefusal(key, { does: 'reads', code: 'const n = await figma.getNodeByIdAsync("1:2"); return n.name;', facts: () => { throw new Error('read'); } }), null); });
  ok('a write sent as a read is refused by what its code calls, the call and its line named', () => { assert.match(reads("const n = await figma.getNodeByIdAsync('1:2');\nn.remove();") || '', /^refused: .*n\.remove \(line 2\)/); for (const code of ["figma.currentPage.children[0].name = 'x';", 'figma.newlyShipped();', "figma.root[figma.root.name]();", "eval('1');"]) assert.match(reads(code) || '', /^refused: /, code); });
  ok('…and one whose code is not handed over, or cannot be read, is no read', () => { for (const code of [undefined, null, '', 7, 'const = ;']) assert.match(reads(code) || '', /^refused: /, String(code)); });
  ok('what a read leaves is one named kind: free words, an unknown name or a bare true are refused, whatever the code does', () => { for (const code of ['figma.createPage().remove();', 'return 1;']) for (const leaves of ['a page it removes', 'nothing', 'constructor', true, '', ' ', 1]) assert.match(reads(code, { leaves }) || '', /^refused: what a read leaves is one named kind \(import, /, `${code} ${leaves}`); });
  const { unasked, api } = await import('../toolkit-check/figma-writes.mjs');
  // (report c7c17535: a kind lists a call by the name of what it is called on, and whatever node that name held was let by)
  ok('a script of the caller\'s own is refused under every kind, its first statement named, whatever it names its node', () => { for (const leaves of D.KINDS.keys()) assert.match(reads(`${D.KINDS.get(leaves).plans ? 'const write = false; ' : ''}const i = figma.currentPage.children[0]; i.remove()`, { leaves }) || '', /line 1 is no statement of that kind's own scripts: const i = figma\.currentPage\.children\[0\];/, leaves); });
  const { foreignIn, scripts, staleKept, statementsOf } = await import('../component-contract/kind-scripts.mjs'); // (after the case above, which asks a guard from before it too)
  await okLater('each kind\'s own scripts pass as it, and its list is what the judge finds in them, no more', async () => {
    const all = await scripts();
    assert.deepEqual(Object.keys(all).sort(), [...D.KINDS.keys()].sort());
    for (const [kind, codes] of Object.entries(all)) {
      for (const [name, code] of Object.entries(codes)) assert.equal(reads(code, { leaves: kind }), null, `${kind}: ${name}`);
      assert.deepEqual([...D.KINDS.get(kind).calls].sort(), [...new Set(Object.values(codes).flatMap((c) => unasked(c, '', api()).filter((w) => !w.inner).map((w) => w.what)))].sort(), kind);
    }
  });
  const OTHER = 'const other = figma.currentPage.children[0].name;', foreignAt = (code, leaves) => +(/line (\d+) is no statement of that kind's own scripts: /.exec(reads(code, { leaves }) || '') || [])[1];
  await okLater('the kept statements are what the kinds\' own scripts hold now', async () => assert.equal(await staleKept(), null));
  await okLater('one statement of the caller\'s own in a real script is refused under every kind, at its end, in its middle and inside the run\'s try, its line said', async () => {
    for (const [leaves, codes] of Object.entries(await scripts())) {
      const code = Object.values(codes)[0], lines = code.split('\n'), starts = statementsOf(code).filter((s) => lines[s.line - 1].startsWith(s.text)), mid = (starts[starts.length >> 1] || { line: 1 }).line;
      assert.equal(foreignAt(`${code}\n${OTHER}`, leaves), lines.length + 1, `${leaves}: end`);
      assert.equal(foreignAt([...lines.slice(0, mid - 1), OTHER, ...lines.slice(mid - 1)].join('\n'), leaves), mid, `${leaves}: middle`);
    }
    const runs = Object.entries((await scripts()).snapshot).filter(([, c]) => /^try \{$/m.test(c)), last = (c) => c.lastIndexOf('\n } finally {');
    assert.ok(runs.length > 5);
    for (const [name, code] of runs) for (const at of [code.indexOf('\ntry {') + 6, last(code)]) { const put = `${code.slice(0, at)}\n${OTHER}${code.slice(at)}`; assert.equal(foreignAt(put, 'snapshot'), code.slice(0, at).split('\n').length + 1, name); }
    for (const [name, code] of runs) assert.ok(foreignAt(code.replace('finally {', `finally { ${OTHER}`), 'snapshot') > 1, name);
  });
  await okLater('a real script with its data alone changed passes, a run whose settings cut its code elsewhere too, and one with a member\'s name changed is refused', async () => {
    const M = await import('../snapshot/mcp.mjs'), { FROM_LIBRARY } = await import('../component-contract/looks.mjs'), look = FROM_LIBRARY('77:1');
    assert.equal(reads(look, { leaves: 'look' }), null);
    assert.equal(reads(`// said\n${look.replace("'not in the library file'", '[1, { a: null }]').replaceAll('; ', ';\n  ')}`, { leaves: 'look' }), null);
    assert.equal(foreignAt(look.replace('v.exportAsync(', 'v.getCSSAsync('), 'look'), 5);
    for (const long of [10, 3000, 9000]) for (const { code, call } of [...M.scriptCalls({ iconPages: 'x'.repeat(long) }), ...M.calls([{ index: 4, name: 'Q', sets: [{ id: '9:9', walks: 2, nodes: 3 }], icons: 0 }], { iconPages: 'x'.repeat(long) })]) assert.equal(foreignIn(code, 'snapshot'), null, `${long}: ${call}`);
  });
  await okLater('text that is kept in the file or joined into code is no data: a caller\'s code there is refused, and a run\'s own names and numbers are not', async () => {
    const all = Object.values((await scripts()).snapshot), evil = 'figma.currentPage.children[0].remove()', has = (part) => all.find((c) => c.includes(part));
    const put = (part, as) => { assert.ok(has(part), part); return foreignIn(has(part).replace(part, () => as), 'snapshot'); };
    assert.ok(put("'temporary', '1')", `'code', ${JSON.stringify(evil)})`));
    assert.ok(put("const __src = 'async function __snap(", `const __src = 'async function __snap(x = ${evil}, `));
    assert.equal(put("'temporary', '1')", "'temporary', 'run-2 b')"), null);
    // (a script that runs text as code: no text of a caller's reaches what it runs, by a variable, a list or a comment a kept function carries with it)
    const run = `{ ${evil}; return 7; }`, kept = all.find((c) => c.includes('const __runs = [];') && /i < [1-9]/.test(c)), part = all.find((c) => /^const __src = .* : '';$/m.test(c)), foreign = (c) => foreignIn(c, 'snapshot');
    assert.equal(foreign(kept), null); assert.equal(foreign(part), null);
    assert.ok(foreign(part.replace(/^(const __src = .* : )'';$/m, (_, x) => `${x}${JSON.stringify(run)};`)));
    assert.ok(foreign(kept.replace('const __runs = [];', () => `const __runs = [${JSON.stringify(run)}];`)));
    assert.ok(foreign(kept.replace('(async function () {', () => `(async function /* { ${evil}; return 7; //*/ () {`)));
    assert.equal(foreign(kept.replace(/i < \d+/, 'i < 40')), null);
    // (nor by two sends: one that keeps a name's text under the key another send runs, or a key no script of the kind reads or writes)
    const left = all.find((c) => c.includes("'timedOut', String(timedOut)"));
    assert.ok(left); assert.equal(foreign(left), null);
    for (const key of ['code', 'temporary', 'timed Out']) assert.ok(foreign(left.replace("'timedOut', String(timedOut)", () => `'${key}', String(timedOut)`)), key);
    // (and a kept function runs none itself: its own statements are asked with their data aside, so what it ran would be a caller's)
    assert.ok(foreign(kept.replace('(async function () {', () => `(async function () {\n${/^return await \(new Function.*$/m.exec(part)[0]}\n`)));
    assert.equal(foreign((await import('../snapshot/mcp.mjs')).partCode({ pages: [1, 2], scope: '^Icons (a|b)/' })), null);
  });
  await okLater('a dry run\'s own flag is a statement of its own: one that says true is refused, wherever the text says false besides', async () => {
    for (const [name, code] of Object.entries((await scripts())['dry-run'])) if (/^const write = false\b/m.test(code)) assert.match(reads(code.replace(/^const write = false\b/m, ' const write = true').replace(/^/, '/*\nconst write = false\n*/\n'), { leaves: 'dry-run' }) || '', /is no statement of that kind's own scripts/, name);
  });
  ok('data is a literal\'s value alone: a member\'s name, a computed key and what is no literal are compared', () => {
    const same = (a, b) => statementsOf(a)[0].hash === statementsOf(b)[0].hash;
    for (const [a, b] of [["f('a')", 'f({ b: [1, -2] })'], ["g({ a: 1, b: x })", "g({ a: 'z', b: x })"]]) assert.ok(same(a, b), a);
    for (const [a, b] of [["n['a']()", "n['b']()"], ["n['a' + k]", "n['b' + k]"], ["f({ ['a']: x })", "f({ ['b']: x })"], ['f({ a: x })', 'f({ b: x })'], ["f('a')", 'f(a)'], ["f('a')", 'f(`a`)'], ['f(/a/)', 'f(/b/)'], ['f([1, a])', 'f([1, 2])'], ['f(n.a)', 'f(n?.a)'], ['let a = 1', 'const a = 1']]) assert.ok(!same(a, b), `${a} ${b}`);
    assert.equal(foreignIn('return 1;', 'no such kind').line, 1);
  });
  await okLater('a relink of any mix of its rules is the toolkit\'s own', async () => { const R = await import('../../skills/figma-screens-repair/scripts/session.mjs'), rules = R.RELINK_RULES; for (let m = 1; m < 2 ** rules.length; m++) { const of = rules.filter((_, i) => (m >> i) & 1); assert.equal(reads(R.relinkScript({ only: ['1:2'], given: { candidates: [], styles: [], sources: {}, official: [] }, rules: { '1:2': of } }), { leaves: 'dry-run' }), null, of.join()); } });
  await okLater('text a statement runs as code is no data: changed, it is refused', async () => { const M = await import('../snapshot/mcp.mjs'), code = M.partCode({ pages: [1], scope: null }), run = "new Function('return ' + "; assert.ok(code.includes(run)); assert.equal(reads(code, { leaves: 'snapshot' }), null); assert.match(reads(code.replace(run, "new Function('figma.currentPage.children[0].remove(); return ' + "), { leaves: 'snapshot' }) || '', /is no statement of that kind's own scripts/); });
  // (2026-12-26: past some 650 characters of settings a snapshot's steps are cut elsewhere, and a list of call names refused what it then found)
  await okLater('a snapshot whose settings are long is still the toolkit\'s own', async () => { const M = await import('../snapshot/mcp.mjs'), plan = [{ index: 1, name: 'P', sets: [{ id: '1:2', walks: 3, nodes: 3 }], icons: 0 }]; for (const n of [10, 60, 400]) { const s = { exclude: Array.from({ length: n }, (_, i) => `part ${i}`) }; for (const c of [...M.scriptCalls(s), ...M.calls(plan, s)]) assert.equal(reads(c.code, { leaves: 'snapshot' }), null, `${n}: ${c.call}`); } });
  ok('a kind whose calls make a page says so in its words, and one that sets a name on globalThis says that', () => { for (const [kind, { words, calls }] of D.KINDS) { if (calls.has('figma.createPage')) assert.match(words, /\bpage\b/, kind); if (calls.has('globalThis.__due set')) assert.match(words, /globalThis/, kind); } });
  const NODE = "const write = false;\nconst n = await figma.getNodeByIdAsync('1:2');\n", inKinds = (code) => { const all = unasked(NODE + code, '', api()).filter((w) => !w.inner); return [...D.KINDS].filter(([, { calls }]) => all.every((w) => calls.has(w.what))).map(([kind]) => kind); }; // (whose list the judge's finds are all in)
  ok('a method of a node picked by a name worked out as it runs, then called or handed on, is refused under every kind', () => { for (const code of ["const pick = (o, k) => o[k]; const f = pick(n, 'remove'); f();", "const k = 'remove', { [k]: f } = n; f();", "const k = 'remove', f = n[k].bind(n); f();", "const k = 'remove', t = { go: n[k] }; t.go();", "const k = 'remove'; [1].forEach(n[k]);", 'for (const [, f] of Object.entries(n)) f();', "const f = Reflect.get(n, 'remove'); f();", "const k = 'remove', t = { then: n[k] }; await t;"]) assert.deepEqual(inKinds(code), [], code); });
  ok('…called there and then by that name too, on a node or on figma itself: only a table shown to be the script\'s own is called so', () => { for (const code of ["const k = 'remove'; n[k]();", "const k = 'remove'; n?.[k]?.();", "const k = 'remove'; await n.parent.children[0][k]();", "const k = 'remove', by = [n]; by[0][k]();", "const k = 'create' + 'Page'; figma[k]();", "const k = 'remove', t = { go: n }; t.go[k]();"]) assert.deepEqual(inKinds(code), [], code); assert.equal(reads(NODE + "const T = { a: (x) => x.name, b: (x) => x.id }, k = n.type; const got = []; for (const w of Object.keys(T)) got.push(T[w](n)); return k in T ? T[k](n) : got;"), null); });
  ok('…and one a function called where it is written, or handed on, takes as its default', () => { for (const code of ["const k = 'remove'; ((f = n[k]) => f())();", "const k = 'remove'; (function (f = n[k]) { f(); })();", "const k = 'remove'; [].concat(1).forEach((x, i, l, f = n[k]) => f());", "const k = 'remove'; (({ f = n[k] } = {}) => f())();", "const k = 'remove'; ((g, f = g) => f())(n[k]);"]) assert.deepEqual(inKinds(code), [], code); assert.deepEqual(inKinds("((f = (x) => x) => f(1))();"), [...D.KINDS.keys()]); });
  ok('…and one the language calls by a Symbol is no plain read', () => assert.match(reads(NODE + "const k = 'remove', o = { [Symbol.iterator]: n[k] }; return [...o];") || '', /its code may write: what may be a method, put under a name worked out as it runs/));
  // (the rule of a call that is unshown and names no write, `inner`: each case is red with it forced the other way)
  ok('a call of the script\'s own method, on what the judge cannot follow, passes under every kind and is refused under none named', () => { const code = "const t = { go: (x) => x }; for (const r of JSON.parse('[]')) r.go(1);"; assert.deepEqual(inKinds(code), [...D.KINDS.keys()]); assert.match(reads(NODE + code) || '', /its code may write: r\.go: not shown to be no write/); });
  const REPAIR = await import('../../skills/figma-screens-repair/scripts/session.mjs');
  ok('a dry run\'s script that says it writes, or does not say, is refused as a dry run, and passes as the write it is', () => { for (const make of [(o) => REPAIR.repairScript({ only: ['1:2'], ...o }), (o) => REPAIR.relinkScript({ only: ['1:2'], given: { candidates: [] }, ...o })]) { const go = make({ write: true }); assert.equal(reads(make({}), { leaves: 'dry-run' }), null); for (const code of [go, go.replace(/^const write = true/m, 'const w = true'), `const write = false;\n${go}`]) assert.match(reads(code, { leaves: 'dry-run' }) || '', /does not say, once, "const write = false"/); } });
  ok('…and one of a node\'s that nothing says is a read is refused under every kind', () => { for (const code of ['n.newlyShipped();', 'const { newlyShipped } = n; newlyShipped();']) assert.deepEqual(inKinds(code), [], code); });
  ok('no kind lets a bare remove by: it is listed by what it is called on, and refused on any other node', () => { for (const [kind, { calls }] of D.KINDS) assert.ok(!calls.has('remove') && !calls.has('?.remove'), kind); assert.deepEqual(inKinds('n.remove();'), []); assert.deepEqual(inKinds("figma.currentPage.selection[0].remove();"), []); });
  ok('a read that only fills records of its own is refused where it sets a property by a name worked out as it runs', () => assert.match(reads("const n = await figma.getNodeByIdAsync('1:2'), k = n.name; n[k] = 1;") || '', /a property set by a name worked out as it runs/));
  await okLater('the same script with one more write outside its kind is refused, its line named', async () => {
    for (const [kind, codes] of Object.entries(await scripts())) for (const [put, says] of [['figma.root.children[0].remove();', /figma\.root\.children|\?\.remove/], ['figma.newlyShipped();', /figma\.newlyShipped/]]) { const code = `${put}\n${Object.values(codes)[0]}`, no = reads(code, { leaves: kind }) || ''; assert.match(no, /^refused: sent as a read that leaves /, `${kind}: ${put}`); assert.match(no, says, kind); }
    assert.match(reads('figma.root.children[0].remove();', { leaves: 'forget' }) || '', /line 1 is no statement of that kind's own scripts: figma\.root\.children\[0\]\.remove\(\)/);
    assert.match(reads('const = ;', { leaves: 'scan' }) || '', /^refused: .*could not be/);
  });
  ok('a read not shown to write nothing is refused: a node out of a list, a global runner, another name for figma, a node an argument stands for', () => { for (const code of ['const a = Array.from(figma.currentPage.selection); a[0].remove();', 'const n = figma.root, a = []; a.push(n, 1); a[0].remove();', "globalThis.eval('1');", 'const f = figma; f.newThing();', 'const { newThing } = figma; newThing();', 'figma.root?.newThing?.();', "figma.root.children.forEach((n) => { n.name = 'x'; });", "const [n] = [...figma.root.children]; n.name = 'x';", "Object.assign(figma.root, { name: 'x' });"]) assert.match(reads(code) || '', /^refused: .*may write/, code); });
  await okLater('every read the toolkit sends with no word of what it leaves is shown to write nothing', async () => { const { aliveCode } = await import('../component-contract/lend.mjs'), { inFile } = await import('../snapshot/unstored.mjs'); for (const code of ['return 1;', aliveCode([['k', { id: '1:2' }], ['s', { id: 'S:1', style: true }]]), inFile(['1:2'])]) assert.equal(reads(code), null, code); });
  ok('a read sent as a kind is told each time beside what its code may write, and one shown to write nothing is not', () => { const say = (code, leaves = 'snapshot') => D.readNotice({ does: 'reads', code, leaves }); for (let i = 0; i < 2; i++) assert.match(say('figma.createPage().remove();') || '', /^sent as a read, may write: figma\.createPage \(line 1\).*; its kind, snapshot, leaves the run's claim/); assert.equal(say('figma.createPage();', 'free words'), null); assert.equal(say('return 1;'), null); assert.equal(D.readNotice({ does: 'writes', code: 'figma.createPage();', leaves: 'snapshot' }), null); });
  ok('a write into a file no project registers passes, and into the toolkit\'s own copy of a public library', () => { for (const key of ['SCRATCH', 'KIT']) assert.equal(send(key, { does: 'writes' }), null); });
  ok('a write naming no file, or by an address, is refused, asked for or not', () => { for (const asked of [null, 'the fix the person ran']) { assert.match(send(null, { does: 'writes', asked }) || '', /^refused: .*names no file/); assert.match(send('LIB/branch/B', { does: 'writes', asked }) || '', /write the file's key alone/); } }); }

// what the file itself is, asked of Figma once a run: each answer here is a made-up one
{ const asked = [], published = [], told = [], heard = [], list = { registered: new Set(['LIB', 'SCREENS', 'KITCOPY']), toolkitLibraries: new Set(['KITCOPY']), notScreens: new Set(['LIB']), scratches: new Set(['SCRATCH']), unread: [] };
  const file = (key, body, { status = 200, token = 'none', release = gives(null), variables = { meta: { variables: {}, variableCollections: {} } }, by = 'targetFileRefusal', ask = async (k) => { heard.push(k); throw new Error('no Desktop Bridge is connected to it'); }, asked: act } = {}) => D[by](key, { token, ask, asked: act, say: keeps(told), facts: () => list, published: (key) => { published.push(key); return release(); }, sleep: async () => {}, fetch: async (u) => { asked.push(String(u)); return { status, ok: status < 400, headers: { get: () => null }, json: gives(/\/variables\/published$/.test(String(u)) ? variables : body), text: async () => JSON.stringify(body) }; } });
  await okLater('a branch of a registered file is refused, its main file named, read with its branch data', async () => {
    assert.match(await file('BRANCH', { document: {}, mainFileKey: 'LIB' }) || '', /BRANCH is a branch of LIB.*a file a project registers/);
    assert.match(asked.at(-1), /\/v1\/files\/BRANCH\?depth=1&branch_data=true$/);
  });
  await okLater('a branch of any other file is refused too', async () => assert.match(await file('BRANCH', { document: {}, mainFileKey: 'ELSE' }) || '', /BRANCH is a branch of ELSE/));
  await okLater('a file that cannot be read is refused, saying why', async () => {
    assert.match(await file('GONE', { err: 'Not found' }, { status: 404 }) || '', /GONE could not be read.*404.*Not found/);
    assert.match(await file('ODD', { name: 'no document' }) || '', /ODD could not be read/);
    assert.match(await file('ANY', {}, { token: null }) || '', /ANY could not be read.*no Figma token.*bin\/set-key figma/);
  });
  await okLater('control: a file of its own passes', async () => assert.equal(await file('SCRATCH', { document: {}, branches: [] }), null));
  await okLater('a file said to have passed by the environment is read all the same, and nothing is said there', async () => {
    process.env.TOOLKIT_TARGET_READ = 'BRANCH';
    try { assert.match(await file('BRANCH', { document: {}, mainFileKey: 'LIB' }) || '', /is a branch of/); assert.equal(await file('SCRATCH', { document: {} }), null); assert.equal(process.env.TOOLKIT_TARGET_READ, 'BRANCH'); } finally { delete process.env.TOOLKIT_TARGET_READ; }
  });
  await okLater('a published library no project registers is refused, and one whose publishes cannot be read, saying why', async () => {
    assert.match(await file('KIT', { document: {} }, { release: async () => ({ id: 'p1', at: '2026-01-02' }) }) || '', /KIT is a published library \(last published 2026-01-02\)/);
    assert.equal(published.at(-1), 'KIT');
    assert.match(await file('KIT', { document: {} }, { release: async () => { throw new Error('Figma refused the list'); } }) || '', /KIT could not be read.*Figma refused the list/);
  });
  await okLater('a registered file is asked whether it is published as any other is: a screens file drawn in place, with no click', async () => {
    assert.match(await file('SCREENS', { document: {} }, { release: async () => ({ id: 'p1', at: '2026-01-02' }) }) || '', /SCREENS is a published library \(last published 2026-01-02\)/);
    assert.match(await file('SCREENS', { document: {} }, { asked: 'the screen drawn in place, --in-place', release: async () => ({ id: 'p1', at: '2026-01-02' }) }) || '', /SCREENS is a published library/);
    assert.equal(await file('SCREENS', { document: {} }), null);
  });
  await okLater('control: the update a person confirmed in the editor goes on in a published library, and a toolkit copy is drawn in place', async () => {
    const release = async () => ({ id: 'p1', at: '2026-01-02' }), before = published.length;
    assert.equal(await file('LIB', { document: {} }, { release, asked: "the contract editor's confirmed update" }), null); assert.equal(await file('KITCOPY', { document: {} }, { release }), null); assert.equal(published.length, before);
  });
  const vars = { meta: { variables: { 'VariableID:1:2': { key: 'k' } }, variableCollections: {} } }, sets = { meta: { variables: {}, variableCollections: { 'VariableCollectionId:1:1': { key: 'c' } } } };
  await okLater('a library that publishes variables alone, or only a collection of them, is refused as a published one', async () => {
    for (const variables of [vars, sets]) assert.match(await file('TOKENS', { document: {} }, { variables }) || '', /TOKENS is a published library \(of variables\)/);
    assert.match(asked.at(-1), /\/v1\/files\/TOKENS\/variables\/published$/);
  });
  await okLater('where Figma will not say whether variables are published, a file a project names as its scratch goes on and the run says so, in its words; where it says none are, nothing is said', async () => {
    told.length = 0; assert.equal(await file('SCRATCH', { document: {} }), null); assert.deepEqual(told, []);
    for (const variables of [{ status: 403, message: 'Limited by Figma plan' }, { status: 200 }]) assert.equal(await file('SCRATCH', { document: {} }, { variables }), null);
    assert.equal(told.length, 2); assert.match(told[0], /^SCRATCH .*whether it publishes variables is not known \(Figma answered 200: Limited by Figma plan\)/);
  });
  const silent = { status: 403, message: 'Limited by Figma plan' }, both = ['targetFileRefusal', 'screensFileRefusal'];
  await okLater('…any other file is then asked itself: one whose variables and collections are all unpublished goes on, nothing said', async () => {
    told.length = 0; for (const by of both) for (const of of [0, 3]) assert.equal(await file('COPY', { document: {} }, { by, variables: silent, ask: async (key) => { assert.equal(key, 'COPY'); return { of, published: 0 }; } }), null);
    assert.equal(await file('BRANCH', { document: {}, mainFileKey: 'COPY' }, { by: 'screensFileRefusal', variables: silent, ask: async (key) => { assert.equal(key, 'COPY'); return { of: 1, published: 0 }; } }), null); assert.deepEqual(told, []);
  });
  await okLater('…one that says it publishes any is refused, saying the way on', async () => { for (const by of both) assert.match(await file('COPY', { document: {} }, { by, variables: silent, ask: async () => ({ of: 3, published: 1 }) }) || '', /^COPY is a published library \(of variables, 1 of 3 by the file's own word\).*Name an unpublished Figma file/); });
  await okLater('…and one that does not answer, or answers with no count, is refused saying neither did, and the way on', async () => {
    heard.length = 0; for (const by of both) assert.match(await file('COPY', { document: {} }, { by, variables: silent }) || '', /^COPY may be a published library: .*REST API does not say \(Figma answered 200: Limited by Figma plan\), and the file did not \(no Desktop Bridge is connected to it\).*Open COPY in the Figma app with the Desktop Bridge plugin running/);
    assert.deepEqual(heard, ['COPY', 'COPY']); for (const odd of [null, {}, { published: '0' }]) assert.match(await file('COPY', { document: {} }, { variables: silent, ask: async () => odd }) || '', /the file did not \(it answered with no count\)/);
  });
  await okLater('a file is asked only where REST does not say, and one a project names as its scratch is not', async () => { heard.length = 0; await file('COPY', { document: {} }); await file('TOKENS', { document: {} }, { variables: vars }); await file('SCRATCH', { document: {} }, { variables: silent }); assert.deepEqual(heard, []); });
  await okLater('what the file is asked is a read that names nothing it leaves, and counts every status but UNPUBLISHED', async () => {
    assert.equal(D.sendRefusal('COPY', { does: 'reads', code: D.PUBLISHES }), null);
    const item = (s) => ({ getPublishStatusAsync: gives(s) });
    const of = (vs, cs) => new Function('figma', `return (async () => { ${D.PUBLISHES}\n})()`)({ variables: { getLocalVariablesAsync: async () => vs.map(item), getLocalVariableCollectionsAsync: async () => cs.map(item) } });
    assert.deepEqual(await of([], []), { of: 0, published: 0 }); assert.deepEqual(await of(['UNPUBLISHED'], ['UNPUBLISHED']), { of: 2, published: 0 });
    for (const s of ['CURRENT', 'CHANGED', 'SOMETHING_NEW', undefined]) { assert.equal((await of([s, 'UNPUBLISHED'], [])).published, 1); assert.equal((await of([], [s])).published, 1); }
  });
  await okLater('the screens repair is refused a branch of a library and an unregistered published library, by what Figma says', async () => {
    const by = 'screensFileRefusal', release = async () => ({ id: 'p1', at: '2026-01-02' });
    assert.match(await file('BRANCH', { document: {}, mainFileKey: 'LIB' }, { by }) || '', /BRANCH is a branch, and LIB is registered as a library/);
    assert.match(await file('KIT', { document: {} }, { by, release }) || '', /KIT is a published library/);
    assert.match(await file('BRANCH', { document: {}, mainFileKey: 'KIT' }, { by, release }) || '', /KIT is a published library/);
    assert.match(await file('TOKENS', { document: {} }, { by, variables: vars }) || '', /TOKENS is a published library \(of variables\)/);
    assert.match(await file('GONE', { document: {} }, { by, token: null }) || '', /GONE could not be read/);
    assert.match(await file('LIB', { document: {} }, { by }) || '', /LIB is registered as a library/);
  });
  await okLater('control: the screens repair goes on in a screens file, a branch of one, and a copy', async () => {
    for (const [key, body] of [['SCREENS', { document: {} }], ['BRANCH', { document: {}, mainFileKey: 'SCREENS' }], ['COPY', { document: {} }]]) assert.equal(await file(key, body, { by: 'screensFileRefusal' }), null, key);
  }); }

const R = fs.mkdtempSync(path.join(os.tmpdir(), 'draw-target-'));
try {
  const projects = path.join(R, 'projects'), open = path.join(R, 'public'), real = path.join(R, 'real'), standard = path.join(R, 'standard'), copy = path.join(R, 'copy');
  const made = (root, label, lib, scratch, screens, more = {}) => {
    const home = path.join(root, label, 'figma-design-system');
    fs.mkdirSync(path.join(home, 'round-trip'), { recursive: true }); // not-shared: every root passed is under R, the suite's temp folder
    fs.writeFileSync(path.join(home, 'round-trip', 'panel.json'), JSON.stringify({ components: ['chip'] })); // not-shared: every root passed is under R, the suite's temp folder
    const files = { library: [{ key: lib, roles: ['tokens', 'components'] }], ...(screens && { screens: [{ key: screens }] }), ...more.files };
    fs.writeFileSync(path.join(home, 'design-system-context.md'), `# ${label}\n\n\`\`\`json audit-settings\n${JSON.stringify({ libraries: { [lib]: { name: label, ...(scratch && { draw: { scratch } }) }, ...more.libraries } })}${more.unset ? ',' : ''}\n\`\`\`\n\n\`\`\`json snapshot-routing\n${JSON.stringify({ files })}${more.broken ? ',' : ''}\n\`\`\`\n`);
  };
  made(projects, 'good', 'GOODLIB', 'GOODSCRATCH');
  made(projects, 'bare', 'BARELIB', null);
  made(projects, 'inplace', 'INLIB', 'INLIB');
  made(projects, 'other', 'OTHERLIB', 'GOODSCREENS', 'GOODSCREENS');
  made(projects, 'branched', 'BRANCHEDLIB', 'ABRANCH');
  made(projects, 'onbranch', 'LIBBRANCH', 'GOODSCRATCH');
  made(projects, 'kitted', 'KITTEDLIB', 'PUBLISHEDKIT');
  made(open, 'kit', 'KITLIB', 'KITLIB');
  made(copy, 'kit', 'KITLIB', 'KITLIB');
  made(real, 'live', 'LIVELIB', null, 'LIVESCREENS', { files: { documentation: [{ key: 'LIVEDOCS' }] }, libraries: { AUDITONLY: { name: 'named in the settings alone' } } });
  // (two documents each with one block that does not parse, the routing's or the audit settings')
  made(real, 'broken', 'BROKENLIB', null, null, { broken: true, files: { documentation: [{ key: 'BROKENDOCS' }, { key: 'BROKENKIT' }] } });
  made(real, 'unset', 'UNSETLIB', null, null, { unset: true, libraries: { UNSETOTHER: {} } });
  made(copy, 'onbroken', 'ONBROKENLIB', 'BROKENDOCS');
  made(copy, 'onunset', 'ONUNSETLIB', 'UNSETOTHER');
  made(open, 'mixed3', 'BROKENKIT', 'BROKENKIT');
  // (a public root that lists a private project's library as one of its own, and a screens file)
  made(open, 'mixed', 'LIVELIB', 'LIVELIB', 'KITSCREENS');
  made(standard, 'plain', 'PLAINLIB', null);
  made(open, 'mixed2', 'PLAINLIB', 'PLAINLIB');
  made(copy, 'stray', 'STRAYLIB', 'LIVELIB');
  made(copy, 'onefile', 'ONEFILE', null, 'ONEFILE');
  fs.writeFileSync(path.join(open, '.round-trip-public'), '');
  fs.writeFileSync(path.join(R, 'roots'), `${open}\n${real}\n`);
  const stop = path.join(R, 'stop.mjs');
  fs.writeFileSync(stop, `import cp from 'node:child_process'; import net from 'node:net'; import fs from 'node:fs'; import { syncBuiltinESMExports } from 'node:module';
const stopAt = (what) => { fs.writeSync(2, 'STARTED ' + what + '\\n'); process.exit(99); };
for (const k of ['spawn', 'spawnSync', 'execFile', 'execFileSync', 'exec', 'execSync', 'fork']) { const real = cp[k]; cp[k] = (cmd, ...a) => (cmd === 'git' || /check-specs\\.cjs/.test(String(a[0])) ? real(cmd, ...a) : stopAt(cmd + ' ' + String(a[0]))); }
net.Socket.prototype.connect = () => stopAt('a connection'); // (the read of the file drawn into is answered: a file of its own, a branch where its key says so)
globalThis.fetch = (u) => { const m = /\\/files\\/(\\w+)\\?depth=1&branch_data=true$/.exec(String(u)); const list = /\\/files\\/(\\w+)\\/(versions|components|styles|variables)\\b/.exec(String(u)); if (list) return Promise.resolve(new Response(JSON.stringify(list[2] === 'variables' ? { meta: { variables: {}, variableCollections: {} } } : list[2] === 'versions' ? { versions: [] } : { meta: { components: /^PUBLISHED/.test(list[1]) ? [{ updated_at: '2026-01-02' }] : [], styles: [] } }))); if (!m) return stopAt('a fetch of ' + u); fs.writeSync(2, 'READ ' + m[1] + '\\n'); return Promise.resolve(new Response(JSON.stringify({ document: {}, ...(/BRANCH/.test(m[1]) && { mainFileKey: 'OTHERLIB' }) }))); };
syncBuiltinESMExports();
`);
  // (the cloud route: --projects … --draw takes the measuring slot only on the bridge's)
  const run = (args, root = projects, tool = EVAL, env = {}) => {
    const r = spawnSync(process.execPath, ['--import', stop, tool, ...args], { encoding: 'utf8', timeout: 60000, env: { ...process.env, TOOLKIT_PROJECTS_ROOT: root, TOOLKIT_ROUND_TRIP_ROOTS: path.join(R, 'roots'), TOOLKIT_DRAW_ROUTE: 'cloud', FIGMA_TOKEN: 'none', ...env } });
    return { status: r.status, said: r.stdout + r.stderr };
  };
  const refused = (r, re) => { assert.equal(r.status, 2, r.said); assert.match(r.said, re); assert.doesNotMatch(r.said, /STARTED|no such component/); };
  const report = path.join(R, 'contract.json');
  fs.writeFileSync(report, JSON.stringify({ contract: 1, component: 'Rule', props: {}, anatomy: { root: { kind: 'container', layout: {} } } }));
  const direct = (into, more = [], label = 'good', env = {}) => run([report, '--run', '--project', label, '--into', into, ...more], projects, TO_FIGMA, env);
  // (a component the library has not: a draw the gate lets by ends there, before its locks)
  const draw = (label, into, root) => run(['--project', label, '--draw', into, 'nosuch'], root);

  ok('eval --project --draw refuses the library, an unregistered file, and a project with no scratch, with nothing started', () => {
    refused(draw('good', 'GOODLIB'), /refused: good: GOODLIB is not its scratch file/);
    refused(draw('good', 'UNKNOWN'), /refused: good: UNKNOWN is not its scratch file/);
    refused(draw('bare', 'BARELIB'), /refused: bare: no draw\.scratch/);
    refused(draw('inplace', 'INLIB'), /refused: inplace: .*the project's own library/);
  });
  ok('control: eval --project --draw into the scratch file goes on, to the component it does not know', () => assert.match(draw('good', 'GOODSCRATCH').said, /no such component: nosuch/));
  // (its own first writes: the probe's page, the screens' saved version, the records copied, each before to-figma asks)
  ok('a published library no project registers is refused by every tool that would write in it, with nothing started', () => {
    const no = /PUBLISHEDKIT is a published library/;
    refused(run(['--project', 'kitted', '--draw', 'PUBLISHEDKIT']), no); refused(direct('PUBLISHEDKIT', [], 'kitted'), no); refused(direct('PUBLISHEDKIT', ['--patch', '1:2'], 'kitted'), no); refused(run(['--project', 'good', '--screens', '--draw', 'PUBLISHEDKIT']), no); refused(run(['--project', 'kitted', '--adopt-legacy', 'PUBLISHEDKIT']), no);
  });
  const reads = (r) => [...r.said.matchAll(/^READ (\w+)$/gm)].map((m) => m[1]).join();
  ok('every eval that writes in a file refuses a branch, read before anything is started, for the other projects too', () => {
    refused(run(['--project', 'branched', '--draw', 'ABRANCH']), /refused: branched: ABRANCH is a branch of OTHERLIB/);
    refused(run(['--project', 'good', '--screens', '--draw', 'ABRANCH']), /refused: good: ABRANCH is a branch of OTHERLIB/);
    refused(run(['--project', 'branched', '--adopt-legacy', 'ABRANCH']), /refused: branched: ABRANCH is a branch of OTHERLIB/);
    for (const mode of ['--draw', '--adopt-legacy']) refused(run(['--projects', 'good,branched', mode]), /refused: branched: ABRANCH is a branch of OTHERLIB/);
  });
  ok('control: each reads a file of its own once, then goes on', () => {
    for (const [args, key] of [[['--project', 'good', '--draw', 'GOODSCRATCH'], 'GOODSCRATCH'], [['--project', 'good', '--screens', '--draw', 'COPY'], 'COPY'], [['--project', 'good', '--adopt-legacy', 'GOODSCRATCH'], 'GOODSCRATCH'], [['--projects', 'good', '--draw'], 'GOODSCRATCH'], [['--projects', 'good', '--adopt-legacy'], 'GOODSCRATCH']]) {
      const r = run(args); assert.equal(reads(r), key, `${args.join(' ')}: ${r.said}`); assert.doesNotMatch(r.said, /refused: good: /);
    }
  });
  ok('a run that draws nothing asks Figma nothing', () => assert.equal(reads(draw('good', 'GOODSCRATCH')), ''));
  ok('control: a public root\'s library is drawn in place from a copy of it under another root', () => assert.match(draw('kit', 'KITLIB', copy).said, /no such component: nosuch/));
  ok('a copy under another root is held to the files the real projects register', () => refused(draw('stray', 'LIVELIB', copy), /LIVELIB is a file a project registers/));
  ok('eval --project --adopt-legacy refuses a file that is not the scratch file, with nothing started', () => {
    refused(run(['--project', 'good', '--adopt-legacy', 'GOODLIB']), /refused: good: GOODLIB is not its scratch file/);
    refused(run(['--project', 'bare', '--adopt-legacy', 'UNKNOWN']), /refused: bare: no draw\.scratch/);
  });
  ok('control: eval --adopt-legacy into the scratch file goes on to its service', () => assert.match(run(['--project', 'good', '--adopt-legacy', 'GOODSCRATCH']).said, /STARTED/));
  for (const mode of ['--draw', '--adopt-legacy']) {
    ok(`eval --projects … ${mode} refuses a scratch file that is the library or a registered file, with nothing started for the others either`, () => {
      const r = run(['--projects', 'good,inplace,other', mode]);
      refused(r, /inplace: .*the project's own library/); refused(r, /other: .*GOODSCREENS is a file a project registers/);
    });
  }
  ok('control: eval --projects … --draw goes on to its draws where each scratch file is one', () => assert.match(run(['--projects', 'good', '--draw']).said, /STARTED/));

  // the list itself, the default root a made-up one: in the temp folder the real one is not this test's to read
  const was = { TOOLKIT_PROJECTS_ROOT: process.env.TOOLKIT_PROJECTS_ROOT, TOOLKIT_ROUND_TRIP_ROOTS: process.env.TOOLKIT_ROUND_TRIP_ROOTS };
  const at = (root, fn) => {
    Object.assign(process.env, { TOOLKIT_PROJECTS_ROOT: root, TOOLKIT_ROUND_TRIP_ROOTS: path.join(R, 'roots') });
    try { return fn(D.registeredFiles({ ...P, defaultRoot: () => standard })); } finally { for (const [k, v] of Object.entries(was)) if (v === undefined) delete process.env[k]; else process.env[k] = v; }
  };
  ok('registered: a project\'s library, screens and documentation files, and a library only its audit settings name', () => at(copy, ({ registered }) => { for (const k of ['LIVELIB', 'LIVESCREENS', 'LIVEDOCS', 'AUDITONLY']) assert.ok(registered.has(k), k); }));
  ok('registered: the files of the root in use, of the registered ones and of the default one, from a root in the temp folder', () => at(copy, ({ registered }) => { for (const k of ['STRAYLIB', 'LIVELIB', 'KITLIB', 'PLAINLIB']) assert.ok(registered.has(k), k); }));
  ok('the scratch files: each one some project\'s settings name, under every root', () => at(copy, ({ scratches }) => { assert.ok(['BROKENDOCS', 'LIVELIB', 'KITLIB'].every((k) => scratches.has(k)), [...scratches].join()); assert.ok(!scratches.has('LIVESCREENS')); }));
  ok('the public roots\' libraries: never another kind of file there, nor a key a registered private root or the default one lists', () => at(open, ({ toolkitLibraries }) => {
    assert.ok(toolkitLibraries.has('KITLIB')); for (const k of ['KITSCREENS', 'LIVELIB', 'PLAINLIB', 'BROKENKIT', 'STRAYLIB']) assert.ok(!toolkitLibraries.has(k), k);
  }));
  ok('control: a public root\'s library passes in the root itself', () => at(open, (facts) => assert.equal(drawTargetRefusal({ into: 'KITLIB', scratch: 'KITLIB', libKey: 'KITLIB', ...facts }), null)));
  ok('a library a public root shares with a private project is not drawn in place', () => at(open, (facts) => assert.match(drawTargetRefusal({ into: 'LIVELIB', scratch: 'LIVELIB', libKey: 'LIVELIB', ...facts }) || '', /the project's own library/)));
  ok('a project whose document does not parse is named where its text holds the scratch key, and blocks no other', () => {
    refused(draw('onbroken', 'BROKENDOCS', copy), /BROKENDOCS is in .*\/broken\/.*design-system-context\.md, which cannot be read/);
    refused(draw('onunset', 'UNSETOTHER', copy), /UNSETOTHER is in .*\/unset\/.*design-system-context\.md, which cannot be read/);
    assert.match(draw('kit', 'KITLIB', copy).said, /no such component: nosuch/);
  });

  ok('to-figma --run refuses a component anywhere but the scratch file, with nothing started', () => {
    refused(direct('GOODLIB'), /refused: good: GOODLIB is not its scratch file/);
    refused(direct('UNKNOWN'), /refused: good: UNKNOWN is not its scratch file/);
    refused(direct('INLIB', [], 'inplace'), /refused: inplace: .*the project's own library/);
  });
  ok('the screens repair\'s gate refuses an address, a library or a docs file, and one a broken document names, each saying which', () => {
    const list = { notScreens: new Set(['LIB']), unread: [{ doc: 'broken.md', text: 'key: ODDLIB' }] }, no = (key) => D.screensWriteRefusal(key, list) || '';
    for (const key of ['LIB ', 'https://www.figma.com/design/LIB/Kit', 'SCREENS/branch/B']) assert.match(no(key), /write the file's key alone/, key);
    assert.match(no('LIB'), /^LIB is registered as a library or a docs file, not as a screens file/); assert.match(no('ODDLIB'), /^ODDLIB is in broken\.md, which cannot be read/); assert.equal(no('SCREENS'), '');
  });
  // (a read past the gate: the project's stored tokens, which these made-up projects have none of yet)
  const PAST = /ENOENT.*\/snapshot\/tokens\.json/, other = path.join(R, 'other.json'), update = (more) => ({ TOOLKIT_LIBRARY_UPDATE: D.confirmedUpdate({ into: 'GOODLIB', target: '1:2', contract: report, base: report, ...more }) }), confirmed = update();
  fs.writeFileSync(other, '{"contract":1,"component":"Other"}');
  ok('control: to-figma --run into the scratch file goes on past the gate, to the project\'s tokens', () => assert.match(direct('GOODSCRATCH').said, PAST));
  ok('to-figma --patch refuses the library without the editor\'s confirmation or without its base, and any other file, with nothing started', () => {
    refused(direct('GOODLIB', ['--patch', '1:2', '--base', report]), /refused: good: GOODLIB is its library.*contract editor/);
    refused(direct('GOODLIB', ['--patch', '1:2'], 'good', confirmed), /refused: good: GOODLIB is its library.*contract editor/);
    refused(direct('OTHERLIB', ['--patch', '1:2', '--base', report], 'good', confirmed), /refused: good: OTHERLIB is not its scratch file/);
    refused(direct('INLIB', ['--patch', '1:2', '--base', report], 'inplace'), /refused: inplace: INLIB is its library.*contract editor/);
    refused(direct('ABRANCH', ['--patch', '1:2'], 'branched'), /ABRANCH is a branch of OTHERLIB/);
  });
  ok('the library is updated only by the one update confirmed: a fixed word, or the word of another library, component, contract or base, opens nothing', () => {
    const asked = { base: report, target: '1:2', contract: report }, env = (e, more) => { const was = process.env.TOOLKIT_PROJECTS_ROOT; process.env.TOOLKIT_PROJECTS_ROOT = projects; try { return D.patchRefusal('good', 'GOODLIB', { ...asked, ...more, env: e }); } finally { if (was === undefined) delete process.env.TOOLKIT_PROJECTS_ROOT; else process.env.TOOLKIT_PROJECTS_ROOT = was; } };
    assert.equal(env(confirmed), null);
    for (const e of [{ TOOLKIT_LIBRARY_UPDATE: 'contract-editor' }, { TOOLKIT_LIBRARY_UPDATE: '1' }, update({ into: 'INLIB' }), update({ target: '1:3' }), update({ contract: other }), update({ base: other })]) assert.match(env(e) || '', /not the update the person confirmed/);
    for (const more of [{ base: null }, { target: null }, { contract: null }]) assert.match(env(confirmed, more) || '', /updated only from the contract editor/);
    assert.match(env(confirmed, { base: path.join(R, 'none.json') }) || '', /cannot be read/);
  });
  ok('control: to-figma --patch goes on past the gate into the scratch file, and into the library as the editor asks it, read back after it too', () => {
    for (const r of [direct('GOODSCRATCH', ['--patch', '1:2']), direct('GOODLIB', ['--patch', '1:2', '--base', report], 'good', { ...confirmed, TOOLKIT_CLEARS_KEPT: D.clearsKept('GOODLIB', 'contract-editor') }), run([report, '--verify', '--patch', '1:2', '--project', 'good', '--into', 'GOODLIB'], projects, TO_FIGMA, { TOOLKIT_CLEARS_KEPT: D.clearsKept('GOODLIB', 'contract-editor') })]) assert.match(r.said, PAST);
  });
  ok('to-figma --verify and --lookup, which leave their parts in a file through the cloud, are held to the same gates, with nothing started', () => {
    for (const mode of [['--verify'], ['--lookup', path.join(R, 'looked.json')]]) {
      const at = (into, label = 'good', more = [], env = {}) => run([report, ...mode, '--project', label, '--into', into, ...more], projects, TO_FIGMA, env);
      refused(at('UNKNOWN'), /refused: good: UNKNOWN is not its scratch file/); refused(at('GOODLIB'), /refused: good: GOODLIB is not its scratch file/);
      refused(at('ABRANCH', 'branched'), /ABRANCH is a branch of OTHERLIB/); refused(at('PUBLISHEDKIT', 'kitted'), /PUBLISHEDKIT is a published library/);
      assert.match(at('GOODSCRATCH').said, PAST);
    }
    refused(run([report, '--verify', '--patch', '1:2', '--project', 'good', '--into', 'GOODLIB'], projects, TO_FIGMA), /refused: good: GOODLIB is its library.*contract editor/);
  });
  ok('the word that a file\'s kept parts are cleared holds for that file and the runs of the process that said it: a fixed word, another file\'s or another process\'s opens nothing', () => {
    const read = (word) => run([report, '--verify', '--patch', '1:2', '--project', 'good', '--into', 'GOODLIB'], projects, TO_FIGMA, { TOOLKIT_CLEARS_KEPT: word }), mine = D.clearsKept('GOODLIB', 'contract-editor');
    assert.match(read(mine).said, PAST);
    for (const word of ['contract-editor', '1', D.clearsKept('INLIB', 'contract-editor'), D.clearsKept('GOODLIB', 'eval'), mine.replace(String(process.pid), String(process.ppid))]) refused(read(word), /refused: good: GOODLIB is its library, read back only by the contract editor/);
  });
  ok('an update of the library, and its reading back, ask what the file is as any other write does: a branch registered as one is refused', () => {
    const onBranch = { TOOLKIT_LIBRARY_UPDATE: D.confirmedUpdate({ into: 'LIBBRANCH', target: '1:2', contract: report, base: report }) };
    const update = (more, env) => run([report, ...more, '--patch', '1:2', '--project', 'onbranch', '--into', 'LIBBRANCH'], projects, TO_FIGMA, { TOOLKIT_CLEARS_KEPT: D.clearsKept('LIBBRANCH', 'contract-editor'), ...env });
    refused(update(['--base', report], onBranch), /LIBBRANCH is a branch of OTHERLIB/); refused(update(['--verify']), /LIBBRANCH is a branch of OTHERLIB/);
  });
  ok('to-figma --run refuses a branch, for a component and for a screen, with nothing started', () => {
    refused(direct('ABRANCH', [], 'branched'), /refused: branched: ABRANCH is a branch of OTHERLIB/);
    refused(direct('ABRANCH', ['--screen', '1:2']), /refused: good: ABRANCH is a branch of OTHERLIB/);
  });
  ok('control: a scratch file and a screens copy are read, then drawn into', () => { for (const r of [direct('GOODSCRATCH'), direct('COPY', ['--screen', '1:2'])]) assert.match(r.said, /READ (GOODSCRATCH|COPY)\n(?!refused)/); });
  ok('the screens leg refuses another project\'s registered file, by eval --screens and to-figma --screen, with nothing started', () => {
    refused(run(['--project', 'good', '--screens', '--draw', 'OTHERLIB']), /OTHERLIB is a file a project registers/);
    refused(direct('OTHERLIB', ['--screen', '1:2']), /OTHERLIB is a file a project registers/);
  });
  // --library is two things by what is drawn: a screen's is the file key of the library it takes everything from, a
  // component's the official contract its read-back is held to
  { const snap = path.join(projects, 'good', 'figma-design-system', 'snapshot'), screen = path.join(R, 'screen.json');
    fs.mkdirSync(path.join(snap, 'components'), { recursive: true });
    fs.writeFileSync(path.join(snap, 'tokens.json'), JSON.stringify({ collections: {}, textStyles: [], effects: [] })); fs.writeFileSync(path.join(snap, 'index.json'), JSON.stringify({ components: {} }));
    fs.writeFileSync(screen, JSON.stringify({ contract: 1, component: 'Home', props: {}, anatomy: { root: { kind: 'container', layout: {}, children: ['chip'] }, chip: { kind: 'instance', component: 'Chip', props: {} } } }));
    ok('to-figma refuses a component\'s --library that is a file key, with nothing started; a contract\'s path passes', () => {
      refused(direct('GOODSCRATCH', ['--library', 'SOURCELIB']), /refused: --library SOURCELIB is no contract file.*--screen/);
      const r = direct('GOODSCRATCH', ['--library', report]); assert.doesNotMatch(r.said, /refused/); assert.match(r.said, /READ GOODSCRATCH/);
    });
    const onto = (more) => run([screen, '--run', '--project', 'good', '--into', 'SCREENCOPY', '--screen', '1:2', ...more], projects, TO_FIGMA);
    ok('to-figma --screen --library refuses the source library as the file drawn into, with nothing started', () => refused(direct('SOURCELIB', ['--screen', '1:2', '--library', 'SOURCELIB']), /refused: --library names the file the screen would be drawn into/));
    ok('to-figma --screen --library takes the screen from the library named', () => assert.match(onto(['--library', 'SOURCELIB']).said, /STARTED a fetch of \S*\/files\/SOURCELIB\?/));
    ok('control: with no --library a screen is taken from the project\'s own', () => assert.match(onto([]).said, /STARTED a fetch of \S*\/files\/GOODLIB\?/));
    ok('control: a component\'s --library is its official contract, refused where it cannot be read, with nothing started', () => refused(run([report, '--verify', '--project', 'good', '--into', 'GOODSCRATCH', '--library', path.join(R, 'none.json')], projects, TO_FIGMA), /refused: --library \S*none\.json cannot be read/)); }
  // the tools that place temporary nodes, where a file is only looked at or probed
  { const LOOKS = fileURLToPath(new URL('../component-contract/looks.mjs', import.meta.url)), BRIDGE = fileURLToPath(new URL('../figma-audit/probe.mjs', import.meta.url)), FACTS = fileURLToPath(new URL('../component-contract/probes/probe.mjs', import.meta.url));
    const looks = (label, root) => run(['--project', label, '--out', path.join(R, 'looks'), 'nosuch'], root, LOOKS);
    const bridge = (label, file, root) => run(['--project', label, ...(file ? ['--file', file] : [])], root, BRIDGE), probes = (file) => run(['--file', file], projects, FACTS);
    ok('looks.mjs and both probes refuse a registered file and a branch, with nothing started', () => {
      refused(looks('inplace'), /refused: inplace: .*the project's own library/); refused(looks('branched'), /ABRANCH is a branch of OTHERLIB/);
      refused(bridge('good', 'GOODLIB'), /refused: GOODLIB is a file a project registers/); refused(bridge('inplace'), /refused: INLIB is a file a project registers/); refused(bridge('good', 'ABRANCH'), /ABRANCH is a branch of OTHERLIB/);
      refused(looks('kitted'), /PUBLISHEDKIT is a published library/); refused(bridge('good', 'PUBLISHEDKIT'), /PUBLISHEDKIT is a published library/); refused(probes('PUBLISHEDKIT'), /PUBLISHEDKIT is a published library/);
      refused(probes('GOODLIB'), /refused: GOODLIB is a file a project registers/); refused(probes('https://www.figma.com/design/GOODLIB/x'), /write the file's key alone/); refused(probes('ABRANCH'), /ABRANCH is a branch of OTHERLIB/);
    });
    ok('the facts\' probes run only in the file named by its key: without --file, or with no key after it, nothing is started', () => {
      for (const args of [[], ['--file'], ['--file', '--record']]) refused(run(args, projects, FACTS), /--file <fileKey>/);
    });
    ok('control: they go on in a scratch file, a toolkit copy drawn in place, and an unpublished file no project registers', () => {
      for (const [r, key] of [[looks('good'), 'GOODSCRATCH'], [looks('kit', open), 'KITLIB'], [bridge('good'), 'GOODSCRATCH'], [bridge('kit', null, open), 'KITLIB'], [bridge('good', 'PROBEFILE'), 'PROBEFILE'], [probes('PROBEFILE'), 'PROBEFILE']]) { assert.match(r.said, new RegExp(`READ ${key}\\n`)); assert.doesNotMatch(r.said, /refused/); }
    }); }
  // the screens repair writes where the person's go names: a file of screens, never a library or a docs file
  { const REPAIR = fileURLToPath(new URL('../../skills/figma-screens-repair/scripts/session.mjs', import.meta.url));
    const at = (name, x) => { const f = path.join(R, name); fs.writeFileSync(f, JSON.stringify(x)); return f; };
    const findings = at('findings.json', { audited: [{ id: '1:1', candidates: [] }], screenIds: ['1:1'] }), tokens = at('repair-tokens.json', { collections: { C: { modes: ['M'], values: { M: { 'Space/2': 8 } }, keys: { 'Space/2': 'k1' } } } });
    const dry = (file) => at(`dry-${file}.json`, [{ ...(file && { file }), rows: [{ id: '1:1', hash: 'h' }, { id: '1:1', rule: 'screen-unbound', bound: [] }] }]);
    const repair = (args, root) => run(['--findings', findings, ...args], root, REPAIR);
    const writes = (file) => [['--file', file, '--go'], ['--file', file, '--write', '--approved', dry(file)], ['--screen', '1:1', '--write', '--approved', dry(file)], ['--relink', tokens, '--file', file, '--write', '--approved', dry(file)]];
    ok('the screens repair\'s write is refused in a library, a docs file and one a broken document names, on every way it writes, with nothing started', () => {
      for (const [file, no] of [['GOODLIB', /GOODLIB is registered as a library or a docs file/], ['LIVEDOCS', /LIVEDOCS is registered as a library or a docs file/], ['BROKENDOCS', /BROKENDOCS is in \S+, which cannot be read/]]) for (const args of writes(file)) refused(repair(args), no);
    });
    ok('…and in a branch of a library and a published library no project registers, by what Figma says, on every way it writes, with nothing started', () => {
      for (const [file, no] of [['LIBBRANCHED', /LIBBRANCHED is a branch, and OTHERLIB is registered as a library/], ['PUBLISHEDKIT', /PUBLISHEDKIT is a published library/]]) for (const args of writes(file)) { const r = repair(args); refused(r, no); assert.match(r.said, new RegExp(`READ ${file}\\n`)); }
    });
    ok('…and one whose approval names no file is refused, since nothing says where it would land', () => refused(repair(['--screen', '1:1', '--write', '--approved', dry('')]), /does not say which file/));
    ok('control: it goes on in a screens file, one that is also its project\'s library, and a copy; a dry run goes on in a library', () => {
      for (const [file, root] of [['GOODSCREENS'], ['ONEFILE', copy], ['ACOPY']]) { const [go, write, printed] = writes(file).map((args) => repair(args, root)); for (const r of [go, write]) assert.match(r.said, /STARTED/); assert.equal(printed.status, 0, printed.said); }
      assert.match(repair(['--file', 'GOODLIB']).said, /STARTED/); assert.equal(repair([]).status, 0);
    }); }
  ok('control: the screens leg draws into a copy, and in place into the project\'s own screens file', () => at(projects, (facts) => {
    const where = { files: { screens: [{ key: 'GOODSCREENS' }] } };
    assert.equal(screenTargetRefusal(where, 'other', 'COPY', { facts }), null);
    assert.equal(screenTargetRefusal(where, 'other', 'GOODSCREENS', { inPlace: true, facts }), null);
  }));
} finally { fs.rmSync(R, { recursive: true, force: true }); }
console.log(`${n} passed${failed.length ? `, ${failed.length} failed` : ''}`);
process.exit(failed.length ? 1 : 0);
