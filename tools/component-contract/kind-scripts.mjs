/*
 * The toolkit's own scripts for each kind of read (draw-target.mjs KINDS), and whether a script sent under a kind is made of
 * them: sendRefusal lets one by only where each of its statements is a statement of one of that kind's own scripts, its data
 * aside. The known statements are kept as short hashes, a kind each, in tools/toolkit-check/kind-statements.json:
 *   node tools/component-contract/kind-scripts.mjs --write | --check
 * after an edit to any script gathered below. Tested by test-draw-target.mjs.
 *
 * What it holds: no text of a caller's own runs under a kind, whatever it names its nodes. What it does not hold: data may
 * name any node, page, key or member to our own statements, a mark they set or look for included; code kept in the file is run by those that run it, unread; and
 * our own statements pass in any order, any number of times, some left out, or two scripts of one kind mixed.
 */
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import KNOWN from '../toolkit-check/kind-statements.json' with { type: 'json' };

const { parse } = createRequire(new URL('../docs-site/package.json', import.meta.url))('@babel/parser');
const WRITE = 'node tools/component-contract/kind-scripts.mjs --write';

// a literal, or an array or object of literals alone
const isData = (n) => /^(?:String|Numeric|Boolean|Null)Literal$/.test(n.type) || (n.type === 'UnaryExpression' && n.operator === '-' && n.argument.type === 'NumericLiteral')
  || (n.type === 'ArrayExpression' && n.elements.every((e) => e && isData(e))) || (n.type === 'ObjectExpression' && n.properties.every((p) => p.type === 'ObjectProperty' && !p.computed && isData(p.value)));
/* A piece of the tree as text, with no comment, spacing or place in it: data is one mark, but for a member's name or a
   computed key, said whole (`named`), as is the flag a dry run writes by. Where text may come to be run (`named` 'text':
   what a statement keeps in the file, and all of a script that runs text as code, runsText), a text is data only where it
   holds words and numbers alone, which call and change nothing; what the run code is called with is data as ever. The key a
   text is kept or read under is said whole but for its numbers (a run's stamp, a part's place), as another send runs what it
   finds under it. A function
   kept as text (keptIn) is said with its body empty: its statements are asked one by one. */
const WORDS = /^[\w :-]*$/, KEYED = /^[gs]et(?:Shared)?PluginData$/, runner = (n) => (n.type === 'Identifier' && /^(?:Function|eval)$/.test(n.name)) || (n.type === 'MemberExpression' && n.property.name === 'constructor');
const runsText = (n, kept) => !!n && typeof n === 'object' && !kept.has(n) && (Array.isArray(n) ? n.some((x) => runsText(x, kept)) : runner(n) || Object.entries(n).some(([k, v]) => !/Comments$|^loc$/.test(k) && runsText(v, kept)));
const said = (n, k, named) => {
  if (named === true || k === 'key' || (k === 'property' && n.type.endsWith('MemberExpression')) || (k === 'init' && n.id?.name === 'write')) return true;
  if (k === 'arguments' && n.callee.type === 'CallExpression' && n.callee.callee.type === 'NewExpression') return false;
  return k === 'arguments' && /^set(?:Shared)?PluginData$/.test(n.callee.property?.name) ? 'text' : named;
};
const print = (n, named = false, empty = null) => {
  if (Array.isArray(n)) return `[${n.map((x) => print(x, named, empty)).join()}]`;
  if (!n || typeof n !== 'object') return JSON.stringify(n) ?? '';
  if (n === empty) return '{}';
  if (KEYED.test(n.callee?.property?.name)) return `(kept ${print(n.callee, named, empty)} ${n.arguments.map((x, i) => (i < (/Shared/.test(n.callee.property.name) ? 2 : 1) ? print(x, 'key', empty) : print(x, said(n, 'arguments', named), empty))).join()})`;
  if (named === 'key' && n.type === 'StringLiteral') return JSON.stringify(n.value.replace(/\b[0-9a-f]{8}\b|\d+/g, '#'));
  if (n.type && isData(n) && (!named || (named === 'text' && n.type.endsWith('Literal') && (n.type !== 'StringLiteral' || WORDS.test(n.value))))) return '#';
  return `(${Object.entries(n).filter(([k]) => !/^(?:loc|start|end|extra|errors|.*Comments)$/.test(k)).map(([k, v]) => `${k}:${print(v, said(n, k, named), empty)}`).join()})`;
};
/* The body of a function a statement keeps as text for a later call (mcp.mjs shipped): what stands in it depends on how long
   the settings make the code, so no whole of it is known. */
