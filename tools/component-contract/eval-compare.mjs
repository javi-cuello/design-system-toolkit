/* What eval.mjs counts: one component's readings measured against its contract (measure), what is the same and strictly
   the same, what makes a drawing stale, and the kinds a row falls in. Reached through eval.mjs only. */
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { hashOf, contracts } from './official.mjs';
import { houseSettings, roundTrip, storeContext, heldInStore, unpackWalked } from './to-figma.mjs';
import { PARAGRAPH_SPACING, oneParagraph } from './rules.mjs';
import { withProjectIcons, requiredIn, unsaidIn } from './to-markup.mjs';
import { drawnIn, contractLibrary, placedOf, foreignOpened, expand, variantDefaults } from './layers.mjs';
import { foldedLibrary } from './fold-states.mjs';
import { closureOf } from './site.mjs';
import { facesOf } from './faces.mjs';
import { autoLines, autoLined } from './line-box.mjs';
import { byCodePoint } from '../shared/output.mjs';
import { storedGap, STORED_SOURCE, textWidths, boundValues, STORED_GAPS } from './stored-state.mjs';
import { UNDRAWN } from './geometry.mjs';
import { noFigmaField, propertyOf } from './feature-fields.mjs';
import { fluidRoots, GAPS, gapOf, leftToCode, splitLeft, figmaGap, ownedRows, readTaken, figmaCacheDir, openedIn, notComparedOf, openedFor, ownColourRows } from './eval-causes.mjs';
import { secondKey } from './eval-today.mjs';
import { PROOFS, proofAt } from './from-code.mjs';
const req = createRequire(import.meta.url);
const HERE = path.dirname(fileURLToPath(import.meta.url));
const { walkedAt } = req('../snapshot/projects.cjs'), { versionLess } = req('../snapshot/spec.cjs'), WALKED = req('./walk-releases.json').facts;

export const INPUTS = [
  // the canvas a fill root is placed in: the harness's own width, given the page and the reading (from-code roomTaken);
  // the root's width taken from that room is still a guess, since the renderer is not given that number (but for a
  // root laid out at a drawn number under a library that rules such roots fill their container: COMPLEMENT)
  { rule: 'design-room', field: 'canvas.width', root: true },
  // the words a text inside a placed instance draws, passed down by a code prop no design prop joins (from-code
  // placedEcho): the story's own words, given the renderer and the reader alike; the design fixes them on the instance
  { rule: 'placed-words-echo', field: 'content' },
];
export const COMPLEMENT = [
  // the width of a root laid out in auto layout at a drawn number (from-code roomTaken), where its library rules that such
  // a root takes its container's width (audit-settings components.rootWidth "fill", for the library or by component
  // name, read from the design the page was drawn from): to-code writes it `inline-size: 100%` whatever its number, so a holder's stretch is obeyed, and reads
  // it in a room that wide: two roots differing only in that number draw one page. Only a root every form of which lays
  // out at a number or hugs; one with no layout is written at its own length (rootSaysWidth), as is one under a library
  // that rules nothing (S2 NG-b: the number, the design's), and a fill's width is its canvas's
  { rule: 'design-room', field: 'width', root: true, legs: ['self', 'second'], holds: (e, { design }) => fluidRoots(design) && !!(e.layout && e.layout.direction) && (typeof e.width === 'number' || e.width === 'hug') },
  // the self leg names a rectangle by its structure (from-code drawnShape) and takes the name back where the design
  // draws a vector with no path, and names it a line where the design draws Figma's LINE (asShape): a graphic left with
  // no shape, a line or the rectangle the code itself named (in a form the design took nothing at: the rule borrows no
  // rectangle, design-kind does), no path and no glyph, one box to CSS either way
  { rule: 'design-shape', field: 'shape', legs: ['self', 'second'], holds: (e) => e.kind === 'graphic' && (!e.shape || e.shape === 'line' || e.shape === 'rectangle') && !e.paths && !e.icon },
  // spacing between paragraphs on a text whose words are one paragraph (rules.mjs oneParagraph), taken from the design
  // (from-code one-paragraph-spacing): it draws nothing in the self page (no CSS spaces one element's lines; p + p needs a
  // second paragraph); on the browser leg a guess, as every complement there (REFERENCE, "Strictly the same")
  ...PARAGRAPH_SPACING.map((field) => ({ rule: 'one-paragraph-spacing', field, legs: ['self', 'second'], holds: oneParagraph })),
  // which child paints on top (firstOnTop) taken from the design (from-code stackLikeDesign): the reading takes it only
  // at a combination that draws the box one child or none, keeping the code's own wherever two or more are drawn
  // (to-code says it there by z-index, restacked, 2026-12-10); one child has nothing to stack against and no order to
  // say it by, so the page is drawn alike either way (css.mjs names the field in a comment, no declaration). Only the
  // stacking alone, never a layout taken whole (from-code stackPaths says which), and never a placed instance's, whose
  // children its own component's sheet stacks
  { rule: 'stack-like-design', field: 'layout.firstOnTop', legs: ['self', 'second'], holds: (e) => e.kind !== 'instance' },
];
// (the part a path names, by the contract's exact keys: its id, and the part as it stands in the base anatomy, in every
// variant's additions, and with every variant's set of its fields over each of those; null where no key is the id)
function partAt(c, at, field) {
  // (a variant's addition or set of the field is the same part's: `variants.<n>.add.<id>.<field>`, `variants.<n>.set.<id>.<field>`)
  at = at.replace(/^variants\.\d+\.(add|set)\./, 'anatomy.');
  const pre = 'anatomy.', post = `.${field}`;
  if (!c || !at.startsWith(pre) || !at.endsWith(post)) return null;
  const id = at.slice(pre.length, -post.length), adds = (c.variants || []).map((v) => (v.add || {})[id]).filter(Boolean);
  const base = [(c.anatomy || {})[id], ...adds].filter(Boolean);
  if (!base.length) return null;
  const forms = [...base];
  for (const v of c.variants || []) {
    const mine = Object.entries(v.set || {}).filter(([k]) => k.startsWith(`${id}.`));
    if (!mine.length) continue;
    for (const b of base) { const e = { ...b }; for (const [k, x] of mine) { const rest = k.slice(id.length + 1), top = rest.split('.')[0]; e[top] = rest === top ? x : (e[top] ?? true); } forms.push(e); }
  }
  return { id, root: (c.anatomy || {})[id] ? (c.anatomy[id].parent == null) : false, forms };
}
const fits = (e, rule, at, contract, leg, ctx = {}) => {
  if (e.rule !== rule || (e.legs && !e.legs.includes(leg))) return false;
  const p = partAt(contract, at, e.field);
  return !!p && (!e.root || p.root) && (!e.holds || p.forms.every((f) => e.holds(f, { ...ctx, contract, id: p.id })));
};
/* A taken field's class: 'input', 'complement' or 'guess', on `leg` (none: every leg), by the reading's own `contract`
   (none: no entry applies) and `ctx` ({ design }, what an entry's holds is given beside it). Tested by
   test-eval.mjs. */
export function assistClass(rule, at, contract = null, leg = null, ctx = {}) {
  if (INPUTS.some((e) => fits(e, rule, at, contract, leg, ctx))) return 'input';
  if (COMPLEMENT.some((e) => fits(e, rule, at, contract, leg, ctx))) return 'complement';
  return 'guess';
}
/* A leg's tags with the compare's own guesses beside the reading's (roundTrip's `assisted`: a layer of a placed component
   taken by its place), each place once; an untagged leg's stay apart, `guessed`, as nothing says what else was guessed
   there. Tested by test-eval.mjs. */
export function withGuesses(tags, r) {
  const more = Object.entries((r && r.assisted) || {});
  if (!more.length) return tags;
  if (tags.untagged) return { ...tags, guessed: r.assisted };
  return { ...tags, assisted: { ...tags.assisted, ...Object.fromEntries(more.map(([rule, l]) => [rule, [...new Set([...((tags.assisted || {})[rule] || []), ...l])].sort()])) } };
}
/* A reading's tags split by class: { assisted: the guesses, complement, input }, each { rule: [path] }. */
export function classified(assisted, contract = null, leg = null, ctx = {}) {
  const out = { assisted: {}, complement: {}, input: {} };
  for (const [rule, l] of Object.entries(assisted || {})) for (const at of l) { const k = assistClass(rule, at, contract, leg, ctx), o = out[k === 'guess' ? 'assisted' : k]; (o[rule] = o[rule] || []).push(at); }
  return out;
}
/* A reading's tags of what it took from the design (from-code's `assisted`), by class: { assisted (the guesses),
   complement, input } where it carries them, else { untagged }, a reading taken before the tags, never known strictly.
   `design` what the page was drawn from (the official contract; on the second leg the first reading as Figma, with
   the official one). */
const tagsOf = (r, leg, design = null) => (r && r.assisted && typeof r.assisted === 'object' ? { ...classified(r.assisted, r.contract, leg, { design }), ...(Array.isArray(r.declared) && r.declared.length && { declared: r.declared }), ...(r.stated && { stated: r.stated }) } : { untagged: true });
/* The readings whose name or keys the code declares (from-code's `declared`, its modules' labels), said apart from the
   assisted: identity the code states, never measured. Tested by test-eval.mjs. */
/* The readings the generated code left something unwritten in, as no source states it (`unsaid`, to-markup unsaidOf),
   by kind: said beside the strict count they keep components out of. Tested by test-eval.mjs. */
export const unsaidNote = (m) => {
  const by = {}; let n = 0;
  for (const [, x] of m) if (x.unsaid && x.unsaid.length) { n++; for (const u of x.unsaid) by[u.kind] = (by[u.kind] || 0) + 1; }
  // (and the names the generated type requires from the caller, to-markup requiredIn: never unsaid, said apart so they stay
  // visible; 2026-12-17, delegated by the person, agreed between the round-trip session and a project's session)
  const req = m.filter(([, x]) => x.required && x.required.length), r = req.reduce((k, [, x]) => k + x.required.length, 0);
  return `${n ? `; ${n} with something no source states, left unwritten (${Object.entries(by).sort((p, q) => q[1] - p[1] || (p[0] < q[0] ? -1 : 1)).map(([k, v]) => `${k} ${v}`).join(', ')})` : ''}${r ? `; ${r} name${r === 1 ? '' : 's'} required from the caller (${req.length} component${req.length === 1 ? '' : 's'})` : ''}`;
};
/* Each reading short of strictly the same, by name, and why: its rows, rows left to code, fields guessed from the design
   and the kinds left unwritten (strictCount's parts), as [[name, reading]] gives them; one not tagged is not known
   strictly, so none. Said under the strict count (report) and kept on the round's line (roundLines), so a later read
   names it without reading again. Tested by test-eval.mjs. */
