// figma-doors.mjs, both ways: a way into a Figma file that asks what the file is and is seen to refuse, and one that does not.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { doors, expectsRefusal, leavesDocument } from './figma-doors.mjs';

const at = fs.mkdtempSync(path.join(os.tmpdir(), 'figma-doors-'));
process.on('exit', () => fs.rmSync(at, { recursive: true, force: true }));
let n = 0;
const ASKS = "import { keyRefusal } from './draw-target.mjs';\nconst no = keyRefusal(key); if (no) throw new Error(no);\n";
const BASE = {
  'tools/shared/draw-target.mjs': 'export const keyRefusal = (k) => (k ? "" : "refused");\nexport const other = 1;\n',
  'tools/shared/cloud-draw.mjs': 'export function cloudExec(key) { return TOOL; }\nconst TOOL = "use_figma";\n',
  'tools/figma-audit/services.mjs': "const standIn = (key, code, ms, { does }) => call('/exec', { key, code, does });\nexport { standIn as figmaExec, standIn as figmaBatches };\n",
  'tools/figma-audit/server.mjs': "if (url === '/exec') exec(code);\n",
};
/* Every door of a tree of these files over the base, file → bad; a file given null is left out. */
function read(files = {}) {
  const root = path.join(at, String(n++));
  for (const [f, t] of Object.entries({ ...BASE, ...files })) if (t !== null) { fs.mkdirSync(path.dirname(path.join(root, f)), { recursive: true }); fs.writeFileSync(path.join(root, f), t); }
  execFileSync('git', ['init', '-q', root]); execFileSync('git', ['-C', root, 'add', '.']);
  return Object.fromEntries(doors(root).map((i) => [i.file, i.bad]));
}
const plain = { 'tools/shared/cloud-draw.mjs': 1, 'tools/figma-audit/server.mjs': 1, 'tools/figma-audit/services.mjs': 1 };
const refuses = (f) => `assert.match(run('${f}', PRODUCTION), /refused/);\n`;

assert.deepEqual(read(), plain, 'three ways in that ask nothing are three open doors');
// a tree from before the doors moved (main's, counted by this counter): each door found where it stands, by its file name
{ const old = { 'tools/shared/draw-target.mjs': null, 'tools/shared/cloud-draw.mjs': null, 'tools/component-contract/draw-target.mjs': BASE['tools/shared/draw-target.mjs'], 'tools/component-contract/cloud-draw.mjs': BASE['tools/shared/cloud-draw.mjs'] };
  assert.deepEqual(read(old), { 'tools/component-contract/cloud-draw.mjs': 1, 'tools/figma-audit/server.mjs': 1, 'tools/figma-audit/services.mjs': 1 }, 'a tree holding the doors at their old paths is counted the same');
  assert.throws(() => read({ ...old, 'tools/x/draw-target.mjs': BASE['tools/shared/draw-target.mjs'] }), /exports no refusal/, '…and one holding two files of that name, neither at its path, finds none'); }
const D = 'tools/x/draw.mjs', SENDS = "await figmaExec(key, code, 1, { does: 'reads' });\n", SILENT = "await figmaExec(key, code); // does: 'reads'\n";
assert.equal(read({ [D]: SENDS })[D], 1, 'a new script sending code is one more');
assert.equal(read({ [D]: ASKS + SENDS, 'tools/x/test-draw.mjs': refuses('draw.mjs') })[D], 0, 'one that asks, its refusal tested, is shut');
assert.equal(read({ [D]: ASKS + SENDS })[D], 1, 'one that asks with no test seeing it refuse is open');
assert.equal(read({ [D]: SENDS, 'tools/x/test-draw.mjs': refuses('draw.mjs') })[D], 1, 'one a test says refuses, whose code asks nothing, is open');
assert.equal(read({ [D]: `// keyRefusal(key)\nconst s = 'keyRefusal(';\n${SENDS}`, 'tools/x/test-draw.mjs': refuses('draw.mjs') })[D], 1, 'a refusal named in a comment or a string asks nothing');
assert.equal(read({ [D]: "// figmaExec(key)\nconst s = 'see figmaExec(key)';\n" })[D], undefined, 'a file only naming a carrier is no door');
assert.equal(read({ 'plugins/p/manifest.json': '{"main":"code.js"}', 'plugins/p/code.js': 'figma.root.name = "x";\n' })['plugins/p/code.js'], 1, "a plugin's main file is a door");
assert.equal(read({ 'plugins/p/manifest.json': '{"main":"code.js"}', 'plugins/p/code.js': 'figma.notify("x");\n', 'plugins/p/other.js': 'x();\n' })['plugins/p/other.js'], undefined, '…and its other files are none');

