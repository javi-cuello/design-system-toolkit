// figma-doors.mjs, both ways: a way into a Figma file that asks what the file is and is seen to refuse, and one that does not.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { doors, expectsRefusal } from './figma-doors.mjs';

const at = fs.mkdtempSync(path.join(os.tmpdir(), 'figma-doors-'));
process.on('exit', () => fs.rmSync(at, { recursive: true, force: true }));
let n = 0;
const ASKS = "import { keyRefusal } from './draw-target.mjs';\nconst no = keyRefusal(key); if (no) throw new Error(no);\n";
const BASE = {
  'tools/component-contract/draw-target.mjs': 'export const keyRefusal = (k) => (k ? "" : "refused");\nexport const other = 1;\n',
  'tools/component-contract/cloud-draw.mjs': 'export function cloudExec(key) { return TOOL; }\nconst TOOL = "use_figma";\n',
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
const plain = { 'tools/component-contract/cloud-draw.mjs': 1, 'tools/figma-audit/server.mjs': 1, 'tools/figma-audit/services.mjs': 1 };
const refuses = (f) => `assert.match(run('${f}', PRODUCTION), /refused/);\n`;

assert.deepEqual(read(), plain, 'three ways in that ask nothing are three open doors');
const D = 'tools/x/draw.mjs', SENDS = "await figmaExec(key, code, 1, { does: 'reads' });\n", SILENT = "await figmaExec(key, code); // does: 'reads'\n";
assert.equal(read({ [D]: SENDS })[D], 1, 'a new script sending code is one more');
assert.equal(read({ [D]: ASKS + SENDS, 'tools/x/test-draw.mjs': refuses('draw.mjs') })[D], 0, 'one that asks, its refusal tested, is shut');
assert.equal(read({ [D]: ASKS + SENDS })[D], 1, 'one that asks with no test seeing it refuse is open');
assert.equal(read({ [D]: SENDS, 'tools/x/test-draw.mjs': refuses('draw.mjs') })[D], 1, 'one a test says refuses, whose code asks nothing, is open');
assert.equal(read({ [D]: `// keyRefusal(key)\nconst s = 'keyRefusal(';\n${SENDS}`, 'tools/x/test-draw.mjs': refuses('draw.mjs') })[D], 1, 'a refusal named in a comment or a string asks nothing');
assert.equal(read({ [D]: "// figmaExec(key)\nconst s = 'see figmaExec(key)';\n" })[D], undefined, 'a file only naming a carrier is no door');
assert.equal(read({ 'plugins/p/manifest.json': '{"main":"code.js"}', 'plugins/p/code.js': 'figma.notify("x");\n' })['plugins/p/code.js'], 1, "a plugin's main file is a door");
assert.equal(read({ 'plugins/p/manifest.json': '{"main":"code.js"}', 'plugins/p/code.js': 'figma.notify("x");\n', 'plugins/p/other.js': 'x();\n' })['plugins/p/other.js'], undefined, '…and its other files are none');

// one refusal where the code passes closes its callers, and no other door
const shut = { 'tools/figma-audit/server.mjs': ASKS + BASE['tools/figma-audit/server.mjs'], 'tools/figma-audit/test-server.mjs': refuses('server.mjs') };
assert.deepEqual(read({ ...shut, [D]: SENDS }), { 'tools/component-contract/cloud-draw.mjs': 1, 'tools/figma-audit/server.mjs': 0, 'tools/figma-audit/services.mjs': 0, [D]: 0 }, 'the bridge refusing closes the scripts that send through it');
assert.equal(read({ ...shut, [D]: SILENT })[D], 1, 'one that never says whether it reads or writes stays open: the bridge is given nothing to refuse it by');
assert.equal(read({ ...shut, [D]: `${SENDS}await cloudExec(key);\n` })[D], 1, 'one that also sends through an open way stays open');
assert.equal(read({ ...shut, 'plugins/p/manifest.json': '{"main":"code.js"}', 'plugins/p/code.js': "fetch('/exec');\n" })['plugins/p/code.js'], 1, 'a plugin writes by itself: nothing closes it but its own refusal');

// what cannot be read fails, never a clean number
assert.throws(() => read({ 'tools/component-contract/draw-target.mjs': 'export const other = 1;\n' }), /exports no refusal/);
assert.throws(() => read({ 'tools/figma-audit/services.mjs': 'const standIn = 1;\nexport { standIn as figmaExec };\n' }), /no longer exports figmaBatches/);

assert.equal(expectsRefusal("const LOOKS = join(HERE, 'looks.mjs');\nassert.match(run(LOOKS), /refused/);", 'a/looks.mjs'), true, 'a test naming the script by a constant reaches it');
assert.equal(expectsRefusal("run('looks.mjs');\nassert.match(run('other.mjs'), /refused/);", 'a/looks.mjs'), false, "another script's refusal is not this one's");
assert.equal(expectsRefusal("assert.doesNotMatch(run('looks.mjs'), /refused/);", 'a/looks.mjs'), false, 'a test that it does not refuse is no refusal');
assert.equal(expectsRefusal("run('b/probe.mjs'), /refused/;", 'a/probe.mjs', true), false, 'two scripts of one name are told apart by their folder');
console.log('ok figma doors: shut, open, covered and unreadable');
