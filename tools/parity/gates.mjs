#!/usr/bin/env node
/*
 * tools/parity/gates.mjs — the parity loop's gates, part of the design-to-code
 * parity engine (README.md here; the method is
 * skills/design-code-parity, references/gates.md and gates-16-31.md).
 *
 *   node tools/parity/gates.mjs --repo <dir>    every gate that needs no browser
 *
 * A gate is a function of the project (project.mjs) and, for the ones a
 * render answers, of what the run measured; each returns findings, one line
 * each, and a finding fails. The ones here need no browser, and `run.mjs`
 * runs them too, so a full run is every gate:
 *
 *   waivers         gate 6   every waiver has its shape (an owner, a bound on a number) and names a layer that is drawn
 *   variants        gate 3   every variant drawn is rendered or `unmeasured`, and no excuse outlives it
 *   backlog         gate 2   every spec and frame is mapped or in the backlog with a reason, and no entry outlives its gap
 *   codeOnly        gate 4   every value a mapping's controls offer is rendered as a variant, or `codeOnly`
 *   literals        gate 5   no raw value where a token belongs, unless `literals` says why
 *   overrides       gates 18, 27  what a frame changes inside an instance it places is mapped, or `overrides` says why
 *   staleCopies     gate 29  every frame places a library component through one imported copy, never an older one beside it
 *   layerCoverage   gates 8, 13   every layer a frame composes or a variant draws is mapped, credited or `excluded`
 *   specKeys        gate 10  every key the snapshot records is compared or excused
 *   configured      notes    what a project leaves off, said rather than silent
 *
 * and the ones a render answers, which `run.mjs` calls with what it measured:
 *
 *   staleMappings   a mapped layer no rendered variant draws
 *   copyMissing     a word the frame draws that the page does not say, unless `content` says why
 *   domCoverage     an element a component renders that no mapped layer measures (DOM_COVERAGE runs in the page)
 *
 * Stale waivers (gate 6) are `waivers.mjs` `staleAcross`, and the baseline
 * (gate 12) `baseline.mjs`. Nothing here names a project: what differs is the
 * project's mapping and its `parity` block.
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { layerIndex } from './layers.mjs';
import { componentOfInstance } from '../component-contract/layers.mjs';
import { defaultVariantOf, isPrimitive } from '../shared/names.js';
import { SPEC_KEYS, unreadRules } from './adapt.mjs';
import { propTypeIn, propsOf, libraryIndex, placedVariant } from './placed.mjs';
import { isFocus } from './states.mjs';
const { drawsStroke, versionLess } = createRequire(import.meta.url)('../snapshot/spec.cjs');
import { checkContract, checkDeclarations, staleExcuses } from './spec-keys.mjs';
import { staleAcross as staleWaivers, checkWaiver, keyParts, glob, a11yRuleOf } from './waivers.mjs';

import { realpathSync } from 'node:fs';
const require = createRequire(import.meta.url);
const { slug, layerPaths } = require('../snapshot/spec.cjs');
const { nameOf } = require('../snapshot/graph.cjs');
const LINKED_FROM = Object.entries(require('../component-contract/walk-releases.json').before).find(([, keys]) => keys.includes('links'))[0];
const HERE = path.dirname(fileURLToPath(import.meta.url));

/* Shape geometry, and a frame Figma named itself, is a drawing primitive a browser draws and nobody maps; an instance
   never is: names.js isPrimitive, by type (its hasDefaultName is the rule the components audit flags unnamed layers by). */
/* A slot is a node Figma made a slot (`type: 'SLOT'`), whatever it is called:
   a name test missed `Main menu slot`, `Buttons slot` and `Extra content slot`
   and walked their contents as the placing instance's chrome. */
const isSlot = (n, slots = EMPTY) => n.type === 'SLOT' || slots.has(n.name);
const EMPTY = new Set();
/* The slots a set declares (`props`: a name → 'SLOT'), for its variants the
   plugin derived from a boolean: those were walked from a detached instance,
   which has no slots, so they record the slot as a FRAME (design-system-
   snapshot 0.49.2 puts the type back; snapshots before it carry the frame). */
export const slotsOf = (spec) => new Set(Object.entries((spec && spec.props) || {}).filter(([, v]) => v === 'SLOT').map(([k]) => k));

export { glob };
/* Does a table of excuses (keys may glob) cover this key? Each key that
   covered something is added to `used`, for staleness. */
const excusedBy = (table = {}, used = new Set()) => {
  const globs = Object.keys(table).filter((k) => k.includes('*')).map((k) => [k, glob(k)]);
  return (key) => {
    if (table[key]) { used.add(key); return true; }
    const hit = globs.find(([, re]) => re.test(key));
    if (hit) used.add(hit[0]);
    return Boolean(hit);
  };
};

/* ── gate 6, at load ────────────────────────────────────────────────────── */

/*
 * Every waiver a project declares, before anything is measured: its shape
 * (`checkWaiver`: an owner, a bound on a number, no field nothing reads), and
 * that its layer is drawn somewhere — in a variant of the component, or in the
 * frame — or, for `-present`, mapped. A waiver whose layer resolves nowhere
 * matches no row and, if it is content or a decision, is never stale either:
 * 303 keys on one project sat that way after its paths were respelled exact.
 * Judged across every target declaring the same waiver, as staleness is. And
 * on a screen, `-present` on a layer the frame draws can never differ — the
 * frame draws every layer in its tree — so it only credited coverage: that is
 * `excluded`, which goes stale when the frame stops drawing the layer. A
 * screens file's `false` that drops nothing is named here too.
 */