// Figma's REST API writes too: a comment posted there is a door, one that only reads there is none
const REST = (init) => `const send = (p, init) => fetch(\`https://api.figma.com/v1/${'${p}'}\`, init);\nawait send('files/K/comments'${init});\n`;
assert.equal(read({ [D]: REST(", { method: 'POST', body }") })[D], 1, 'a script posting to the REST API is an open door');
assert.equal(read({ [D]: REST(', { method: verb }') })[D], 1, '…and one whose method is worked out as it runs');
assert.equal(read({ [D]: REST('') })[D], undefined, 'one that only reads there is none');
assert.equal(read({ [D]: REST(", { method: 'GET' }") })[D], undefined, '…nor one that says so');
assert.equal(read({ [D]: "// https://api.figma.com/v1/\nawait fetch(own, { method: 'POST' });\n" })[D], undefined, 'a post elsewhere, the API named in a comment, is none');
const LOCAL = "http.request({ host: '127.0.0.1', path: '/_restart', method: 'POST', headers: { Origin: `http://x.localhost:${P}` } });\n";
assert.equal(read({ [D]: REST('') + LOCAL })[D], undefined, "a post to this machine's own service, beside a read of the API, is none");
assert.equal(read({ [D]: LOCAL + REST(", { method: 'POST' }") })[D], 1, '…and a post to the API beside it is still a door');
assert.equal(read({ [D]: REST('') + "http.request({ host: H, method: 'POST' });\n" })[D], 1, '…as is one whose host is worked out as it runs');
assert.equal(read({ [D]: ASKS + REST(", { method: 'DELETE' }"), 'tools/x/test-draw.mjs': refuses('draw.mjs') })[D], 0, 'one that asks, its refusal tested, is shut');

// one refusal where the code passes closes its callers, and no other door
const shut = { 'tools/figma-audit/server.mjs': ASKS + BASE['tools/figma-audit/server.mjs'], 'tools/figma-audit/test-server.mjs': refuses('server.mjs') };
assert.deepEqual(read({ ...shut, [D]: SENDS }), { 'tools/shared/cloud-draw.mjs': 1, 'tools/figma-audit/server.mjs': 0, 'tools/figma-audit/services.mjs': 0, [D]: 0 }, 'the bridge refusing closes the scripts that send through it');
assert.equal(read({ ...shut, [D]: SILENT })[D], 1, 'one that never says whether it reads or writes stays open: the bridge is given nothing to refuse it by');
assert.equal(read({ ...shut, [D]: `${SENDS}await cloudExec(key);\n` })[D], 1, 'one that also sends through an open way stays open');
assert.equal(read({ ...shut, [D]: SENDS + REST(", { method: 'POST' }") })[D], 1, 'one that also posts to the REST API stays open: the bridge never sees that');
assert.equal(read({ ...shut, 'plugins/p/manifest.json': '{"main":"code.js"}', 'plugins/p/code.js': "figma.createPage();\n" })['plugins/p/code.js'], 1, 'a plugin writes by itself: nothing closes it but its own refusal');