export const notStrictOf = (m) => m.filter(([, x]) => x.rows && !x.untagged && !isStrict(x)).map(([name, x]) => ({ name, rows: x.rows.length, left: (x.left || []).length, assisted: assistedFields(x), unsaid: (x.unsaid || []).map((u) => u.kind), ...(heldOf(x).length && { held: heldOf(x) }) }));
/* Why one of notStrictOf's entries is short of strictly: report's `not strict:` line and measure.mjs's falls say it so. */
export const notStrictWhy = (e) => { const k = {}; for (const u of e.unsaid || []) k[u] = (k[u] || 0) + 1;
  return `rows ${e.rows} · left ${e.left} · assisted ${e.assisted} · unsaid ${Object.entries(k).sort((p, q) => q[1] - p[1] || byCodePoint(p[0], q[0])).map(([u, v]) => `${u} ${v}`).join(', ') || 'none'}${e.held ? ` · ${e.held.join(', ')}` : ''}`; };
// (and what else holds it out, compared() and isSame's own tests, so no line reads all zeros: round 1 review, 2026-12-19)
const plural = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`;
const heldOf = (x) => [x.stale && `stale: ${x.stale}`, x.predicted && `predicted ${x.predicted}`, x.cut && `cut ${x.cut}`, x.combinations === 0 && 'no combination compared',
  x.lacks && `lacks ${x.lacks}`, x.notCompared && x.notCompared.length && `${plural(x.notCompared.length, 'field')} not compared`,
  x.skippedCombinations && `${plural(x.skippedCombinations, 'combination')} skipped`, !x.assisted && 'not tagged'].filter(Boolean);
export const identifiedNote = (m) => { const k = m.filter(([, x]) => x.declared && x.declared.length).length; return k ? `; ${k} identified by the code's own label` : ''; };

/* The measuring rule's versions, recorded on every line of the rounds ledger (roundLines), so a trend never compares two
   numbers measured by different rules: { version: hash of definitionSource }. What it hashes, by source text: the inputs
   and the complement, the guess rule (partAt, fits, assistClass, classified, tagsOf, withGuesses), what is left to code (GAPS, gapOf,
   leftToCode, splitLeft, the foreign and library tiers), the verdicts (isSame, isStrict and the tiers), what excuses a row by its assist (shapeKind, its
   kinds and the proof each asks) and the stale
   rules (measure and figmaStale, which hold them, and drawnMoved). Not what those call: a helper gapOf calls can move a count with
   no new version, so a reviewer reads a fix to one. test-eval.mjs holds today's hash to the highest version's and every
   version's hash distinct, so a change adds a version in the same commit. */
export const DEFINITIONS = { 1: '8376b2fc9de633e5ae3996986c83a836e35f1bfa', 2: '5ef91dc2eb1bc279e894b9571cc0d1c0022a9c92', 3: 'acada13249489b8d90da85d4ec7529fb61a2148e', 4: '811bc5f7de3fca5005c005d780f022478a83899e', 5: '8c26c6ae9aa0fdd439dd48ec603efbc4bcb64350', 6: 'bc39d369db26bbc6c4b974cd1126eb6466fb0216', 7: '57fb84aaf114891e25be1e09cf3a82e82b9cd923', 8: 'fe1715f9bfcdf996032e29edddea36de0067102a', 9: '7037995f403378f7e5c94f4941ccaa8f6aa88e44', 10: 'a3d5c9d30ee2b317d5164b475f957f44ec1bd57c', 11: 'c11aad22214f9d468d32f8fe09770587708adf0b', 12: '04daef029b6c92025a4192ad72d099c58ec504e9', 13: 'b35d27cf8d822f44a0fad96d66b51f6b0064e000', 14: 'd9e3aebf50c80b23e14acb6a29bd81042086b95f', 15: '2dc94b3906e5d42f992ab58a0335c8c4379ceb5c', 16: 'a9bc4bcd45aad9de1981779b79412c130a766234', 17: '72d02d61b603fad5cf757929a4abca1fd411e8b8', 18: 'dcfbed8830e47d741a260e82d6672e96dc21e0b7', 19: '54690b65246d0a8aa4a74894738d75fa1a73cf94', 20: '192345092e5c5060e150d2055050a07ae6bc084f', 21: 'b3e968c37895a20022bcf17c9bee6d65afa7fad7', 22: 'af449e34e68f261588f5265b860213ca6e64b331', 23: 'ab243eba7c215ccf505620a8696826c4e7c8130b', 24: 'ff040ca08ee6651fd343b4888d0fd6518c080c27', 25: '34bd21d83000fad9ae92ac7e2b7e65d032905148', 26: 'd5e2022e30eb041a379562890ecf21ecd0375db2', 27: '2bf73577499e6b672f771817939d177c7d5d3782', 28: '16ef80fac23c3653775907fd6dba2a31312cc6f1', 29: 'ac9f101aed67d7f5cf6fa7f15cf956248ba5a413', 30: 'f9a86f0dbd8b8e68f19d04ff35ac6cb3151375ae', 31: '2c6a1eba591581be4713d33024981669dacb5faf', 32: 'bbc6678ad55f027b6c982d62ce7ca137ed17a705', 33: 'f0920494b790b676feeecfd784d706d4f5dd6b00', 34: 'b3b1ace418fb1ae576bd69296763a0accd47fff5', 35: '53e93df6eb4c5d1b19759e49c400c6a79805b8a0', 36: '3c6bf085bac431546d23a6d8e21a1fcc0266d87a', 37: '8783d224785ce060002959173e632639fe21ec23', 38: '0a60af36d9e79007242eec2c2a2cc0f093bd7c85', 39: 'a32ac81264c6d838ec223234cbc6c0727bad1b79', 40: '73dd16c9dcdc8ad146a17f7d1845a486edc01690', 41: '2ae0e0ac23e07b06e239acaf11c0eeb4793cc61b', 42: '33dc7d98b1a362466d68a56af5024a9937bd20dc', 43: 'fd4c595b66795db961733726bc66e8b771b468e0', 44: '2f6cbe641326e21eb083bce2f65e64ed87d89a02', 45: '342d8d64bb316606979bc0eae60d3209761b0432', 46: 'd3016573035e7a7547251a219fb5ecd644080522', 47: 'cb57b290546e15206475c92687df49d9905c3005', 50: '665ffda479d5113d8f59f00d9b91a707f449259f', 51: '1cb337dbaec73e43534ca72e0567a9ce5c6a1630', 52: '65a801341d3672deb9173db266643e4562bf7a29', 53: 'ae81f8a4880c21c9b7aa61cc72e272125c2dabcb', 54: '4f499d8652a63434dd4c0b1a83a8ad1452cfb16b', 55: 'a55da2f3f1c6254e1d0b244692e2770355720363', 56: 'c684a24f9aab71e38e7ef646ea1526b3c3af9bc2', 57: '56c4faba30784748c6487ba1122e98bc4768ee81', 58: 'd0b323c43f486f89cb671ddab55bb0118ce34279', 59: 'f3ff077079175b9ee26b959f0f14f5a69bd4020f', 60: '13c82be8f8dea16f75bf5c402b7c6ece1da1057d', 61: '7ab7ca959ac6b401cafe26338e497f7d97243d6c', 62: 'a37e37cd41338e2236d1efac41d17224d63bef03', 63: '14095c855ba559844551642594aac03b7af2ffe6', 64: '5be26cc58cde538c3d00896eff526a05961ec913', 65: 'b0e86a0c8e3bd1e5e2f4ace3b3ff5e64fb42ab84', 66: '0d008b9b58a8e1dc2004f0c4352c0a2b31c1f89b', 67: '5986de102fca59974db379b6b8f33110cccab3c9', 68: '3cb56a637042120e07ec66f3277a9a9335f76e46', 69: 'd227e7862dda3e79eba5b9a20e6d2c8d205d354a', 70: '8c962e05a5142d9cdf2f367c6cd9241a64b262fa', 71: 'd7a4cec80b6550d11cea6f9b082a7a1d6d428708', 72: 'b5d2f1c9d82db9c8e3d97d8f483b4a1c70df1a6b', 73: '19b6afae24d35aa830f09b362159eac555906e58', 74: '22c7d180063a40307148da900f548448cd090acd', 75: '0e5bddedebd019f137077e4e162fe3e662f6b95b', 76: '770a92d847f29714f7711d632c02ab1eebe0d9ab', 77: 'e1108528f6758c41d2a30d91d5bafacee1cfca00', 78: '67ed0821a79ed7dcdc38ff1603e7f382541bef5f', 79: '8452bdb7b4afb0709fc7c011a1740176f313f2d6' };
export const DEFINITION_VERSION = Math.max(...Object.keys(DEFINITIONS).map(Number));
export const definitionSource = () => JSON.stringify({ INPUTS, COMPLEMENT: COMPLEMENT.map((e) => ({ ...e, ...(e.holds && { holds: String(e.holds) }) })), GAPS, tiers: [[...FOREIGN], [...LIBRARY], NAMED_GAPS],
  code: [partAt, fits, assistClass, classified, tagsOf, withGuesses, gapOf, leftToCode, splitLeft, compared, isSame, isStrict, isSameApartFromForeign, isSameApartFromLibrary, isSameApartFromSkipped, isSameApartFromGaps, rowKinds, measure, figmaStale, drawnMoved, drawingMoved, routeMoved, unanswered, storedGap, figmaGap, ownedRows, provedSo, proofAt, shapeKind].map(String), stored: STORED_SOURCE, proofs: PROOFS, assists: [...ASSIST_KINDS] });

/* The components whose stored contract.json is missing, or not what derive.cjs makes of their spec today (check-specs' own test),
   of `only` (folder names) when given: derive runs on those alone, not the whole store. */
/* The command that rewrites a stale store: under the projects root this run read (TOOLKIT_PROJECTS_ROOT), since what
   derive writes depends on the project it resolves, and one rewritten without it stays stale to this run (2026-11-27). */
export const rewriteHint = (dir, root = process.env.TOOLKIT_PROJECTS_ROOT) =>
  `${root ? `TOOLKIT_PROJECTS_ROOT=${root} ` : ''}node tools/component-contract/write.cjs ${dir}`;

/* `only` and every component those place, transitively: a reading draws them too, so a stale one nested in a component asked
   for moves its rows as its own would (2026-12-19: a front read 0 rows on a store whose nested contracts were stale, 10
   once rewritten, report f6851cc3). */
export const withPlaced = (dir, only) => {
  const pairs = fs.readdirSync(dir).flatMap((f) => { try { return [[f, JSON.parse(fs.readFileSync(path.join(dir, f, 'contract.json'), 'utf8'))]]; } catch { return []; } });
  return [...new Set([...only, ...closureOf(contractLibrary(pairs), only)])];
};