export function waivers(project) {
  const out = [];
  const shape = new Map(), reach = new Map();
  for (const t of project.targets) {
    const trees = t.spec.variants.map((v) => layerIndex(v, project.propLinks));
    const mapped = new Set([...Object.keys(t.mapping.layers || {}), ...[...t.variants.values()].flatMap((r) => Object.keys(r.layers || {}))]);
    const tables = [t.mapping.waivers, t.mapping.appWaivers, ...[...t.variants.values()].map((r) => r.own)];
    for (const table of tables) for (const [key, w] of Object.entries(table || {})) {
      const id = `${key}\0${JSON.stringify(w)}`;
      // only appWaivers expand a `*` (waivers.mjs appWaivers); anywhere else
      // the differ looks the key up as written and it excuses nothing, and a
      // decision that excuses nothing is never stale (round 3, S1's mapping)
      if (table !== t.mapping.appWaivers && key.includes('*')) out.push(`${t.name}: ${key} — a \`*\` is read in appWaivers only; here the key is looked up as written and excuses nothing — name each layer`);
      if (!shape.has(id)) shape.set(id, { key, lines: checkWaiver(key, w), names: [] });
      shape.get(id).names.push(t.name);
      // (an accessibility waiver names a rule, no layer: what it excuses is judged where the rows are, run.mjs)
      if (a11yRuleOf(key) !== null) continue;
      const { layer, prop } = keyParts(key);
      if (layer.includes('*')) continue;
      const drawn = layer === '$root' || trees.some((ix) => ix.has(layer));
      if (!reach.has(id)) reach.set(id, { key, ok: false, names: [] });
      const r = reach.get(id);
      r.ok ||= drawn || (prop === '-present' && mapped.has(layer));
      r.names.push(t.name);
      if (t.kind === 'screen' && prop === '-present' && drawn) out.push(`${t.name}: ${key} — the frame draws ${layer}, so -present never differs here; a layer the page does not build is \`excluded\` with the reason`);
    }
  }
  const where = (names) => { const u = [...new Set(names)]; return `${u.slice(0, 3).join(', ')}${u.length > 3 ? ` and ${u.length - 3} more` : ''}`; };
  for (const { lines, names } of shape.values()) for (const l of lines) out.push(`${where(names)}: ${l}`);
  for (const { key, ok, names } of reach.values()) if (!ok) out.push(`${where(names)}: ${key} — no variant or frame that declares it draws ${keyParts(key).layer}, so it excuses nothing`);
  // a path listed under copy, runtime or children asserts on that layer only,
  // so one the frame does not draw asserts nothing and says nothing: after a
  // layer was renamed, 8 copy paths on the old name dropped 32 assertions from
  // one project's run with the run still green (2026-11-10)
  for (const t of project.targets) {
    const trees = t.spec.variants.map((v) => layerIndex(v, project.propLinks));
    // adapt walks mapped layers only, so a path drawn but not mapped asserts nothing too
    const mapped = new Set([...Object.entries(t.mapping.layers || {}), ...[...(t.variants || new Map()).values()].flatMap((r) => Object.entries(r.layers || {}))].filter(([, sel]) => sel).map(([l]) => l));
    if (t.mapping.root) mapped.add('$root');  // adapt maps $root from `root`, which expand() takes out of layers
    // `children: true` is a switch, not a list (run.mjs), and names no layer
    for (const field of ['copy', 'runtime', 'children']) for (const layer of Array.isArray(t.mapping[field]) ? t.mapping[field] : []) {
      if (typeof layer !== 'string') continue;
      if (!trees.some((ix) => ix.has(layer))) out.push(`${t.name}: ${field} "${layer}" — no frame or variant draws that layer, so it asserts nothing; respell it to the path the snapshot holds, or delete it`);
      else if (!mapped.has(layer)) out.push(`${t.name}: ${field} "${layer}" — no selector maps that layer, so it asserts nothing; map it, or delete it`);
    }
  }
  // a translation is a decision stated once (waivers.mjs translationsFor): its shape is a decision's, and `on` names targets
  for (const [key, w] of Object.entries((project.parity && project.parity.translations) || {}).flatMap(([k, v]) => (Array.isArray(v) ? v.map((x) => [k, x]) : [[k, v]]))) {
    if (!w || typeof w !== 'object' || !w.reason) { out.push(`parity.translations: ${key} — a translation is { reason, within? | is? | decision: 'unset', on?, except? }`); continue; }
    // an empty glob or list would name every target or none, never what was meant
    for (const f of ['on', 'except']) if (w[f] !== undefined && !([].concat(w[f]).length && [].concat(w[f]).every((x) => typeof x === 'string' && x))) out.push(`parity.translations: ${key} — \`${f}\` is a glob, or a list of them, over target names`);
    // 'unset' is a bound (the page sets nothing), not an owner
    if ((w.decision !== undefined && w.decision !== 'unset') || w.content !== undefined || w.fix !== undefined) out.push(`parity.translations: ${key} — a translation is accepted by being one: it takes no owner`);
    // the differ looks a translation up as layer.prop; a bare layer or a clip is read through paths it does not reach
    if (key.includes(' :: ')) out.push(`parity.translations: ${key} — a translation is matched against layer.prop, never a variant; scope it with \`on\``);
    const { prop } = keyParts(key);
    if (!prop) out.push(`parity.translations: ${key} — a translation names a layer and a prop (layer.prop); a layer's presence is a screen's own waiver`);
    else if (prop === '-clipped') out.push(`parity.translations: ${key} — clipped text is a screen's own waiver, not a translation`);
    const { on: _, except: __, ...rest } = w;
    for (const l of checkWaiver(key, { decision: true, ...rest })) out.push(`parity.translations: ${l}`);
  }
  out.push(...(project.unusedFalse || []));
  return out;
}

/* ── gate 3 ─────────────────────────────────────────────────────────────── */

/** Variants no mapping renders and no reason excuses, and mappings pointing at nothing. */
export function variants(project) {
  return [...project.orphans, ...project.targets.flatMap((t) => t.unrendered)];
}

/* ── gate 2 ─────────────────────────────────────────────────────────────── */

/*
 * Built, or in the backlog with a reason; never quietly neither. A spec
 * folder or a frame nothing maps is a gap, and the backlog names it; an
 * entry for a gap that has closed is stale. A component folder holding code
 * and no spec is a gap the other way — code the library does not draw — and
 * is named under the backlog's `_code`, with why. A SCREEN is excused only by a capability the runner
 * lacks, from the closed list below (design-code-parity gate 24): "the code lives somewhere
 * else" is a file in the wrong folder, not a reason.
 */
export const RUNNER_CANNOT = new Set([
  'interaction', // a state that exists only after a gesture the page state cannot drive (a drag, a timed animation)
]);
export function backlog(project) {
  const out = [];
  const { backlog: entries = {}, specs, frames, targets, paths, snapshot } = project;
  const where = project.parity.backlog || 'the backlog';
  const mappedFolders = new Set(targets.filter((t) => t.kind === 'component').flatMap((t) => [t.folder, t.covers].filter(Boolean)));
  const mappedFrames = new Set(targets.filter((t) => t.kind === 'screen').map((t) => t.folder));
  const keys = Object.keys(entries).filter((k) => !k.startsWith('_'));
  const reason = (e) => (typeof e === 'string' ? e : e && e.reason) || '';
  for (const folder of specs.keys()) {
    if (!mappedFolders.has(folder) && !entries[folder]) out.push(`${folder}: a component spec nothing maps, and not in ${where}`);
  }
  const codeFolders = fs.existsSync(paths.components) ? fs.readdirSync(paths.components, { withFileTypes: true }).filter((d) => d.isDirectory() && !specs.has(d.name)).map((d) => d.name) : [];
  const code = entries._code || {};
  for (const folder of codeFolders) if (!code[folder]) out.push(`${folder}: a component folder with no spec — code the library does not draw — and not under \`_code\` in ${where} with the reason`);
  for (const [folder, why] of Object.entries(code)) {
    if (!codeFolders.includes(folder)) out.push(`${folder}: under \`_code\` in ${where}, and it is no longer a folder without a spec`);
    if (!reason(why).trim()) out.push(`${folder}: under \`_code\` in ${where} with no reason`);
  }
  for (const id of frames.keys()) if (!mappedFrames.has(id) && !entries[id]) out.push(`${id}: a frame marked ready for dev that nothing maps, and not in ${where}`);
  for (const k of keys) {
    const e = entries[k];
    if (!reason(e).trim()) out.push(`${k}: in ${where} with no reason`);
    if (mappedFolders.has(k) || mappedFrames.has(k)) out.push(`${k}: in ${where} and measured — delete the entry`);
    else if (!specs.has(k) && !frames.has(k)) out.push(`${k}: in ${where}, and no spec, frame or folder has that name any more`);
    if (frames.has(k)) {
      if (typeof e !== 'object' || !RUNNER_CANNOT.has(e.needs)) out.push(`${k}: a screen is excused only by a capability the runner lacks (${[...RUNNER_CANNOT].join(', ')}), as { needs, reason } — "${typeof e === 'object' ? e.needs : 'a sentence'}" is not one; drive it (\`page\`: scroll, click, fill, focus) or map it`);
      // two assertions one project's own test carried and the move to the
      // toolkit dropped (item 41 of the 2026-10-02 review)
      if (reason(e).trim() && reason(e).trim().length < 40) out.push(`${k}: a screen's reason has to say enough to argue with (40 characters at least)`);
      if (/route|not a story|lives in|where it lives|src\/app/i.test(reason(e))) out.push(`${k}: excused for where its code lives — move it where the run reads it`);
    }
  }
  // Every icon the library publishes is in the repo, and nothing more.
  const meta = snapshot._meta || {};
  if (paths.icons && fs.existsSync(paths.icons) && Array.isArray(meta.icons)) {
    const files = new Set(fs.readdirSync(paths.icons).filter((f) => f.endsWith('.svg')).map((f) => f.replace(/-\d+\.svg$/, '')));
    const named = new Set(meta.icons.map(slug));
    for (const n of meta.icons) if (!files.has(slug(n))) out.push(`icon ${n}: in the library, missing from ${path.relative(project.repo, paths.icons)}`);
    for (const f of files) if (!named.has(f)) out.push(`icon ${f}: in ${path.relative(project.repo, paths.icons)}, not in the library`);
  }
  return out;
}

/* ── gate 4 ─────────────────────────────────────────────────────────────── */