// a plugin: a write waits for a press, or its door is open
const WRITE = "figma.root.setRelaunchData({ open: '' });", ANSWERS = `figma.showUI(__html__);\nfigma.ui.onmessage = async (msg) => { if (msg.type === 'size') { figma.ui.resize(1, 2); return; } await take(msg); };\nasync function take(m) { if (m.type === 'add') keep(); }\nfunction keep() { ${WRITE} }\n`;
const POST = "const post = (msg) => parent.postMessage({ pluginMessage: msg }, '*');\n", LOADS = `${POST}post({ type: 'size' });\n`;
const plugin = (main, ui = '') => read({ 'plugins/p/manifest.json': '{"main":"code.js","ui":"ui.html"}', 'plugins/p/code.js': main, 'plugins/p/ui.html': `<button id="add">Add</button><script>\n${ui}</script>` })['plugins/p/code.js'];
const CLICK = "document.getElementById('add').addEventListener('click', () => post({ type: 'add' }));\n";
for (const [bad, what, main, ui] of [
  [1, 'a write as it opens', `figma.showUI(__html__);\n${WRITE}\n`],
  [1, 'a write behind a message its window sends as it loads', ANSWERS, `${LOADS}post({ type: 'add' });\n`],
  [0, 'a write behind a click', ANSWERS, LOADS + CLICK],
  [1, 'one behind a click and a message sent as it loads', ANSWERS, `${LOADS}${CLICK}post({ type: 'add' });\n`],
  [1, 'a write on a selection', `${ANSWERS}figma.on('selectionchange', () => keep());\n`, LOADS + CLICK],
  [1, 'one called in a timer as it opens', `${ANSWERS}setTimeout(keep, 5);\n`, LOADS + CLICK],
  [1, 'one behind a message the window sends when it is told something', ANSWERS, `${LOADS}onmessage = () => post({ type: 'add' });\n`],
  [1, 'one behind a click the window makes itself', ANSWERS, `${LOADS}${CLICK}document.getElementById('add').click();\n`],
  [1, 'one behind a message nothing in the window sends', ANSWERS, LOADS],
  [1, 'one behind a key pressed on no control', ANSWERS, `${LOADS}window.addEventListener('keydown', () => post({ type: 'add' }));\n`],
  [1, 'a kind of message worked out as it runs', ANSWERS, `${LOADS}${CLICK}post({ type: 'a' + location.hash });\n`],
  [1, 'an answer that writes whatever it is told', `figma.ui.onmessage = () => { ${WRITE} };\n`, POST + CLICK],
  [1, 'a method called by a name worked out as it runs', 'figma.root[figma.root.name]();\n'],
  [1, 'a write taken from what has it', "const { setRelaunchData } = figma.root;\n"],
  [1, 'one through a name given twice', `let f = () => {};\nf = () => { ${WRITE} };\nf();\n`],
  [0, 'a write only a menu command or a Tools button asks for', `if (figma.command === 'add') { ${WRITE} } else figma.showUI(__html__);\n`],
  [1, 'one made where no command is given', `if (figma.command !== 'add') { ${WRITE} }\n`],
  [0, 'the same message sorted by a switch', `figma.ui.onmessage = (m) => { switch (m.type) { case 'size': figma.ui.resize(1, 2); break; case 'add': ${WRITE} } };\n`, LOADS + CLICK],
  [1, '…and one whose case falls through to it', `figma.ui.onmessage = (m) => { switch (m.type) { case 'size': figma.ui.resize(1, 2); case 'add': ${WRITE} } };\n`, LOADS + CLICK],
  [1, 'a method of figma the typings do not list: unknown is a possible write', "figma.newlyShipped();\n"],
  [1, '…and one of a part of it', "figma.variables.newlyShipped();\n"],
  [1, 'a method of figma taken by a name worked out as it runs, called later', "const f = figma['create' + 'Frame']; f();\n"],
  [1, 'a method by a worked-out name, called through .call', "const n = figma.currentPage.children[0], k = n.name; n[k].call(n);\n"],
  [1, 'a property set by taking a list apart', "const n = figma.currentPage.children[0]; [n.name] = ['x'];\n"],
  [1, '…by taking an object apart', "const n = figma.currentPage.children[0]; ({ a: n.name } = { a: 'x' });\n"],
  [1, '…by a loop', "const n = figma.currentPage.children[0]; for (n.name of ['x']);\n"],
  [1, '…through Reflect.set', "Reflect.set(figma.currentPage.children[0], 'name', 'x');\n"],
  [1, '…through Object.defineProperty', "Object.defineProperty(figma.currentPage.children[0], 'name', { value: 'x' });\n"],
  [0, 'a read of a list or a text figma gives', "const a = figma.root.children.map((p) => p.name), t = figma.editorType.includes('fig'), o = {}; Object.defineProperty(o, 'x', { value: a }); [o.name] = [t];\n"],
  [0, 'what is the window\'s or the machine\'s own', "const kept = {}; kept.name = 'a'; figma.ui.onmessage = null || (() => figma.clientStorage.setAsync('k', kept));\n".replace('null || ', '')],
  // (a call or a property set passes only where it is shown to be no write)
  [1, 'a node out of a list made from the selection', "const a = Array.from(figma.currentPage.selection); a[0].remove();\n"],
  [1, 'a node put in a list beside a number', "const a = []; a.push(figma.root.children[0], 1); a[0].remove();\n"],
  [1, 'a script run through the global object', "globalThis.eval('1');\n"],
  [1, 'a method no typing lists, through another name for figma', "const f = figma; f.newThing();\n"],
  [1, '…taken out of figma by its name', "const { newThing } = figma; newThing();\n"],
  [1, '…asked for where it is there', "figma.root.children[0]?.newThing?.();\n"],
  [1, '…on what a loop is handed', "figma.root.children.forEach((n) => { n.newThing(); });\n"],
  [1, '…handed on as the function to call', "figma.root.children.map(figma.root[figma.root.name]);\n"],
  [1, 'a property set on what a loop is handed', "figma.root.children.forEach((n) => { n.name = 'x'; });\n"],
  [1, 'a property set on a node spread into a list', "const a = [...figma.root.children]; a[0].name = 'x';\n"],
  [1, '…on one held two deep in the script\'s own object', "const o = { a: {} }; o.a.b = figma.root; o.a.b.name = 'x';\n"],
  [1, '…on one a function of the script hands back', "const mk = () => figma.root; mk().name = 'x';\n"],
  [1, '…on one put where a name first held an object', "let a = {}; [a] = figma.root.children; a.name = 'x';\n"],
  [1, 'the connector\'s node.set, in no typing', "figma.root.children[0].set({ name: 'x' });\n"],
  [1, '…on one out of a list', "const q = figma.root.children.map((n) => n); q[0].set({ name: 'x' });\n"],
  [0, 'a table\'s own set', "const m = new Map(); figma.root.children.forEach((n) => { m.set(n.id, n.name); });\n"],
  [1, 'Object.assign onto a node', "Object.assign(figma.root.children[0], { name: 'x' });\n"],
  [1, '…through another name for it', "const { assign } = Object; assign(figma.root, { name: 'x' });\n"],
  [1, 'Reflect.apply of what may be a method of a node', "Reflect.apply(figma.root[figma.root.name], figma.root, []);\n"],
  [1, 'a script brought in as it runs', "import('x');\n"],
  [0, 'lists, tables and functions of the script\'s own', "const T = { go() { return 1; } }, fill = (o) => { o.a = 1; }, c = {}, m = new Map(), a = [1, 2].map((x) => ({ x }));\nT.go(); fill({}); a[0].y = 1; for (const n of figma.root.children) { c[n.type] = (c[n.type] || 0) + 1; m.set(n.id, (m.get(n.id) || 0) + 1); }\n(function walk(n) { for (const k of n.children || []) walk(k); })(figma.root);\nconst s = [...m].sort((x, y) => x[1] - y[1]), w = new Promise((ok) => setTimeout(ok, 5));\n"],
]) assert.equal(plugin(main, ui), bad, what);