const keptIn = (s) => {
  if (s.type === 'FunctionDeclaration') return s.id.name === '__snap' ? s.body : null;
  const calls = s.type === 'ExpressionStatement' && s.expression.type === 'CallExpression' ? s.expression.arguments : [];
  const of = calls.map((a) => a.type === 'CallExpression' && a.callee.type === 'MemberExpression' && a.callee.property.name === 'toString' && a.callee.object).find((o) => o && o.type === 'FunctionExpression');
  return of ? of.body : null;
};
/* A script's statements, each { hash, line, text }: those of a run's `try { … } finally { … }` one by one, as a wrapper adds
   it, and those of a function kept as text. Throws where the script cannot be read. */
export function statementsOf(code) {
  const { program, comments } = parse(code, { sourceType: 'unambiguous', allowReturnOutsideFunction: true, allowAwaitOutsideFunction: true });
  const out = [], add = (s, said) => out.push({ hash: createHash('sha1').update(said).digest('hex').slice(0, 12), line: s.loc.start.line, text: code.slice(s.start, s.end).split('\n')[0].slice(0, 80) });
  const flat = (list) => list.flatMap((s) => (s.type === 'TryStatement' && !s.handler ? [...flat(s.block.body), ...flat(s.finalizer.body)] : [s]));
  const each = (list, named, inside = '') => { for (const s of flat(list)) {
    const body = keptIn(s);
    // (a function's text carries the comments before its body, and what cuts the body out would read them as code)
    add(s, print(s, named, body) + (body && comments.some((c) => c.start >= s.start && c.start < body.start) ? ' with a comment' : '') + (inside && runsText(s, new Set()) ? inside : ''));
    if (body) each(body.body, false, ' in a kept function'); // (none of ours runs text in there, where data is let by)
  } };
  const top = flat(program.body);
  // (a directive, 'use strict', is no statement to Babel, and runs nothing)
  each(top, runsText(top, new Set(top.map(keptIn))) && 'text');
  return out;
}
const known = new Map();
/* The first statement of `code` that none of the kind's own scripts has, { line, text }, or null. */
export function foreignIn(code, kind) {
  if (!known.has(kind)) known.set(kind, new Set((KNOWN.kinds[kind] || '').split(' ')));
  return statementsOf(code).find((s) => !known.get(kind).has(s.hash)) || null;
}

/* The scripts each kind is sent for (draw-target.mjs KINDS), as their callers build them: { kind: { name: code } }. With
   nothing given and with what a run gives: a script is judged with its data in it, and a step left out changes what is found.
   The one place they are gathered from: a caller that sends a new script under a kind adds it here. */
