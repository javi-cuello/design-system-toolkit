#!/usr/bin/env node
/*
 * tools/snapshot/recipes.cjs — what a project's stored screens repeat, as a
 * recipe an agent can build a screen from (knowledge/code/agent-prototyping.md).
 *
 *   node tools/snapshot/recipes.cjs --repo <dir>
 *
 * Prints JSON, derived from design/screens and never hand-written (§D 23), so
 * the next snapshot changes it; tools/snapshot/REFERENCE.md, *Screen recipes*,
 * says what each key holds. A shell is keyed by its top level's node types
 * (`{component}`, `{frame}`, …); a region is a frame; an instance is
 * entered only at its slots, whose content each screen composes; an
 * `absolute` child is an overlay; components and frames are tallied apart;
 * what varies is counted, never chosen; a name the taxonomy does not read is listed.
 *
 * Written 2026-11-04, after a trial by hand over one project's 114 stored
 * screens found two shells and two kinds of content, all bound to tokens.
 */
const path = require('node:path');
const { readScreens, paths, FRAME_NAME } = require('./store.cjs');
const { nameOf } = require('./graph.cjs');

// an instance by its component's name (before the variant), a frame by its own; the two are
// tallied apart, since a frame named like a component is not that component (a frame
// "Empty state" wrapping the Empty state component, 2026-11-04)
// through graph.cjs's one resolver: the set's name is the longest start holding no Property=value
const label = (n) => (n.instanceOf ? nameOf(n.instanceOf, (x) => !x.includes('=')) : n.name);
const isInstance = (n) => !!n.instanceOf || n.type === 'INSTANCE';
const isFrame = (n) => n.type === 'FRAME' && !isInstance(n);
const tally = (m, k) => { if (k != null) m[k] = (m[k] || 0) + 1; };
const kinds = () => ({ components: {}, frames: {} });
// a component or a frame into its own tally; shapes, vectors and text are neither
const count = (t, n) => { if (isInstance(n)) tally(t.components, label(n)); else if (isFrame(n)) tally(t.frames, label(n)); };
const sorted = (m) => Object.fromEntries(Object.entries(m).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'en')));

/*
 * A SCREEN TEMPLATE is a component a screen is an instance of: the screen's one laid-out child, recorded with its
 * layers (the snapshot walks a screen's instance whole, since its layers are the page). Its insides are the page's
 * regions, so it is entered like a frame, where a library instance stays closed but for its slots. Any component
 * that is a screen's whole content counts, a library Dialog too: what it lays out is that screen's page. Variants of
 * one set are one template, keyed by the set's name. Which code file
 * implements each template is the project's fact, `templates` in its snapshot.config.json, passed in as `code`;
 * `exists` says whether a named file is there.
 */
// the order the snapshot keeps a padding in
const SIDES = ['top', 'right', 'bottom', 'left'];

const templateOf = (laid) => (laid.length === 1 && isInstance(laid[0]) && (laid[0].children || []).length ? laid[0] : null);