/* What the judge does not know is refused, never passed: each of these puts a node (R) out of its sight by another way. */
const { api, unasked } = await import('./figma-writes.mjs'), TYPES = api();
const writes = (code) => unasked(`const R = figma.root.children[0];\n${code}`, '', TYPES).length;
for (const code of [
  '{ using y = { [Symbol.dispose]: R[R.name] }; }', 'class A { n = R } new A().n.name = "x";', 'class A { get n() { return R; } } new A().n.name = "x";', 'class A { constructor() { return R; } } new A().name = "x";',
  'const o = { get n() { return R; } }; o.n.name = "x";', 'const o = { at() { return R; } }; o.at(0).name = "x";', 'const o = { ["at"]() { return R; } }; o.at(0).name = "x";',
  'const o = {}; [o.id] = [R]; o.id.name = "x";', 'Object.fromEntries([["a", R]]).a.name = "x";', 'Object.fromEntries([["id", R]]).id.name = "x";',
  'const m = []; (0, m).push(R); m[0].remove();', 'const m = []; (await m).push(R); m[0].remove();', 'const m = [], k = m; k.push(R); m[0].name = "x";',
  '[0].forEach(Reflect.get(figma, "createFrame"));', 'Array.from([0], figma.root[figma.root.name]);', 'with (R) { name = "x"; }',
  'const d = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(R), "name"); d.set.call(R, "x");', 'const o = {}; Object.defineProperty(o, "n", { get: () => R }); o.n.name = "x";',
  'function f(o) { arguments[0] = R; o.name = "x"; } f({});', 'function* g() { yield R; } for (const n of g()) n.name = "x";', '({}).constructor.constructor("1")();',
  'const { a = R } = {}; a.name = "x";', 'const e = {}; try { throw R; } catch (e) { e.name = "x"; }', '[0].map(() => R)[0].name = "x";', 'const p = new Promise((k) => k(R)); (await p).name = "x";',
  'new Proxy({}, {}).x();', 'JSON.parse("1", () => R).name = "x";', 'Object.values({ n: R })[0].name = "x";', 'new Map([[1, R]]).get(1).name = "x";', 'const g = (o) => { o.name = "x"; }, h = g; h(R);', '({ then(k) { k(R); } }).then((n) => { n.name = "x"; });',
]) assert.ok(writes(code) > 0, `not judged, and passed: ${code}`);
for (const code of [
  'return R.getMeasurements();', 'return await R.getDevResourcesAsync();', 'const by = Object.create(null); by[R.name] = 1; return by;', 'const by = {}; for (const n of R.children) (by[n.type] ||= []).push(n); return Object.keys(by);',
  'class Gone extends Error {} if (!R) throw new Gone("none"); return String.raw`a${R.name}`;', 'return R.findAll((n) => n.type === "TEXT").map((n) => ({ id: n.id, name: n.name })).sort((a, b) => a.name.localeCompare(b.name));',
]) assert.equal(writes(code), 0, `a read refused: ${code}`);