let built = null;
export const scripts = () => (built ??= (async () => {
  const read = (p) => fs.readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8'), all = (o) => Object.fromEntries(Object.entries(o).filter(([, c]) => c));
  const mods = []; for (const f of ['../snapshot/mcp.mjs', './to-figma.mjs', './lend.mjs', './to-figma-tokens.mjs', '../../skills/figma-screens-audit/scripts/session.mjs', '../../skills/figma-screens-repair/scripts/session.mjs', '../figma-audit/stages.mjs']) mods.push(await import(f)); // (one after another: a module both imported and required cannot load twice at once)
  const { kbConstant } = await import('../shared/kb-facts.mjs'), [M, F, L, W, A, R, S] = mods, { elsewhereCode, IN_FILE, inFileCode } = await import('../figma-audit/probe.mjs'), { DRAWN, FROM_LIBRARY, IMPORTED } = await import('./looks.mjs');
  const { stages } = JSON.parse(read('skills/figma-project-audit/scripts/stages.json'));
  // (each stage's script as a runner sends it: bare, and with every setting its `set` names)
  const gather = (snapshot, as = String) => Object.fromEntries(stages.filter((s) => s.gather?.served && (s.gather.served === 'snapshot') === snapshot).flatMap((s) => [['', {}], [', set', Array.isArray(s.gather.set) ? Object.fromEntries(s.gather.set.map((k) => [k, {}])) : {}]].map(([w, set]) => [s.id + w, S.gatherCode(s, as(read(s.gather.script)), set)])));
  const given = { candidates: [{ name: 'S/8', key: 'k', value: 8, collection: 'Space', type: 'FLOAT', modes: { M: 8 }, scopes: ['GAP'] }], styles: [{ name: 'Body', key: 'kb', family: 'Inter', weight: 'Bold', size: 16 }], sources: { components: ['k'], styles: ['s'], variables: ['v'] }, official: [{ name: 'B', key: 'k', props: { Size: ['S'] } }], to: 'K', ids: { k: 'VariableID:1' }, comments: { ids: ['7:7'] }, picks: { '1:2': { a: { take: 'keep' } } }, approved: { '1:2': { 'x|y|z': 'q' } } };
  const settings = { iconPages: '^Icons', pages: { iconPages: ['Icons'], componentPages: 'x' }, tokens: { groupSeparator: '/' }, sectionHeader: 'S', exclude: ['a'] };
  const plan = [{ index: 1, name: 'P', sets: [{ id: '1:2', walks: 3, nodes: 3 }], icons: 0 }], inRun = (c) => `${M.HOLDS('t')}globalThis.__RUN = 'x';\ntry {\n${c}\n} finally { delete globalThis.__RUN; ${M.STAMP('t')} }`;
  const doc = read('skills/figma-doc-generator/scripts/verify.js'), boot = /```js\n(\['dg\.[\s\S]*?)```/.exec(read('skills/figma-doc-generator/references/helpers.md'))[1];
  const kinds = {
    import: { lend: L.lendCode([{ key: 'k' }]), name: L.nameCode(['k']), elsewhere: elsewhereCode([['k', {}]]) },
    probe: { inFile: IN_FILE, own: inFileCode({ own: true }), given: inFileCode({ keys: [['k', true]], lent: { k: 'v' }, fresh: { styles: [], components: [] } }) },
    look: { drawn: DRAWN(F.DRAWN_SET('P')), library: FROM_LIBRARY('1:2'), imported: IMPORTED('k') },
    forget: { forget: M.FORGET }, wait: { compare: W.compareCode({}), found: `const s = ${F.DRAWN_SET('P')}; return s ? s.id : null;` },
    memory: { lookup: F.lookupSource({}), paged: F.lookupPaged(F.lookupSource({}), 0), readback: F.readbackSource('a', 'b', 'c') },
    scan: { ...gather(false), sets: S.HAS_SETS, blocks: kbConstant(fileURLToPath(new URL('../..', import.meta.url))), config: 'const CONFIG = {};', sweep: read('skills/figma-components-audit/scanner/sweep.js'), descriptions: read('skills/figma-component-descriptions/scripts/verify.js') },
    'screens-scan': { list: A.listScript({}), session: A.sessionScript({ only: ['1:2'] }), libraries: A.librariesScript({}), picked: A.sessionScript({ selection: true }), given: A.sessionScript({ only: ['1:2'], go: true, sources: given.sources }) },
    'dry-run': { repair: R.repairScript({ only: ['1:2'] }), picked: R.repairScript({ selection: true, gaps: { rows: [] } }), held: R.repairScript({ only: ['1:2'], file: 'F', approved: { '1:2': { hash: 'h' } } }), found: R.repairScript({ findings: { audited: [{ id: '1:2', candidates: [] }] } }),
      ...Object.fromEntries(Array.from({ length: 16 }, (_, m) => [`relink ${m}`, R.relinkScript({ only: ['1:2'], given: Object.fromEntries(Object.entries({ candidates: [], styles: [], sources: {}, official: [] }).filter((__, i) => (m >> i) & 1)) })])), ...Object.fromEntries(R.RELINK_RULES.map((rule) => [`relink ${rule}`, R.relinkScript({ only: ['1:2'], given, rules: { '1:2': [rule] } })])), 'relink, all given': R.relinkScript({ only: ['1:2'], given, rules: { '1:2': ['screen-text', 'screen-foreign'] }, gaps: { rows: [{ id: '3', left: { why: 'x' } }], notRead: 'x', unread: [] } }), awake: 'return true;' },
    'doc-check': { verify: `${boot}${doc}\nreturn await verifyPage(figma.root.children.find((p) => p.name === 'Semantic'));`, refilled: `${boot}${doc}\nreturn await verifyPage(figma.root.children.find((p) => p.name === 'Semantic'), {});` },
    snapshot: all({ drawn: F.drawnWalkCode(['1:2'], {}, read('plugins/design-system-snapshot/code.js'), { wholeAt: {}, prefNames: { k: 'n' }, copies: F.modeCopiesCode('P') }), stopped: M.stoppedCode('1:2'), ...Object.fromEntries([{}, settings].flatMap((s) => [...M.scriptCalls(s), ...M.calls(plan, s)]).map((c, i) => [`${i} ${c.call}`, inRun(c.code)])), plan: M.planCode(), bound: M.boundCode(), part: M.partCode({ pages: [1], scope: null }), holders: M.holdersCode('t'), screens: M.screensCode({}, ['1:2']), 'screens, set': M.screensCode(settings), names: M.screensCode({}, 'names'), cleanup: M.CLEANUP, claim: M.CLAIM('t'), beat: M.BEAT('t'), release: M.RELEASE('t'), forget: M.FORGET, rows: `const PAGES = 'x';\n${read('plugins/design-system-snapshot/code.js')}\nreturn __headless();\n`, ...gather(true), ...Object.fromEntries(Object.entries(gather(true, (c) => M.withSettings(c, settings))).map(([k, c]) => [`${k}, settings`, c])) }),
  };
  // (what a read that timed out is followed by, sent as the kind that read is: LEAVES)
  for (const leaves of new Set(Object.values(F.LEAVES))) kinds[leaves].heard = F.HEARD;
  return kinds;
})());