function derive(screens, { code = {}, exists = null } = {}) {
  // a `templates` that is not a map (a path, a list) maps nothing, rather than listing its characters as unused
  if (!code || typeof code !== 'object' || Array.isArray(code)) code = {};
  const shells = new Map(), regions = new Map(), types = new Map(), unnamed = [], spelled = {}, templates = new Map();
  for (const s of screens) {
    const t = s.tree || {};
    const kids = t.children || [];
    const laid = kids.filter((c) => !c.absolute), over = kids.filter((c) => c.absolute);
    const m = FRAME_NAME.exec(s.name || '');
    // a section as the taxonomy reads it: case-blind, spelled as first seen
    const section = m ? (spelled[m[1].toLowerCase()] ??= m[1]) : null;

    const named = laid.map((c) => (isInstance(c) ? { component: label(c) } : { [String(c.type || 'node').toLowerCase()]: label(c) }));
    const key = JSON.stringify(named);
    const sh = shells.get(key) || { regions: named, screens: 0, overlays: kinds(), sections: new Set() };
    sh.screens++; for (const o of over) count(sh.overlays, o); if (section) sh.sections.add(section);
    shells.set(key, sh);
    const tpl = templateOf(laid);
    if (tpl) {
      const name = label(tpl);
      const tt = templates.get(name) || { component: name, screens: 0, names: new Set(), sections: new Set(), regions: kinds() };
      tt.screens++; tt.names.add(s.name || s.id); if (section) tt.sections.add(section);
      for (const k of tpl.children || []) if (!k.absolute) count(tt.regions, k);
      templates.set(name, tt);
    }

    // each frame path once per screen for the screen count, every occurrence for the values
    const seen = new Set();
    const region = (c, p) => {
      const r = regions.get(p) || { path: p, screens: 0, occurrences: 0, children: kinds(), overlays: kinds(), gap: {}, pad: {}, gaps: new Map() };
      if (!seen.has(p)) { r.screens++; seen.add(p); }
      r.occurrences++;
      for (const k of c.children || []) count(k.absolute ? r.overlays : r.children, k);
      // a side with no token is its raw number, marked: an unbound value is itself what to fix
      const b = c.bindings || {};
      // (and named, once a side: a value the design binds to no token)
      const gapAt = (side, v) => { const at = `${p}.${side}`; r.gaps.set(`${at}\0${v}`, { at, kind: 'unbound', why: `${v}, bound to no token` }); };
      const raw = (v, side) => { if (v == null) return null; gapAt(side, v); return `${v} (unbound)`; };
      // a space-between row has no gap (Figma ignores the number the plugin records), and a grid's
      // row and column gaps are not that number either: neither is a value to bind
      tally(r.gap, /SPACE_BETWEEN/.test(c.align || '') ? 'auto (space between)' : c.layout === 'GRID' ? null : b.gap || raw(c.gap, 'gap'));
      const pads = [0, 1, 2, 3].map((i) => (Array.isArray(b.pad) && b.pad[i]) || raw(Array.isArray(c.pad) ? c.pad[i] : null, `pad.${SIDES[i]}`));
      // a side the snapshot records nothing for, beside sides it does: `?`, and named
      if (pads.some((v) => v != null)) pads.forEach((v, i) => { if (v == null) r.gaps.set(`${p}.pad.${SIDES[i]}\0`, { at: `${p}.pad.${SIDES[i]}`, kind: 'unrecorded', why: 'the snapshot records no padding on this side' }); });
      if (pads.some((v) => v != null)) tally(r.pad, pads.map((v) => v ?? '?').join(' '));
      regions.set(p, r);
    };
    // the slots inside an instance, through any instance nested in it, never inside a slot
    // each with the instances between, so a slot of a Tabs inside a Page header reads Page header/Tabs/Content slot
    const slots = (n, chain = [], out = []) => { for (const k of n.children || []) { if (k.type === 'SLOT') out.push([k, chain]); else slots(k, isInstance(k) ? [...chain, label(k)] : chain, out); } return out; };
    const walk = (n, trail) => {
      for (const c of n.children || []) {
        // an instance's insides are its component's, except its slots, which each screen fills
        if (c === tpl) { const t2 = [...trail, label(c)]; region(c, t2.join('/')); walk(c, t2); continue; }
        if (isInstance(c)) { for (const [sl, chain] of slots(c)) { const t2 = [...trail, label(c), ...chain, sl.name]; region(sl, t2.join('/')); walk(sl, t2); } continue; }
        // only a frame is a region, and an absolute one is an overlay
        if (!isFrame(c) || c.absolute) continue;
        const t2 = [...trail, label(c)];
        region(c, t2.join('/'));
        walk(c, t2);
      }
    };
    walk(t, []);

    if (!m) unnamed.push(s.name || s.id);
    else {
      const [screen, state] = m[4].split(' - ');
      const k = `${section} / ${screen}`;
      const ty = types.get(k) || { section, screen, states: new Set() };
      ty.states.add(state ? state.replace(/ \d+$/, '') : 'Default');
      types.set(k, ty);
    }
  }
  const kept = [...regions.values()].filter((r) => r.screens >= 2).sort((a, b) => b.screens - a.screens || a.path.localeCompare(b.path, 'en'));
  const gaps = kept.flatMap((r) => [...r.gaps.values()]);
  const repeated = kept.map(({ gaps: _gaps, ...r }) => ({ ...r, children: { components: sorted(r.children.components), frames: sorted(r.children.frames) }, overlays: { components: sorted(r.overlays.components), frames: sorted(r.overlays.frames) }, gap: sorted(r.gap), pad: sorted(r.pad) }));
  return {
    screens: screens.length,
    shells: [...shells.values()].sort((a, b) => b.screens - a.screens).map((s) => ({ ...s, overlays: { components: sorted(s.overlays.components), frames: sorted(s.overlays.frames) }, sections: [...s.sections].sort() })),
    regions: repeated,
    varies: repeated.flatMap((r) => ['gap', 'pad'].filter((k) => Object.keys(r[k]).length > 1).map((k) => ({ path: r.path, what: k, values: r[k] }))),
    // what no token states in those regions (toolkit-standard §D 15); left out where there is none
    ...(gaps.length && { unstated: { gaps, assisted: {} } }),
    // a name rule 24's taxonomy does not read is listed, never dropped quietly
    unnamed,
    templates: [...templates.values()].sort((a, b) => b.screens - a.screens || a.component.localeCompare(b.component, 'en')).map((t) => {
      // a value that is not a path (a note, an object) pairs nothing
      const file = typeof code[t.component] === 'string' ? code[t.component] : null;
      return { ...t, names: [...t.names].sort((a, b) => a.localeCompare(b, 'en')), sections: [...t.sections].sort(), regions: { components: sorted(t.regions.components), frames: sorted(t.regions.frames) }, code: file, ...(file && exists && !exists(file) && { missing: true }) };
    }),
    // a mapped name no stored screen uses: a renamed template, or a typo, said rather than kept quietly
    // (`_note` is the config's comment, as in every block of snapshot.config.json)
    unusedCode: Object.keys(code).filter((k) => k !== '_note' && !templates.has(k)).sort(),
    screenTypes: [...types.values()].sort((a, b) => a.section.localeCompare(b.section, 'en') || a.screen.localeCompare(b.screen, 'en')).map((t) => ({ ...t, states: [...t.states].sort() })),
  };
}

module.exports = { derive };

if (require.main === module) {
  const argv = process.argv.slice(2);
  const i = argv.indexOf('--repo');
  if (i < 0 || !argv[i + 1]) { console.error('usage: recipes.cjs --repo <project repo>'); process.exit(2); }
  const repo = path.resolve(argv[i + 1]);
  const config = require('../shared/repo-config.cjs').repoConfig(repo, 'recipes');
  const dir = paths(repo, config.paths || {}).screens;
  const screens = readScreens(dir);
  if (!screens.length) { console.error(`recipes: no stored screens in ${dir} — nothing to derive, and that is not a recipe`); process.exit(1); }
  const fs = require('node:fs');
  console.log(JSON.stringify(derive(screens, { code: config.templates || {}, exists: (f) => fs.existsSync(path.join(repo, f)) }), null, 2));
}