// a method of a node, put in a table of the script's under a name worked out as it runs, then called by a name the language or Figma reads by (report 439fb87f)
for (const call of ['o[t] = R[R.name]; o.trim();', 'const { [R.name]: f } = R; o[t] = f; o.trim();', 'for (const k of ["trim"]) o[k] = R[R.name]; o.trim();', 'o[t] = R.newThing; o.trim();', 'o[t] = R[R.name]; o.getNodeById();', 'o[t] = R[R.name]; o.json();', 'o[t] = R[R.name]; [1].map(o.map);', 'Object.fromEntries([["trim", R[R.name]]]).trim();', '({ ["tr" + "im"]: R[R.name] }).trim();'])
  assert.ok(writes(`const o = {}, t = "trim";\n${call}`) > 0, `an unread function under a worked-out name is refused by any name: ${call}`);
// …and one handed on by a call, or found in a list of nodes, first
for (const way of ['const g = (f) => { o[t] = f; }; g(R[R.name]);', 'const l = [R]; o[t] = l[0][R.name];', 'const l = []; l.push(["trim", R[R.name]]); Object.assign(o, Object.fromEntries(l));'])
  assert.ok(writes(`const o = {}, t = "trim";\n${way} o.trim();`) > 0, `an unread function put under a worked-out name is refused: ${way}`);
for (const code of ['const o = {}, t = "a"; o[t] = R[R.name]; return [R.name.trim(), "a b".split(" "), figma.getNodeById("1:2")];'])
  assert.equal(writes(code), 0, `an unread function kept in a table refuses no text and no read of figma: ${code}`);
// …and a method whose typing runs over several lines is known as the read it is
assert.equal(writes('return R.getStyledTextSegments(["fontName"]).length;'), 0, 'a generic method typed over several lines is a read');

// a table by worked-out names that never leaves the script's sight holds what is put in it, whatever another list holds (report f692457e)
const FILLED = 'const vars = []; vars.push(R); const by = {};';
for (const code of ['by[R.name] = { n: 0 }; const r = by[R.name]; r.count = 1;', 'if (!by[R.name]) by[R.name] = { n: 0 }; by[R.name].count = 1;'])
  assert.equal(writes(`${FILLED} ${code}`), 0, `a table of objects of the script is its own: ${code}`);