/*
 * Every value a mapping's `controls` offer — a select's options, a boolean's
 * true — is rendered by some listed variant, the control's default by any,
 * or excused under `codeOnly` (`size` for the control, `size=xl` for one
 * value). A value the code offers and the design never drew is a question
 * for the designer. Read only where a mapping declares its controls.
 */
export function codeOnly(project) {
  const out = [];
  for (const t of project.targets) {
    const m = t.mapping;
    if (!m.controls || !Array.isArray(m.variants)) continue;
    const used = {};
    for (const v of m.variants) for (const [k, val] of Object.entries(v.props || {})) (used[k] ||= new Set()).add(String(val));
    const offered = [];
    const D = (project.parity.variants || {}).disabled;
    for (const [c, def] of Object.entries(m.controls)) {
      if (def.type === 'select') offered.push(...def.options.map((o) => [c, String(o)]));
      if (def.type === 'boolean' && !(D && c === D.arg)) offered.push([c, 'true']);
      if (def.default !== undefined) (used[c] ||= new Set()).add(String(def.default));
    }
    const excuses = m.codeOnly || {};
    for (const [c, o] of offered) {
      if ((used[c] && used[c].has(o)) || excuses[c] || excuses[`${c}=${o}`]) continue;
      out.push(`${t.name}: the code offers ${c}=${o} and no variant renders it — map it, or a codeOnly '${c}=${o}'`);
    }
    for (const k of Object.keys(excuses)) {
      const [c, o] = k.split('=');
      if (!(c in m.controls) || (o !== undefined && !offered.some(([a, b]) => a === c && b === o))) out.push(`${t.name}: codeOnly '${k}' excuses a value the controls no longer offer`);
    }
  }
  return out;
}

/* ── gate 5 ─────────────────────────────────────────────────────────────── */

/*
 * A raw value where the library has a token: a hex fill or stroke, a literal
 * text style or effect, an unbound padding, gap, radius, stroke width or
 * opacity. Each is a decision the design system did not make, and the
 * comparison reads it as one it did. Excused per mapped component under
 * `literals`, keyed `Layer.kind`; and a colour style's stops are tokens.
 */
