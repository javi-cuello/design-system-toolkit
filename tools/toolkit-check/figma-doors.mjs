#!/usr/bin/env node
/*
 * Which ways into a Figma file refuse a production library (toolkit-standard §D 0 I2).
 *
 *   node tools/toolkit-check/figma-doors.mjs --count [--root <dir>] [--items]
 *
 * A door is a file whose code can change a Figma file: it names the bridge's /exec route or Figma's use_figma tool, it
 * calls one of the functions that carry code there (CARRIERS), it names Figma's REST API and a request that is not a
 * plain read (posts: a comment, say), or it is a plugin's main file, which its manifest lets
 * write in whatever file is open. A door that only reads is one too: what it sends is code, told from a
 * write by the word its caller sends with it and by what it calls (does: 'reads' or 'writes', draw-target.mjs sendRefusal).
 * It is shut where both hold: its own code calls a refusal of the round trip's owner of that question
 * (tools/shared/draw-target.mjs, every export of it named …Refusal), and a tracked test reaches that file by
 * name on a line that expects a refusal. It is covered where all it sends goes through files that are shut (/exec is
 * the bridge's service, SERVES) and its own code says what it does there (`does`), which is what that refusal reads: one
 * refusal where the code passes closes every caller that declares. A file that also names use_figma in words it prints
 * hands a session code to paste there, past every refusal: it needs a tracked test that finds the document the same after
 * it (leavesDocument). A plugin is shut too where every write it can make waits for a press (unasked). Every other door is bad.
 * counts less (2026-12-25, I2): a write request is read with the address it goes to, so a POST to this machine's own service (screens-session.mjs restarting it) is no REST write to Figma
 * What it does not open: a script that hands its request to another file's REST call, and which address a request goes to
 * in a file that names the API; a session calling a Figma tool itself (claude-hooks/figma-calls.mjs judges it, where it is registered), and the skills' text and Python
 * that give it code to paste; whether the refusal comes before the first write; and which of the doors a test's helper
 * started, where one helper names two. Nor whether a script that says it reads writes, nor which of a file's calls says
 * it: a call that says neither is refused when it is made, and a read whose code may write (sendRefusal, by figma-writes.mjs `unasked`)
 * unless it names the kind of what it leaves there and that kind lists each such call (draw-target.mjs KINDS); what its
 * code may write is printed each time (readNotice).
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { code } from '../shared/strip.mjs';
import { exportsOf } from './unused-exports.mjs';
import { api, unasked } from './figma-writes.mjs';
import { counting, countRoot, sayCount, textIn } from '../shared/count.mjs';

// counts less (2026-12-30, I2): the refusals and the cloud's carrier moved to tools/shared (draw-target.mjs, cloud-draw.mjs), no logic changed; the counter before it finds no door at the new path, and this one finds each door where a tree holds it (`placed`)
const REFUSALS = 'tools/shared/draw-target.mjs';
const CARRIERS = { 'tools/figma-audit/services.mjs': ['figmaExec', 'figmaBatches'], 'tools/shared/cloud-draw.mjs': ['cloudExec'] };
const SERVES = 'tools/figma-audit/server.mjs';
const isTest = (f) => /(?:^|\/)(?:tests?|fixtures)\/|(?:^|\/)test-[^/]*$/.test(f);
const word = (names) => new RegExp(`(?<![\\w$])(?:${[...names].map((n) => n.replace(/\$/g, '\\$')).join('|')})(?![\\w$])`);

/* Whether a test's text expects the script at `file` to refuse: one statement both reaching it and naming a refusal. It
   is reached by its file name, with the folder beside it where `alike` says another script has that name, or by a name
   set from one that does: `const LOOKS = join(HERE, 'looks.mjs')`, `looks = (a) => run(a, LOOKS)`. */