export function staleContracts(dir, only = null) {
  if (!dir || !fs.existsSync(dir)) return [];
  const { checkSpecs } = req('../snapshot/check-specs.cjs');
  if (only) only = withPlaced(dir, only);
  return (checkSpecs(dir, { only, contracts: true }).bad || []).filter((b) => /contract\.json is not what the spec derives|no contract\.json beside the spec|no contract can be derived/.test(b)).map((b) => b.split(':')[0].trim());
}

/* A project's built tokens (its paths.styles, the DTCG files beside the snapshot) against what the token build writes
   from its snapshot today (tools/tokens/build.mjs --check, its own function): null current, or no repo to build in;
   else { refuse, said }, refuse when they are out of date (with the rebuild) or the build refuses (a collision, no
   snapshot: its own line, since a rebuild would refuse again), not when it cannot run here (no paths.styles, no
   style-dictionary, a build that throws), which is said. The code is read with yesterday's _tokens.scss otherwise: a
   re-snapshot moved a border colour, and four components reported border rows the code did not have (2026-11-28). */
export async function staleTokens(repo) {
  if (!repo) return null;
  const { tokenBuild, rebuildCommand } = await import('../tokens/build.mjs');
  let r;
  try { r = await tokenBuild(repo, { check: true, quiet: true }); } catch (e) { return { refuse: false, said: `the project's tokens were not checked against its snapshot (the build could not run: ${String(e && e.message || e).split('\n')[0]})` }; }
  if (r.code === 0) return null;
  const why = r.err.filter((l) => !/ out of date — run /.test(l)).map((l) => l.trim());
  if (r.refused) return { refuse: true, said: `the project's snapshot builds no tokens (${why.join('; ')}): fix it in Figma and take the snapshot again` };
  if (r.code !== 1) return { refuse: false, said: `the project's tokens were not checked against its snapshot (${why.join('; ')})` };
  return { refuse: true, said: `the project's built tokens are not what its snapshot builds now (${why.slice(0, 2).join('; ')}${why.length > 2 ? '; …' : ''}): run ${rebuildCommand(repo)}` };
}

/* Every leg for one project: { home, legs: { browser, self, figma } }, each leg { <component>: { rows, combinations, cut? } | { skipped } }.
   `now` is what a reading is read from today ({ inputs: selfInputs, reader: readerCode, chrome: installedChrome, browserReader:
   from-code's whole readerCode }); a
   field left out is not checked. */
// The names a run was given that the library lacks: one a panel lists is said (a panel shrinks out loud), one typed
// refuses the run. Pure, for its test.
export function unknownNames(names, folders, panel = [], held = []) {
  const have = new Set(folders), missing = names.filter((x) => !have.has(x));
  return { said: missing.filter((c) => panel.includes(c) || held.includes(c)).map((c) => `${panel.includes(c) ? 'panel' : 'held-out'}: ${c} is not in the library now`), refused: missing.filter((c) => !panel.includes(c) && !held.includes(c)) };
}
/* The components a --panel run reads: the names typed beside it alone, where any are (the panel narrowed to them:
   2026-12-10, --self --panel with two names read all thirty), else the panel and then the held-out set, each once. */
export const panelNames = (named, panel, held = []) => (named.length ? [...named] : [...new Set([...panel, ...(held || [])])]);
/* What a report or an accept measures: the panel's names where one is given, else the whole library less its held-out
   set (never accepted, so never gated on), [] (every component) where there is none. */
export const reportScope = (panelNames, folders, held = []) => (panelNames ? panelNames : held.length ? folders.filter((c) => !held.includes(c)) : []);