for (const code of ['by[R.name] = R;', '[by[R.name]] = [R];', 'for (by.a of R.children);', 'const c = by; c[R.name] = R;', 'by[R.name] = by[R.id]; by[R.id] = R;', 'Object.assign(by, { a: R });', 'const f = (x) => { x.a = R; }; f(by);', 'by[R.name] = vars[0];', 'by[R.name] = { a: 1 }; by[R.name] ||= R;', '({ a: by.a } = { a: R });'])
  assert.ok(writes(`${FILLED} ${code} const r = by[R.name]; r.name = "x";`) > 0, `a table a node may be in is not its own: ${code}`);
const script = (f) => fs.readFileSync(path.resolve(import.meta.dirname, '../../skills', f), 'utf8');
assert.equal(writes(script('figma-context-capture/scripts/pass-s2-primitives.js')), 0, 'the primitives pass is sent as a read with no words');
for (const f of ['figma-file-diff/scripts/manifest.js', 'figma-component-descriptions/scripts/composition.js', 'figma-variable-audit/scripts/extensions.js']) assert.equal(writes(script(f)), 0, `${f} is sent as a read with no words`);
// (it calls what three other scripts load, which its own text does not hold: refused, and its head says the words to send)
assert.ok(writes(script('figma-doc-generator/scripts/verify.js')) > 0, 'a script calling helpers it does not hold stays refused');

// what a script may call is read from the typings and kept, so the judge needs no installed package (report 93e81d71)
const { derive } = await import('./figma-writes.mjs'), now = derive();
assert.deepEqual(TYPES, { ...now, ...Object.fromEntries(Object.keys(now).map((k) => [k, new Set(now[k])])) }, 'the kept lists are what the installed typings give now: run figma-writes.mjs --write after a new release of them');
for (const n of ['cellAt', 'keysAsync', 'findAll', 'exportAsync', 'getNodeByIdAsync', 'loadAsync', 'notify', 'valuesByModeForCollectionAsync']) assert.ok(TYPES.reads.has(n) && !TYPES.methods.has(n), `a read by the typings: ${n}`);
for (const n of ['clone', 'createVariableAlias', 'importStyleByKeyAsync', 'importShaderById', 'rgb', 'applyAnimationStyle', 'ungroup', 'reorderRows', 'remove', 'setPluginData', 'saveVersionHistoryAsync']) assert.ok(TYPES.methods.has(n) && !TYPES.reads.has(n), `never a read: ${n}`);

// a script that names use_figma in what it prints sends nothing by it, and hands out code: a test finds the document the same
const TELLS = `${SENDS}console.log("over use_figma's cap: pass this to use_figma");\n`, SAME = "import { x } from './draw.mjs';\nok('a run leaves the document as it found it', run.before === run.after);\n";
assert.equal(read({ ...shut, [D]: TELLS, 'tools/x/test-draw.mjs': SAME })[D], 0, 'one that says what it does, the document proven the same, is covered');
assert.equal(read({ ...shut, [D]: TELLS })[D], 1, '…and with no such test it is open');
assert.equal(read({ ...shut, [D]: `const T = 'use_figma';\n${SENDS}`, 'tools/x/test-draw.mjs': SAME })[D], 1, 'the tool by its own name is a send');
assert.equal(leavesDocument("import { x } from './draw.mjs';\nok('a run leaves the document as it found it', true);\n", D), false, 'a test that compares nothing proves nothing');

// what cannot be read fails, never a clean number
assert.throws(() => read({ 'tools/shared/draw-target.mjs': 'export const other = 1;\n' }), /exports no refusal/);
assert.throws(() => read({ 'tools/figma-audit/services.mjs': 'const standIn = 1;\nexport { standIn as figmaExec };\n' }), /no longer exports figmaBatches/);

assert.equal(expectsRefusal("const LOOKS = join(HERE, 'looks.mjs');\nassert.match(run(LOOKS), /refused/);", 'a/looks.mjs'), true, 'a test naming the script by a constant reaches it');
assert.equal(expectsRefusal("run('looks.mjs');\nassert.match(run('other.mjs'), /refused/);", 'a/looks.mjs'), false, "another script's refusal is not this one's");
assert.equal(expectsRefusal("assert.doesNotMatch(run('looks.mjs'), /refused/);", 'a/looks.mjs'), false, 'a test that it does not refuse is no refusal');
assert.equal(expectsRefusal("run('b/probe.mjs'), /refused/;", 'a/probe.mjs', true), false, 'two scripts of one name are told apart by their folder');
console.log('ok figma doors: shut, open, covered, waiting for a press and unreadable');
