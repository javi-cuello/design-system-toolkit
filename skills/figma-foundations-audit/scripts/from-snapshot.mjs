#!/usr/bin/env node
/*
 * The facts this skill judges, read from a stored snapshot instead of Figma.
 *
 *   node scripts/from-snapshot.mjs --input facts-in.json [--tokens t.json] [--parents p.json]
 *
 *   --input    { pages, pageComponents, specs, icons }, described below
 *   --tokens   the project's TOKENS settings (sectionHeader, componentPages, pageMarker and
 *              the rest the checks read); absent, every project-set rule is skipped
 *   --parents  tools/snapshot/graph.cjs's parentsByName: which component is placed in which
 *              (references/gather.md); absent, each instance's own stored key, id or name
 *
 * `scripts/foundations.js` gathers { pages, components } from the live file
 * and hands them to `checkFacts`, which is pure. Every one of those facts is
 * already in the snapshot — `_meta.pages` is the page list in file order, and
 * each component's stored spec carries its name, its id, its page and, on
 * every instance inside its variants, the component that instance is of. So
 * the live read was a second reader of facts the store already held, which is
 * the thing toolkit-standard §D 5 exists to stop; this is the adapter that
 * makes the snapshot the input and leaves the live path for a file with no
 * project.
 *
 * The caller hands in `{ pages, pageComponents, specs, icons }` — the page names in file
 * order, how many components each holds (plugin 0.153.0 on, in the same order), one RESOLVED spec per component (`{ name, id, page, variants:
 * [tree] }`, the shape `component-validator --snapshot` also takes), and the
 * components that live on an icon page as `{ name, page }`. Resolving a
 * stored spec belongs to whoever owns the store, not to a skill: a skill is
 * self-contained and reads no file outside its own folder, so it takes the
 * trees rather than reaching for the toolkit's reader.
 *
 * `icons` is separate because an icon page's components have no stored spec —
 * the page is exported as SVGs, and a spec per glyph would swamp the store
 * and give a docs site a page per icon. Their names are stored; the page they
 * sit on is stored from plugin 0.35.0. Without them this path saw 40 of one
 * library's 69 components and could not say which 29 it was missing.
 *
 * Two facts the snapshot cannot give, and the caller is told rather than left
 * to assume: a page's node id (the store keeps page NAMES, in order — every
 * rule here reads names, and the finding's id is only a link), and a page that
 * holds no component at all (the store writes a folder per component, so a
 * page reaches it only through one). The first costs nothing; the second is
 * settled by `pageComponents`, where 0 is an empty page: without it the run
 * says it cannot tell one from a page whose components the store lacks.
 */
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));

/*
 * A component's name as the audit knows it, from what the plugin recorded on
 * an instance: `"Set / Variant"` names the set, a bare name names itself.
 *
 * Cutting at the FIRST " / " is wrong, and wrong on real libraries: a
 * component may be called `_File explorer - Section / L1` or `Table - Cell /
 * Fill`, so the cut takes half its name and the instance resolves to nothing.
 * 42 stored components in two projects carry a " / " in their own name, and
 * 447 of one library's 4,873 edges were lost this way.
 *
 * The store knows every component's name, so the answer is not to guess where
 * the name ends: take the LONGEST stored name the string starts with, on a
 * " / " boundary. `Table - Cell / Fill / Size=md` then resolves to `Table -
 * Cell / Fill` where that exists and `Table - Cell` where it does not, which
 * is the fact rather than a rule about slashes.
 */
const setOf = (instanceOf, known) => {
  const s = String(instanceOf || '').trim();
  if (!s) return '';
  if (known) {
    let best = '';
    for (const n of known) {
      if (n.length <= best.length) continue;
      if (s === n || s.startsWith(n + ' / ')) best = n;
    }
    if (best) return best;
  }
  return s.split(' / ')[0].trim();
};

/*
 * What the FILE calls a component, which is not always what the store does.
 * A component whose name does not begin with its page's name is stored
 * namespaced — `cursor` on the `❖ Graphic` page is stored as `Graphic/cursor`
 * — and every rule here reads names, so reading the display name reports the
 * namespace as the designer's slash. It did: six "grouped name uses a bare /"
 * findings against a library that has none, disproved by a live run of the
 * same file.
 *
 * Plugin 0.34.0 records `figmaName` wherever the two differ, which settles it
 * exactly. An older store cannot be settled at all — a prefixed `cursor` and a
 * component genuinely called `Graphic/cursor` are the same string there — so
 * the prefix is stripped (the far commoner case, and the one that does not
 * invent a finding) and the component is named in `unstated.assisted.name`, for
 * a run to report as unchecked rather than clean.
 */
