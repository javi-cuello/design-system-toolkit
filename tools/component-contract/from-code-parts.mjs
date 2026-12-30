/* What from-code.mjs reads of a placed part: who wrote its styles, what it holds, its joined properties, its padding and
   the component it stands for. Reached through from-code.mjs only. */
import { createRequire } from 'node:module';
import { drawnIn, setValue, isProp, figmaNames, swapsOf, swapIn, everyLayer } from './layers.mjs';
import { glyphOnly } from './rules.mjs';
import { byCodePoint } from '../shared/output.mjs';
import { variantDefaults, expand } from './from-code-boxes.mjs';
import { paddingCss } from './from-code-figma.mjs';
import { autoSized } from './from-code-places.mjs';
import { declaredLost } from './from-code-props.mjs';
const req = createRequire(import.meta.url);

/* The selectors of a list, each as written and as its compounds in order (`.a > .b:where([x="1 2"]) .c` → .a,
   .b:where([x="1 2"]), .c): split at the top level only, never inside brackets, parentheses or quotes. Self-contained,
   so it runs in the page too (writtenByHolder takes its source). */
export function selectorParts(list) {
  const out = []; let sel = '', cs = [], cur = '', depth = 0, quote = null;
  const word = () => { if (cur.trim()) cs.push(cur.trim()); cur = ''; };
  const done = () => { word(); if (cs.length) out.push({ text: sel.trim(), compounds: cs }); sel = ''; cs = []; };
  for (const ch of list) {
    if (quote) { cur += ch; sel += ch; if (ch === quote) quote = null; continue; }
    if (ch === '"' || ch === "'") { quote = ch; cur += ch; sel += ch; continue; }
    if (ch === '(' || ch === '[') depth++;
    if (ch === ')' || ch === ']') depth--;
    if (depth === 0 && ch === ',') { done(); continue; }
    sel += ch;
    if (depth === 0 && /[\s>+~]/.test(ch)) { word(); continue; }
    cur += ch;
  }
  done();
  return out;
}

/* In the page: whether a rule's selector list reaches the element through the component read (its root, or an element
   between it and the element, a placed host the instance sits in, matches a compound before the last of a selector the
   element matches): this component's rule on a placed instance, or a host's on its own part, never the instance's own
   (a host's main places the part, its overrides kept through a swap). `instSel`, the instance's own element, where the
   element asked of is one inside it (the control of a host that draws no box, styledAt): the holders stand above it, so
   its host's rule on its control is its own sheet's. Each compound is taken as the nearest element above the last that
   matches it, so a component nested in an instance of itself keeps its own sheet's `.menu > button`. Null where the
   selector cannot say: the instance matches the holder's compound too (`.menu .menu`, a Menu in a Menu), so the rule may
   be its own, whatever classes or attributes the rest names; only one naming what the holder's mapping finds the part by
   (`hook`, that selector's last compound: `.menu__sub`), which a holder is not, is the holder's still. Asked only
   where the sheet the rule stands in is not known by component, or is both's (holderOf). `parts` is selectorParts of the list, worked out beside the page. */