/* The kept file's text as the scripts are now. */
export async function keptText() {
  const kinds = Object.entries(await scripts()).map(([kind, codes]) => [kind, [...new Set(Object.values(codes).flatMap((c) => statementsOf(c).map((s) => s.hash)))].sort().join(' ')]);
  return `${JSON.stringify({ note: `Generated by ${WRITE}: never edited.`, kinds: Object.fromEntries(kinds) }, null, 1)}\n`;
}
/* Why the kept file is not what the scripts say now, or null. */
const KEPT = fileURLToPath(new URL('../toolkit-check/kind-statements.json', import.meta.url));
export const staleKept = async () => (fs.readFileSync(KEPT, 'utf8') === await keptText() ? null : `a script sent under a kind was edited since its statements were kept: run ${WRITE}`);

if (process.argv[1] && (() => { try { return fs.realpathSync(process.argv[1]); } catch { return null; } })() === fileURLToPath(import.meta.url)) {
  if (process.argv.includes('--write')) keptText().then((t) => fs.writeFileSync(KEPT, t));
  else if (!process.argv.includes('--check')) { console.error('usage: node tools/component-contract/kind-scripts.mjs --write | --check'); process.exit(2); }
  else staleKept().then((no) => { if (no) { console.log(no); process.exitCode = 1; } });
}