const bare = (page) => String(page || '').replace(/^\W+\s*/, '').trim();
function fileName(spec) {
  if (spec.figmaName) return { name: spec.figmaName, stripped: false };
  const prefix = bare(spec.page) + '/';
  if (bare(spec.page) && String(spec.name || '').startsWith(prefix)) {
    return { name: String(spec.name).slice(prefix.length), stripped: true };
  }
  return { name: spec.name, stripped: false };
}

/**
 * { pages, components } from a stored snapshot, in `checkFacts`'s own shape.
 * `tokens` is the library's audit settings (the same TOKENS the live body
 * takes); it decides which pages are in scope, exactly as it does live.
 * `unstated` (toolkit-standard §D 15) holds what the store does not say: a gap for a
 * page no component reaches, unless the store counts none on it, and for a placed part whose parent cannot be told, and
 * under `assisted.name` each stored name whose page prefix was stripped by rule.
 */
export function factsFromSnapshot({ pages: names = [], pageComponents = [], specs = [], icons = [] }, T = {}, opts = {}) {
  const SECTION = T.sectionHeader ? new RegExp(T.sectionHeader) : null;
  const SKIP = new Set(T.excludeSections || []);
  const PAGES = T.componentPages ? new RegExp(T.componentPages) : null;

  // The page list, in the file's order, with each page's section carried down
  // from the last header — the same walk the live body does over
  // figma.root.children.
  const pages = names.map((name) => ({ name, id: null }));
  const sectionOf = new Map();
  let section = null;
  for (const name of names) {
    if (SECTION && SECTION.test(name)) section = name;
    sectionOf.set(name, section);
  }

  const components = [];
  const byName = new Map();      // by the file's name, for the rules
  const byStored = new Map();    // by the store's name, every component of it, for instanceOf
  const byKey = new Map(), byId = new Map();   // by the key, and by file and id, an instance records
  const specOf = new Map();      // each stored component's spec
  const gaps = new Map();        // by kind and place, so a part placed in every variant is said once
  const gap = (at, kind, why) => gaps.set(kind + ' ' + at, { at, kind, why });
  const stripped = new Set();
  for (const s of specs) {
    const sec = sectionOf.get(s.page) || null;
    const inScope = !(sec && SKIP.has(sec)) && !(PAGES && !PAGES.test(s.page || ''));
    const f = fileName(s);
    if (f.stripped) stripped.add(s.name);
    const c = { name: f.name, id: s.id || null, page: s.page || '', inScope, parents: [] };
    components.push(c);
    byName.set(c.name, c);
    if (s.key) byKey.set(s.key, c);
    // (an id two hold, their files not said, names neither)
    const at = s.file + ' ' + s.id;
    if (s.id) byId.set(at, byId.has(at) ? null : c);
    specOf.set(c, s);
    // (a name two stored specs claim, in two of a project's files, keeps both: it says neither)
    byStored.set(s.name, [...(byStored.get(s.name) || []), c]);
  }

  // An icon page's components: a name and a page, no tree. They are leaves —
  // an icon holds no instance — so nothing is lost by having no spec, and the
  // consumers' own trees still credit them as children below.
  for (const i of icons) {
    if (byName.has(i.name)) continue;
    const sec = sectionOf.get(i.page) || null;
    const inScope = !(sec && SKIP.has(sec)) && !(PAGES && !PAGES.test(i.page || ''));
    const c = { name: i.name, id: null, page: i.page || '', inScope, parents: [] };
    components.push(c);
    byName.set(c.name, c);
    byStored.set(c.name, [c]);
    // A consumer names an icon the way the store names any component whose
    // name does not begin with its page's — `plus` on an `Icon` page is
    // `Icon/plus` in a `instanceOf`. The icon itself is stored under its bare
    // name, so both forms address it or eleven icons arrive with no parent
    // that the live file gives them.
    const ns = bare(i.page);
    if (ns && !String(i.name).startsWith(ns)) byStored.set(ns + '/' + i.name, [c]);
  }

  /*
   * PARENTS — SUPPLIED IF THE CALLER HAS THEM.
   *
   * Which component is placed inside which is one relation with one owner:
   * `tools/snapshot/graph.cjs`, which resolves an instance by
   * the key the plugin recorded, then by node id, then by name within one
   * file. A skill may not require it — a skill is self-contained — so it
   * takes the relation as INPUT, which is what `graph.cjs`'s own header says
   * this file does and, until now, it did not.
   *
   * With none given, the walk below reads the same record in the same order:
   * the key, then the id within one file, and a name only where the store
   * holds neither (a snapshot from before plugin 0.36.0, or an icon, stored by
   * its name). `parentsFrom` says which stood behind the parents, `names` where
   * any was taken by name, and `unstated.assisted.parent` names those.
   *
   * `opts.parents` is `{ "<component name>": ["<parent name>", …] }`.
   */
  const given = opts.parents && typeof opts.parents === 'object' ? opts.parents : null;
  if (given) {
    for (const c of components) {
      const list = given[c.name];
      if (!Array.isArray(list)) continue;
      for (const parent of list) if (parent && parent !== c.name && !c.parents.includes(parent)) c.parents.push(parent);
    }
  }

  // Parents: every instance sitting DIRECTLY inside one of a set's variants,
  // with no other instance between them — a child of a child credited to its
  // grandparent is a defect this walk has produced before. The stored tree
  // keeps an instance's own children, so the same guard applies.
  const byWalk = new Set();
  // (a component stored under another key than the one the instance records is not the one placed: another library's is
  // of its name, and no component here is its child)
  const placedBy = (k, s) => {
    const key = k.instanceOfKey, held = byKey.get(key), other = (c) => key && specOf.has(c) && specOf.get(c).key && specOf.get(c).key !== key;
    if (key && held) return held;
    const here = k.instanceOfId && byId.get(s.file + ' ' + k.instanceOfId);
    if (here && !other(here)) return here;
    const of = setOf(k.instanceOf, byStored.keys());
    if (!of) { gap(s.name + ' > ' + k.name, 'parent', 'the store records no component for this instance'); return null; }
    const named = (byStored.get(of) || [byName.get(of)].filter(Boolean)).filter((c) => !other(c));
    if (named.length > 1) gap(s.name + ' > ' + of, 'parent', 'two stored components have this name, so neither is credited with the parent');
    if (named.length !== 1) return null;
    byWalk.add(named[0]);
    return named[0];
  };
  for (const [parent, s] of (given ? [] : specOf)) {
    const go = (n) => {
      for (const k of n.children || []) {
        if (k.type !== 'INSTANCE') { go(k); continue; }
        const child = placedBy(k, s);
        if (child && child !== parent && !child.parents.includes(parent.name)) child.parents.push(parent.name);
      }
    };
    for (const v of s.variants || []) go(v);
  }

  names.forEach((n, i) => {
    if (pageComponents[i] !== 0 && !components.some((c) => c.page === n)) gap(n, 'page', `${pageComponents[i] ? `none of its ${pageComponents[i]} components` : 'no component on it'} reached the store`);
  });
  // (credited by matching display names, not by what the instance records)
  const guessed = components.filter((c) => byWalk.has(c) && c.parents.length).map((c) => c.name);
  return {
    facts: { pages, components },
    // (what stood behind `parents`: `names` where any was taken by name)
    parentsFrom: given ? 'given' : guessed.length ? 'names' : 'recorded',
    // `assisted.name`: re-snapshot with plugin >= 0.34.0 and it empties. Until
    // it does, a name check over these is unchecked, not clean.
    unstated: { gaps: [...gaps.values()], assisted: { ...(stripped.size && { name: [...stripped] }), ...(guessed.length && { parent: guessed }) } },
  };
}