/* The snapshot walk's VERSION, the reader of every Figma reading; undefined with no walk. */
export const walkVersion = () => { try { return (fs.readFileSync(path.join(HERE, '..', '..', 'plugins', 'design-system-snapshot', 'code.js'), 'utf8').match(/const VERSION = '([^']+)'/) || [])[1]; } catch { return undefined; } };
/* A library snapshot walked before a release that began recording something the plugin records now: the store's own
   arrival steps (store.cjs ARRIVALS, the releases alignReleases takes a first arrival out at) name them, so an older
   walk's absence is read as drawn wrong (a stroke's place, a set's auto layout) and the Figma leg is no measure until
   the snapshot is retaken (report b78c61e7). store.cjs does not say which key each release added in code, only in its
   comment, so the rule is any arrival release in (the oldest stored walk, today's plugin]. Why, or null. Null too where
   today's plugin is unknown (no walk code to compare with: nothing to judge, and the figma inputs say they could not
   be checked) and where the store records no walk at all (nothing recorded to be behind). */
export const libraryBehind = (tokens, plugin) => {
  const { ARRIVALS } = req('../snapshot/store.cjs'), { oldestRelease, versionLess } = req('../snapshot/spec.cjs');
  const was = plugin && oldestRelease(tokens);
  if (!was) return null;
  const since = ARRIVALS.filter((v) => versionLess(was, v) && !versionLess(plugin, v)).sort((a, b) => (versionLess(a, b) ? -1 : 1));
  return since.length ? `library walked by ${was}, plugin is ${plugin} (it records what ${since.join(', ')} began recording): retake the snapshot before comparing the Figma leg` : null;
};
/* What a run says of a library walked behind today's plugin (libraryBehind), read from its stored tokens file: a draw
   (`drawing`) is refused, its Figma leg being no measure until the snapshot is retaken; anything else is warned.
   { refuse, said }, or null where the library is not behind or has no stored tokens. */
export const behindRefusal = (tokensFile, plugin, drawing) => {
  let said = null;
  try { said = libraryBehind(JSON.parse(fs.readFileSync(tokensFile, 'utf8')), plugin); } catch { return null; }
  return said ? { refuse: !!drawing, said } : null;
};
/* A Figma reading drawn from another stored figma.json, walk or drawing code than today's (figmaInputs) is stale: why,
   or null. */
// (a drawing whose lookup in the library file went unanswered drew with only what the snapshot keys: stale whatever moved)
const unanswered = (was) => (was && was.lookup ? `its lookup in the library file went unanswered (${was.lookup})` : null);
// (under a push, `pin`: the toolkit's walk and drawing code moved since are the pin's to say (pin(why), null), never stale)
const TOOLKIT_DRAWN = ['walk', 'code'];
/* A reading drawn on another route than today's (drawRoute): stale, never compared as the same, whatever else held. One
   drawn before the route was recorded was drawn through the bridge, the one route there was. */
export const ROUTE_SAID = { cloud: "Figma's cloud", bridge: 'the Desktop Bridge' };
export const routeMoved = (was, today) => (today && today.route && ((was && was.route) || 'bridge') !== today.route ? `drawn through ${ROUTE_SAID[(was && was.route) || 'bridge']}, today's route ${ROUTE_SAID[today.route]}` : null);
const drawnMoved = (was, today, pin = null) => {
  if (unanswered(was)) return unanswered(was);
  if (!today) return null;
  if (!was) return 'taken before its spec, walk and code were recorded';
  if (routeMoved(was, today)) return routeMoved(was, today);
  // (what it was drawn before was recorded is said so, never as a change, beside what did change)
  const unrecorded = (k) => was[k] === undefined && today[k] !== undefined;
  const before = [['store', 'the stored snapshot was'], ['settings', 'the drawing settings were']].filter(([k]) => unrecorded(k)).map(([, w]) => `taken before ${w} recorded`);
  const all = [['spec', 'its stored figma.json'], ['store', 'the stored snapshot'], ['walk', 'the walk'], ['code', 'the drawing\'s code'], ['settings', 'the project\'s drawing settings']].filter(([k]) => !unrecorded(k) && was[k] !== today[k]);
  const changed = all.filter(([k]) => !pin || !TOOLKIT_DRAWN.includes(k)).map(([, w]) => w), toolkit = pin ? all.filter(([k]) => TOOLKIT_DRAWN.includes(k)).map(([, w]) => w) : [];
  const said = [...before, ...(changed.length ? [`${changed.join(', ')} changed since`] : [])];
  // (the toolkit's code moved with the contracts it places, or with them not recorded: what moved is not known to be the toolkit's alone)
  if (!said.length && toolkit.length && was.contracts !== today.contracts) return `${toolkit.join(', ')} changed since, ${was.contracts === undefined ? 'taken before the contracts it places were recorded' : 'with the contracts it places'}`;
  return said.length ? said.join('; ') : toolkit.length ? pin(`${toolkit.join(', ')} changed since`) : null;
};
/* A Figma reading that kept its walked drawing is measured again at each report against the store as it stands, so it
   is stale only when the drawing itself would be another (figmaInputs `drawing`: its contract, the drawing's code, what
   the store gives it, the draw settings) or the walk that read it moved: why, or null. A change to the compare, derive,
   geometry or the rest of the store is measured, never stale. */
export const drawingMoved = (was, today, pin = null) => {
  if (unanswered(was)) return unanswered(was);
  if (!today) return null;
  if (was && was.drawing === undefined && was.drawingUnchecked) return `what it drew could not be computed when it was drawn (${was.drawingUnchecked})`;
  if (!was || was.drawing === undefined) return 'taken before its drawing was recorded';
  if (routeMoved(was, today)) return routeMoved(was, today);
  if (today.drawing === undefined) return `what it would draw today could not be computed (${today.drawingUnchecked || 'not said'})`;
  const changed = [['drawing', 'what it would draw'], ['walk', 'the walk']].filter(([k]) => was[k] !== today[k]).map(([, w]) => w);
  if (!changed.length) return null;
  // (under a push, `pin`: the walk is the toolkit's, and what it would draw is too where the drawing's code moved and the
  // project's own inputs it was drawn from (its spec, the store, the settings) did not; else it is the project's, stale)
  const mine = was.drawing !== today.drawing && (was.code === today.code || ['spec', 'store', 'settings', 'contracts'].some((k) => was[k] !== today[k]));
  return pin && !mine ? pin(`${changed.join(', ')} changed since`) : `${changed.join(', ')} changed since`;
};

/* Why a Figma reading is stale against today's inputs, or null: the one rule measure reads every Figma reading by and
   status.mjs --meets holds a ledger's sets to (figmaStaleToday). `t` its taken.json entry, `back` its
   <folder>.roundtrip.json, `now` today's (figmaNow: libraryBehind, libraryBehindAt, figma), `pin` a push's (measure's
   `pinned`), else null. A library walked behind today's plugin makes it no measure; under a push, one whose own drawing's
   walk (drawnFrom.walk) the library was not behind is the toolkit's to have moved: pinned, said, read on as before. One
   that kept its walked drawing (`back.walked`) is stale by what it would draw and the walk alone (drawingMoved); one that
   did not, by all its inputs (drawnMoved), and by the geometry it was not compared on. */
export function figmaStale(t, folder, contract, back, now = {}, pin = null) {
  const at = t && t.drawnFrom && t.drawnFrom.walk;
  const behind = !t || !now.libraryBehind ? null : pin && at && now.libraryBehindAt && !now.libraryBehindAt(at) ? pin(now.libraryBehind) : now.libraryBehind;
  const why = !t ? 'taken before readings were fingerprinted' : behind ? behind : t.failed ? `its last read failed (${t.failed}): this one is older` : t.kept ? 'kept from an earlier drawing (this run did not draw it)' : t.hash !== hashOf(contract) ? 'its contract changed since' : (back.walked ? drawingMoved : drawnMoved)(t.drawnFrom, now.figma && now.figma[folder], pin);
  return (back.walked ? why : [!back.geometry && 'taken before geometry was compared, draw again', why].filter(Boolean).join('; ')) || null;
}

/* A contract with the values a reading from code did not render (`skipped`, { prop: [values] }: from-code joinsOf) added to
   the combinations it does not draw, so the round trip leaves them out as it leaves out the library's own invalid ones
   (a contract that says neither is refused, drawnIn: a list begun here would read as all the rest drawn).
   Tested by test-eval.mjs. */
export const skippedAsInvalid = (contract, skipped) => (!skipped || !Object.keys(skipped).length ? contract
  : drawnIn(contract) && { ...contract, invalid: [...(contract.invalid || []), ...Object.entries(skipped).flatMap(([k, vs]) => vs.map((v) => ({ [k]: v })))] });

/* A row for each design value a reading from code was not driven to (from-code joinsOf `unoffered`, { prop: [{ value,
   cause }] }): the design draws it and the code was never shown at it, so it is a difference, carrying why it was not
   (an axis held is not the code lacking it). Tested by test-eval.mjs. */
export const unofferedRows = (contract, unoffered) => Object.entries(unoffered || {}).flatMap(([k, vs]) => vs.map(({ value, cause }) => ({ at: `props.${k}`, library: value, drawn: null, unoffered: true, cause })));
// (a reading from before each value carried its cause holds bare values: stale, read again, never given a cause here)
const causeless = (unoffered) => Object.values(unoffered || {}).some((vs) => vs.some((v) => !v || typeof v !== 'object' || !v.cause));

/* `pinned` (a push's: eval.mjs --check --pinned): a reading is held to the toolkit commit it was read on, so the
   toolkit's code moving since (the reader, the drawing code, the walk) leaves it current, said `pinned` with that commit
   and what moved, and only the project's own inputs moving (its contract, its own key, selfKeys `own`, its spec, store,
   settings, build and Chrome) stale it. Run by hand, unpinned, such a reading stays stale: the headline says what
   today's toolkit makes of it. */
export function measure(where, only = [], now = {}, { legs: asked = null, older = false, pinned = false } = {}) {
  const home = where.projectDir;
  const readings = path.join(home, 'parity', 'from-code');
  const drawn = path.join(home, 'round-trip');
  const read = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };
  const legs = { browser: {}, self: {}, second: {}, figma: {} };
  const taken = readTaken(home);
  // a reading of another contract than today's, or one kept when its drawing went unanswered, is stale: measured, said apart
  // (a self or second reading when today's inputs could not be computed is stale with why, never taken as current; one
  // whose last read failed is stale with what it said, the file being an older reading's)
  const unchecked = (leg) => ((leg === 'self' || leg === 'second') && now.selfUnchecked ? `its inputs could not be checked today (${now.selfUnchecked})` : null);
  // (under a push, what the toolkit moved since a reading was read on it: { leg: { folder: why } }, said, never stale.
  // pinOr: a self or second reading whose own key (`own`, recorded at its read) is today's is pinned, else `why` stands)
  const pins = {};
  const pin = (leg, folder) => (why) => { const t = (taken[leg] || {})[folder] || {}, was = (pins[leg] ||= {})[folder]; pins[leg][folder] = was ? `${was}; ${why}` : `pinned to ${t.toolkit ? t.toolkit.slice(0, 9) : 'a toolkit commit not recorded'}, toolkit moved: ${why}`; return null; };
  const pinOr = (leg, folder, own, why) => { const t = (taken[leg] || {})[folder]; return pinned && t && t.own && own && t.own === own ? pin(leg, folder)(why) : why; };
  const pinnedOf = (leg, folder, st) => (!st && pins[leg] && pins[leg][folder] ? { pinned: pins[leg][folder] } : {});
  const ownNow = (folder) => now.own && now.own[folder];
  // (a Figma reading's own rule is figmaStale's, which --meets reads too: one owner)
  const stale = (leg, folder, contract) => { const t = (taken[leg] || {})[folder]; return !t ? 'taken before readings were fingerprinted' : t.failed ? `its last read failed (${t.failed}): this one is older` : unchecked(leg) ? unchecked(leg) : t.kept ? 'kept from an earlier drawing (this run did not draw it)' : t.hash !== hashOf(contract) ? 'its contract changed since' : leg === 'self' ? moved(t, now.inputs && now.inputs[folder], 'self', folder, ownNow(folder)) : null; };
  const figmaStaleOf = (folder, contract, back) => figmaStale((taken.figma || {})[folder], folder, contract, back, now, pinned ? pin('figma', folder) : null);
  // a reading from code of another pinned build than today's (its tag, its stories or the code it serves), or of none recorded, is stale
  const builtMoved = (was) => (!now.built ? null : !was ? 'taken before its build was recorded' : was.tag !== now.built.tag ? `read from the build of ${was.tag}, ${now.built.tag} pinned now` : was.index !== now.built.index ? 'its build changed since (its stories, or the code it serves)' : null);
  // a reading from code taken under another Chrome major, or before its Chrome was recorded, is stale
  const browserMoved = (was) => (!now.chrome ? null : !was ? 'taken before its Chrome was recorded' : was !== now.chrome ? `taken under Chrome ${was}, ${now.chrome} installed now` : null);
  // a reading from code read by other reader code than today's (from-code's `reader`, its whole import closure), or before
  // its reader was recorded, is stale: as the self leg's, the code that read it is part of what it measures
  // (under a push, other reader code is the pin's to say: the contract, build and Chrome, checked first, are the project's)
  const readerMoved = (was, folder) => (now.browserUnchecked ? `its reader could not be checked today (${now.browserUnchecked})` : !now.browserReader ? null : !was ? 'read before its reader\'s code was recorded' : was !== now.browserReader ? (pinned ? pin('browser', folder)('read by other reader code than today\'s') : 'read by other reader code than today\'s') : null);
  // a self or second reading read from other inputs than today's, or under another Chrome major, is stale too
  // (under a push, inputs moved with its own key today's are the toolkit's: pinOr)
  const moved = (t, key, leg, folder, own) => ((t.chrome && browserMoved(t.chrome)) || (!key ? null : !t.inputs ? 'taken before its inputs were recorded' : t.inputs === key ? null : pinOr(leg, folder, own, 'its inputs changed since')));
  // a self or second reading read by other reader code than today's, or whose last read failed (the file an older
  // reading's), is no measure of today's code: never counted, with why (a face check added since may refuse it)
  const olderCode = (leg, folder, own) => { const t = (taken[leg] || {})[folder]; return !t ? null : t.failed ? `its last read failed (${t.failed}): the stored reading is an older one` : !now.reader ? null : !t.reader ? 'read before its reader\'s code was recorded' : t.reader !== now.reader ? pinOr(leg, folder, own, 'read by other reader code than today\'s') : null; };
  // each component by its name, as the pipeline resolves it, for what an instance of it draws at its defaults
  const mains = req('./derive.cjs').byComponentName(contracts(where).map(({ contract }) => contract));
  // and the library the self leg's markup is drawn with (from-code selfSource), for what it draws open (gapOf), with the
  // project's own icons as the self leg's page draws them (web components: each stored SVG in place)
  const views = foldedLibrary(contractLibrary(contracts(where).map(({ folder, contract }) => [folder, contract])));
  const madeOf = new Map(Object.values(views).map((c) => [c.folder, c]));
  const library = withProjectIcons(views, where, { framework: 'web-components' });
  // the combinations a reading left unread and predicted from its layers (from-code's `unread`; one read before it was
  // kept, its self-check's words): held apart, never measured. One that does not say (a self-check that failed, or
  // none) is `unknown`: never the same, and no count
  const unreadOf = (r) => (typeof r.unread === 'number' ? r.unread : typeof r.selfCheck === 'string' ? +((r.selfCheck.match(/(\d+) of five props or more left unread/) || [])[1] || 0) : undefined);
  const predicted = (r) => ({ predicted: unreadOf(r) ?? 'unknown' });
  const selfDir = path.join(drawn, 'self', 'from-code');
  // (what the markup leaves to the code, under the library's settings, the ones the self leg writes under)
  const settingsOf = req('../snapshot/projects.cjs').librarySettingsFor(where.paths.components);
  // (and a placed component's stored spec, for the props it declares that drive no layer, the library's own defect:
  // unboundProps; by the folder the library holds it under)
  const specs = new Map(), specOfMain = (m) => { const f = m && (m.folder || (placedOf(library, m) || {}).folder); if (!f) return null; if (!specs.has(f)) specs.set(f, read(path.join(where.paths.components, f, 'figma.json'))); return specs.get(f); };
  // (the snapshot's tokens, for what a bound variable is)
  const tokens = where.paths.tokens ? read(where.paths.tokens) : null;
  const gaps = { library, specOf: specOfMain, settingsOf, tokens };
  // (what the generated code does not write, as no source states it: to-markup's unsaidIn, the generated file's own gap
  // list; counted on the self and second legs, never strict while any is left. By the contract, the library and the
  // settings the self leg draws with)
  // (a markup the generator refuses to draw at all, its refusal thrown, is one such: `refused`, never a reading counted clean)
  // (and each name its generated type requires from the caller, to-markup requiredIn: listed, never unsaid)
  // (worked out once a folder, as the self and second legs both carry it of the same contract: the generator's build is
  // most of a measure's time)
  // (the self leg's contract: each text at Auto line height at the px its served face draws it at, as its page drew it,
  // from-code's self source, line-box.mjs; the rest of the leg reads the contract as stored. Faces refused draw no page)
  const selfLines = (() => { try { return autoLines(facesOf(where)); } catch { return null; } })(), selfOf = (contract) => (selfLines ? autoLined(contract, selfLines) : contract);
  const unsaidAt = new Map(), unsaidLeg = (contract, folder) => { if (!unsaidAt.has(folder)) unsaidAt.set(folder, unsaidOnce(contract, folder)); return structuredClone(unsaidAt.get(folder)); };
  // (two properties of one name on a placed instance are held by the contract's own gap alone, derive's twin-props: no
  // `with` states them, so the generator meets nothing to refuse, and the contract is asked)
  const twinGaps = (contract) => ((contract.unstated || {}).gaps || []).filter((g) => g.kind === 'twin-props').map(({ at, kind }) => ({ at, kind }));
  const unsaidOnce = (contract, folder) => { const twins = twinGaps(contract), drawnAs = selfOf(madeOf.get(folder) ?? contract); try { const required = requiredIn(drawnAs, { library }); return { unsaid: unsaidIn(drawnAs, { library, settings: settingsOf(folder) }).map(({ at, kind }) => ({ at, kind })).concat(twins), ...(required.length && { required }) }; } catch (e) { return { unsaid: [{ at: 'root', kind: 'refused', why: e.message }, ...twins] }; } };
  // (what the Figma leg's compare reads of the store, read once and only where a reading kept its walked drawing)
  let figmaCtx = null;
  // (and a walked drawing's compare kept between reports, under all it reads: the drawing, its contract, every
  // contract (the mains) and the house's settings, the stored snapshot, the read-back settings, the compare's code, the walk and the measuring
  // rule's version; with no inputs of today's to key it by, compared every time)
  let allContracts = null;
  const comparedOnce = (folder, contract, walked, compare) => {
    const f = now.figma && now.figma[folder];
    if (!f || !f.store || !f.code) return compare();
    // (the house's settings too: a contract with none of its library's is read under them)
    allContracts ||= createHash('sha1').update(JSON.stringify([contracts(where), houseSettings()])).digest('hex');
    const key = createHash('sha1').update(JSON.stringify([createHash('sha1').update(walked).digest('hex'), hashOf(contract), allContracts, f.store, f.settings, f.code, f.walk, DEFINITION_VERSION])).digest('hex');
    const file = path.join(figmaCacheDir(home), `${folder}.json`), kept = read(file);
    if (kept && kept.key === key) return kept;
    const r = compare();
    try { fs.mkdirSync(path.dirname(file), { recursive: true }); const tmp = `${file}.${process.pid}`; fs.writeFileSync(tmp, JSON.stringify({ key, rt: { rows: r.rt.rows, combinations: r.rt.combinations, ...(r.rt.cut && { cut: r.rt.cut }), ...(r.rt.notCompared && { notCompared: r.rt.notCompared }), ...(r.rt.assisted && { assisted: r.rt.assisted }) }, geo: r.geo })); fs.renameSync(tmp, file); } catch { /* not kept: compared again next time */ }
    return r;
  };
  // (the instances of components the library does not hold: drawn open, compared; left closed, their insides left to code)
  const foreignOf = (contract) => { if (!Object.keys(library).length) return { none: 'no library' }; const all = [contract.anatomy || {}, ...(contract.variants || []).map((v) => v.add || {})].flatMap((A) => Object.entries(A)), opened = foreignOpened(contract, library);
    const ids = new Set(all.filter(([, e]) => e && e.kind === 'instance' && !placedOf(library, e)).map(([id]) => id));
    return { open: [...ids].filter((id) => opened.has(id)).length, closed: [...ids].filter((id) => !opened.has(id)).length }; };
  // (the rows only the library's stored file holds, Figma's to give and no drawing's: the library tier, stored-state.mjs)
  // (the widths the library's own layers store each text at, read once, the first time a reading has rows to split)
  const allSpecs = () => fs.readdirSync(where.paths.components).map((f) => read(path.join(where.paths.components, f, 'figma.json'))).filter(Boolean);
  let textWidth = null;
  const widths = (t) => { textWidth ||= textWidths(allSpecs()); return textWidth(t); };
  // (and the value the library's own layers store each bound corner's variable at)
  let boundValue = null;
  const bound = (name) => { boundValue ||= boundValues(allSpecs()); return boundValue(name); };
  const storedOf = (folder, contract) => figmaGap(storedGap(read(path.join(where.paths.components, folder, 'figma.json')), contract, { textWidth: widths, boundValue: bound }));
  // (a browser reading's rows against its contract: roundTrip, with each value the code was not driven to a row)
  // (and, the browser leg alone, a raw value the project's code wrote held to the design's token by value, `tokens`, counted in
  // byValue: the self and second legs hold none so, as to-code writes var() for every token, a raw one there is a row)
  const browserRows = (contract, code, whens = false) => {
    const lib = skippedAsInvalid(contract, { ...(code.skipped || {}), ...Object.fromEntries(Object.entries(code.unoffered || {}).map(([k, vs]) => [k, [...((code.skipped || {})[k] || []), ...vs.map((v) => (v && typeof v === 'object' ? v.value : v))]])) });
    const r0 = roundTrip(lib, code.asFigma, { mains, layoutUnit: true, opened: openedIn(code.asFigma, library), belowZero: settingsOf(folderOfContract.get(contract)).belowZero, settings: settingsOf(folderOfContract.get(contract)), whens, tokens });
    const old = causeless(code.unoffered);
    return { ...r0, old, rows: [...r0.rows, ...(old ? [] : unofferedRows(contract, code.unoffered))] };
  };
  // (why a browser reading is stale, or null: its read failed, of another contract, build, Chrome or reader than today's)
  // (`stated`, the declarations a browser reading keeps, is on every one read since it was: one without it that holds a row
  // only the code states can neither excuse that row nor count it against the component, under a push's pin either)
  // (and what proves an assist on a prop is said, none found as [], by every reading taken since one kept it: one that
  // marks such an assist and says nothing there is old, on any leg)
  const unproved = (code) => (Object.keys(PROOFS).some((rule) => ((code.assisted || {})[rule] || []).some((at) => proofAt(at) && !(code.stated || {})[proofAt(at)])) ? 'taken before a reading kept what proves an assist it marks (its `stated`)' : null);
  const undeclared = (code, rows) => !code.stated && rows.some((r) => r.library == null && r.drawn != null);
  const browserStale = (folder, contract, code, old, rows) => { const failedCode = ((taken.browser || {})[folder] || {}).failed;
    return failedCode ? `its last read failed (${failedCode}): this one is older` : !code.of ? 'taken before readings were fingerprinted' : code.of !== hashOf(contract) ? 'its contract changed since' : old ? 'taken before each value it was not driven to carried its cause' : undeclared(code, rows) ? 'taken before a reading kept the declaration each value came from (its `stated`)' : unproved(code) || builtMoved(code.built) || browserMoved(code.chrome) || readerMoved(code.reader, folder); };
  const folderOfContract = new Map(contracts(where).map(({ folder, contract }) => [contract, folder]));
  // (each placed component's own browser rows, read once, for the rows a placing component's reading shares with it: ownedRows)
  const ownBrowser = new Map();
  const ownRowsOf = (f) => {
    // (none where that reading failed or is stale, as its own leg says it: a row is then this component's, kept)
    if (!ownBrowser.has(f)) { const c = contracts(where).find((x) => x.folder === f), code = c && read(path.join(readings, `${f}.json`)); const r = c && code && code.asFigma ? browserRows(c.contract, code, true) : null; ownBrowser.set(f, r && !browserStale(f, c.contract, code, r.old, r.rows) ? r.rows : null); }
    return ownBrowser.get(f);
  };
  for (const { folder, contract } of contracts(where)) {
    if (only.length && !only.includes(folder)) continue;
    const code = read(path.join(readings, `${folder}.json`));
    const failedCode = ((taken.browser || {})[folder] || {}).failed;
    if (!code || !code.asFigma) legs.browser[folder] = { skipped: failedCode ? `its read failed (${failedCode})` : 'no reading from code (eval.mjs --browser, or from-code.mjs, has not read it)' };
    // from-code fingerprints a reading from code with the contract it read against (`of`)
    // (the icons a project's code draws open, read from its reading (openedIn): there a glyph's box stays, elsewhere it
    // goes whole, to-figma's glyph; the self legs' markup draws open what foreignOpened lists)
    // the values the reading did not render are combinations it cannot compare: the person's skips, each with its why,
    // uncounted and said (the component then the same only apart from them); a value the code was not driven to (no
    // option says it, no join reached its axis, a state not forced: from-code joinsOf `unoffered`) one row each, a
    // difference, never a combination quietly not drawn
    else {
      const r1 = browserRows(contract, code), old = r1.old;
      // (a row inside a placed component its own reading already counts: counted there, once)
      const split = ownedRows(r1.rows, code.asFigma, library, (f) => (f === folder ? null : ownRowsOf(f)));
      const r = { ...r1, rows: split.rows, owned: split.owned };
      const st = browserStale(folder, contract, code, old, r1.rows);
      legs.browser[folder] = { rows: r.rows, ...(r.owned.length && { owned: r.owned }), ...withGuesses(tagsOf(code, 'browser', contract), r1), combinations: r.combinations, ...(r.byValue && { byValue: r.byValue.length }), ...predicted(code), ...(r.cut && { cut: r.cut }), ...notComparedOf(r, code), ...(st && { stale: st }), ...pinnedOf('browser', folder, st),
        ...(Object.keys(code.skipped || {}).length && { skippedCombinations: (roundTrip(skippedAsInvalid(contract, code.skipped), code.asFigma, { limit: 0 }).invalid || 0) - (roundTrip(contract, code.asFigma, { limit: 0 }).invalid || 0) }),
        ...((code.unmatched || []).length && { unmatched: code.unmatched }) }; }
    // (the design as the self legs draw it, its keyboard-focus boolean folded into the state: fold-states.mjs, the two one
    // and the same at every combination)
    const made = madeOf.get(folder) ?? contract;
    const own = read(path.join(selfDir, `${folder}.json`));
    const failedSelf = ((taken.self || {})[folder] || {}).failed, olderSelf = own && own.asFigma && olderCode('self', folder, ownNow(folder));
    if (!own || !own.asFigma || (olderSelf && !older)) legs.self[folder] = { skipped: olderSelf || (failedSelf ? `its read failed (${failedSelf})` : 'not read from the toolkit\'s own rendering (eval.mjs --self)'), ...(olderSelf && { older: true }) };
    else { const opened = openedFor(made, library, own), r = roundTrip(selfOf(made), own.asFigma, { mains, layoutUnit: true, whens: true, opened, belowZero: settingsOf(folder).belowZero, settings: settingsOf(folder), tokens }), st = olderSelf || stale('self', folder, contract) || unproved(own); legs.self[folder] = { ...splitLeft(ownColourRows(r.rows, contract, own, mains), gapOf(made, mains, settingsOf(folder), { read: own.asFigma, ...gaps, opened })), foreign: foreignOf(contract), ...withGuesses(tagsOf(own, 'self', contract), r), combinations: r.combinations, ...predicted(own), ...notComparedOf(r, own), ...(r.cut && { cut: r.cut }), ...(st && { stale: st }), ...pinnedOf('self', folder, st), ...unsaidLeg(contract, folder) }; }
    // the second trip, held to the first: what it changes is the translation not settling (idempotence)
    const again = read(path.join(drawn, 'self2', 'from-code', `${folder}.json`));
    // (its own key, as readSelf records it: the project's own inputs and the first reading it went round from)
    const ownSecond = again && own && ownNow(folder) && secondKey(ownNow(folder), fs.readFileSync(path.join(selfDir, `${folder}.json`), 'utf8'));
    const olderSecond = again && again.asFigma && (olderCode('second', folder, ownSecond) || (olderSelf && `its first reading is not counted: ${olderSelf}`));
    if (!again || !again.asFigma || !own || !own.asFigma || (olderSecond && !older)) legs.second[folder] = { skipped: olderSecond || 'not read a second time (eval.mjs --second)', ...(olderSecond && { older: true }) };
    else {
      // held to the first reading as it stands: one taken again since the second trip went round is stale
      // only the combinations the library draws (a reading carries no invalid list of its own)
      const opened = openedFor(made, library, own, again);
      const r = roundTrip({ ...own.asFigma, invalid: made.invalid, drawn: made.drawn }, again.asFigma, { mains, layoutUnit: true, pointerFrom: made, whens: true, opened, belowZero: settingsOf(folder).belowZero, settings: settingsOf(folder) }), t = (taken.second || {})[folder];
      const key = now.inputs && now.inputs[folder] && secondKey(now.inputs[folder], fs.readFileSync(path.join(selfDir, `${folder}.json`), 'utf8'));
      const st = olderSecond ? olderSecond : !t ? 'taken before readings were fingerprinted' : unchecked('second') ? unchecked('second') : t.hash !== hashOf(own.asFigma) ? 'its first reading was taken again since' : legs.self[folder].stale ? `its first reading is stale (${legs.self[folder].stale})` : moved(t, key, 'second', folder, ownSecond) || unproved(again);
      legs.second[folder] = { ...splitLeft(r.rows, gapOf(made, mains, settingsOf(folder), { read: again.asFigma, ...gaps, opened })), foreign: foreignOf(contract), ...withGuesses(tagsOf(again, 'second', [own.asFigma, contract]), r), combinations: r.combinations, ...predicted(again), ...notComparedOf(r, again), ...(r.cut && { cut: r.cut }), ...(st && { stale: st }), ...pinnedOf('second', folder, st), ...unsaidLeg(contract, folder) };
    }
    const back = read(path.join(drawn, `${folder}.roundtrip.json`));
    // a drawing that could not be measured (a font Figma's cloud lacks): its reason, never rows (to-figma's UNMEASURED)
    if (back && back.unmeasured) { legs.figma[folder] = { skipped: back.unmeasured }; continue; }
    // a reading that kept its walked drawing (to-figma --verify's `walked`) is held to the store and the compare as they
    // stand, now (heldInStore, the one compare --verify ran): stale only by what it would draw and the walk
    if (back && back.walked) {
      // (a run that does not ask for the Figma leg, --mechanisms on the self leg, never compares it)
      if (asked && !asked.includes('figma')) { legs.figma[folder] = { skipped: 'the Figma leg was not asked' }; continue; }
      const st = figmaStaleOf(folder, contract, back);
      let r;
      try { r = comparedOnce(folder, contract, back.walked, () => { figmaCtx ||= storeContext(where, { mains, walkVersion: walkVersion() }); return heldInStore(figmaCtx, folder, contract, unpackWalked(back.walked)); }); } catch (e) { legs.figma[folder] = { skipped: `its walked drawing could not be measured (${String(e.message).split('\n')[0]})` }; continue; }
      // (no stored figma.json: its geometry not compared, never the same by what it lacks, and not stale by it)
      legs.figma[folder] = { ...splitLeft([...r.rt.rows, ...(r.geo || [])], storedOf(folder, contract)), ...withGuesses({ untagged: true }, r.rt), combinations: r.rt.combinations, ...(r.rt.cut && { cut: r.rt.cut }), ...(r.rt.notCompared && { notCompared: r.rt.notCompared }), ...(st && { stale: st }), ...pinnedOf('figma', folder, st), ...(!r.geo && { lacks: 'geometry' }) };
      continue;
    }
    // one that did not (stored before it was kept) is its stored rows: a reading whose geometry was not compared (taken
    // before it was kept, or with no stored figma.json) is stale, as one taken before fingerprints is, and never the
    // same (isSame) by the geometry it lacks
    const st = back && figmaStaleOf(folder, contract, back);
    legs.figma[folder] = back ? { ...splitLeft([...back.rows, ...(back.geometry || [])], storedOf(folder, contract)), ...withGuesses({ untagged: true }, back), combinations: back.combinations, ...(back.cut && { cut: back.cut }), ...(back.notCompared && { notCompared: back.notCompared }), ...(st && { stale: st }), ...pinnedOf('figma', folder, st), ...(!back.geometry && { lacks: 'geometry' }) } : { skipped: 'not drawn and read back (eval.mjs --draw)' };
  }
  return { home, legs };
}

/* Measured, before what its rows say: rows read, none stale, nothing it lacks, every combination read and none cut, at
   least one combination compared, and every field compared (roundTrip's notCompared: a field one side does not state).
   A reading that compared nothing, or left a field uncompared, is unmeasured there, never the same (2026-12-04 audit). */
const compared = (x) => !!x.rows && !x.rows.length && !x.stale && !x.lacks && !x.predicted && !x.cut && x.combinations !== 0 && !(x.notCompared && x.notCompared.length);
/* A reading the same, one definition on every leg: measured, no row, no row left to code (what code is left to say is
   not shown the same), no combination predicted instead of read, none cut, nothing it was not compared on (a Figma
   reading with no geometry), and not stale: a reading of other inputs than today's measures something else, so it is
   said `stale N` in the headline and never counted the same (2026-11-30: every Figma reading was stale and 31 counted
   the same). */
export const isSame = (x) => compared(x) && !(x.left && x.left.length) && !x.skippedCombinations;
/* The same but for the combinations the person's mapping skips, each with its why: said beside, never counted the same. */
export const isSameApartFromSkipped = (x) => !!x.skippedCombinations && isSame({ ...x, skippedCombinations: 0 });
/* The same strictly: the same, and no field guessed from the design (`assisted`, the guesses of from-code's tags, tagsOf;
   a complement or an input echo is not scored), so every field was compared.
   A reading not tagged (taken before the tags; the Figma leg, whose drawer's copies are not tagged yet) is not known
   strictly, so never strictly the same. */
// (and nothing the generated code left unwritten as no source states it, `unsaid`, to-markup's unsaidOf: said in the
// file, counted here; the person's rule, 2026-12-11. A name the generated type requires from the caller is not unsaid
// (`required`, to-markup requiredIn, said apart by unsaidNote): 2026-12-17, delegated by the person, agreed between the
// round-trip session and a project's session; where no type can require it, the untyped snippet, its file still says it)
export const isStrict = (x) => isSame(x) && !!x.assisted && !Object.keys(x.assisted).length && !(x.unsaid && x.unsaid.length);
/* A weaker tier, said beside the same and never instead: the same, or held back only by rows left to code inside or on a
   component another library holds (inside-foreign, foreign-own), which the markup marks and does not draw. */
const FOREIGN = new Set(['inside-foreign', 'foreign-own']);
export const isSameApartFromForeign = (x) => compared(x) && (x.left || []).every((r) => FOREIGN.has(r.gap)) && !x.skippedCombinations;
/* A third tier, beside the other two: held back only by what the library itself holds back, another library's insides
   and an override no prop of the placed component carries (one on an instance it exposes is ours, exposed-unforwarded,
   and holds a component out of this tier), and a prop a placed component declares and binds to nothing (unbound-prop).
   The user's ruling, 2026-11-26: what Figma allows and no code can express is counted apart, never among the toolkit's
   differences. Never with combinations the mapping skips (`skippedCombinations`), as isSame: what was not compared is no
   tier's. */
// (and, beside them, a field the Figma leg's drawing does not draw or its drawn side cannot state (geometry.mjs UNDRAWN),
// counted by its name in the round's set-aside rows: a field the walk began recording is no flip of a drawing that never
// drew it, and no component the same by it)
export const LIBRARY = new Set([...FOREIGN, 'unexposed-override', 'unbound-prop', ...Object.keys(STORED_GAPS), ...Object.keys(UNDRAWN)]);
export const isSameApartFromLibrary = (x) => compared(x) && (x.left || []).every((r) => LIBRARY.has(r.gap)) && !x.skippedCombinations;
/* A fourth tier, S2's exit, beside strictly and never instead (the person's ruling, 2026-12-15, the round trip's plan,
   Rulings, "S2's tier", as S1's library tier of 2026-12-08): the same apart from named gaps, what the generated code
   leaves unwritten (`unsaid`, to-markup unsaidIn) of a kind NAMED_GAPS allows, and the rows at its places, each tagged
   generator-unsaid by rowKinds given that list (the reading's `kinds`, withKinds). Measured as isSame is but for those
   rows; never with a row of another kind or none tagged, a row left to code (another library's insides included), a
   field guessed from the design, a reading not tagged, or a combination the mapping skips. `allowed` the list (tests). */
/* The kinds set aside, each only once PROVEN that no source of the contract can state it (the person, 2026-12-15: "we
   need to be 100% sure these are gaps that cannot be solved, otherwise we are cheating"): kind → the name of the test in
   test-eval.mjs that shows it, each landed by its own proof step (primary-source research into what Figma's plugin and
   REST APIs and the snapshot's walk can record, a probe or test showing no source states it, an independent review);
   test-eval holds each name to a case. No kind of the gap list is proven, so each of those counts against the exit. */
/* None is proven, so none is set aside. A row kind may be, by its own key; text-width-rounded was, until 2026-12-24: its
   condition measured no text, so a gap 4 px off in a row of five passed for rounding. The reader lays such texts out at the
   whole px Figma stores (from-code-places.mjs insetsIn), so the room is compared as it is and that kind is gone. */
export const NAMED_GAPS = {};
export const isSameApartFromGaps = (x, allowed = NAMED_GAPS) => !!x.rows && compared({ ...x, rows: [] }) && x.rows.every((r, i) => { const k = (x.kinds || [])[i]; return k === 'generator-unsaid' ? !(r && r.unsaid && !Object.hasOwn(allowed, r.kind)) : !!k && Object.hasOwn(ROW_KINDS, k) && Object.hasOwn(allowed, k); })
  && !(x.left && x.left.length) && !x.skippedCombinations && !!x.assisted && !Object.keys(x.assisted).length && (x.unsaid || []).every((u) => Object.hasOwn(allowed, u.kind));
/* A component's strict count: its rows, its rows left to code and its fields guessed from the design. */
const assistedFields = (x) => Object.values(x.assisted || {}).reduce((a, l) => a + l.length, 0);
const strictCount = (x) => x.rows.length + (x.left || []).length + assistedFields(x) + (x.unsaid || []).length;

/* The kinds a row is tagged with, each from a fact the stored snapshot gives the reader, never from how a row moved: what
   the land's reading gate (reading-gate.mjs) excuses a held-out component's move by, named in a `Reading-cause:` trailer,
   since a held-out component is never named (panel.mjs readHeldOut). `unproven`: it names a possibility and no cause, so
   no trailer excuses a move by it. */
export const ROW_KINDS = {
  'text-default-unrecorded': { says: 'a row at a text a text property sets, or at a placed instance whose component has a text property, where the stored figma.json records no default for that property (no textDefaults entry: a walk before snapshot 0.136.0)' },
  'slot-layers-unrecorded': { says: 'a row at a slot layer or inside one, or a props row differing in slot properties alone, of a component whose stored figma.json records no slot property\'s layers (no slots[].layers: a walk before snapshot 0.137.0)' },
  'generator-unsaid': { says: 'a row at a place the generated file\'s gap list holds, as the reading\'s `unsaid` gives it (to-markup unsaidIn, S2 NG-b): one of its own entries, a row at or inside a part it names, a text a prop it names sets, or a props row differing only in props it names' },
  'raw-against-token': { says: 'a row where one side names a token and the other holds a plain number or colour, the value the code wrote with no var naming that token (from-code keeps it raw, S2 NG-a), which the compare could not hold to the token by its value there' },
  'zero-token-assisted': { says: 'an entry the reading marks assisted by design-zero-token (from-code: a zero the code wrote raw, given the design\'s zero token at that place, counted in the strict count, never a value of its own)' },
  'empty-prop-assisted': { says: 'an entry the reading marks assisted by empty-shows (from-code emptyShows: a design boolean the code says by whether a text is given, read as that boolean), where the reading keeps what proves it (its `stated`: the page draws otherwise with that code prop), counted in the strict count' },
  'joined-prop-assisted': { says: 'an entry the reading marks assisted by joined-prop (from-code joinedPropKeys: a code prop the project\'s own mapping joins to a design prop of another name), where the reading keeps what proves it (its `stated`: the code declares that prop, or the page draws otherwise with it), counted in the strict count' },
  'worded-prop-assisted': { says: 'an entry the reading marks assisted by design-prop-for-words (from-code: a code prop whose words fill the part a design prop fills, given that prop\'s name), where the reading keeps what proves it (its `stated`: the page draws its words in a part), counted in the strict count' },
  'entry-text-assisted': { says: 'an entry the reading marks assisted by design-entry-text (from-code: a text field\'s words, given the id and name of the one text layer the design draws in that box), counted in the strict count' },
  'no-figma-field': { says: 'a row of the browser leg at a field Figma has none for, stated by the project\'s own code and by the design nowhere: every feature of capabilities.json that names the field gives it no Figma field (a cursor, a box that may shrink), and the reading keeps the declaration the value came from (its `stated`)' },
  'field-unwalked': { says: 'a row of the browser leg at a field the code states and the design does not, which the walk that took the stored file never read: walk-releases.json dates the field to a release after the one the token snapshot records for that file; a file with no release recorded has none of this kind, nor has a value of a CSS property the reading keeps no declaration of (its `stated`)' },
  'text-width-unmeasured': { says: 'a row at a part scaled with a box auto-width texts alone make as wide, narrower in code by its share of less than 1 px a text: Figma\'s rounding up could account for it and so could a text narrower in code, and the reading holds no width of the code\'s texts to tell them apart (scaledTextWidthRounded); no named gap, so it counts as a difference', unproven: true },
};
/* The auto-width texts a layer's width is made of, where nothing else in it can vary: `{ n, texts }`, `n` the px the
   rounding of their widths can add along it (a row: each text; a column: its widest, 1), `texts` their ids; or null.
   A number is fixed (none); a text hugging its words (width_and_height) is one; a box hugging its width, no minimum
   or maximum, sums its flow's (a row) or takes their most (a column), each fixed or so made; a box filling a parent
   that hugs it alone takes its own flow's, as that parent's width is then this one's own. A placed instance is its
   own component's at its props (`placed(e)`: that contract's anatomy at them, or null), whose texts are another's
   words, never counted: it adds a text or is null. */
function widthOfTexts(A, id, placed = () => null, seen = 0) {
  const e = A.get(id);
  if (!e || seen > 12) return null;
  if (typeof e.width === 'number') return { n: 0, texts: [] };
  // (a min or max width on any box on the way bounds it otherwise than its texts: none counted)
  if (e.minWidth != null || e.maxWidth != null) return null;
  if (e.kind === 'text') return e.autoResize === 'width_and_height' && e.width === 'hug' ? { n: 1, texts: [id] } : null;
  const flowOf = (G, at) => [...G].filter(([, x]) => x && x.parent === at && !x.absolute && x.position !== 'absolute' && x.visible !== false);
  const boxOf = (G, at, b) => {
    if (!b || !b.layout || !['row', 'column'].includes(b.layout.direction) || b.minWidth != null || b.maxWidth != null) return null;
    const kids = flowOf(G, at);
    if (!kids.length) return null;
    const each = kids.map(([k]) => widthOfTexts(G, k, placed, seen + 1));
    if (each.some((x) => !x)) return null;
    return { n: b.layout.direction === 'row' ? each.reduce((a, x) => a + x.n, 0) : Math.max(...each.map((x) => x.n)), texts: each.flatMap((x) => x.texts) };
  };
  if (e.kind === 'instance') {
    const P = placed(e);
    if (!P || !P.get('root')) return null;
    const r = typeof P.get('root').width === 'number' ? { n: 0 } : boxOf(P, 'root', P.get('root'));
    return r && r.n === 0 && (e.width === 'hug' || e.width === undefined) ? { n: 0, texts: [] } : null;
  }
  if (e.width === 'hug') return boxOf(A, id, e);
  if (e.width === 'fill') {
    const up = A.get(e.parent);
    return up && up.width === 'hug' && up.minWidth == null && up.maxWidth == null && flowOf(A, e.parent).length === 1 && flowOf(A, e.parent)[0][0] === id ? boxOf(A, id, e) : null;
  }
  return null;
}
/* Whether a row is a part scaled with its parent (Figma's scale constraint, a share of the parent in code) that the
   rounding of the parent's texts' widths alone could move (text-width-unmeasured: the code's own text widths are in no
   reading, so a text narrower in code by as little reads the same, and the row stays a difference that says so): at
   `<part>.width`, `.absolute.x` or `.absolute.end`, both sides numbers, in a combination (`anatomies`) whose part
   states that value, scaled horizontally, its x, width and end numbers, so its parent as wide as their sum; the
   parent's width made of auto-width texts alone (widthOfTexts); the code's value that share of a parent narrower than
   the design's by more than 0 and less than 1 px a text along it (the design's box is the wider: a wider part in code is
   no rounding, and stays a row). Returns the texts, or null. Only the self leg's rows. */
export function scaledTextWidthRounded(anatomies, r, placed = () => null) {
  const m = r && typeof r.at === 'string' && /^(.+)\.(width|absolute\.x|absolute\.end)$/.exec(r.at);
  if (!m || typeof r.library !== 'number' || typeof r.drawn !== 'number' || Math.abs(r.library) < 0.5) return null;
  const valueOf = (e) => (m[2] === 'width' ? e.width : e.absolute[m[2] === 'absolute.x' ? 'x' : 'end']);
  let texts = null;
  for (const A of anatomies || []) {
    // (a combination whose part has the row's value is one the row may stand for: one not scaled there, or not placed
    // by numbers, makes the row a difference of its own)
    const e = A.get(m[1]), placedBy = !!e && !!e.absolute && [e.width, e.absolute.x, e.absolute.end].every((v) => typeof v === 'number');
    if (!e || !(placedBy ? Math.abs(valueOf(e) - r.library) <= 0.01 : m[2] === 'width' && e.width === r.library)) continue;
    if (!placedBy || !e.constraints || e.constraints.horizontal !== 'scale') return null;
    const P = e.absolute.x + e.width + e.absolute.end, w = widthOfTexts(A, e.parent, placed);
    if (!w || !w.n || P <= 0) return null;
    const under = P - (r.drawn * P) / r.library;
    if (!(under > 0.005 && under < w.n)) return null;
    texts = [...new Set([...(texts || []), ...w.texts])];
  }
  return texts;
}
/* Every combination of a contract's enum and boolean props, each anatomy as layers.mjs expand resolves it (its parts by
   id), or null past 512 combinations (none tagged then, never a sample). */
export function combinationAnatomies(contract) {
  const axes = Object.entries(contract.props || {}).filter(([, p]) => p && (p.type === 'enum' || p.type === 'boolean')).map(([k, p]) => [k, p.type === 'boolean' ? [false, true] : p.values || []]);
  if (axes.reduce((n, [, v]) => n * Math.max(1, v.length), 1) > 512) return null;
  let combos = [{}];
  for (const [k, vs] of axes) combos = combos.flatMap((c) => vs.map((v) => ({ ...c, [k]: v })));
  return combos.map((w) => new Map(Object.entries(expand(contract, { ...variantDefaults(contract), ...w }))));
}
/* (a row's own shape, the kinds that need no stored fact: a token name against a plain value, an assisted zero token) */
const looksRaw = (v) => typeof v === 'number' || (typeof v === 'string' && /^(#|rgba?\()/i.test(v.trim()));
const namesToken = (v) => typeof v === 'string' && v.includes('/') && !/^(#|rgba?\(|var\(|calc\(|\{)/i.test(v.trim());
const ASSIST_KINDS = new Map([['design-zero-token', 'zero-token-assisted'], ['empty-shows', 'empty-prop-assisted'], ['joined-prop', 'joined-prop-assisted'], ['design-prop-for-words', 'worded-prop-assisted'], ['design-entry-text', 'entry-text-assisted']]);
export { noFigmaField };
/* Whether the reading holds the declaration a value at `at` came from (from-code-boxes.mjs fieldsStated, the reading's
   `stated`): one there whose value, as written or as the page computed it, is the value read. A field's name says only that
   Figma has none for it, never that the code states one (report 1c0af3e0: a cursor no rule writes, read as wait, was excused). */
const sameWord = (a, b) => a != null && b != null && typeof b !== 'object' && (String(a).trim() === String(b).trim() || (String(a).trim() !== '' && String(b).trim() !== '' && Number(a) === Number(b)));
export const statedSo = (stated, at, read) => ((stated || {})[at] || []).some((x) => sameWord(x.value, read) || sameWord(x.computed, read));
// (an assist on a prop, only with what proves it, kept beside it: from-code assistProofs; the mark says only which rule
// gave the prop, report 1c0af3e0)
const provedSo = (stated, r) => !PROOFS[r.assisted] || ((stated || {})[proofAt(r.at)] || []).some((x) => PROOFS[r.assisted].includes(x.from));
const shapeKind = (r, stated) => (!r ? null : ASSIST_KINDS.has(r.assisted) ? (provedSo(stated, r) ? ASSIST_KINDS.get(r.assisted) : null)
  : !r.assisted && !r.unsaid && !r.gap && ((namesToken(r.library) && looksRaw(r.drawn)) || (namesToken(r.drawn) && looksRaw(r.library))) ? 'raw-against-token' : null);
/* Each row's kind (a ROW_KINDS key) or null, in order: `rows` a component's entries, `folder` its folder in the store
   `where` routes to, read with its official contract and the stored figma.json of it and of each component it places;
   `unsaid` the reading's gap list (measure's `unsaid`: what the generated code left unwritten, to-markup unsaidIn), none
   given none read; `stated` the declarations the reading kept (statedSo) and what proves its assists on a prop
   (provedSo), none given no field is known to be stated and no such assist proved. */
export function rowKinds(where, folder, rows, unsaid = [], leg = null, stated = null) {
  const read = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };
  const all = contracts(where), own = all.find((x) => x.folder === folder), specOf = (f) => read(path.join(where.paths.components, f, 'figma.json'));
  const spec = specOf(folder);
  if (!own || !spec) return rows.map((r) => shapeKind(r, stated));
  const contract = own.contract;
  // (the text properties whose default a spec does not record, by their Figma names; whether it records no slot's layers)
  const textUnrecorded = (s) => new Set(Object.entries((s && s.props) || {}).filter(([p, t]) => t === 'TEXT' && typeof ((s.textDefaults || {})[p]) !== 'string').map(([p]) => p));
  const slotsUnrecorded = (s) => Object.entries((s && s.props) || {}).some(([p, t]) => t === 'SLOT' && !Array.isArray(((s.slots || {})[p] || {}).layers));
  const parts = new Map();
  for (const A of [contract.anatomy || {}, ...(contract.variants || []).map((v) => v.add || {})]) for (const [id, e] of Object.entries(A)) if (e && typeof e === 'object' && !parts.has(id)) parts.set(id, e);
  // (this component's texts set by a text property whose default the spec does not record: by the prop's `sets`, or a
  // text whose words are that prop's reference)
  const unrecorded = textUnrecorded(spec), ownText = new Set();
  for (const [id, p] of Object.entries(contract.props || {})) if (p && p.type === 'string' && unrecorded.has(p.figma)) {
    for (const s of p.sets || []) ownText.add(s);
    for (const [pid, e] of parts) if (e.content === `{${id}}`) ownText.add(pid);
  }
  const slots = slotsUnrecorded(spec), slotParts = new Set(slots ? [...parts].filter(([, e]) => e.kind === 'slot').map(([id]) => id) : []);
  // (a placed component's folder by its key first, as placedOf finds it: two of one name are two folders)
  const held = contractLibrary(all.filter((x) => x.contract).map((x) => [x.folder, x.contract])), placed = new Map();
  const placedText = (e) => { const f = e && e.kind === 'instance' && (placedOf(held, e) || {}).folder; if (!f) return false; if (!placed.has(f)) placed.set(f, textUnrecorded(specOf(f)).size > 0); return placed.get(f); };
  // (the gap list's places: the props it names, by contract key and by Figma name, the texts they set, and the parts it names)
  const gapProps = new Set((unsaid || []).filter((u) => u && typeof u.at === 'string' && u.at.startsWith('props.')).map((u) => u.at.slice(6)).filter((k) => (contract.props || {})[k]));
  const gapFigma = new Set([...gapProps].map((k) => contract.props[k].figma || k)), gapParts = new Set((unsaid || []).filter((u) => u && typeof u.at === 'string' && !u.at.startsWith('props.')).map((u) => u.at)), gapText = new Set();
  for (const k of gapProps) { for (const s of contract.props[k].sets || []) gapText.add(s); for (const [pid, e] of parts) if (e.content === `{${k}}`) gapText.add(pid); }
  // (a placed instance's own anatomy at the props it is given, by its contract's Figma names and values; null where one
  // does not map)
  const placedAt = (e) => {
    const c = placedOf(held, e);
    if (!c || !c.props) return null;
    const when = {};
    for (const [name, v] of Object.entries(e.with || {})) {
      const [k, p] = Object.entries(c.props).find(([k, p]) => p && (p.figma === name || k === name)) || [];
      if (!p) return null;
      if (p.type === 'enum') { const i = (p.figmaValues || []).indexOf(v); when[k] = i >= 0 ? p.values[i] : (p.values || []).includes(v) ? v : undefined; if (when[k] === undefined) return null; }
      else if (p.type === 'boolean') when[k] = v === true || v === 'true';
    }
    return new Map(Object.entries(expand(c, { ...variantDefaults(c), ...when })));
  };
  // (whether the walk that took this component's file is known to be older than the release that began recording a field)
  let release;
  const unwalked = (field) => {
    const since = (Object.entries(WALKED).find(([, keys]) => keys.includes(field)) || [])[0];
    if (!since) return false;
    if (release === undefined) release = walkedAt(where.paths.components)(folder);
    return release !== null && versionLess(release, since);
  };
  let combined;
  const anatomies = () => (combined === undefined ? (combined = combinationAnatomies(contract)) : combined);
  return rows.map((r) => {
    if (!r || typeof r.at !== 'string') return null;
    // (an entry of the gap list itself, as the gate's runner keeps it beside the rows)
    if (r.unsaid) return 'generator-unsaid';
    const shape = shapeKind(r, stated);
    if (shape || PROOFS[r.assisted]) return shape;
    if (r.at === 'props') {
      // (each side as the row holds it: an object, or its key, restKey's JSON)
      const side = (v) => { if (typeof v === 'string') { try { v = JSON.parse(v); } catch { return {}; } } return v && typeof v === 'object' ? v : {}; };
      const l = side(r.library), d = side(r.drawn);
      const moved = [...new Set([...Object.keys(l), ...Object.keys(d)])].filter((k) => l[k] !== d[k]);
      if (slots && moved.length && moved.every((k) => (l[k] ?? d[k]) === 'slot')) return 'slot-layers-unrecorded';
      return moved.length && moved.every((k) => gapFigma.has(k)) ? 'generator-unsaid' : null;
    }
    const el = r.at.split('.')[0], segs = el.split('/');
    if (segs.some((_, i) => slotParts.has(segs.slice(0, i + 1).join('/')))) return 'slot-layers-unrecorded';
    if (ownText.has(el) || placedText(parts.get(el))) return 'text-default-unrecorded';
    if (gapText.has(el) || segs.some((_, i) => gapParts.has(segs.slice(0, i + 1).join('/')))) return 'generator-unsaid';
    // (a field the project's own code states and the design does not: one Figma has none for, or one its walk never read)
    if (leg === 'browser' && r.library == null && r.drawn != null && !r.gap && !r.assisted && r.at.includes('.')) {
      const field = r.at.slice(el.length + 1);
      // (its declaration, for one CSS has a property for; the markup states the others, a link's address, and none is kept: fieldsStated)
      if (propertyOf(field) && !statedSo(stated, r.at, r.drawn)) return null;
      if (noFigmaField(field)) return 'no-figma-field';
      if (unwalked(field)) return 'field-unwalked';
    }
    // (a part scaled with a box auto-width texts alone make as wide: named, never excused; on the self leg alone, the
    // design against code, as the second holds code against code)
    const scaled = leg === 'self' && scaledTextWidthRounded(anatomies(), r, placedAt);
    if (scaled && !scaled.some((id) => ownText.has(id) || gapText.has(id))) return 'text-width-unmeasured';
    return null;
  });
}

/* A leg's readings measured now, [component, reading]: one not read, or stale, is not. */
export const measuredIn = (cs) => Object.entries(cs).filter(([, x]) => x.rows && !x.stale);
/* The counts a measure stands at, and what rose or went against the accepted ones. A stale reading is not measured, so it
   has no count: against an accept it is a reading gone, until it is read again. */
// (what is left to code is held too, as its own leg: a part that comes to be drawn only at a pointer state moves its rows
// there, and that rise is said, not hidden)
export const counts = (legs) => Object.fromEntries(Object.entries(legs).flatMap(([leg, cs]) => {
  const measured = measuredIn(cs), out = [[leg, Object.fromEntries(measured.map(([c, x]) => [c, x.rows.length]))]];
  // (every component the leg splits, 0 included: one whose left rows fall to none is measured, not gone)
  const left = measured.filter(([, x]) => x.left);
  if (left.length) out.push([`${leg} left`, Object.fromEntries(left.map(([c, x]) => [c, x.left.length]))]);
  // (and the combinations predicted, not read: every component that says how many, 0 included, as `left`: one read in
  // full since its accept is a count that fell, never a reading gone)
  const said = measured.filter(([, x]) => typeof x.predicted === 'number');
  if (said.length) out.push([`${leg} predicted`, Object.fromEntries(said.map(([c, x]) => [c, x.predicted]))]);
  // (and the strict count of every tagged reading: rows, rows left to code, fields assisted)
  const tagged = measured.filter(([, x]) => x.assisted);
  if (tagged.length) out.push([`${leg} strict`, Object.fromEntries(tagged.map(([c, x]) => [c, strictCount(x)]))]);
  return out;
}));
// A strict count (`<leg> strict`) that accepted.json does not hold at all is new bookkeeping of a leg already accepted,
// not a rise: unaccepted says it, worse passes it. Any other count absent (a base leg, `left`, `predicted`) is still
// held, each reading newly measured.
export const derivedOnly = (leg, accepted) => / strict$/.test(leg) && (accepted || {})[leg] === undefined;
export const unaccepted = (now, accepted) => Object.entries(now).filter(([leg, cs]) => derivedOnly(leg, accepted) && Object.keys(cs).length)
  .map(([leg, cs]) => `${leg}: not yet accepted (${Object.keys(cs).length} component${Object.keys(cs).length === 1 ? '' : 's'}): --accept once to hold it`);
