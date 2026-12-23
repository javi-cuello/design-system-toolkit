// composition.js - SKILL.md step 3: what each subject contains, read across every
// variant, with the variants each part appears in. Read-only. Fill CONFIG.ids with
// the full-tier subjects' ids and send this file's body as one figma_execute call.
// A part in every variant is unconditional composition; one in a subset is
// revealed by an axis or boolean, and Composition must say so. It also returns
// the subject's `properties`, each variant's `sizes`, and on each part the booleans that show or hide
// it (`toggledBy`) and the swap props bound to it (`swappedBy`), and the subject's own layers each boolean
// shows or hides (`shows`): the input
// scripts/sections.mjs turns into the Behaviour and Composition lists, and the existing `description`
// as typed, for step 4's audit.
const CONFIG = {
  ids: []   // component or component-set ids from enumerate.js
};

// A property key carries Figma's `#<id>` suffix on every type but a variant axis.
const bare = (k) => String(k).replace(/#[^#]*$/, '');
// Figma refuses the definitions of a set it considers broken; that is reported, not fatal.
const defsOf = (n) => { try { return n.componentPropertyDefinitions || {}; } catch (e) { if (/existing errors|does not exist/.test(e && e.message)) return null; throw e; } };
// The references the SUBJECT's own properties make on the way from the variant
// down to an instance. A layer inside a nested instance refers to that
// instance's component, never to this one, so the walk stops reading below the
// first instance it meets.
const refsTo = (inst, variant) => {
  const path = [];
  for (let q = inst; q && q !== variant; q = q.parent) path.unshift(q);
  const visible = [], swap = [];
  for (const q of path) {
    const r = q.componentPropertyReferences || {};
    if (r.visible) visible.push(bare(r.visible));
    if (q === inst && r.mainComponent) swap.push(bare(r.mainComponent));
    if (q.type === 'INSTANCE') break;
  }
  return { visible, swap };
};

// A part is what the subject itself places: an instance inside another instance is that
// instance's composition, not the subject's (a Button's icon is not the shell's), so it is
// never listed, nor reported broken here: its defects are the nested component's. A shell
// of 4 parts read as 28 before this (2026-11-10).
const insideInstance = (inst, variant) => { for (let p = inst.parent; p && p !== variant; p = p.parent) if (p.type === 'INSTANCE') return true; return false; };
// Each variant's size as built: a number where the side is fixed, 'hug' where it grows with its content.
const sizeOf = (v) => {
  // a side that fills its parent has no size of its own to state
  const side = (mode, px) => mode === 'HUG' ? 'hug' : mode === 'FILL' ? null : typeof px === 'number' ? Math.round(px) : null;
  const w = side(v.layoutSizingHorizontal, v.width), h = side(v.layoutSizingVertical, v.height);
  return w == null || h == null ? null : { w, h };
};

// A description as typed: the markdown field, or the plain one unescaped where only that is set
// (use_figma hands the plain field back HTML-escaped). The same reader as enumerate.js and verify.js.
const textOf = (n) => n.descriptionMarkdown || (n.description || '').replace(/&(lt|gt|amp|quot|#39);/g, (m, e) => ({ lt: '<', gt: '>', amp: '&', quot: '"', '#39': "'" })[e]);

const out = [];
for (const id of CONFIG.ids) {
  const n = await figma.getNodeByIdAsync(id);
  if (!n) { out.push({ id, error: 'not found' }); continue; }
  const variants = n.type === 'COMPONENT_SET' ? n.children : [n];
  // Every instance is read, and counted by its main's id: two layers of one name can hold
  // different mains, and two mains can share a name.
  const placed = variants.flatMap((v) => v.findAllWithCriteria({ types: ['INSTANCE'] })
    .filter((i) => !insideInstance(i, v)).map((i) => ({ inst: i, variant: v, refs: refsTo(i, v) })));
  // A broken nested instance throws "does not exist"; it is reported, not fatal.
  // Anything else is a real failure and still rejects.
  // Both are gaps (toolkit-standard §D 15), at `<variant>::<instance>`: no part is written for them.
  const gaps = [];
  const lost = (e, why) => gaps.push({ at: e.variant.name + '::' + e.inst.name, kind: 'nested instance', why });
  const mains = await Promise.all(placed.map(e => e.inst.getMainComponentAsync().catch(err => {
    if (!/does not exist/.test(err && err.message)) throw err;
    lost(e, 'main component does not exist');
    return false;
  })));
  // id of the main, or of its set -> its name, the variants holding it, the booleans that
  // toggle EVERY occurrence of it, and the swap props bound to any occurrence
  const nested = new Map(), partOf = new Map();   // partOf: an instance's id -> its part
  mains.forEach((m, i) => {
    if (m === false) return;   // already listed by the catch
    // A main that resolves to null is as unreadable as one that throws: list it, never drop it.
    if (!m) { lost(placed[i], 'main component did not resolve'); return; }
    const { variant, refs } = placed[i];
    const own = (m.parent && m.parent.type === 'COMPONENT_SET') ? m.parent : m;
    const part = nested.get(own.id);
    if (!part) { nested.set(own.id, { name: own.name, variants: new Set([variant]), toggles: refs.visible, swaps: new Set(refs.swap) }); partOf.set(placed[i].inst.id, nested.get(own.id)); return; }
    partOf.set(placed[i].inst.id, part);
    part.variants.add(variant);
    part.toggles = part.toggles.filter((b) => refs.visible.includes(b));
    refs.swap.forEach((s) => part.swaps.add(s));
  });
  const parts = [...nested.values()].map((x) => Object.assign(x.variants.size === variants.length
    ? { name: x.name, inEvery: true }
    : { name: x.name, inEvery: false, variants: [...x.variants].map((v) => v.name) },
    x.toggles.length ? { toggledBy: x.toggles } : {},
    x.swaps.size ? { swappedBy: [...x.swaps] } : {}));
  // The subject's own layers a boolean shows or hides, where no part's `toggledBy` says it in full: a text, a
  // frame, one of two instances of a component, an instance whose main is gone. A frame that also holds such a part
  // gives what else it holds, so nothing is named twice.
  const shows = {};
  const leaves = (l) => l.type === 'INSTANCE' || !(l.children || []).length ? [l] : l.children.flatMap(leaves);
  for (const v of variants) for (const l of v.findAll((x) => !!(x.componentPropertyReferences || {}).visible)) {
    if (insideInstance(l, v)) continue;
    const b = bare(l.componentPropertyReferences.visible);
    const all = leaves(l), rest = all.filter((x) => !(partOf.has(x.id) && partOf.get(x.id).toggles.includes(b)));
    for (const x of rest.length === all.length ? [l] : rest) if (!(shows[b] = shows[b] || []).includes(x.name)) shows[b].push(x.name);
  }
  const defs = defsOf(n);
  if (!defs) gaps.push({ at: n.name, kind: 'interface', why: 'Figma refused the set\'s definitions' });
  const properties = defs && Object.entries(defs).map(([k, d]) => d.type === 'VARIANT'
    ? { name: k, type: d.type, options: d.variantOptions || [] }
    : { name: bare(k), type: d.type });
  const sizes = {};
  for (const v of variants) { const z = sizeOf(v); if (z) sizes[v.name] = z; }
  out.push({ id, name: n.name, description: textOf(n), variantCount: variants.length, variantNames: variants.map((v) => v.name), parts, shows, unstated: { gaps, assisted: {} }, properties, sizes });
}
return out;