if (process.argv[1] && process.argv[1].endsWith('from-snapshot.mjs')) {
  const arg = (f, d) => { const i = process.argv.indexOf(f); return i === -1 ? d : process.argv[i + 1]; };
  const input = arg('--input', null);
  if (!input) { console.error('usage: from-snapshot.mjs --input <{pages, pageComponents, specs, icons}.json> [--tokens t.json] [--parents p.json]'); process.exit(2); }
  // a missing or unreadable input is one line naming it, never a stack (as tools/figma-audit/scores.mjs)
  const readJson = (f) => { try { return JSON.parse(readFileSync(f, 'utf8')); } catch (e) { console.error(`${f}: ${e.code === 'ENOENT' ? 'no such file' : e.code === 'EISDIR' ? 'a folder, not a file' : 'not JSON (' + e.message + ')'}`); process.exit(1); } };
  const T = arg('--tokens', null) ? readJson(arg('--tokens')) : {};
  // Which component is placed inside which, from whoever owns that relation
  // — `tools/snapshot/graph.cjs` in this toolkit. Without it
  // the walk reads the key or id each instance records, and a name where
  // neither is stored; the output says which was used.
  const parents = arg('--parents', null) ? readJson(arg('--parents')) : null;
  // The scanner body returns checkFacts when `figma` is not in scope — the
  // same door the skill's own tests use, and why it is a pure function.
  const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
  const checkFacts = await new AsyncFunction(readFileSync(join(HERE, 'foundations.js'), 'utf8'))();
  const { facts, unstated, parentsFrom } = factsFromSnapshot(readJson(input), T, parents ? { parents } : {});
  const out = checkFacts(facts, T);
  console.log(JSON.stringify({ audited: out.audited, reach: out.reach, ran: out.ran, rules: out.rules, unseen: out.unseen, notRun: out.notRun,
    pages: facts.pages.length, components: facts.components.length,
    parentsFrom, unstated }, null, 2));
}