const isRaw = (c) => typeof c === 'string' && /^(#|rgb)/.test(c);
export function rawValues(node) {
  const raws = [...(node.fills || []).filter(isRaw).map((c) => ['fill', c]), ...(node.strokes || []).filter(isRaw).map((c) => ['stroke', c])];
  if (node.textStyle === 'literal') raws.push(['text style', 'literal']);
  if (node.effect === 'literal') raws.push(['effect', 'literal']);
  const b = node.bindings || {};
  if (node.pad && node.pad.some(Boolean) && !(b.pad && b.pad.every((x, i) => x || !node.pad[i]))) raws.push(['padding', node.pad.join(' ')]);
  if (node.gap && !b.gap && !/^SPACE_BETWEEN/.test(node.align || '')) raws.push(['gap', node.gap]);
  if (node.radius && !b.radius) raws.push(['radius', node.radius]);
  if (node.strokeSides && drawsStroke(node) && !(b.strokeWeight && b.strokeWeight.every((x, i) => x || !node.strokeSides[i]))) raws.push(['stroke width', node.strokeSides.join(' ')]);
  if (node.opacity !== undefined && !b.opacity) raws.push(['opacity', node.opacity]);
  return raws;
}
export function literals(project) {
  const out = [];
  const byFolder = new Map();
  for (const t of project.targets.filter((x) => x.kind === 'component')) {
    const e = byFolder.get(t.folder) || {};
    byFolder.set(t.folder, Object.assign(e, t.mapping.literals || {}));
  }
  for (const [folder, excused] of byFolder) {
    const s = project.specs.get(folder);
    const seen = new Set(), used = new Set();
    const walk = (n, variant) => {
      for (const [kind, value] of rawValues(n)) {
        const key = `${n.name}.${kind}`;
        if (excused[key]) { used.add(key); continue; }
        if (seen.has(key)) continue;
        seen.add(key);
        out.push(`${folder}: "${n.name}" carries a raw ${kind} ${value} in ${variant} — a token, or a literals '${key}' with the reason`);
      }
      (n.children || []).forEach((c) => walk(c, variant));
    };
    for (const v of s.variants) walk(v, v.name);
    for (const k of Object.keys(excused)) if (!used.has(k)) out.push(`${folder}: literals '${k}' excuses a raw value the spec no longer carries`);
  }
  for (const ps of project.snapshot.paintStyles || []) {
    for (const p of ps.paints || []) {
      const raw = p.type === 'SOLID' ? (isRaw(p.color) ? [p.color] : []) : (p.stops || []).map((st) => st.color).filter(isRaw);
      for (const c of raw) out.push(`colour style "${ps.name}" carries a raw ${c} — bind the stop to a variable`);
    }
  }
  return out;
}

/* ── gates 18 and 27 ────────────────────────────────────────────────────── */

/* The fields a frame overriding one changes what is on screen. */
const VISUAL = ['fills', 'strokes', 'strokeSides', 'strokeAlign', 'effect', 'effects', 'radius', 'opacity', 'textStyle', 'lineHeight', 'textAlign'];

/* The library layer an instance is of, its spec found by the key it records
   (adapt.mjs libraryIndex) and its variant by what it states, else by the
   set's default (placedVariant). Null where the repo stores no spec it places;
   `{ base: null }` where it stores one and nothing says which variant. */
function baseFor(node, library, walked) {
  const found = libraryIndex(library).of(node);
  if (!found) return null;
  const placed = placedVariant(node, found);
  return { base: placed && placed.variant, spec: found.spec, told: linksTold(found.spec, walked && walked.get(found.name)), against: placed && placed.by === 'default' ? placed.variant.name : null };
}

/* Whether a stored spec says which layers its properties reach: by its `links`, or by leaving them out at a release of the
   walk that records them, which means none is linked. An older walk's, or one of no stated release, says nothing. */
const linksTold = (spec, release) => Boolean(spec.links || (release && !versionLess(release, LINKED_FROM)));
/* The layers of the list at `path` (addresses) that properties of one kind reach in a placed variant: [{ prop, seg }]. */
function linkedIn({ base, spec }, path, kind) {
  const here = JSON.stringify(path);
  return Object.entries(spec.links || {}).filter(([, l]) => l.kind === kind && (!l.variants || l.variants.includes(base.name)))
    .flatMap(([prop, l]) => l.layers.filter((segs, i) => JSON.stringify(segs.slice(0, -1)) === here && (!l.layerVariants || !l.layerVariants[i] || l.layerVariants[i].includes(base.name))).map((segs) => ({ prop, seg: segs[segs.length - 1] })));
}
/* Whether an instance swap reaches the layer at `seg`, asked of each placed component it is drawn inside (`owners`, each
   with the path from it: a nested component's swap is in its own spec): true, false, or, where none that is recorded does
   and one is not (no spec stored, no variant told, no links recorded), the instance whose record is missing. */
function swapAt(owners, seg) {
  let unread = null;
  for (const { placed, path, of } of owners) {
    if (!placed || !placed.base || (!placed.told && Object.values(placed.spec.props || {}).includes('INSTANCE_SWAP'))) unread = unread || of;
    else if (linkedIn(placed, path, 'mainComponent').some((l) => l.seg === seg)) return true;
  }
  return unread || false;
}

/* A layer list with each one's address, as the walk's `links` number them: `Name`, then `Name[2]`. */
const addressed = (list) => { const seen = {}; return list.map((node) => { const n = (seen[node.name] = (seen[node.name] || 0) + 1); return { node, seg: n > 1 ? `${node.name}[${n}]` : node.name, name: node.name }; }); };
/*
 * What a placed variant draws at `path` (addresses) at the values the instance states: the variant's own children, less
 * each layer a boolean it states off shows, more each one a boolean it states on shows, taken from the drawing the walk
 * stores of that boolean alone (`<variant>, <boolean>=True`, whose value is the one that is not the variant's own). Which
 * layer a property reaches is the snapshot's `links`, never a count of names.
 * → `{ entries: [{ node, seg, name }], untold, doubts }`: `name` is the layer's name in the frame, a stated instance
 * swap's where it renamed the layer; `untold(name)`, whether the store does not record what shows a layer of that name;
 * `doubts`, the names of those the frame does not draw as the instance's stated value says, however many both draw.
 */
function drawnAt(node, placed, path, theirs, mine) {
  const { base, spec } = placed, entries = addressed(theirs.children).map((e, at) => ({ ...e, at }));
  if (!placed.told && Object.values(spec.props || {}).includes('BOOLEAN')) return { entries, untold: () => true, doubts: [] };
  const props = node.props || {}, unknown = new Set(), doubts = new Set();
  const shown = linkedIn(placed, path, 'visible'), swaps = linkedIn(placed, path, 'mainComponent').filter(({ prop }) => typeof props[prop] === 'string');
  const drawing = (prop, v) => (spec.variants || []).find((x) => x.name === `${base.name}, ${prop}=${v ? 'True' : 'False'}`);
  const untold = (seg, on) => {
    const own = seg.replace(/\[\d+\]$/, ''), names = [own, ...swaps.filter((s) => s.seg === seg).map((s) => props[s.prop])].map(slug);
    names.forEach((n) => unknown.add(n));
    // (one of several namesakes is not told from the rest, so whether it is drawn is not known)
    const alone = shown.filter((x) => x.seg.replace(/\[\d+\]$/, '') === own).length === 1, drawn = mine.children.filter((c) => names.includes(slug(c.name))).length;
    if (on === null || !alone || drawn !== (on ? 1 : 0)) doubts.add(own);
  };
  for (const { prop, seg } of shown) {
    const on = props[prop] == null ? null : /^true$/i.test(String(props[prop]));
    const flip = on !== null && drawing(prop, on);
    if (!flip) {
      if (on === null || !drawing(prop, !on)) untold(seg, on); // else the value stated is the variant's own
      continue;
    }
    if (!on) {
      const i = entries.findIndex((e) => e.seg === seg && !e.by);
      if (i < 0) untold(seg, on); else entries.splice(i, 1);
      continue;
    }
    const box = path.reduce((at, s) => at && (addressed(at.children || []).find((e) => e.seg === s) || {}).node, flip);
    const all = addressed((box && box.children) || []), i = all.findIndex((e) => e.seg === seg);
    if (i < 0) { untold(seg, on); continue; }
    const own = shown.filter((x) => x.prop === prop).map((x) => x.seg);
    entries.push({ ...all[i], by: prop, at: all.slice(0, i).filter((e) => !own.includes(e.seg)).length - 0.5 });
  }
  entries.sort((x, y) => x.at - y.at || (x.node.index ?? 0) - (y.node.index ?? 0));
  const glyphsOf = (e) => swaps.filter((s) => s.seg === e.seg).map((s) => slug(props[s.prop]));
  const settled = new Set(entries.filter((e) => !glyphsOf(e).length));
  for (const e of entries.filter((x) => !settled.has(x))) {
    const glyphs = glyphsOf(e), spare = (name) => named(mine.children, name).length > named([...settled], name).length;
    const is = mine.children.find((c) => c.instanceOf && spare(c.name) && glyphs.some((g) => slug(nameOf(c.instanceOf, (x) => slug(x) === g)) === g));
    if (is) e.name = is.name;
    settled.add(e);
  }
  return { entries, untold: (name) => unknown.has(slug(name)), doubts: [...doubts] };
}
const named = (list, name) => list.filter((c) => c.name === name);
/* The layer names one list draws another number of than the other: [[name, unread]]. An instance gone and another in its
   place is a swap, content as its prop is (figma-fact:editor-swap-name-unlisted), where a recorded swap reaches each one
   gone (`swapped(seg)`, as swapAt); where the record of one is missing, `unread` names it. */
function otherwise(theirs, mine, swapped) {
  const names = [...new Set([...theirs, ...mine].map((c) => c.name))].filter((k) => named(theirs, k).length !== named(mine, k).length);
  const placed = (list, other) => list.filter((c) => (c.node || c).instanceOf && !named(other, c.name).length);
  const gone = placed(theirs, mine), come = placed(mine, theirs);
  const said = gone.length === come.length ? gone.map((e) => swapped(e.seg)) : [false], pair = new Set([...gone, ...come].map((c) => c.name));
  const unread = said.includes(false) ? null : said.find((s) => s !== true) || null;
  return names.filter((k) => !pair.has(k) || said.some((s) => s !== true)).map((k) => [k, pair.has(k) ? unread : null]);
}

/*
 * What a frame changes INSIDE a component it places, on a layer the mapping
 * does not name: the instance's own visual fields against the component this
 * repo builds (resolved — the compact form on disk records a variant as its
 * deltas, and read flat every unstated field looks overridden), and the
 * switch and variant props of instances nested in it (a text prop and a glyph
 * swap are content). `layers` is the mapping's measured paths, `waived` its
 * `overrides` (keys may glob with `*`). One finding per value:
 * `{ layer, field, was, now }`, with `against` naming the set's default where
 * the instance states no variant. An instance of a stored component whose
 * variant nothing says is a finding too, `{ layer, field: 'variant',
 * unresolved }`: nothing in it was compared. A layer inside it is held to its
 * twin there, by name and place among its namesakes: its visual fields, and
 * how many of the name are drawn (`drawn`, one hidden or added), against what
 * the values the instance states draw (drawnAt); a slot's content is the
 * frame's own. A prop only one of the two records is `unresolved`, nothing to
 * compare it with, and so are the layers the frame's walk did not reach
 * (`inside`) and one whose property the store does not record (`drawn`).
 * `walked` gives each component's walk release by name, by which a spec with
 * no `links` says none is linked, or nothing. A nested instance of another
 * component than its twin is a finding (`component`) unless a recorded swap
 * reaches it, and one of another component or variant is
 * held to its own component instead. One of something the repo has no
 * spec for (an icon shipped as an SVG) is skipped, not guessed.
 */
export function unnamedOverrides(tree, { layers, waived = {}, library, walked, used, excluded = {} }) {
  if (!library || library.size === 0) throw new Error('the library is empty, so the overrides gate would check nothing');
  const found = [];
  const excused = excusedBy(waived, used);
  // a layer the mapping excludes is not built, so nothing inside it is overridden on the page: it and its subtree are
  // exempt (report 19788f79: a frame's one text for a section's paragraphs, excluded, was asked for overrides as well)
  // (by the node, as the coverage gate takes it: its path through layerIndex, its subtree, and its twins of one name and
  // shape beside it)
  const outNodes = new Set();
  {
    const index = layerIndex(tree), parents = new Map();
    (function link(n) { (n.children || []).forEach((c) => { parents.set(c, n); link(c); }); })(tree);
    const take = (n) => { outNodes.add(n); (n.children || []).forEach(take); };
    for (const k of Object.keys(excluded)) {
      const r = (index.get(k) || {}).node;
      if (!r) continue;
      take(r);
      for (const t of (parents.get(r)?.children || [])) if (t !== r && t.name === r.name && shape(t) === shape(r)) take(t);
    }
  }
  const isOut = (n) => outNodes.has(n);
  const seen = new Map();
  // the layers an outer placed component's own drawing answered for: a component inside it is not asked again
  const answered = new Set();
  const differs = (mine, theirs, at, against) => {
    for (const field of VISUAL) {
      if (JSON.stringify(mine[field] ?? null) !== JSON.stringify(theirs[field] ?? null) && !excused(`${at}.${field}`)) {
        found.push({ layer: at, field, was: theirs[field] ?? null, now: mine[field] ?? null, ...against });
      }
    }
  };
  const walk = (node, parent) => {
    const key = parent ? `${parent} > ${node.name}` : node.name;
    const n = (seen.get(key) || 0) + 1;
    seen.set(key, n);
    const at = n > 1 ? `${key}#${n}` : key;
    if (isOut(node)) return;
    const placed = baseFor(node, library, walked), base = placed && placed.base;
    const against = placed && placed.against ? { against: placed.against } : {};
    if (placed && !base && !excused(`${at}.variant`)) found.push({ layer: at, field: 'variant', unresolved: node.instanceOf });
    if (base && !layers.has(at)) differs(node, base, at, against);
    if (base) {
      // `same`: both sides draw one component's layers, so a layer only one of them has is a difference
      const inner = (mine, theirs, where, path, same, owners) => {
        // (what a slot holds is the frame's own, however deep: an instance placed in it is held to its own component by `walk`)
        if (mine.type === 'SLOT') return;
        const counts = new Map();
        const asked = same && !isOut(mine) && !answered.has(mine), read = (n) => Boolean(n.children) && !n.cut;
        const whole = asked && read(mine) && read(theirs);
        const { entries, untold, doubts } = whole ? drawnAt(node, placed, path, theirs, mine) : { entries: addressed(theirs.children || []) };
        // (an instance the walk did not open draws as its own component does: the frame's opened alone is held to that, by
        // its own walk; the component's opened alone, or a depth cut, leaves the frame's layers unread)
        if (asked && !whole && (mine.cut || theirs.cut || read(theirs)) && !excused(`${where}.inside`)) found.push({ layer: where, field: 'inside', unresolved: read(mine) ? 'the frame' : read(theirs) ? 'the component' : 'neither' });
        if (whole) {
          answered.add(mine);
          const other = otherwise(entries, mine.children, (seg) => swapAt(owners, seg));
          for (const [name, unread] of [...other, ...doubts.filter((k) => !other.some(([o]) => o === k)).map((k) => [k, node.instanceOf])]) {
            if (named(mine.children, name).some(isOut) || excused(`${where} > ${name}.drawn`)) continue;
            if (unread || untold(name)) found.push({ layer: `${where} > ${name}`, field: 'drawn', unresolved: unread || node.instanceOf });
            else found.push({ layer: `${where} > ${name}`, field: 'drawn', was: named(entries, name).length, now: named(mine.children, name).length, ...against });
          }
        }
        for (const child of mine.children || []) {
          const k = (counts.get(child.name) || 0) + 1;
          counts.set(child.name, k);
          const childAt = k > 1 ? `${where} > ${child.name}#${k}` : `${where} > ${child.name}`;
          const { node: twin, seg } = named(entries, child.name)[k - 1] || {};
          // (one a stated swap renamed is another component's: content)
          if (!twin || twin.name !== child.name || isOut(child)) continue;
          const alike = child.instanceOf === twin.instanceOf && child.instanceOfKey === twin.instanceOfKey;
          const level = whole && !layers.has(childAt) && named(mine.children, child.name).length === named(entries, child.name).length;
          if (level && !samePlaced(child, twin)) {
            // (two components of one name are told apart by their keys)
            const swap = swapAt(owners, seg), say = (n) => (n.instanceOf && placedName(child) === placedName(twin) ? `${placedName(n)} (${n.instanceOfKey})` : placedName(n));
            if (swap !== true && !excused(`${childAt}.component`)) found.push(swap ? { layer: childAt, field: 'component', unresolved: swap } : { layer: childAt, field: 'component', was: say(twin), now: say(child), ...against });
          }
          let turned = false; // a prop of it said below, or excused: what it draws then is its own component's to answer
          // (which of several namesakes is gone is not recorded, so those are not told apart: `drawn` says it)
          if (level && alike && !baseFor(child, library)) differs(child, twin, childAt, against);
          // (one that states its types needs no spec of the library's to read them by)
          if (child.instanceOf && (child.props || twin.props) && !child.propTypes && libraryIndex(library).refused(child)) turned = JSON.stringify(propsOf(child)) !== JSON.stringify(propsOf(twin));
          else if (child.instanceOf && (child.props || twin.props)) {
            const had = propsOf(twin), has = propsOf(child);
            for (const p of new Set([...Object.keys(has), ...Object.keys(had)])) {
              const v = has[p];
              /* Words and glyphs are content: a prop is known as one by its type
                 in the library, the name only where the library lacks it — a
                 library renamed `Label text` to `Label` (13 Oct) and every
                 sidebar's company name read as a changed prop. */
              const type = propTypeIn(library, child, p);
              if (type === 'TEXT' || type === 'INSTANCE_SWAP') continue;
              if (JSON.stringify(had[p]) === JSON.stringify(v)) continue;
              // another component's props are its own
              const lone = !(p in had) || !(p in has);
              if (lone && !alike) continue;
              turned = true;
              if (layers.has(childAt) || excused(`${childAt}.props.${p}`)) continue;
              if (lone) found.push({ layer: childAt, field: `props.${p}`, unresolved: p in has ? 'the frame' : 'the component' });
              else found.push({ layer: childAt, field: `props.${p}`, was: had[p], now: v, ...against });
            }
          }
          inner(child, twin, childAt, [...path, seg], same && alike && !turned, [...owners.map((o) => ({ ...o, path: [...o.path, seg] })), ...(twin.instanceOf ? [{ placed: baseFor(twin, library, walked), path: [], of: twin.instanceOf }] : [])]);
        }
      };
      inner(node, base, at, [], true, [{ placed, path: [], of: node.instanceOf }]);
    }
    for (const child of node.children || []) walk(child, at);
  };
  for (const child of tree.children || []) walk(child, '');
  return found;
}
/* The component a layer places, null for one that is no instance; and whether two layers place one: by key where both record
   it, else by name. */
const placedName = (n) => (n.instanceOf ? componentOfInstance(n.instanceOf) : null);
const samePlaced = (a, b) => (a.instanceOfKey && b.instanceOfKey ? a.instanceOfKey === b.instanceOfKey : placedName(a) === placedName(b));
/* What was not compared, and the way on where there is one: the walk leaves a nested instance closed where Figma lists
   nothing changed in it, and stops at its depth cap, so walking the same file again leaves it as it is. */
function notCompared({ layer, field, unresolved }) {
  if (field === 'inside') return `inside ${layer} was not compared: ${unresolved === 'neither' ? 'neither walk' : `the walk of ${unresolved} alone`} reached its layers`;
  if (field === 'drawn') return `whether ${layer} is drawn was not compared: ${unresolved}'s stored spec does not record what shows it — walk the library and the frame again`;
  if (field === 'component') return `which component ${layer} places was not compared: ${unresolved}'s stored spec does not record which layers its swaps reach — walk the library and the frame again`;
  return `${layer}.${field} was not compared: ${unresolved} alone records it — walk the library and the frame again`;
}
/*
 * Per target: the frame (or the first variant) against the library. What the
 * frame changes fails, and so does an instance whose variant nothing says
 * (Gate 18's third caution in the skill's gates-16-31.md: walking again gives
 * it); any other thing not compared is a note, said once with the targets it
 * is in, as what a project leaves off is (`configured`). An
 * `overrides` reason that excuses nothing in any target declaring it is
 * stale, as a waiver is (staleAcross): a frame that stopped overriding the
 * value left its excuse behind, which then excused the next override of that
 * key unread (review 2026-10-02 round 2, R10).
 */
export function overrides(project) {
  const out = [], unread = new Map();
  const results = [];
  for (const t of project.targets) {
    const m = t.mapping;
    const { variant: tree, stands } = defaultVariantOf(t.spec);
    const skip = (why) => unread.set(why, [...(unread.get(why) || []), t.name]);
    if (stands) skip(`the walk records no default variant this set holds, so its first, ${tree.name}, was compared in its place — walk the library again`);
    const layers = new Set(Object.keys(m.layers).filter((l) => m.layers[l]));
    const used = new Set();
    for (const u of unnamedOverrides(tree, { layers, waived: m.overrides || {}, library: project.library, walked: project.walked, used, excluded: m.excluded || {} })) {
      if (u.field === 'variant') out.push(`${t.name}: ${u.layer} places ${u.unresolved}, whose variant neither its name, its props nor a recorded default gives, so what the frame changes in it was not compared — walk the library again, or say why under \`overrides\` as "${u.layer}.variant"`);
      else if (u.unresolved) skip(notCompared(u));
      else out.push(`${t.name}: ${u.layer}.${u.field} — the frame changes this inside the component it places; map the layer, or say why under \`overrides\` (${JSON.stringify(u.was)} → ${JSON.stringify(u.now)}${u.against ? `, against the set's default ${u.against}: the instance states no variant` : ''})`);
    }
    results.push({ name: t.name, declared: m.overrides || {}, used });
  }
  // an override excuse is never content or a ruling: staleness takes it as it is
  const plain = (d) => Object.fromEntries(Object.entries(d).map(([k, v]) => [k, typeof v === 'string' ? { reason: v } : { ...v, content: undefined, decision: undefined }]));
  for (const { key, names } of staleWaivers(results.map((r) => ({ ...r, declared: plain(r.declared) })))) {
    out.push(`${names.slice(0, 3).join(', ')}${names.length > 3 ? ` and ${names.length - 3} more` : ''}: overrides "${key}" excuses nothing the frame changes any more — delete it`);
  }
  return { findings: out, notes: [...unread].map(([line, all]) => [line, [...new Set(all)]]).map(([line, names]) => `${line} (${names.slice(0, 3).join(', ')}${names.length > 3 ? ` and ${names.length - 3} more` : ''})`) };
}

/* ── gate 29 ────────────────────────────────────────────────────────────── */

/*
 * A library component reaches the frames through one imported copy. Figma
 * keeps a file's copy of a library component per import, and an accepted
 * library update moves the copy the file's main components use; an instance
 * swapped to another variant inside a template can keep the copy it was
 * swapped to, so the update never reaches it and the frame keeps the old
 * drawing. The snapshot records both the library key and the file's id, so a
 * key under two ids is a stale copy (on the reference project a dialog's
 * footer stayed 1px off and a form label a pixel taller, 2026-11-09).
 */
export function staleCopies(project) {
  const copies = new Map();
  const walk = (n, where) => {
    if (!n || typeof n !== 'object') return;
    if (n.instanceOfKey && n.instanceOfId) {
      const byId = copies.get(n.instanceOfKey) || new Map();
      if (!byId.has(n.instanceOfId)) byId.set(n.instanceOfId, { name: String(n.instanceOf || n.name).split(' / ')[0], where });
      copies.set(n.instanceOfKey, byId);
    }
    for (const c of n.children || []) walk(c, where);
  };
  // every stored frame, mapped or not, and the whole of it: a copy outside a
  // map's rootLayer still draws the frame
  for (const f of (project.frames || new Map()).values()) walk(f.tree, f.name || f.id);
  const out = [];
  for (const byId of copies.values()) {
    if (byId.size < 2) continue;
    const seen = [...byId].map(([id, { name, where }]) => `${id} in ${where}`).join(', ');
    out.push(`${[...byId.values()][0].name}: the frames place it through ${byId.size} imported copies (${seen}) — one is older than the library; swap its instances in the template to the current copy, then take the snapshot again`);
  }
  return out;
}

/* ── gates 8 and 13 ─────────────────────────────────────────────────────── */

const shape = (n) => (n.children || []).map((c) => c.type).join('|');
const paints = (n) => n.type !== 'TEXT' && ((n.fills && n.fills.length) || (n.strokes && n.strokes.length) || n.effect
  || (Array.isArray(n.pad) && n.pad.some((v) => v > 0)));

/*
 * Every layer a frame composes is mapped, credited, or `excluded` with the
 * reason (gate 8). A library instance is one layer — its component's own run
 * measures its insides in every variant — except what the page puts in its
 * slots (a node of type SLOT), which is the screen's own; what a
 * component draws for itself is credited to the instance holding it. A layer
 * is credited, not mapped, when a mapped sibling of the same name, parent and
 * shape stands for it (seven cards behind one selector), or a cousin under a
 * covered parent of the same name does. A null mapping (no element of its
 * own) covers only a layer that paints nothing — a wrapper with a fill or a
 * padding mapped to null hides its paint — unless it is `excluded`, which
 * records that the page does not build it and takes its subtree. An
 * `excluded` layer the frame no longer draws is stale. (A `-present` waiver
 * took a subtree here until 2026-10-02, and went stale never: the `waivers`
 * gate now routes it to `excluded`.)
 */
export function screenCoverage(tree, mapping, links = null) {
  // `links`: a layer a swap renamed also answers at its component's path (layers.mjs); a node is named by its own path
  const index = layerIndex(tree, links);
  const pathOf = new Map([...index].reverse().map(([p, e]) => [e.node, p]));
  const parents = new Map();
  (function link(n) { (n.children || []).forEach((c) => { parents.set(c, n); link(c); }); })(tree);
  const own = [], chrome = new Map();
  // (a slot opens the screen's own content: what the designer put there is the screen's to map. Only a slot inside a
  // repeated row, a component placed several times side by side (a list's items), keeps its content with the row: the
  // rows are one kind, mapped once, their tags covered with them, never a layer each, report 347e1383; a component
  // placed once (a dialog, a prose section) opens its slot to the screen as before)
  const repeated = (n) => { const p = parents.get(n); return !!p && n.type === 'INSTANCE' && (p.children || []).some((c) => c !== n && c.type === 'INSTANCE' && c.name.replace(/#\d+$/, '') === n.name.replace(/#\d+$/, '') && c.instanceOf === n.instanceOf); };
  // (`row`: the repeated instance this node sits in, itself or an enclosing one: a list of `Job list` rows, each holding
  // one item whose tags sit in the item's slot, is one kind however deep the slot)
  (function walk(n, owner, row) {
    if (owner) chrome.set(n, owner);
    else if (n !== tree && !isPrimitive(n)) own.push(n);
    const inRow = row || (n !== tree && repeated(n));
    const next = isSlot(n) ? (owner && inRow ? owner : null) : (n !== tree && n.type === 'INSTANCE' ? n : owner);
    (n.children || []).forEach((c) => walk(c, next, inRow));
  })(tree, null, false);
  const layers = mapping.layers || {};
  const excluded = mapping.excluded || {};
  const at = (k) => (index.get(k) || {}).node;
  const nullPainters = new Set(Object.entries(layers).filter(([k, v]) => v === null && excluded[k] === undefined && at(k) && paints(at(k))).map(([k]) => at(k)));
  const resolved = new Set(Object.keys(layers).map(at).filter((n) => n && !nullPainters.has(n)));
  const decided = new Set();
  const take = (n) => { decided.add(n); (n.children || []).forEach(take); };
  // an excluded layer takes its subtree, and its twins of one name and shape
  // beside it: what is not built has nothing built inside it
  for (const k of Object.keys(excluded)) {
    const r = at(k);
    if (!r) continue;
    take(r);
    for (const s of (parents.get(r)?.children || [])) if (s !== r && s.name === r.name && shape(s) === shape(r)) take(s);
  }
  const memo = new Map();
  const covered = (n) => {
    if (memo.has(n)) return memo.get(n);
    memo.set(n, false);
    const ok = resolved.has(n) || decided.has(n)
      || (chrome.has(n) && covered(chrome.get(n)))
      || [...resolved].some((r) => r.name === n.name && parents.get(r) === parents.get(n) && shape(r) === shape(n))
      || [...resolved].some((r) => r.name === n.name && parents.get(r) && parents.get(n)
        && parents.get(r).name === parents.get(n).name && shape(r) === shape(n) && covered(parents.get(n)));
    memo.set(n, ok);
    return ok;
  };
  const missed = own.filter((n) => !covered(n)).map((n) => (nullPainters.has(n) ? `${pathOf.get(n)} (mapped to null, but it paints)` : pathOf.get(n)));
  const stale = Object.keys(excluded).filter((k) => !at(k));
  return { total: own.length, missed, stale, credited: own.filter((n) => !resolved.has(n) && covered(n)).length };
}

/*
 * Every layer of every variant a mapping renders is mapped (a null mapping
 * addresses it: it exists and no element answers for it), stands behind a
 * mapped representative of the same name, parent and shape, or is a library
 * instance under a mapped layer — measured by its own component's run and
 * recorded by that layer's children (gate 13). An instance is one layer;
 * Figma's primitives are not counted.
 */
export function componentCoverage(variant, layers, library, slots = EMPTY) {
  const index = layerIndex(variant);
  const resolved = new Set([variant, ...Object.keys(layers).map((k) => (index.get(k) || {}).node).filter(Boolean)]);
  const parents = new Map();
  (function link(n) { (n.children || []).forEach((c) => { parents.set(c, n); link(c); }); })(variant);
  const own = [];
  (function walk(n) {
    if (n !== variant && !isPrimitive(n)) own.push(n);
    // an instance is one layer, and what a slot holds is the caller's
    if ((n.type === 'INSTANCE' && n !== variant) || isSlot(n, slots)) return;
    (n.children || []).forEach(walk);
  })(variant);
  const instanceCredited = (n) => {
    if (n.type !== 'INSTANCE' || !libraryIndex(library).of(n)) return false;
    for (let a = parents.get(n); a; a = parents.get(a)) if (resolved.has(a)) return true;
    return false;
  };
  const covered = (n) => resolved.has(n) || instanceCredited(n)
    || [...resolved].some((r) => r.name === n.name && parents.get(r) === parents.get(n) && shape(r) === shape(n))
    || [...resolved].some((r) => r.name === n.name && parents.get(r) && parents.get(n) && parents.get(r).name === parents.get(n).name && shape(r) === shape(n));
  const pathOf = new Map([...index].map(([p, e]) => [e.node, p]));
  return { total: own.length, missed: own.filter((n) => !covered(n)).map((n) => pathOf.get(n)) };
}

/* The layers a variant renders with, and in a focus variant the ring Figma
   draws as a layer of its own (named as the project's `parity.variants.focusRing`
   says), mapped to the element that carries it: `focusRing`, else the
   mapping's `state` element (which a pointer hovers and a ring is drawn on),
   else the one that takes focus. A ring inside a nested instance is that
   instance's. */
export function variantLayers(project, target, name, rendered) {
  const layers = { ...rendered.layers };
  const ring = (project.parity.variants || {}).focusRing;
  if (ring && isFocus(rendered.pseudo)) {
    const tree = target.spec.variants.find((v) => v.name === name);
    const re = new RegExp(ring, 'i');
    const find = (n) => { for (const c of n.children || []) { if (re.test(c.name)) return c; if (c.type === 'INSTANCE') continue; const d = find(c); if (d) return d; } return null; };
    const node = tree && find(tree);
    if (node) {
      const p = [...layerIndex(tree)].find(([, e]) => e.node === node)[0];
      if (!(p in layers)) layers[p] = target.mapping.focusRing || target.mapping.state || rendered.on;
    }
  }
  return layers;
}

export function layerCoverage(project) {
  const out = [];
  // by component name, as baseFor reads it: a library routed with a platform stores `mobile-button`
  const library = project.library;
  for (const t of project.targets) {
    if (t.kind === 'screen') {
      const r = screenCoverage(t.spec.variants[0], t.mapping, project.propLinks);
      for (const m of r.missed) out.push(`${t.name}: draws ${m}, which nothing maps — map it, or put it in \`excluded\` with the reason`);
      for (const s of r.stale) out.push(`${t.name}: excludes ${s}, which the frame no longer draws`);
      continue;
    }
    const missed = new Map();
    for (const [name, r] of t.variants) {
      if ((t.mapping.unmeasured || {})[name]) continue;
      const v = t.spec.variants.find((x) => x.name === name);
      for (const m of componentCoverage(v, variantLayers(project, t, name, r), library, slotsOf(t.spec)).missed) if (!missed.has(m)) missed.set(m, name);
    }
    for (const [m, v] of missed) out.push(`${t.name}: draws ${m} (${v}), which nothing maps`);
  }
  return out;
}

/* ── gate 10 ────────────────────────────────────────────────────────────── */

/*
 * Every key the project's snapshot records is declared, and no excuse outlives its key in the walk: staleness is
 * judged from the walk's own code, the general source, never from the projects met (toolkit-standard §D 10;
 * spec-keys.mjs staleExcuses). It was judged across every registered project's snapshot, so an excuse for a key no
 * library yet used (a mask) was stale, and dropping it failed the next library that drew one.
 */
export function specKeys(project) {
  const trees = [...[...project.specs.values()].flatMap((s) => s.variants), ...[...project.frames.values()].map((f) => f.tree)];
  const findings = [];
  const r = checkContract(trees, SPEC_KEYS);
  if (r.undeclared.length) findings.push(`recorded and not declared: ${r.undeclared.join(', ')} — add the rule that reads each, or the reason none can (adapt.mjs SPEC_KEYS)`);
  const stale = staleExcuses(SPEC_KEYS);
  if (stale.length) findings.push(`excused, and the walk no longer writes: ${stale.join(', ')} — take each excuse out (adapt.mjs SPEC_KEYS)`);
  const exists = (f) => [HERE, project.repo].some((d) => fs.existsSync(path.join(d, f)));
  findings.push(...checkDeclarations(SPEC_KEYS, exists));
  findings.push(...unreadRules(trees, project.snapshot).map((u) => `declared and never read: ${u}`));
  return { findings, notes: [] };
}

/*
 * What a project leaves off, said rather than silent (item 18 of the
 * 2026-10-02 review): one project set no `position`, `props` or `children`
 * and so had no -x/-y, instance-prop, swap or -children assertion at all, its
 * codeOnly gate had no mapping declaring `controls` to read, and the other's
 * copy gate reached only the screens a page host renders or that list
 * `copy` — while the changelog said every gate ran on both. Notes, never
 * findings: each is the project's choice, and a choice is fine once it is
 * visible.
 */
export function configured(project) {
  const P = project.parity;
  const notes = [];
  const say = (key, what) => notes.push(`${key}: not configured — ${what}`);
  if (!P.position) say('position', 'no -x/-y assertions (parity.position)');
  if (!P.props) say('props', 'no instance-prop (-attr) or swap (-swap) assertions (parity.props)');
  if (!P.children && !project.targets.some((t) => t.mapping.children)) say('children', 'no -children assertions (parity.children)');
  if (!project.targets.some((t) => t.mapping.controls && Array.isArray(t.mapping.variants))) say('codeOnly', 'gate 4 reads no mapping: none declares `controls` with a variants list');
  const screens = project.targets.filter((t) => t.kind === 'screen');
  const copied = screens.filter((t) => t.mapping.storyId || (t.mapping.copy || []).length);
  if (screens.length && copied.length < screens.length) say('copy', `the copy gate reaches ${copied.length} of ${screens.length} screens: those a story renders, or that list \`copy\``);
  if (!P.baseline) say('baseline', 'gate 12 does not run (parity.baseline)');
  return { findings: [], notes };
}

/* ── run-time gates ─────────────────────────────────────────────────────── */

/** Mapped layers (`target:layer`) no rendered variant draws. */
export function staleMappings(mapped, drawn) {
  return [...mapped].filter((l) => !drawn.has(l));
}

/*
 * The words a frame draws, for the copy gate: every text layer's, outside
 * what the mapping `excluded` (a layer excused from coverage is excused from
 * its words — a gate asking the page to say "Sort" asks for what a decision
 * refused).
 */
function frameText(tree, excluded = {}) {
  const out = [];
  layerPaths(tree, (node, p) => {
    if (excluded[p]) return false;
    if (node.text) out.push(String(node.text));
  });
  return [...new Set(out)];
}
const words = (t) => t.replace(/\s+/g, ' ').trim();

/*
 * The copy gate: is every word the frame draws on the page at all. Not their
 * order — across a page Figma's layer order is not reading order, and a check
 * that cried 477 times to catch one was read by nobody. A word the page says
 * otherwise, on purpose, is named in `content` with the reason (a key may glob
 * with `*`: a feed's dates are one decision); an entry nothing it names is
 * still missing for is stale.
 */
export function copyMissing(tree, said, { content = {}, excluded = {} } = {}) {
  const has = new Set(said);
  const keys = Object.keys(content).map((k) => [k, k.includes('*') ? glob(k) : null]);
  const excuse = (t) => keys.find(([k, re]) => (re ? re.test(t) : k === t));
  const missing = [], used = new Set();
  /* A text layer is said when the page says it whole, or says each of its
     lines: a line break in the frame is often a list item or a paragraph of
     its own on the page, and as often only where the words wrapped. */
  for (const raw of frameText(tree, excluded)) {
    const whole = words(raw);
    if (whole.length <= 2 || has.has(whole)) continue;
    const lines = raw.split(/\n+/).map(words).filter((l) => l.length > 2);
    const unsaid = lines.length > 1 && lines.some((l) => has.has(l)) ? lines.filter((l) => !has.has(l)) : [whole];
    for (const t of unsaid) {
      const e = excuse(t) || (t !== whole && excuse(whole));
      if (e) used.add(e[0]); else if (!missing.includes(t)) missing.push(t);
    }
  }
  return { missing, used };
}
/* Stale across every frame that declares the same excuse: a screen file
   shares one `content` object among its frames, and a word one frame says
   is no excuse another frame no longer needs. */
export function staleContent(declarers) {
  return staleWaivers(declarers.map((d) => ({ ...d, declared: Object.fromEntries(Object.entries(d.declared).map(([k, v]) => [k, typeof v === 'string' ? { reason: v } : v])) })));
}

/* The page's own words in document order, as a reader sees them: a field's
   value or placeholder and a select's chosen option count, hidden text does not. */
export const PAGE_TEXT = `(() => {
  const out = [];
  const walk = (el) => {
    for (const n of el.childNodes) {
      if (n.nodeType === 3) { const t = n.textContent.replace(/\\s+/g, ' ').trim(); if (t) out.push(t); }
      else if (n.nodeType === 1) {
        const cs = getComputedStyle(n);
        if (cs.display === 'none' || cs.visibility === 'hidden') continue;
        if (n.tagName === 'INPUT' || n.tagName === 'TEXTAREA') { const v = (n.value || n.placeholder || '').replace(/\\s+/g, ' ').trim(); if (v) out.push(v); }
        if (n.tagName === 'SELECT') { const t = ((n.selectedOptions[0] || {}).textContent || '').replace(/\\s+/g, ' ').trim(); if (t) out.push(t); }
        walk(n);
      }
    }
  };
  walk(document.body);
  return out;
})()`;

/*
 * DOM coverage, run in the page: every element a component renders is
 * measured by a mapped selector, or credited — it shares a measured
 * relative's exact box (a wrapper hugging the control that carries the box
 * model), or it is a nested library component inside a measured element,
 * recorded by that layer's children and measured by its own run. Not
 * counted: what draws no box (display none or contents, hidden, opacity 0 —
 * a native control laid transparent over the box that draws it), what exists
 * for the accessibility tree alone (clipped to a pixel), an SVG, and what the
 * project's `parity.dom.opaque` names (a glyph, an illustration), the insides
 * of a nested component with a run of its own, and prose a slot holds.
 * `sections`: `[{ scope, section?, selectors, slots, own }]`: the scope is the
 * component's root (or, with `section`, a box holding it), and `own` the
 * instance selectors of components measured in their own right.
 */
export const DOM_COVERAGE = (sections, opaque) => {
  const out = [];
  const one = (sel, root) => { try { return [...root.querySelectorAll(sel)]; } catch { return []; } };
  const hidden = (e) => {
    const cs = getComputedStyle(e);
    if (cs.display === 'none' || cs.display === 'contents' || cs.opacity === '0' || (e.checkVisibility && !e.checkVisibility())) return true;
    const r = e.getBoundingClientRect();
    return cs.position === 'absolute' && r.width <= 1 && r.height <= 1 && cs.overflow === 'hidden';
  };
  for (const s of sections) {
    const scope = document.querySelector(s.scope);
    if (!scope) { out.push({ key: s.key, total: 0, missed: ['(the scope rendered nothing)'] }); continue; }
    const root = scope;
    const isOwn = (e) => s.own.some((sel) => { try { return e.matches(sel); } catch { return false; } });
    // the scope is the component's own root, or a section holding it
    const top = s.section ? root.firstElementChild : root;
    const slotted = s.slots.flatMap((sel) => one(sel, root));
    const all = [...root.querySelectorAll('*')].filter((e) => {
      // (elements that draw no box: https://html.spec.whatwg.org/multipage/rendering.html#hidden-elements, and a line break)
      if (/^(script|style|template|br|link|meta)$/i.test(e.tagName)) return false;
      if (hidden(e)) return false;
      if (e.closest('svg') || (opaque && e.closest(opaque) && root.contains(e.closest(opaque)))) return false;
      for (let n = e.parentElement; n && n !== root; n = n.parentElement) if (n !== top && isOwn(n)) return false;
      if (!isOwn(e) && slotted.some((m) => m !== e && m.contains(e))) return false;
      return true;
    });
    // the root is the mapping's own root, measured; inside a section, what the selectors reach
    const covered = new Set(s.section ? [] : [root]);
    for (const sel of s.selectors) one(sel.replace(/::(before|after|placeholder)$/, ''), root).forEach((e) => covered.add(e));
    const same = (a, b) => { const r = a.getBoundingClientRect(), q = b.getBoundingClientRect(); return Math.abs(r.left - q.left) < 0.5 && Math.abs(r.top - q.top) < 0.5 && Math.abs(r.width - q.width) < 0.5 && Math.abs(r.height - q.height) < 0.5; };
    let grew = true;
    while (grew) {
      grew = false;
      for (const e of all) {
        if (covered.has(e)) continue;
        if (isOwn(e)) for (let n = e.parentElement; n && root.contains(n); n = n.parentElement) if (covered.has(n)) { covered.add(e); grew = true; break; }
        if (!covered.has(e)) for (const c of covered) if ((c.contains(e) || e.contains(c)) && same(e, c)) { covered.add(e); grew = true; break; }
      }
    }
    const name = (e) => e.tagName.toLowerCase() + (e.className && typeof e.className === 'string' ? '.' + e.className.trim().split(/\s+/).join('.') : '') + [...e.attributes].filter((a) => a.name.startsWith('data-') && a.name !== 'data-parity').map((a) => `[${a.name}]`).join('');
    out.push({ key: s.key, total: all.length, missed: all.filter((e) => !covered.has(e)).map(name) });
  }
  return out;
};

/* ── the static gates, together ─────────────────────────────────────────── */

export const STATIC = { waivers, variants, backlog, codeOnly, literals, overrides, staleCopies, layerCoverage, specKeys, configured };

/* Each gate's findings (which fail) and notes (which are said and do not). */
export function staticGates(project) {
  return Object.entries(STATIC).map(([name, gate]) => {
    try { const r = gate(project); return Array.isArray(r) ? { name, findings: r, notes: [] } : { name, ...r }; } catch (e) { return { name, findings: [`the gate could not run: ${e.message}`], notes: [] }; }
  });
}

/* Printed: each gate's verdict, its findings (the first 40) and its notes. */
export function printGates(results, log = console.log) {
  let failed = 0;
  for (const { name, findings, notes = [] } of results) {
    failed += findings.length;
    if (findings.length || !notes.length || name !== 'configured') log(`${findings.length ? 'RED  ' : 'ok   '} ${name}${findings.length ? ` — ${findings.length}` : ''}`);
    for (const f of findings.slice(0, 40)) log(`        ${f}`);
    if (findings.length > 40) log(`        … and ${findings.length - 40} more`);
    for (const n of notes) log(`note  ${n}`);
  }
  return failed;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === (() => { try { return realpathSync(process.argv[1]); } catch { return null; } })()) {
  const i = process.argv.indexOf('--repo');
  if (i < 0) { console.error('usage: node tools/parity/gates.mjs --repo <dir>'); process.exit(2); }
  const { loadProject } = await import('./project.mjs');
  const project = await loadProject(process.argv[i + 1]).catch((e) => { if (!e.usage) throw e; console.error(e.message); process.exit(2); });
  process.exit(printGates(staticGates(project)) ? 1 : 0);
}