export function expectsRefusal(test, file, alike = false) {
  const esc = (t) => t.replace(/[.]/g, '\\.'), folder = path.basename(path.dirname(file));
  const named = new RegExp(`${alike ? `['"\`/]${esc(folder)}(?:/|['"\`],\\s*['"\`])` : `['"\`/]`}${esc(path.basename(file))}['"\`]`);
  if (!named.test(test)) return false;
  const found = new Set(), says = (t) => named.test(t) || (found.size > 0 && word(found).test(t));
  const lines = test.split('\n');
  // (each name a line sets, up to the next one it sets: `const A = x, B = y` is two)
  const sets = lines.filter((l) => /\b(?:const|let|function)\s/.test(l)).flatMap((l) => { const at = [...l.matchAll(/(?:\b(?:const|let)\s+|,\s*)([\w$]+)\s*=(?![=>])|\bfunction\s+([\w$]+)/g)]; return at.map((m, i) => [m[1] || m[2], l.slice(m.index + m[0].length, at[i + 1]?.index)]); });
  for (let more = true; more;) { more = false; for (const [n, v] of sets) if (!found.has(n) && says(v)) { found.add(n); more = true; } }
  return lines.flatMap((l) => l.split(/;\s/)).some((t) => says(t) && /\brefused\b/.test(t) && !/\b(?:const|let|function)\s|doesNotMatch/.test(t));
}
/* Whether a test finds the document the same after what `file` sends: it imports the file, and one assertion both says so
   ("leaves the document as it …") and compares two readings, before and after. */
export function leavesDocument(test, file) {
  if (!new RegExp(`from\\s+['"][^'"]*/${path.basename(file).replace(/[.]/g, '\\.')}['"]`).test(test)) return false;
  return test.split('\n').some((l) => /\bleaves the document as it\b/.test(l) && /\bbefore\s*===\s*[\w$.]*\bafter\b/.test(l));
}

/* Whether a script writes over Figma's REST API: it names the API's address, and a request whose method is not said to be
   a read. `c` is its code with no comments. A request whose own options name this machine as its `host` goes nowhere near
   the API, and is none: the options are the object the method is in, a name for the host is not followed. */
const HERE = /\bhost(?:name)?\s*:\s*(['"`])(?:127\.0\.0\.1|localhost|::1)\1/;
const optionsAt = (c, at) => {
  const reach = (step, open, close) => { let i = at, depth = 0; for (; i >= 0 && i < c.length; i += step) { if (c[i] === close) depth++; else if (c[i] === open && depth-- === 0) break; } return i; };
  return c.slice(reach(-1, '{', '}'), reach(1, '}', '{') + 1);
};
const posts = (c) => /\/\/api\.figma\.com\b/.test(c) && [...c.matchAll(/\bmethod\s*:(?!\s*(['"`])(?:GET|HEAD)\1)/g)].some((m) => !HERE.test(optionsAt(c, m.index)));

/* Every door of the tree: { file, what, bad } */
export function doors(root) {
  const read = textIn(root);
  const all = execFileSync('git', ['-C', root, 'ls-files', '-z'], { encoding: 'utf8', maxBuffer: 1 << 28 }).split('\0').filter((f) => f && fs.existsSync(path.join(root, f)));
  // (a door is found by its path, else by its file name alone where a tree holds it elsewhere: the tree before a move counted alike)
  const placed = (f) => (all.includes(f) ? f : all.filter((x) => path.basename(x) === path.basename(f) && !isTest(x)).length === 1 ? all.find((x) => path.basename(x) === path.basename(f) && !isTest(x)) : f);
  const refusalsAt = placed(REFUSALS);
  const refusals = fs.existsSync(path.join(root, refusalsAt)) ? [...exportsOf(read(refusalsAt)).keys()].filter((n) => n.endsWith('Refusal')) : [];
  if (!refusals.length) throw new Error(`figma-doors: ${REFUSALS} exports no refusal`);
  const carriers = [], from = {};
  for (const [named, names] of Object.entries(CARRIERS)) {
    const f = placed(named);
    const has = exportsOf(read(f));
    for (const n of names) if (has.has(n)) { carriers.push(n); from[n] = f; } else throw new Error(`figma-doors: ${f} no longer exports ${n}: name what carries code to Figma now`);
  }
  const mains = new Set(all.filter((f) => /^plugins\/[^/]+\/manifest\.json$/.test(f)).map((f) => path.join(path.dirname(f), JSON.parse(read(f)).main || '')));
  const calls = new RegExp(`${word(carriers).source}\\s*\\(`), asks = new RegExp(`${word(refusals).source}\\s*\\(`);
  const tests = all.filter((f) => isTest(f) && /\.(?:mjs|js|cjs)$/.test(f)).map((f) => code(read(f)));
  const items = [], bases = all.map((f) => path.basename(f));
  for (const f of all.filter((x) => /\.(?:mjs|js|cjs)$/.test(x) && !isTest(x))) {
    const src = read(f), plugin = mains.has(f);
    if (!plugin && !/\/exec|\buse_figma\b|\/\/api\.figma\.com\b/.test(src) && !word(carriers).test(src)) continue;
    const c = code(src), sends = /['"`]\/exec['"`]|\buse_figma\b/.test(c) || calls.test(code(src, { blank: true }));
    if (!plugin && !sends && !posts(c)) continue;
    const waits = () => { const ui = JSON.parse(read(path.join(path.dirname(f), 'manifest.json'))).ui, at = ui && path.join(path.dirname(f), ui); return !unasked(src, at && fs.existsSync(path.join(root, at)) ? read(at) : '', api(root)).length; };
    items.push({ file: f, what: plugin ? 'a plugin' : sends ? 'code sent' : 'a REST write', bad: Number(!((plugin && waits()) || asks.test(code(src, { blank: true })) && tests.some((t) => expectsRefusal(t, f, bases.filter((x) => x === path.basename(f)).length > 1)))) });
  }
  if (!items.length) throw new Error('figma-doors: no way into Figma read');
  const open = new Set(items.filter((i) => i.bad).map((i) => i.file));
  // (what a door sends through: null is Figma itself, which nothing here can shut)
  const through = (f) => { const c = code(read(f)), called = code(read(f), { blank: true }); return [...(/(['"`])(?:mcp__\w+__)?[u]se_figma\1/.test(c) || posts(c) ? [null] : []), ...(/['"`]\/exec['"`]/.test(c) ? [f === SERVES ? null : SERVES] : []), ...carriers.filter((n) => from[n] !== f && new RegExp(`${word([n]).source}\\s*\\(`).test(called)).map((n) => from[n])]; };
  const says = (f) => /(?<![\w$])does(?![\w$])/.test(code(read(f), { blank: true }));
  const pastes = (f) => /\buse_figma\b/.test(code(read(f))) && !tests.some((t) => leavesDocument(t, f));
  for (let more = true; more;) {
    more = false;
    for (const i of items) if (i.bad && i.what !== 'a plugin' && says(i.file) && !pastes(i.file)) { const to = through(i.file); if (to.length && to.every((x) => x && !open.has(x))) { i.bad = 0; open.delete(i.file); more = true; } }
  }
  return items;
}

if (process.argv[1] && (() => { try { return fs.realpathSync(process.argv[1]); } catch { return null; } })() === fileURLToPath(import.meta.url)) {
  if (!counting()) { console.error('usage: figma-doors.mjs --count [--root <dir>] [--items]'); process.exit(2); }
  sayCount(doors(countRoot(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'))));
}