export function writtenByHolder(parts, elSel, rootSel, instSel = elSel, hook = null) {
  const el = document.querySelector(elSel), root = document.querySelector(rootSel);
  if (!el || !root) return false;
  const ok = (q, n) => { try { return n.matches(q); } catch { return false; } };
  // (or an element it sits in, where the rule set a placed component's hook there, read through on this one: hookFrom)
  // (up to the component read's root, no further)
  const up = []; for (let n = el; n; n = n === root ? null : n.parentElement) up.push(n);
  if (!up.includes(root)) up.push(root);
  // (the holders: the root and every element between it and the instance, the instance and what it holds never)
  const inst = instSel === elSel ? 0 : up.findIndex((n) => ok(instSel, n)), from = inst < 0 ? up.length - 1 : inst + 1, holders = up.slice(from);
  const names = (c) => c.match(/[.#][\w-]+|\[[^\]]*\]/g) || [], placed = hook ? names(hook) : [];
  const placing = (c, inner) => names(inner).some((q) => placed.includes(q) && holders.some((h) => ok(c, h) && !ok(q, h)));
  let untold = false;
  const held = (cs, i) => {
    for (let k = cs.length - 2, at = i, inner = cs[cs.length - 1]; k >= 0; k--) {
      const j = up.findIndex((h, x) => x > at && ok(cs[k], h));
      if (j < 0) continue;
      if (j >= from) { if (inst < 0 || !ok(cs[k], up[inst]) || placing(cs[k], inner)) return true; untold = true; }
      at = j; inner = cs[k];
    }
    return false;
  };
  return parts.some((p) => up.some((n, i) => ok(p.text, n) && held(p.compounds, i))) || (untold ? null : false);
}
/* The texts sheetOwner is given for a generated page: each component's sheet as drawn (`drawn`, site.mjs drawnAll), and
   under '' the page's own, all that stands before the first of them (siteFiles: its reset, faces and tokens). */
export function sheetsOf(css, drawn) {
  const sheets = Object.fromEntries(Object.entries(drawn).map(([f, d]) => [f, d.sheet])), first = Math.min(...Object.values(sheets).filter(Boolean).map((t) => css.indexOf(t)));
  return { ...sheets, ...(first > 0 && Number.isFinite(first) && { '': css.slice(0, first) }) };
}
/* Whose sheet a rule stands in, by its place in the one the page serves (`css`): the folder of the component whose own
   text (`sheets`, by folder) holds the line and column its selector starts at, or null where none does, or where the
   text there is not that selector (another sheet's rule). The page's own text, no component's (its reset, its tokens), is
   given as the folder ''. Tested by test-from-code-rules.mjs. */
export function sheetOwner(css, sheets) {
  const starts = [0]; for (let i = css.indexOf('\n'); i >= 0; i = css.indexOf('\n', i + 1)) starts.push(i + 1);
  const spans = Object.entries(sheets).map(([f, t]) => { const i = t ? css.indexOf(t) : -1; return [f, i, i + (t || '').length]; }).filter(([, i]) => i >= 0);
  return ({ selector, at }) => {
    if (!at || starts[at[0]] === undefined) return null;
    const i = starts[at[0]] + at[1], first = (selectorParts(selector)[0] || {}).text;
    if (!first || !css.startsWith(first, i)) return null;
    return (spans.find(([, a, b]) => i >= a && i < b) || [null])[0];
  };
}
/* In the page: whether a rule standing in the sheet of a component placed in itself is the one the outer writes on the
   part (true) or the component's own on any of its instances (false), by what the selector proves; else null. The
   outer's: it names on the instance (where the part read is the instance itself, by the rule's last compound, the ones
   before it naming what holds it) what the holder's mapping finds the part by (`hook`), which an outer one (`outer`,
   their selectors) is not. Its own: it reaches no holder, and all it names on the instance each outer one is too. */
export function nestedRule(parts, elSel, instSel, outer, hook, reaches) {
  const el = document.querySelector(elSel), inst = document.querySelector(instSel), same = outer.map((q) => document.querySelector(q)).filter(Boolean);
  const ok = (q, n) => { try { return n.matches(q); } catch { return false; } };
  const names = (c) => c.match(/[.#][\w-]+|\[[^\]]*\]/g) || [], placed = hook ? names(hook) : [];
  const said = inst && same.length ? parts.filter((p) => ok(p.text, el)).map((p) => {
    const on = names(el === inst ? p.compounds.at(-1) : p.text).filter((q) => ok(q, inst));
    if (on.some((q) => placed.includes(q) && same.some((h) => !ok(q, h)))) return true;
    return !reaches && on.every((q) => same.every((h) => ok(q, h))) ? false : null;
  }) : [];
  return said.length && said.every((x) => x === said[0]) ? said[0] : null;
}
/* Whether the rule a declaration on a placed instance won from (`rule`, authoredRule's) was written by a component that
   holds it: true, false (its own, or no component's), or null where nobody can tell. Where the page's sheets are known by
   component (`owner`, sheetOwner's), the sheet alone says: the instance's own component's (`slug`) is its own, one that
   holds it (`holders`, their folders) is the holder's, the browser's and the page's own text no component's, any other
   untold. Only a component placed in itself, whose sheet is both, is asked what the selector proves (`outer`, the
   selectors of the instances of it that hold this one: nestedRule). Where the sheets are not known, a project's own page,
   the selector's reach says (writtenByHolder). Tested by test-from-code-rules.mjs. */
export async function holderOf(tab, call, rule, at, inst, { slug: own = null, owner = null, hook = null, holders = [], outer = [] } = {}) {
  if (!rule) return false;
  const last = (hook && (selectorParts(hook)[0] || { compounds: [] }).compounds.at(-1)) || null, parts = selectorParts(rule.selector);
  const reach = () => call(tab, writtenByHolder, parts, at, '[data-contract-id="root"]', inst, last);
  if (!owner) return reach();
  const sheet = rule.ua ? '' : owner(rule);
  if (sheet === '') return false;
  if (sheet === null) return null;
  if (sheet !== own) return holders.includes(sheet) ? true : null;
  return holders.includes(own) ? call(tab, nestedRule, parts, at, inst, outer, last, (await reach()) !== false) : false;
}

/* The props a mark says the component it marks is given (to-markup's data-with on a component the library does not
   hold, the walk's `markWith`), read as that instance's `with`, the size it says (data-icon-size, already its Size)
   kept; a variant's own as its set of them. The key it says (data-key, `markKey`) the instance's where nothing else
   keyed it. On a mark that did not become an instance, nothing: the field goes. In
   place. Tested by test-from-code.mjs. */
/* The marks the reading found the project's own icon drawn in place in (to-markup's svg data-own-icon under a glyph box,
   the walk's `ownIcon`), by id, sorted: eval.mjs compares each as one mark, its design's insides never walked. The field
   goes from every layer and variant, so it is no field of the drawing. In place. Tested by test-from-code.mjs. */
export function ownIconsRead(fromCode) {
  const ids = new Set();
  for (const [id, e] of [...Object.entries(fromCode.anatomy || {}), ...(fromCode.variants || []).flatMap((v) => Object.entries(v.add || {}))]) {
    if (!e || !('ownIcon' in e)) continue;
    if (e.ownIcon) ids.add(id);
    delete e.ownIcon;
  }
  for (const v of fromCode.variants || []) for (const k of Object.keys(v.set || {}).filter((x) => x.endsWith('.ownIcon'))) {
    if (v.set[k]) ids.add(k.slice(0, -'.ownIcon'.length));
    delete v.set[k];
  }
  return [...ids].sort();
}
export function markWithRead(fromCode) {
  const all = everyLayer(fromCode), said = {};
  for (const [id, e] of [...Object.entries(fromCode.anatomy || {}), ...(fromCode.variants || []).flatMap((v) => Object.entries(v.add || {}))]) {
    if (!e || !('markWith' in e)) continue;
    if (e.kind === 'instance' && e.markWith) { said[id] ||= e.markWith; e.with = { ...e.markWith, ...(e.with || {}) }; }
    delete e.markWith;
  }
  // (and the key it says, data-key, where nothing else keyed the instance: the project's own icon drawn in place)
  for (const e of [...Object.values(fromCode.anatomy || {}), ...(fromCode.variants || []).flatMap((v) => Object.values(v.add || {}))]) {
    if (!e || !('markKey' in e)) continue;
    if (e.kind === 'instance' && !e.key) e.key = e.markKey;
    delete e.markKey;
  }
  for (const v of fromCode.variants || []) for (const k of Object.keys(v.set || {}).filter((x) => x.endsWith('.markKey'))) {
    const id = k.slice(0, -'.markKey'.length);
    if (typeof v.set[`${id}.component`] === 'string' && !(`${id}.key` in v.set) && v.set[k]) v.set[`${id}.key`] = v.set[k];
    delete v.set[k];
  }
  // (a variant's set of `with` replaces it whole (layers.mjs setValue): the props its mark says there, else the ones
  // said where the part is drawn, under what an earlier step set there (a wrapper's glyph, wrapGlyph))
  for (const v of fromCode.variants || []) {
    const ids = new Set(Object.keys(v.set || {}).filter((k) => k.endsWith('.markWith') || k.endsWith('.with')).map((k) => k.slice(0, k.lastIndexOf('.'))));
    for (const id of ids) {
      const mk = `${id}.markWith`, wk = `${id}.with`, e = ((v.add || {})[id]) || all[id], has = mk in v.set;
      if (e && e.kind === 'instance' && !(`${id}.kind` in v.set) && (has || said[id])) {
        // (a mark saying none there keeps what other channels said on the part, its Size and a wrapper's glyph: the
        // base's with less what its mark said)
        const rest = has && v.set[mk] == null && !(wk in v.set) ? Object.fromEntries(Object.entries((all[id] || {}).with || {}).filter(([k]) => !(k in (said[id] || {})))) : {};
        const w = { ...rest, ...(has ? v.set[mk] || {} : said[id]), ...((v.set[wk] && typeof v.set[wk] === 'object') ? v.set[wk] : {}) };
        if (has || wk in v.set) v.set[wk] = Object.keys(w).length ? w : null;
      }
      delete v.set[mk];
    }
  }
}

/* In the page: whether a colour's winning rule (its selector list's `parts`, selectorParts) is keyed to the mark it
   colours (to-markup's data-icon), its last compound naming the very component the element marks: to-code's rule of
   a swapped drawing's own colour (`::icon=`), that drawing's own wherever it is drawn, never an override this
   component writes on the part. Self-contained: it runs in the page. Tested by test-from-code.mjs. */
/* Whether a placed icon's colour at one render is the code's rule keyed to its mark alone (markOwn, `byMark` { color,
   fill }: that property set by such a rule) and no rule of the component's own (`own`): the swapped drawing's own colour,
   which to-code writes on the mark's rule and an override on the part's, so no override of the instance is read there.
   Tested by test-from-code.mjs. */
export const markOwnOnly = (own, byMark) => !own && !!byMark && (!!byMark.color || !!byMark.fill);
export function markOwn(parts, elSel) {
  const el = document.querySelector(elSel), icon = el && el.getAttribute('data-icon');
  if (!icon) return false;
  const ok = (q) => { try { return el.matches(q); } catch { return false; } };
  return parts.some((p) => ok(p.text) && p.compounds[p.compounds.length - 1].includes(`[data-icon=${JSON.stringify(icon)}]`));
}

/* A glyph read as the instance of a component this library holds (asIcon) keeps no colour that component draws its glyph
   in itself (derive's glyphColour, the colour to-code writes on it): that is the component's own, no override, as an
   instance's styling equal to its component's root is (ownStyling). A library's Slot, placed in a banner's and a top
   nav's slots: its magenta placeholder fill, drawn by Slot itself, read back as the instance's background. At each
   variant's props too. `e` the reading's instance at `id`, `variants` the reading's; `mains` resolves a component. */
/* The props a read instance is placed with, as markWithRead will say them: its `with`, over what its mark says
   (`markWith`, to-markup's data-with on a component the library does not hold, still unread where the icon's colour is
   decided); in a variant's set, its own `with` over its mark's, else the base's. Read only, nothing moved. Tested by
   test-from-code.mjs. */
export function placedWith(id, e, s = null) {
  const base = e && (e.markWith || e.with) ? { ...(e.markWith || {}), ...(e.with || {}) } : undefined;
  if (!s) return base;
  const mk = `${id}.markWith`, wk = `${id}.with`;
  if (!(mk in s) && !(wk in s)) return base;
  const w = { ...((mk in s && s[mk]) || {}), ...((wk in s && s[wk]) || {}) };
  return Object.keys(w).length ? w : undefined;
}
/* Whether two variants' `when`s are the same combination: the same props at the same values, in any order. The one
   test a reading's variant is matched to the design's by (dropOwnGlyph, and from-code's design-zero-token and
   one-paragraph-spacing). */
export const sameWhen = (a, b) => { const k = (w) => JSON.stringify(Object.entries(w || {}).sort(([x], [y]) => byCodePoint(x, y))); return k(a) === k(b); };
/* Whether an instance prop swaps the design's layer at `id`: one of the design's own (its `swaps`), else, inside an
   instance the design places, one of that component's own (`mainOf`, the contract of the nearest placing instance the
   library holds): the part it swaps, by its path there, or the one layer under that part's parent that is the component
   the design gives the prop there, told by its key alone (the instance's `withKeys`; none recorded, nothing said), as a
   swapped-in icon is walked under its own name (an icon button's content/arrowRight for its content/icon, given Icon
   (16) arrow-right). Tested by test-from-code.mjs. */
export function propSwapped(design, id, mainOf = null) {
  const swaps = (c, at) => Object.values(c.props || {}).some((p) => p && p.type === 'instance' && (p.swaps || []).includes(at));
  if (swaps(design, id)) return true;
  const el = (c, k) => (c.anatomy || {})[k] || (c.variants || []).map((v) => (v.add || {})[k]).find(Boolean);
  const up = (x) => (x && x.parent && x.parent !== 'root' ? x.parent : null);
  const fe = el(design, id), segs = id.split('/');
  // (every placement of the instance there, the base's and each variant's, as added or with its withKeys set: the
  // variant placing the mark decides, never the first found; which colour then holds is designAt's, per combination)
  const placements = (at) => {
    const vs = design.variants || [], first = el(design, at);
    const hs = [(design.anatomy || {})[at], ...vs.map((v) => (v.add || {})[at])].filter(Boolean);
    for (const v of vs) if (first && `${at}.withKeys` in (v.set || {})) hs.push({ ...first, withKeys: setValue(v.set[`${at}.withKeys`]) });
    return hs;
  };
  for (let i = segs.length - 1; i > 0; i--) {
    const hs = placements(segs.slice(0, i).join('/')), h0 = hs[0], m = h0 && h0.kind === 'instance' && mainOf && mainOf(h0.component, h0.key);
    if (!m) continue;
    const rel = segs.slice(i).join('/'), relUp = rel.includes('/') ? rel.slice(0, rel.lastIndexOf('/')) : null;
    if (swaps(m, rel)) return true;
    // (the one such layer there: two of that key under one parent, neither is said to be it)
    const all = { ...Object.assign({}, ...(design.variants || []).map((v) => v.add || {})), ...(design.anatomy || {}) };
    if (!fe || fe.kind !== 'instance' || !fe.key || Object.values(all).filter((x) => x && x.parent === fe.parent && x.key === fe.key).length !== 1) return false;
    const names = figmaNames(m.props);
    return hs.some((h) => Object.values(m.props || {}).some((p) => {
      if (!p || p.type !== 'instance') return false;
      const k = Object.keys(h.withKeys || {}).find((x) => isProp(x, p.figma, names, true));
      return k != null && h.withKeys[k] === fe.key && (p.swaps || []).some((t) => { const x = el(m, t); return !!x && up(x) === relUp; });
    }));
  }
  return false;
}
export function dropOwnGlyph(id, e, variants, mains, design = null, when = null) {
  if (!e || e.kind !== 'instance' || !e.component) return;
  const { ownGlyphOf } = req('./derive.cjs');
  // what the component placed draws its glyph in, under the props it is given (`with`, replaced whole by a variant as
  // applyTo does, null for none): its main's own, else, for an icon the library holds no contract for, the colour the
  // contracts placing it record (derive's ownGlyphOf)
  // (a mark that states no props draws the icon at its set's own defaults, a fact of the code: held to the colour there,
  // mains.glyphDefault, never to the props the design places it with; a design placing it elsewhere is then a row)
  // (but one an instance prop swaps (`design`, the design's contract, where propSwapped finds a prop swapping its layer
  // `id`) states none by to-markup's rule, its props the caller's, and to-code colours it at the design's own placement
  // in each combination (ownGlyphOf at that layer's `with` there): the design's own glyph there, component and key, is
  // held to that colour, as written; a caller's other glyph is not. The design's `with` at a reading's combination (the
  // base's, or `when` for a mark a code variant adds; a variant's own `when` for its set) is what the design's variants
  // of exactly those props say, every one, in the order expand applies them (layers, then combination entries; the
  // last that sets or adds it wins), else the base's where no design variant says one; where the design's variants say
  // one but none of those props (a layer only variants add, read in the base), none: no colour is guessed, the row stays)
  const designAt = (at) => {
    const vs = design.variants || [], base = (design.anatomy || {})[id];
    const same = at ? vs.filter((v) => sameWhen(v.when, at)) : [];
    const states = (v) => `${id}.with` in (v.set || {}) || !!(v.add || {})[id];
    let layer = base || vs.map((v) => (v.add || {})[id]).find(Boolean), said = false, w;
    if (!layer) return null;
    layer = { component: layer.component, key: layer.key, with: layer.with };
    for (const v of [...same.filter((x) => !x.combination), ...same.filter((x) => x.combination)]) {
      const add = (v.add || {})[id], s = v.set || {};
      if (add) { layer = { component: add.component, key: add.key, with: add.with }; said = true; w = add.with; }
      for (const f of ['component', 'key', 'with']) if (`${id}.${f}` in s) layer[f] = setValue(s[`${id}.${f}`]);
      if (`${id}.with` in s) { said = true; w = layer.with; }
    }
    const out = { component: layer.component, key: layer.key };
    // (a combination where the design sets a colour inside the mark itself (its glyph, `<id>/….background`) is the
    // design's own override there, compared as one: no colour of the icon's own is held to it, report 2be94cd8)
    if (same.some((v) => Object.keys(v.set || {}).some((k) => k.startsWith(`${id}/`) && k.endsWith('.background')))) out.overridden = true;
    if (said) out.with = w;
    else if (base && (!at || !vs.some(states))) out.with = base.with;
    return out;
  };
  const own = (component, key, w, at) => {
    let props = w;
    const d = !w && design ? designAt(at) : null;
    if (d && component === d.component && key === d.key) { if (d.overridden || !('with' in d)) return undefined; props = d.with; }
    const g = props ? ownGlyphOf(mains, component, key, props) : mains && mains(component, key) ? ownGlyphOf(mains, component, key, undefined) : mains && typeof mains.glyphDefault === 'function' ? mains.glyphDefault(component, key) : null;
    return g ? g.token : undefined;
  };
  // (its props as its mark says them too, read before markWithRead moves them: placedWith)
  if (e.background != null && e.background === own(e.component, e.key, placedWith(id, e), when)) delete e.background;
  for (const v of variants || []) {
    const s = v.set || {}, b = s[`${id}.background`];
    if (b == null) continue;
    // against the component this variant places there (a swap), with the props it gives it
    const at = (f) => (`${id}.${f}` in s ? s[`${id}.${f}`] : e[f]);
    if (b !== own(at('component'), at('key'), placedWith(id, e, s), v.when || {})) continue;
    // back to the component's own: none where the base says none, else said as null, so it does not keep the base's
    if (e.background == null) delete s[`${id}.background`]; else s[`${id}.background`] = null;
  }
}

/* The mapped layers (`elements`, by contract id) that are another component's insides: none of the contract's (its base
   or what any variant adds), under one of its instances, and a layer of that instance's component (`ownerOf`, by its
   component name, its contract or null) at the same path below it. The contract draws the instance, not its insides,
   which its own audit compares; the store keeps their paths (a button's Spinner > Spinner), so a mapping can name them,
   and read they were a part the design never draws, a row at every combination. A new elements object is returned
   without them, each added to its `skipped` (`{ path, up }`, after those it held); `elements` is left as it was. One the
   instance's component does not hold (a stale or misspelled path) stays, and is listed `unowned`, to be read and said.
   Tested by test-from-code.mjs. */
export function instanceInsides(elements, contract, ownerOf = () => null) {
  const addedIn = (c, id) => (c.variants || []).map((v) => (v.add || {})[id]).find(Boolean);
  const at = (c, id) => (c.anatomy || {})[id] || addedIn(c, id);
  const out = Object.fromEntries(Object.entries(elements || {}));
  const skipped = [...((elements || {}).skipped || [])], unowned = [];
  for (const id of Object.keys(out)) {
    if (at(contract, id)) continue;
    const parts = id.split('/');
    for (let i = parts.length - 1; i > 0; i--) {
      const up = parts.slice(0, i).join('/'), e = at(contract, up);
      if (!e || e.kind !== 'instance') continue;
      const owner = e.component ? ownerOf(e.component) : null;
      if (owner && at(owner, parts.slice(i).join('/'))) { skipped.push({ path: id, up }); delete out[id]; } else unowned.push({ id, up });
      break;
    }
  }
  Object.defineProperty(out, 'skipped', { value: skipped });
  return { elements: out, skipped, unowned };
}

/* The design enum's value a code boolean draws by the mapping's own table (`axes`, by Figma prop name): the one option
   of one enum that sets that boolean true and nothing else (a button's State Loading as { args: { loading: true } }, a
   multiselect's State Focus as { defaultOpen: true }), as [design key, value]; null where no option, or more than one,
   says so. The table is the person's; nothing is matched by name here. One owner for booleansAsEnumValues and
   designDraws. Tested by test-from-code.mjs. */
export function axisOptionOf(design, axes, code) {
  const squash = (x) => String(x).toLowerCase().replace(/[^a-z0-9]/g, '');
  // (an option's word as the design's value: its figmaValues where it keeps them, else the same letters)
  const valueOf = (dp, o) => ((dp.figmaValues || []).indexOf(o) >= 0 ? dp.values[dp.figmaValues.indexOf(o)] : dp.values.find((v) => squash(v) === squash(o)));
  const hits = Object.entries(design || {}).filter(([, dp]) => dp.type === 'enum').flatMap(([dk, dp]) => Object.entries((axes || {})[dp.figma || dk] || {}).filter(([, x]) => {
    if (!x || typeof x !== 'object' || x.pseudo) return false;
    const a = x.args || x, ks = Object.keys(a).filter((k) => k !== 'on');
    return ks.length === 1 && ks[0] === code && a[code] === true;
  }).map(([o]) => [dk, valueOf(dp, o)]).filter((h) => h[1] !== undefined));
  return hits.length === 1 ? hits[0] : null;
}

/* Whether the design draws a combination of the code's props (`list`, [prop, value] pairs off the defaults): each prop
   moves a design prop (`comboOf`, designCombo's words), or is a boolean the mapping sets as one option of a design enum
   (axisOptionOf: a button's loading as State Loading); two that move one design prop to different values (loading while
   focused) are no combination it draws, nor is one the design marks invalid. A combination of five props or more is read
   only where this holds (combinationsToRead); before the mapping's options were asked, every one that set a loading
   button's boolean was left to the layers, and read back wrong (report c937c452). Tested by test-from-code.mjs. */
export function designDraws(design, props, defaults, list, comboOf, axes) {
  // (each prop alone: one the design's words move, else a boolean set true that the mapping makes one enum's option)
  const opts = new Map();
  for (const [k, v] of list) {
    if (Object.keys(comboOf({ [props[k].code]: v })).length) continue;
    const opt = props[k].type === 'boolean' && v === true ? axisOptionOf(design.props, axes, props[k].code) : null;
    if (!opt) return false;
    opts.set(k, opt);
  }
  const moved = comboOf(Object.fromEntries(list.filter(([k]) => !opts.has(k)).map(([k, v]) => [props[k].code, v])));
  for (const [dk, dv] of opts.values()) { if (dk in moved) return false; moved[dk] = dv; }
  if (Object.keys(moved).length < list.length) return false;
  const c = { ...variantDefaults(design), ...comboOf(defaults), ...moved };
  return drawnIn(design)(c);
}

/* A code boolean that is a value of one of the design's enums: the enum takes the value, and the boolean goes; a
   combination the design cannot draw (loading while hovered) goes with it. The value is found by name (a button's
   Loading, which the design draws as State=Loading), else by the mapping's own table (`axes`, by Figma prop name): the
   one option that draws by setting that boolean true and nothing else (a multiselect's State Focus as { defaultOpen:
   true }, the field open), so the state the design draws is read at that state, never as a prop only the code has.
   Only where the code's enum of that prop lacks the value and the boolean shows no layer of its own. Each enum taken
   said through `add`. Changes `reading` in place. Tested by test-from-code.mjs. */
export function booleansAsEnumValues(reading, design, axes = null, add = () => {}) {
  const squash = (x) => String(x).toLowerCase().replace(/[^a-z0-9]/g, '');
  const enums = Object.entries(design || {}).filter(([, fp]) => fp.type === 'enum');
  for (const [bk, bp] of Object.entries(reading.props)) {
    if (bp.type !== 'boolean' || (design || {})[bk]) continue;
    let hits = enums.filter(([, fp]) => fp.values.some((v) => squash(v) === squash(bp.figma || bk))).map(([dk, dp]) => [dk, dp, dp.values.find((v) => squash(v) === squash(bp.figma || bk))]);
    if (!hits.length && axes) { const m = axisOptionOf(design, axes, bp.code); hits = m ? [[m[0], design[m[0]], m[1]]] : []; }
    if (hits.length !== 1) continue;
    const [[dk, dp, value]] = hits;
    const ck = Object.keys(reading.props).find((k) => reading.props[k].type === 'enum' && (k === dk || squash(reading.props[k].figma || k) === squash(dp.figma || dk)));
    if (!ck || reading.props[ck].values.includes(value) || (bp.shows || []).length) continue;
    const cp = reading.props[ck];
    cp.values = dp.values.filter((v) => cp.values.includes(v) || v === value).concat(cp.values.filter((v) => !dp.values.includes(v) && v !== value));
    delete reading.props[bk];
    add(`props.${ck}.values`);
    reading.variants = reading.variants.flatMap((v) => {
      if (!(bk in v.when)) return [v];
      const { [bk]: on, ...rest } = v.when;
      if (on !== true && on !== 'true') return Object.keys(rest).length ? [{ ...v, when: rest }] : [];
      if (ck in rest && String(rest[ck]) !== String(cp.default)) return [];
      return [{ ...v, when: { ...rest, [ck]: value } }];
    });
  }
  return reading;
}

/* A code prop the mapping joins to a design prop of another name (checked to Selected, chevron to Show chevron, a
   self leg's styleOption to Style): it takes the design's key and name, and its values the design's, in the prop and every
   variant's \`when\`; the join is the person's, not a guess. `joins` is the map's props (design key to arg, `{ arg, values }`,
   or for an enum whose values are the same words on both sides the arg alone). Each prop joined is said through `add`, a
   value the design has no option for, and a name the code's module says otherwise (`said`, declaredLost), through `notes`. Changes `reading` in place. Tested by test-from-code.mjs. */
export function joinedPropKeys(reading, design, joins = {}, { notes = [], add = () => {}, said = null } = {}) {
  for (const [fk, fp] of Object.entries(design)) {
    // (a join the rule found with the design's values as they are is said by its arg alone, external.mjs effectiveProps:
    // an enum's values the same words on both sides; read as those values only where each is spelled exactly as one of
    // the code prop's, else left as before)
    const j0 = (joins || {})[fk], j = typeof j0 === 'string' && fp.type === 'enum' ? { arg: j0, values: Object.fromEntries(fp.values.map((v) => [v, v])) } : j0;
    if (fp.role === 'interaction' || !j || typeof j !== 'object' || !j.arg || reading.props[fk]) continue;
    const ck = Object.keys(reading.props).filter((k) => reading.props[k].code === j.arg && !(k in design));
    if (ck.length !== 1) continue;
    const [k] = ck, cp = reading.props[k];
    if (cp.type !== fp.type || (fp.type !== 'boolean' && fp.type !== 'enum')) continue;
    if (typeof j0 === 'string' && !fp.values.every((v) => (cp.values || []).some((w) => String(w) === String(v)))) continue;
    // the code's value each design value draws, turned round: a code value two design values share is no join
    const back = {};
    // the design's default the join leaves unsaid draws at the code's own default (an avatar's Icon, graphic unset)
    const named = Object.values(j.values || {}).map((x) => String(x === undefined ? cp.default : x));
    const pairs = { ...(fp.default != null && !(String(fp.default) in (j.values || {})) && !named.includes(String(cp.default)) ? { [String(fp.default)]: undefined } : {}), ...(j.values || {}) };
    for (const [dv, cv] of Object.entries(pairs)) { const key = String(cv === undefined ? cp.default : cv); if (key in back) { back[key] = null; } else back[key] = fp.type === 'boolean' ? dv === 'true' : dv; }
    // a boolean's other value is the other one: a join naming one side names both
    if (fp.type === 'boolean') for (const [cv, dv] of Object.entries({ ...back })) if (typeof dv === 'boolean' && !(String(cv !== 'true') in back)) back[String(cv !== 'true')] = !dv;
    const to = (v) => (String(v) in back && back[String(v)] !== null ? back[String(v)] : undefined);
    if (fp.type === 'boolean' && (to(true) === undefined || to(false) === undefined)) continue;
    // an enum's code values the join names no design value for (an avatar's eight graphics, where the design draws
    // its gold cup) are the code's alone: Figma has no option for them, so they and their variants are not drawn
    if (fp.type === 'enum' && (to(cp.default) === undefined || !cp.values.some((v) => to(v) !== undefined && v !== cp.default))) continue;
    const np = { ...cp, figma: fp.figma };
    const lost = fp.type === 'enum' ? cp.values.filter((v) => to(v) === undefined) : [];
    if (lost.length) { notes.push(`${k}: ${lost.join(', ')} ${lost.length > 1 ? 'are' : 'is'} the code's alone (the design's ${fp.figma} has no one option of its own for ${lost.length > 1 ? 'them' : 'it'}); not drawn`); reading.variants = reading.variants.filter((v) => !(k in v.when) || to(v.when[k]) !== undefined); }
    if (fp.type === 'enum') { np.values = fp.values.filter((v) => cp.values.some((w) => to(w) === v)); np.default = to(cp.default); }
    else if (to(cp.default) !== undefined) np.default = to(cp.default);
    reading.props = Object.fromEntries(Object.entries(reading.props).map(([x, q]) => (x === k ? [fk, np] : [x, q])));
    notes.push(...declaredLost(cp, np, said, 'joined-prop'));
    // (a borrowing once per prop joined, however many variants its rename moves)
    add(`props.${fk}`);
    for (const v of reading.variants) if (k in v.when) { const w = to(v.when[k]); v.when = Object.fromEntries(Object.entries(v.when).map(([x, y]) => (x === k ? [fk, w === undefined ? y : w] : [x, y]))); }
  }
  return reading;
}

/* An enum the mapping joins to a design enum (`joins`, design key to its arg, or `{ arg, values }` where the code spells
   a value otherwise: external.mjs effectiveProps) under the design's name and values: each code value the design value
   joined to it, in the prop and every variant's `when`, a code value no design value is joined to kept as the code's.
   The round trip pairs props by their design names and values by their words, so a library that says lg for Large
   compared as a prop the design lacks. A prop already named, or the pointer state, is left. Changes `reading` in place.
   Tested by test-from-code.mjs. */
export function joinedValues(reading, design, joins = {}) {
  for (const [dk, j] of Object.entries(joins || {})) {
    const q = design[dk], arg = typeof j === 'string' ? j : j && j.arg;
    if (!q || q.type !== 'enum' || q.role === 'interaction' || !arg) continue;
    const [ck, p] = Object.entries(reading.props).find(([, x]) => x.type === 'enum' && x.code === arg && !x.figma && x.role !== 'interaction') || [];
    if (!p) continue;
    const back = {};
    for (const v of q.values) { const cv = typeof j === 'string' || !j.values || !(v in j.values) ? v : j.values[v]; if (cv !== undefined && !(String(cv) in back)) back[String(cv)] = v; }
    const to = (x) => back[String(x)] ?? x;
    p.values = p.values.map(to); p.default = to(p.default); p.figma = q.figma || dk;
    for (const v of reading.variants || []) if (v.when && ck in v.when) v.when[ck] = to(v.when[ck]);
  }
  return reading;
}

/* What a compared library's reading says of its joins: `joins` (design key to arg, or `{ arg, values, skip }`), `unmatched`
   (each design axis no code prop was joined to, by its Figma name: listed, never guessed), `skipped` ({ design key:
   [values] }: only the person's skips, each with its why, which eval.mjs leaves uncounted and says), `unoffered` (the
   design values the code was not driven to, `{ design key: [{ value, cause }] }`, each a difference eval.mjs counts), the
   story and how it was found, and whether the entry was derived. A value's cause says why it was not driven, so an axis
   held reads apart from one the code lacks: `axis-unjoined` (no code prop does the axis's job), `ambiguous` (two code
   props could, or two options could say the value), `axis-held` (joined, but held at one value: a text-like `{ code }`,
   or a default no option says), `no-option` (no option of the joined prop says it), `state-not-forced` (a state the
   reading did not force). `entry` is the mapping as read (external.mjs entryOf). Tested by test-from-code.mjs. */
export function joinsOf(design, joins = {}, reading = { props: {} }, entry = {}) {
  const unmatched = [], skipped = {}, unoffered = {}, word = (v) => String(v).toLowerCase().replace(/[^a-z0-9]/g, '');
  const forced = new Set(Object.values(reading.props || {}).filter((x) => x.role === 'interaction').flatMap((x) => x.values.map(word)));
  for (const [k, p] of Object.entries(design.props || {})) {
    if (p.type !== 'enum' && p.type !== 'boolean') continue;
    const j = joins[k], off = (p.type === 'boolean' ? [true, false] : p.values).filter((v) => v !== p.default);
    const none = !j || (typeof j === 'object' && (j.missing || j.ambiguous));
    if (none) unmatched.push(p.figma || k);
    const hand = ((entry.props || {})[k] || {}).skip || [];
    // each value left undriven, with why (effectiveProps says which of a joined enum's values no option said, and why)
    const left = p.role === 'interaction' ? off.filter((v) => !forced.has(word(v))).map((v) => [v, 'state-not-forced'])
      : none ? off.map((v) => [v, j && j.ambiguous ? 'ambiguous' : 'axis-unjoined'])
      : typeof j === 'object' && !j.arg && !j.pseudo ? off.map((v) => [v, 'axis-held'])
      : ((typeof j === 'object' && j.skip) || []).map((v) => [v, hand.includes(v) ? null : (j.unsaid || {})[v]]);
    const unsaid = left.filter(([v, cause]) => !hand.includes(v) && !cause);
    if (unsaid.length) throw new Error(`joinsOf: ${p.figma || k}'s ${unsaid.map(([v]) => v).join(', ')} skipped with no cause: neither the person's skip nor the join's`);
    if (left.some(([v]) => hand.includes(v))) skipped[k] = left.filter(([v]) => hand.includes(v)).map(([v]) => v);
    if (left.some(([v]) => !hand.includes(v))) unoffered[k] = left.filter(([v]) => !hand.includes(v)).map(([value, cause]) => ({ value, cause }));
  }
  return { joins, unmatched, skipped, unoffered, story: { id: entry.story, found: entry.found }, ...(entry.derived && { derived: true }) };
}

/* An enum's design name from the code's mapping (tools/parity/REFERENCE.md, The mapping format: `axes`, keyed by the
   design's prop name; to-markup's toParity writes it): the one axis whose options move that prop's arg alone, a
   pointer state's pseudo-class beside it; a prop already named, or one two axes move, keeps its own. Tested by
   test-from-code.mjs. */
export function axisNames(props, axes) {
  const opts = (t) => (t && typeof t === 'object' ? Object.values(t) : []);
  // (an axis that moves nothing, a one-value enum's, is that prop's where its options are the prop's values, said alike)
  const word = (v) => String(v).toLowerCase().replace(/[^a-z0-9]/g, '');
  const stillAxis = (t, p) => opts(t).every((o) => !Object.keys(o).length) && JSON.stringify(Object.keys(t).map(word).sort()) === JSON.stringify(p.values.map(word).sort());
  for (const p of Object.values(props)) {
    if (p.type !== 'enum' || p.figma || !p.code) continue;
    const hits = Object.entries(axes || {}).filter(([, t]) => opts(t).length && opts(t).every((o) => o && typeof o === 'object' && Object.keys(o).every((k) => k === p.code || k === 'pseudo'))
      && (opts(t).some((o) => p.code in o) || stillAxis(t, p)) && opts(t).every((o) => !(p.code in o) || p.values.map(String).includes(String(o[p.code]))));
    if (hits.length === 1) p.figma = hits[0][0];
  }
  return props;
}

/* A path's winding rule from the fill-rule its sheet writes (`rule`, upper case, '' where none is written): that one; none
   written, SVG's initial nonzero (SVG 2 fill-rule, Initial: nonzero, https://www.w3.org/TR/SVG2/painting.html#FillRuleProperty),
   but on the toolkit's own page (`self`) Figma's NONE, which css.mjs writes as no fill-rule. Tested by test-from-code.mjs. */
export const windingOf = (rule, self) => (['NONZERO', 'EVENODD'].includes(rule) ? rule : self ? 'NONE' : 'NONZERO');

/* The length a part placed out of the flow is written at, where its sheet sizes it as a share of its parent (to-code
   writes a scale constraint so: `block-size: 35.625%` of a 1rem icon is 5.7): that share of the parent's length as the
   reading holds it (`room`), to the reading's two decimals, which is CSS's used value before layout rounds it (CSS 2.1
   §10.1, §10.2, §10.5: a percentage of an absolutely placed box resolves against its containing block's padding box).
   Chrome lays out in 1/64 px (LayoutUnit), so 5.7 renders 5.6875 and reads 5.69. Taken only where the engine confirms
   that is the whole difference: the parent positioned (its containing block), no border in its layout, and the box it
   rendered (`box`, read to two decimals) within 1/64 px of the share, plus the half hundredth that reading rounds to; a
   min or max size, or a padding the reading's length leaves out, moves the box further and the box stands. Else null. Tested by
   test-from-code.mjs. */
/* Whether a box's insets stretch it between its parent's edges: only one placed absolute (CSS 2.2 §10.3.7, §10.6.4);
   a fixed one's containing block is the viewport, never its parent (CSS 2.2 §10.1). Tested by test-from-code.mjs. */
export const insetsStretch = (position) => /^absolute$/.test(String(position || '').trim());

export function shareOf(written, room, { positioned = false, border = false, box = null } = {}) {
  const m = /^\s*((?:\d+(?:\.\d+)?|\.\d+)(?:[eE][+-]?\d+)?)%\s*$/.exec(String(written ?? ''));
  if (!m || !positioned || border || typeof room !== 'number' || !Number.isFinite(room) || typeof box !== 'number') return null;
  // (the box is laid out in 1/64 px against a containing block laid out so too: off the share by up to 1/64 px of its
  // own and the share's part of the block's 1/64 px, plus the half hundredth the reading rounds the box to)
  const p = +m[1] / 100, share = p * room;
  return Math.abs(share - box) <= (1 + p) / 64 + 0.005 ? +share.toFixed(2) : null;
}

/* The length a box placed out of the flow takes between both its insets on an axis, its own size there auto: its
   containing block's (the positioned parent's padding box) less both (CSS 2.2 §10.3.7, §10.6.4), from what the sheet
   writes: the parent's length (`room`) and each inset, all numbers. Only where the parent draws no border in its layout (the
   padding box is then its length) and the box renders at it (`box`, within the 1/64 px a layout rounds each of the three to, plus the
   half hundredth a reading rounds the box to: a margin or a padding the sum leaves out shows there); else null, never the
   box alone. Read for a part turned a quarter, whose own length derive keeps on an axis it stretches. Tested by
   test-from-code.mjs. */
/* A turned part's far edges as derive writes them (derive.cjs place: the parent's size less its point less its own width
   or height), from those of the box Figma measures, its wrapper's (to-code.mjs turnedBox): on the parent's axes its
   width is its own height, so each far edge moves back by the difference. Where either own size is no number, the
   far edges are not known so and are left out, never kept as the wrapper's. Tested by test-from-code-turned.mjs. */
export function turnedBack(at, width, height) {
  const out = { ...at }, d = width - height, known = typeof width === 'number' && typeof height === 'number';
  for (const [k, s] of [['end', -1], ['bottom', 1]]) if (k in out) { if (known && typeof out[k] === 'number') out[k] = +(out[k] + s * d).toFixed(6); else delete out[k]; }
  return out;
}

/* Whether a contract hugs its layer `id` on `axis` at some combination: in its anatomy, as a variant adds it or as a
   variant sets it (`<id>.<axis>`, as drawnAtZero reads a set), so a hug only one variant states is not read as a number.
   Tested by test-from-code.mjs. */
export function designHugsOn(c, id, axis) {
  return !!c && [((c.anatomy || {})[id] || {})[axis], ...(c.variants || []).flatMap((v) => [(v.set || {})[`${id}.${axis}`], ((v.add || {})[id] || {})[axis]])].some((x) => x === 'hug');
}

/* The length of a parent that writes none on an axis (`authored`: its logical and physical size as written, each auto,
   empty or a content keyword: autoSized), so hugs what it holds: the box it renders at (`box`), as Figma measures a frame
   that hugs. For the room a part stretched between its insets takes (stretchedLength, which still holds the part to its own
   box); one written as anything else, a share or a calc, says none. A notification's accent line in a root that hugs: the
   design states its 48 and 68, the reading said none (2026-12-18). Tested by test-from-code.mjs. */
export const huggedRoom = (authored, box) => authored.every(autoSized) && typeof box === 'number' ? box : null;

/* The length a part stretched on an axis takes there where it sits unplaced inside a placed component (unplacedIn): derive
   keeps no constraints there, and so drops no length (derive.cjs place), stating the one the instance renders it at. Read so:
   the length the sheet writes (`written`, px), else the share of its parent it writes (`share`), else the box it renders at
   (auto between two insets is their length, CSS 2.2 §10.3.7, §10.6.4); 'hug' only where the sheet writes no size (`auto`)
   and the design's part hugs there (`hugs`), as derive keeps Figma's word for it. A skeleton's fill stretched over an
   instance that fills a button: the design states its 124, the reading said none (2026-12-18). Tested by test-from-code.mjs. */
export const unplacedLength = (written, share, box, { auto = false, hugs = false } = {}) => auto && hugs ? 'hug' : written ?? share ?? (typeof box === 'number' ? box : null);

export function stretchedLength(room, near, far, { positioned = false, border = false, box = null } = {}) {
  if (!positioned || border || ![room, near, far, box].every((v) => typeof v === 'number' && Number.isFinite(v))) return null;
  const length = room - near - far;
  return length >= 0 && Math.abs(length - box) <= 3 / 64 + 0.005 ? +length.toPrecision(12) : null;
}

/* A padding the code writes (to-code's `padding: 0`, or a token that holds 0), which the computed style cannot tell from
   one left unset: its four sides of 0 where any side is written (`authored`, each side's value as written, or null) and
   none was read already. Its tokens are then read as the code wrote them. Tested by test-from-code.mjs. */
export function paddingSaid(read, authored) {
  if (read) return null;
  return Object.values(authored || {}).some((v) => v != null && String(v).trim() !== '') ? { top: 0, end: 0, bottom: 0, start: 0 } : null;
}

/* paddingSaid of an element's sides as the page writes them: `sideOf(longhand)` the side's written value (external.mjs
   authoredSide, which reads a side a shorthand writes with a var(), `padding: var(--x) 0 0 0`, whose longhands Chrome
   lists empty). Tested by test-from-code-text.mjs, in Chrome. */
export async function paddingWritten(read, rtl, sideOf) {
  if (read) return null;
  const sides = {};
  for (const [k, p] of Object.entries(paddingCss(rtl))) sides[k] = await sideOf(p);
  return paddingSaid(read, sides);
}

/* The token a square box's corners are written with: `tokOf(longhand)` asks each corner (border-top-left-radius and the
   rest) for the token its var names; the one token all four name, else null (one written raw, or two tokens, is no one
   token for the box). Tested by test-from-code-text.mjs. */
export async function squareCorner(tokOf) {
  const ts = [];
  for (const c of ['border-top-left-radius', 'border-top-right-radius', 'border-bottom-right-radius', 'border-bottom-left-radius']) ts.push(await tokOf(c));
  return typeof ts[0] === 'string' && ts.every((t) => t === ts[0]) ? ts[0] : null;
}

/* An opacity as read (`n`, 0 to 1) named by the token the code wrote it with: `tokOf(pct, at)` asks the box at `at` for
   the token holding that percentage (a Figma opacity token holds 50 for 0.5), each of `ats` in turn (an instance's own
   box, then the box in its parent's flow, as placedBoxOf compounds them); the first token a box names, else `n` as read.
   Tested by test-from-code-text.mjs. */
export async function opacityRead(n, tokOf, ats) {
  const pct = +(n * 100).toFixed(3);
  for (const at of [...new Set(ats)]) { const t = await tokOf(pct, at); if (typeof t === 'string') return t; }
  return n;
}

/* A box's padding as the reading settles it, on `layout` in place: a 0 padding the code writes said as four sides of 0
   (paddingWritten, each side as written, `sideOf(longhand)`), then each side's token (`tokOf(value, longhand)`, the
   reader's tok). Tested by test-from-code-text.mjs, in Chrome, with the reader's own authoredSide. */
export async function paddingRead(layout, rtl, sideOf, tokOf) {
  if (!layout.padding) { const said = await paddingWritten(layout.padding, rtl, sideOf); if (said) layout.padding = said; }
  if (layout.padding) for (const k of Object.keys(layout.padding)) layout.padding[k] = await tokOf(layout.padding[k], paddingCss(rtl)[k]);
  return layout;
}

/* A box's padding, whether a layout lays it out (`layout.padding`) or it is the box's own with none (`padding`, as the walk
   reads a box no flex or grid lays out): a box that pads what it holds sizes round it either way, so every reader of the
   padding, or of a box sized by it, reads both; none, null. Tested by test-from-code.mjs. */
export const boxPadding = (e) => (e && ((e.layout && e.layout.padding) || e.padding)) || null;

/* The padding of a box no layout lays out (css.mjs: a frame with no auto layout, derive's element-level `padding`), from
   the four sides as read (`read`, paddingOf's): each side that is not 0 or that the code writes (`sideOf(longhand)`,
   authoredSide), by its token (`tokOf(value, longhand)`), as the design says only the sides it binds; none, null. Tested by
   test-from-code-text.mjs, in Chrome. */
export async function ownPaddingRead(read, rtl, sideOf, tokOf) {
  const out = {};
  for (const [k, p] of Object.entries(paddingCss(rtl))) {
    const v = (read || {})[k];
    if (v == null) continue;
    const written = await sideOf(p);
    if (v === 0 && (written == null || String(written).trim() === '')) continue;
    out[k] = await tokOf(v, p);
  }
  return Object.keys(out).length ? out : null;
}

/* Each placed component's key from what the code places (`others`: the code's name for it, the module's folder, to the
   name the reading gives the instance), as that module says it draws it (`figmaOf`, codeFigma); none where it says no
   key. Tested by test-from-code.mjs. */
export function codeKeys(others, figmaOf) {
  const out = {};
  for (const [code, fig] of Object.entries(others || {})) { const f = figmaOf && figmaOf(code); if (f && f.key) out[fig] = fig in out && out[fig] !== f.key ? null : f.key; }
  return Object.fromEntries(Object.entries(out).filter(([, k]) => k));
}

/* The component's name as the code declares it, its module's label (codeFigma), or the folder where it declares none.
   A declared name is identity the code states, as Code Connect's, not a measurement: `declared`, never assisted. */
export function codeName(folder, figmaOf) {
  const said = figmaOf && (figmaOf(folder) || {}).component;
  return said ? { component: said, declared: true } : { component: folder, declared: false };
}

/* Each placed instance's key: the one its placed module declares (`fromCode`, codeKeys), else the library contract's
   (`fromLibrary`), taken from the design and tagged placed-key in `A`. True where any key was declared. */
export function keyInstances(anatomy, fromCode, fromLibrary, A) {
  let declared = false;
  for (const [hid, h] of Object.entries(anatomy)) {
    if (h.kind !== 'instance' || h.key) continue;
    if (fromCode[h.component]) { h.key = fromCode[h.component]; declared = true; }
    else if (fromLibrary[h.component]) { h.key = fromLibrary[h.component]; A.add('placed-key', `anatomy.${hid}.key`); }
  }
  return declared;
}

/* What labelGlyphs asks of the placed components (its `swapsAt`, `fixedPart`, `nameOf` and `keyed`): the boxes a placed
   instance's prop swaps a component in, as its own component's contract says them (`mainOf`), '' the instance itself, null
   where the prop is no swap of it; whether the part at `rel` inside it is one that contract draws and no prop of it
   swaps (a fixed part of the slot's own name, beside the slot hidden); a part's name in Figma (`names`, figmaNamesOf); and a copied key tagged placed-key in `A` where
   it is the library contract's (`fromLibrary`) and no placed module's own (`fromCode`), as keyInstances tags the part's:
   a copy is as assisted as what it copies. Tested by test-from-code.mjs. */
export const swapReading = (mainOf, names, fromCode, fromLibrary, A) => ({
  swapsAt: (e, f) => {
    const m = e && mainOf(e.component, e.key), p = m && Object.values(m.props || {}).find((x) => x.type === 'instance' && isProp(f, x.figma, figmaNames(m.props)));
    return p ? (p.swaps || []).map((sp) => (sp.includes('/') ? sp.slice(0, sp.lastIndexOf('/')) : '')) : null;
  },
  fixedPart: (e, rel) => {
    const m = mainOf(e.component, e.key);
    return !!m && [m.anatomy, ...(m.variants || []).map((v) => v.add)].some((els) => els && Object.hasOwn(els, rel)) && !Object.values(m.props || {}).some((p) => (p.swaps || []).includes(rel));
  },
  nameOf: (e) => (e.key && Object.hasOwn(names, e.component) ? names[e.component] : e.component),
  keyed: (id, f, key) => { if (!Object.values(fromCode).includes(key) && Object.values(fromLibrary).includes(key)) A.add('placed-key', `anatomy.${id}.withKeys.${f}`); },
});

/* Whether a layer the expanded design `f` leaves out sits inside an instance it places and lists nothing inside: its
   component draws it (one whose insides the design lists, kept whole, leaves out a layer it hides). */
export const placedOver = (f, id) => { for (let i = id.lastIndexOf('/'); i > 0; i = id.lastIndexOf('/', i - 1)) { const at = id.slice(0, i), up = f[at]; if (up) return up.kind === 'instance' && !Object.keys(f).some((k) => k.startsWith(at + '/')); } return false; };
/* What a generated module says it draws (to-markup's `export const figma = {…}`): the design component's name, read from
   the code's text, or null where it says nothing or, said once on stderr, no JSON. Its line is split at a newline only: a name holding U+2028 or U+2029,
   which JSON.stringify leaves as they are, ends no line of the source. Tested by test-from-code.mjs. */
export function codeFigma(js) {
  const m = /(?:^|\n)export const figma = (\{[^\n]*\});\r?(?=\n|$)/.exec(String(js || ''));
  if (!m) return null;
  try { return JSON.parse(m[1]); } catch { req('../snapshot/projects.cjs').saidOnce(`from-code: \`${m[0].trim()}\` is no JSON, so the names it says are not read`); return null; }
}

/* The key a reading's icon instance takes: the design's own, from the instance it places at that layer (or, for another
   glyph of the set, any instance of that name the design places). An instance named without its key resolves by name,
   so an icon that shares a component's name (a library's Checkbox glyph inside the Checkbox set) would become that
   component, and a component that places itself recurses without end when drawn again. */
export function designKeyOf(design, fe, name) {
  if (fe && fe.component === name) return fe.key || null;
  const all = [design.anatomy || {}, ...(design.variants || []).map((v) => v.add || {})].flatMap((a) => Object.values(a));
  // (a variant's swap, `<id>.component` with its `<id>.key` beside it, places one too)
  const swaps = swapsOf(design).filter((x) => x.component === name).map((x) => x.key);
  const keys = [...new Set([...all.filter((x) => x.kind === 'instance' && x.component === name && x.key).map((x) => x.key), ...swaps.filter(Boolean)])];
  return keys.length === 1 ? keys[0] : null;
}

/* Whether the design sets the colour of the placed icon at `id`: on the instance itself, or on a layer inside it, in its
   anatomy, a variant's set or a variant's added layers. A layer inside a component the library holds no contract for
   (`mainOf` finds none: an icon set's, a library's Epic) is that component's own drawing, never an override the design
   makes here: eval.mjs leaves those insides to code (inForeign), so its colour sets nothing, but for its lone glyph straight
   under it, whose colour roundTrip compares as the instance's (to-figma glyph). Where the library holds the
   component, the snapshot keeps only what differs from it inside, so a colour there is the design's. */
// (a glyph's own words, as to-figma's glyph() moves its colour up only when it says nothing else: layers.mjs glyphOnly)
/* A placed instance a variant swaps for a component the library does not hold (a status icon set of its own at the error
   state): to-markup marks that component where the variant holds, and the reading reads the mark as a graphic naming its
   asset. Read back as the swap it is: that variant's component (the design's spelling, its key), the graphic's own fields
   gone. Its colour stays as read, compared with the design's, never dropped. In place. */
export function swappedMark(fromCode, design) {
  for (const v of fromCode.variants || []) {
    const s = v.set || {};
    for (const k of Object.keys(s)) {
      if (!k.endsWith('.asset') || typeof s[k] !== 'string') continue;
      const id = k.slice(0, -'.asset'.length), base = (fromCode.anatomy || {})[id];
      if (s[`${id}.kind`] !== 'graphic' || !base || base.kind !== 'instance') continue;
      // (the same icon the base reads there, drawn whole where a variant detaches the component that draws it open, a
      // read-only field's chevron: the instance still, its colour as read)
      if (base.component && base.component === s[k]) {
        delete s[k]; delete s[`${id}.kind`];
        for (const f of ['component', 'key', 'with']) if (s[`${id}.${f}`] === null) delete s[`${id}.${f}`];
        continue;
      }
      const dv = (design.variants || []).find((w) => { const n = (swapIn(w, id) || {}).component; return typeof n === 'string' && (n === s[k] || n.split('/').pop() === s[k]); });
      if (!dv) continue;
      delete s[k]; delete s[`${id}.kind`];
      s[`${id}.component`] = dv.set[`${id}.component`];
      s[`${id}.key`] = dv.set[`${id}.key`] ?? null;
    }
  }
  return fromCode;
}
export function designSetsColour(design, id, mainOf = () => null) {
  const all = Object.assign({}, ...[...(design.variants || [])].reverse().map((v) => v.add || {}), design.anatomy || {});
  const foreign = (el) => (all[el] || {}).kind === 'instance' && !mainOf(all[el].component, all[el].key);
  const loneGlyph = (at, k) => { const inside = Object.keys(all).filter((x) => x.startsWith(`${at}/`)); return inside.length === 1 && inside[0] === k && glyphOnly(all[k]); };
  // (k is id or under it; it counts unless an instance from id down to its parent is a foreign one)
  const counts = (k) => {
    if (k !== id && !k.startsWith(`${id}/`)) return false;
    const segs = k.split('/'), from = id.split('/').length;
    for (let i = from; i < segs.length; i++) {
      const at = segs.slice(0, i).join('/');
      // (but a foreign icon's lone glyph straight under it: roundTrip compares its colour as the instance's, to-figma glyph)
      if (foreign(at) && !(i === segs.length - 1 && loneGlyph(at, k))) return false;
    }
    return true;
  };
  return Object.entries(design.anatomy || {}).some(([k, x]) => counts(k) && x.background != null)
    || (design.variants || []).some((v) => Object.keys(v.set || {}).some((k) => /\.background$/.test(k) && counts(k.split('.')[0])) || Object.entries(v.add || {}).some(([k, x]) => counts(k) && x.background != null));
}

/* Whether the design at one combination (`here`, its anatomy expanded there) leaves placed icon `id` its own colour: an
   instance of a component the library holds no contract for, listed there, for which designSetsColour finds no colour at
   that combination alone. A reading that finds the code sets no colour on it there either reads none there (from-code's
   walk), as it reads none for one the design never colours. Tested by test-from-code.mjs. */
export function unstatedHere(here, id, mainOf = () => null) {
  const e = here && here[id];
  // (one whose own colour the library knows, an icon its contracts record the glyph colour of, is no colour left unstated:
  // the colour read there is held to it, ownGlyphOf)
  return !!e && e.kind === 'instance' && !mainOf(e.component, e.key) && !glyphKnown(e, mainOf) && !designSetsColour({ anatomy: here, variants: [] }, id, mainOf);
}
/* The colour around a placed icon code sets none on, which the design leaves the icon's own: dropped from the reading, in
   the base and each variant, except where the icon there (each variant's own component, key and props, as dropOwnGlyph
   reads them) is one whose glyph colour the library knows (glyphKnown): there it is kept and held to that colour. Decided
   at each, never the base's answer taken for a variant's. Tested by test-from-code.mjs. */
export function dropAround(id, e, variants, mainOf) {
  if (!glyphKnown({ ...e, with: placedWith(id, e) }, mainOf)) delete e.background;
  for (const v of variants || []) {
    const s = v.set;
    if (!s || !(`${id}.background` in s)) continue;
    const at = (f) => (`${id}.${f}` in s ? s[`${id}.${f}`] : e[f]);
    if (!glyphKnown({ kind: 'instance', component: at('component'), key: at('key'), with: placedWith(id, e, s) }, mainOf)) delete s[`${id}.background`];
  }
}
/* Whether a placed instance is one the library holds no contract for whose glyph colour its placing contracts record (an
   icon of its own icon page, derive's glyphs, read through mains.glyphOf): a colour read on it is held to that one, never
   taken for the colour around it. Tested by test-from-code.mjs. */
export const glyphKnown = (e, mainOf) => !!e && e.kind === 'instance' && !!e.component && typeof mainOf === 'function' && typeof mainOf.glyphOf === 'function'
  && !mainOf(e.component, e.key) && !!mainOf.glyphOf(e.component, e.key, e.with);
/* Whether the walk keeps the colour around a placed icon at one combination as its colour: where the code sets one on it
   (`own`), where there is no design to hold it to (`here` null), or where the design states one there; never where the
   code's rule keyed to the mark alone sets it (`byMark`, markOwnOnly): the swapped drawing's own colour, no override. */
export const iconHere = (own, here, id, mainOf = () => null, byMark = null) => !markOwnOnly(own, byMark) && (!!own || !here || !unstatedHere(here, id, mainOf));

/* Whether a read element may keep room about its glyph (to-code markRoom: its minimum over its content box, no minimum
   of its own): a mark, or another library's instance drawn open (data-component), which a swap's fallback styles as the
   mark it stands for (layers.mjs openForeign's `fallback`). Tested by test-from-code.mjs. */
export const keepsRoom = (e, mark) => mark.has(e.id) || typeof e.foreign === 'string';

/* Another library's instance the markup drew open (layers.mjs openForeign; to-markup's data-component, data-key and
   data-with, the walk's `foreign`, `foreignKey` and `foreignWith`), read back as the instance it is: its kind, its
   component, its key and the props it is given,
   on each element a render read and in each variant's set of them. In place; the ids given back. Tested by
   test-from-code.mjs. */
export function foreignAsInstance(fromCode) {
  const ids = new Set();
  const one = (id, e) => {
    if (!e || typeof e.foreign !== 'string') return;
    ids.add(id); e.kind = 'instance'; e.component = e.foreign; delete e.foreign;
    if (typeof e.foreignKey === 'string') e.key = e.foreignKey;
    if (e.foreignWith && Object.keys(e.foreignWith).length) e.with = e.foreignWith;
    delete e.foreignKey; delete e.foreignWith;
  };
  // (a variant that reads the held one again, no data-component there, says none of the frame's data-component, data-key or data-with: its
  // component, key and props are the held one's as read there (expand of the reading as read, before any is turned, where the frame's
  // are its foreignKey and foreignWith, never its key and with), never null, so an earlier variant's props hold there)
  const heldAgain = new Map();
  for (const [i, v] of (fromCode.variants || []).entries()) {
    for (const k of Object.keys(v.set || {})) {
      const m = /^(.+)\.(foreign|foreignKey|foreignWith)$/.exec(k);
      if (!m || typeof v.set[`${m[1]}.foreign`] === 'string' || heldAgain.has(`${i} ${m[1]}`)) continue;
      const e = expand(fromCode, v.when || {})[m[1]];
      if (e && typeof e.foreign !== 'string') heldAgain.set(`${i} ${m[1]}`, { component: e.component, key: e.key ?? null, with: e.with && Object.keys(e.with).length ? e.with : null });
    }
  }
  for (const a of [fromCode.anatomy || {}, ...(fromCode.variants || []).map((v) => v.add || {})]) for (const [id, e] of Object.entries(a)) one(id, e);
  for (const [i, v] of (fromCode.variants || []).entries()) {
    if (!v.set) continue;
    for (const k of Object.keys(v.set)) {
      const m = /^(.+)\.(foreign|foreignKey|foreignWith)$/.exec(k);
      if (!m) continue;
      const x = v.set[k]; delete v.set[k];
      // (a component that is no name (false, null: a variant that reads the held one again) says nothing of its own:
      // dropped, the held one's component said below; a key's null is no key there, said)
      if ((m[2] === 'foreign' && typeof x !== 'string') || (m[2] === 'foreignKey' && typeof x !== 'string' && x !== null)) continue;
      ids.add(m[1]);
      // (one a variant opened over a held one, layers.mjs openForeign: that variant's frame is the instance again)
      if (m[2] === 'foreign' && v.set[`${m[1]}.kind`] === 'container') delete v.set[`${m[1]}.kind`];
      const again = heldAgain.get(`${i} ${m[1]}`);
      if (again && m[2] !== 'foreign') { const f = m[2] === 'foreignKey' ? 'key' : 'with'; if (!(`${m[1]}.${f}` in v.set)) v.set[`${m[1]}.${f}`] = again[f]; continue; }
      if (m[2] === 'foreign') v.set[`${m[1]}.component`] = x;
      else if (m[2] === 'foreignKey') v.set[`${m[1]}.key`] = x;
      else v.set[`${m[1]}.with`] = x && typeof x === 'object' && Object.keys(x).length ? x : null;
    }
  }
  // (and there its component is the held one's, said only where the opener's name would stand)
  for (const [k, { component }] of heldAgain) {
    const at = k.indexOf(' '), v = fromCode.variants[+k.slice(0, at)], id = k.slice(at + 1);
    if (typeof component === 'string' && (expand(fromCode, v.when || {})[id] || {}).component !== component) v.set[`${id}.component`] = component;
  }
  // (and there its kind is the base's: the opener's container gone, a narrower variant's `instance` says nothing the
  // layers under it leave, and a sheet would unset the held one's own styling there for it; kept where another layer
  // there still makes it something else, a frame the code draws without the instance)
  for (const [i, v] of (fromCode.variants || []).entries()) for (const id of Object.keys(v.set || {}).filter((k) => k.endsWith('.kind')).map((k) => k.slice(0, -5))) {
    if (!heldAgain.has(`${i} ${id}`) || v.set[`${id}.kind`] !== 'instance') continue;
    // (a base that is no instance, or any layer that can hold with it, in whatever order, its own included, setting or
    // adding it as another kind or as none, an add that says no kind leaving it none: kept)
    const meets = (w) => Object.entries(w || {}).every(([k, x]) => !(k in (v.when || {})) || v.when[k] === x);
    const other = (k) => k !== undefined && k !== 'instance';
    if (((fromCode.anatomy || {})[id] || {}).kind === 'instance' && !fromCode.variants.some((u, j) => meets(u.when) && ((j !== i && other((u.set || {})[`${id}.kind`])) || (id in (u.add || {}) && u.add[id].kind !== 'instance')))) delete v.set[`${id}.kind`];
  }
  return ids;
}

/* The key a variant's swap of a read glyph says: the design's (designKeyOf), else null where the base instance has one
   (expand keeps a field no variant sets, so the swapped glyph would carry the base icon's key), else none (undefined). */
export const swapKeyOf = (design, baseKey, name) => designKeyOf(design, null, name) || (baseKey ? null : undefined);

/* A child's margins with the excess a size below its own padding gives back taken off its far ones (insetPadding), where
   css.mjs writes it: the inline end, the block end. `size` and `pad` go with it, so taking it off twice takes nothing. */
const givenBack = (m) => {
  if (!m) return m;
  const { size, pad, ...rest } = m, over = (ax) => (size && pad && typeof size[ax] === 'number' && typeof pad[ax] === 'number' && pad[ax] - size[ax] > 1e-6 ? pad[ax] - size[ax] : 0);
  const back = (v, o) => (o ? +(v + o).toFixed(6) : v);
  return { ...rest, end: back(m.end, over('width')), bottom: back(m.bottom, over('height')) };
};
/* A gap below 0 written from the other side (`margins` the children's in the flow, in order, as insetPadding takes them;
   `side` the one the flow goes to): every child but the last with one margin below 0 there. `gap` that length, `own` whether
   it is the first child's margin as it stands (nothing given back), and `margins` with it taken off, the last's own left:
   that is the box's padding. Null where the children do not all say one. Tested by test-from-code-capabilities.mjs. */
export function endPull(margins, side) {
  const all = margins.map(givenBack), pulls = all.slice(0, -1);
  if (!pulls.length || !pulls.every((m) => m && m[side] < 0 && m[side] === pulls[0][side])) return null;
  return { gap: pulls[0][side], own: pulls[0][side] === margins[0][side], margins: all.map((m, i) => (i < all.length - 1 ? { ...m, [side]: 0 } : m)) };
}
/* A flex box's padding below 0, as css.mjs says it (`inset`: CSS has none), from `padding` as read (null where all 0), its
   `direction` and its children in the flow's margins as rendered (`margins`, in order, each { top, end, bottom, start } in
   px, start and end by the box's direction) and `first`, the side its first child stands at (a reversed flow's is its
   end, css-flexbox-1 §5.1; unstated, the start along the flow): a side read at 0 takes the margin below 0 that the first child renders at
   the start along the flow, the last at the end, or that every child renders alike across it; only in the shape
   to-code writes it (insetOf), so a child's own margin is never taken for it: along, the end on the last alone (every
   other child's 0) and the start on the first, the others' alike (0, or a gap's pull back). `from` names, per side
   taken, the child it was read on (its token is there: INSET_PROPS). A child sized below its own padding gives the
   excess back on its far margin (css.mjs, figma-fact:fixed-size-clamped-to-padding; each margin's `size`, its authored
   width and height in px or null, and `pad`, its own padding on each axis in px, null where it is not written in
   numbers alone, where css.mjs gives nothing back): that excess is its own, taken off the margin, and what is left the
   box's. Null where no side is taken. Tested by test-from-code.mjs. */
export const INSET_PROPS = { top: ['margin-block-start', 'margin-top'], bottom: ['margin-block-end', 'margin-bottom'], start: ['margin-inline-start', 'margin-left', 'margin-right'], end: ['margin-inline-end', 'margin-right', 'margin-left'] };
export function insetPadding(padding, direction, margins, first = direction === 'column' ? 'top' : 'start') {
  if (!margins.length) return null;
  margins = margins.map(givenBack);
  const last = margins.length - 1, along = { [{ top: 'bottom', bottom: 'top', start: 'end', end: 'start' }[first]]: last, [first]: 0 };
  let out = null; const from = {};
  for (const k of ['top', 'end', 'bottom', 'start']) {
    if (((padding || {})[k] || 0) !== 0) continue;
    const i = along[k], v = i != null ? margins[i] && margins[i][k] : margins.every((m) => m && m[k] === margins[0][k]) ? margins[0][k] : null;
    if (!(v < 0)) continue;
    // (the rest along: none at the end, alike at the start)
    const rest = margins.filter((m, j) => j !== i);
    if (i != null && !rest.every((m) => m && (i === 0 ? m[k] === rest[0][k] : m[k] === 0))) continue;
    out = { top: 0, end: 0, bottom: 0, start: 0, ...(out || padding || {}), [k]: v };
    from[k] = i ?? 0;
  }
  return out && { padding: out, from };
}
/* A box's padding as the contract's sides, from its computed style: start and end by its direction (right to left, the
   start is the right edge), as the design's start is the reading edge; `px` reads a length. Self-contained: run in the
   page (from-code's walk). With paddingCss, the property each side's token is read from. Tested by test-from-code-props.mjs, test-from-code-rules.mjs and test-from-code-text.mjs. */
export function paddingOf(s, px) {
  const rtl = s.direction === 'rtl';
  return { top: px(s.paddingTop), end: px(rtl ? s.paddingLeft : s.paddingRight), bottom: px(s.paddingBottom), start: px(rtl ? s.paddingRight : s.paddingLeft) };
}
