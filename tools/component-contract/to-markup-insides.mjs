/* What a placed component draws inside its host: marks, swaps, slots, and the conditions a part is drawn under.
   Reached through to-markup.mjs only. */
import { declarations, borderBox, isColumn, isReversed } from './css.mjs';
import { HOUSE, isDrawing, partSeg, vectorSvgOf, namesFor, wordsOf as sheetWords, tokenNames, markupOrder, combinations, condition, entryOf, stepOf, lackedInside } from './to-code.mjs';
import { meets, propNamed, isProp, figmaNames, foreignOpened, partName, camel, placedOf, expand, variantDefaults, everyLayer, stacked } from './layers.mjs';
import { TRUE, FALSE, EVERYWHERE, is, not, all, any, simplified } from './to-markup-when.mjs';
import { JS, keyIndex, placedAs, innerMatch, atProps, propsOf, givenOf, MODES, swapKeysOf, isSelf, at, ownIconOf, drawingNamed, pointerWords, unreadMark, ICONS } from './to-markup-props.mjs';

/* What this component sets inside a placed instance that no prop of it carries, as the instance's render function takes
   it (its third argument, `parts`): by the placed component's own part names (data-part), each part's words (content),
   the props a nested instance is given (props) and what it sets inside that one (parts), another component swapped in
   where no prop swaps it (render: its contract), another icon (attrs: data-icon), and a part the instance hides (hidden:
   only where the design keeps the instance whole, so a part it does not list is not drawn). `a` is one combination's
   anatomy (expand), `hid` the instance there, `whole` the instances it keeps whole (derive's wholeIn); `seen` collects
   each layer so carried. Tested by test-to-markup.mjs. */
export function insideOf(a, hid, mainOf, { whole = new Set(), seen = new Set(), added = null, redrawn = null, library = {}, lang = JS, settings = HOUSE, sheet = true, opened = new Set(), modesTaken = new Set(), gaps = null, unsaid = null, refuse = null } = {}) {
  const e = a[hid], m = e && e.kind === 'instance' && mainOf(e.component, e.key);
  // (a swap's value with no key, or one the part's component cannot take (lackOf, `l`, said at that part `at`), givenOf's
  // refusal: in the file's gap list and counted where they are kept, else thrown; a `note` is in the list alone)
  const unkeyed = refuse || (gaps && unsaid ? (why, l = null, at = hid) => { const said = l ? `${partName(at)}: ${why}` : why, u = l ? { at: `${at}.with.${l.at}`, kind: l.kind, why: said } : { at: hid, kind: 'unkeyed', why }; if (!gaps.includes(said)) gaps.push(said); else if (!l) return; if (l && l.note) return; if (!unsaid.some((y) => y.at === u.at && y.why === u.why)) unsaid.push(u); } : null);
  const refuseAt = (at) => unkeyed && ((why, l) => unkeyed(why, l, at));
  // (a fact the contract does not record of a layer added here, which no sheet writes: in the file's gap list, by its layer)
  const lack = gaps && unsaid ? (at, g) => { const why = `${partName(at)}: ${g.at} is not recorded by the contract (${g.why}), so its style leaves it out`; if (!gaps.includes(why)) { gaps.push(why); unsaid.push({ at: `${at}.${g.at}`, kind: g.kind, why: g.why }); } } : null;
  // (a mark drawn here of a component the library does not hold, which no other file says: as unsaidOf says this
  // component's own, once a layer; the project's own icon, by the names its icon page holds, as unsaidOf's own-icon)
  const unread = gaps && unsaid ? (at, x) => {
    if (unsaid.some((u) => u.at === at && u.component === x.component && (u.key ?? null) === (x.key ?? null))) return;
    const g = library[ICONS] && library[ICONS].names.has(x.component)
      ? { at, kind: 'own-icon', component: x.component, key: x.key, why: `${partName(at)}: ${x.component}, the project's own icon, set inside ${m.component}: drawn as a mark of its name; frontend-build's to draw it as the project draws its icons` } : unreadMark(library, at, x);
    unsaid.push(g); if (!gaps.includes(g.why)) gaps.push(g.why);
  } : null;
  if (!m) return {};
  const { M, back, into } = placedAs(a, hid, m, mainOf);
  const inner = Object.fromEntries(Object.keys(a).filter((k) => k.startsWith(`${hid}/`)).map((k) => [k.slice(hid.length + 1), a[k]]));
  // (what it leaves unsure is said for the whole contract: unstatedIn's `assisted`)
  const { match } = innerMatch(a, hid, M);
  // (a swap whose target placedAs resolved by the key the instance states (withKeys) to a drawing of another name than
  // the value the prop passes: the placed component draws its mark by that value's name, which names no drawing, so the
  // keyed one is drawn in its place, as one placedAs leaves unresolved is. 2026-12-20: "Search" passed for a library's
  // "Search (remote …)", the icon drawn as nothing; and "Horizontal/Middle-inset" for "Dividers/Horizontal/Middle-inset",
  // a Figma name without its folder, which the mark's data-icon names no drawing by either)
  const low = (x) => String(x).toLowerCase();
  const keyedAway = (sid, Lm) => {
    if (!(into || {})[sid] || !Lm) return false;
    // (the prop the layer names at the instance's props, swappedBy, as placedAs reads it; else the one that swaps it)
    const sw = (y) => !!y && y.type === 'instance' && (y.swaps || []).includes(sid), by = (atProps(m, e.with)[sid] || {}).swappedBy;
    const q = (by && sw((m.props || {})[by]) ? m.props[by] : null) || Object.values(m.props || {}).find(sw), w = q && Object.entries(e.with || {}).find(([k]) => isProp(k, q.figma, figmaNames(m.props), true));
    if (!!w && low(Lm.component) !== low(w[1])) return true;
    // (and one that is a component, not a drawing alone, in place of the placed one's own: its markup draws no component
    // from the value (givenOf passes it only as the holder's own instance, placedItem, which an instance placed inside
    // another never is), so it is drawn in that part's place, as one placedAs left unresolved was. 2026-12-20: a tag's
    // popover item's slot, swapped to a definition item by key, drawn as the empty slot)
    // (never for the holder's own instance, no instance above it, where the swap takes content (swapOf's `swapped`):
    // placedItem passes that component as the content already, so drawn here too it would be drawn twice, or replace it)
    const top = !(function up(p) { return !!p && !!a[p] && (a[p].kind === 'instance' || up(a[p].parent)); })(e.parent);
    const pk = Object.keys(m.props || {}).find((k) => m.props[k] === q), x = top && propsOf(m, library, lang, settings).find((y) => y.key === pk);
    if (x && x.type === 'node' && x.swapped) return false;
    const own = atProps(m, e.with)[sid], ownM = own && own.kind === 'instance' && mainOf(own.component, own.key);
    return !isDrawing(Lm) && ownM !== Lm;
  };
  // (a part of the component's own, not one inside a nested instance, which that instance's entry carries, nor its slot's
  // sample, which it draws itself as the slot's fallback, or which what this one puts there replaces)
  const own = (mk) => { for (let up = (M[mk] || {}).parent; up && up !== 'root'; up = (M[up] || {}).parent) if (['instance', 'slot'].includes((M[up] || {}).kind)) return false; const id = back[mk] || mk; return mk !== 'root' && !!(m.anatomy[id] || (m.variants || []).some((v) => (v.add || {})[id])); };
  // (a numbered copy by its own name, as its holder looks it up: each copy set apart)
  const segOf = (mk) => partSeg(m, back[mk] || mk);
  const same = (x, y) => JSON.stringify(x ?? null) === JSON.stringify(y ?? null);
  const out = {}, put = (mk, entry) => { if (Object.keys(entry).length) out[segOf(mk)] = { ...out[segOf(mk)], ...entry }; };
  for (const [rel, mk] of Object.entries(match)) {
    if (!own(mk)) continue;
    const L = inner[rel], X = M[mk], at = `${hid}/${rel}`, entry = {};
    const Lm = L.kind === 'instance' && mainOf(L.component, L.key), Xm = X.kind === 'instance' && mainOf(X.component, X.key);
    if (Lm) {
      const nested = insideOf(a, at, mainOf, { whole, seen, added, redrawn, library, lang, settings, sheet: false, opened, modesTaken, gaps, unsaid, refuse });
      // (another of the library's drawn in its place: given its props, and the modes the design sets on it, as placed gives a part's)
      const away = Lm === Xm && keyedAway(back[mk] || mk, Lm);
      if (Lm !== Xm || away) Object.assign(entry, { render: Lm, props: givenOf(Lm, L.with, library, lang, settings, { keys: L.withKeys, refuse: refuseAt(at) }), ...(L.modes && Object.keys(L.modes).length && { host: MODES.attributesOf(L.modes) }) });
      else {
        const w = Object.fromEntries(Object.entries(L.with || {}).filter(([k, v]) => !same(v, (X.with || {})[k])));
        const props = givenOf(Lm, w, library, lang, settings, { keys: L.withKeys, refuse: refuseAt(at) });
        if (Object.keys(props).length) entry.props = props;
      }
      // (a drawing the placed component's prop swaps by name (swapOf) is drawn as a mark, which has no part to set anything
      // on: what the design sets inside it that the mark says (markSays) is said on the mark; what the mark cannot say, the
      // drawing itself is drawn in the mark's place to carry, on the parts it draws)
      const isMark = Object.keys(nested).length && Lm === Xm && !away && isDrawing(Lm) && Object.values(m.props || {}).some((q) => q.type === 'instance' && (q.swaps || []).includes(back[mk] || mk));
      const onMark = isMark && markSays(Lm, boxOf(L, X, M, e), nested, Object.keys(a).filter((k) => k.startsWith(`${at}/`)).map((k) => a[k]));
      if (onMark) { if (Object.keys(onMark).length) entry.attrs = { ...entry.attrs, ...onMark }; }
      else if (Object.keys(nested).length) Object.assign(entry, { parts: nested, ...(isMark && { render: Lm }) });
    }
    // (another library's component swapped in where no prop swaps it, whose layers the design records: drawn open in that
    // part's place, as this component draws one of its own; which ones, layers.mjs openForeign says: `opened`)
    else if (L.kind === 'instance' && opened.has(at)) {
      entry.render = { node: addedOf(a, at, mainOf, { library, lang, settings, refuse: unkeyed, lack, unread }) };
      // (its layers read by their own hooks under the part's, as a layer added inside the instance is: toParity's `added`)
      for (const k of Object.keys(a)) if (k.startsWith(`${at}/`)) { seen.add(k); if (added) added.add(k); }
    }
    // (another library's one the placed component draws open, given other props here and its layers recorded: drawn open
    // in that part's place as the design draws it, its props said for the reading, as one it swaps in is; a glyph alone,
    // its data-icon, is no override of a part drawn open, which is read by its data-with: a split button's chevron in
    // an icon button's own icon)
    else if (L.kind === 'instance' && X.kind === 'instance' && !Lm && !Xm && L.component && L.component === X.component && !same(L.with, X.with) && foreignOpened(m, library).has(back[mk] || mk) && Object.keys(a).some((k) => k.startsWith(`${at}/`))) {
      entry.render = { node: addedOf(a, at, mainOf, { library, lang, settings, refuse: unkeyed, lack, unread }) };
      // (its layers read under it by the hooks it is drawn with, over the placed component's own parts there: `redrawn`)
      for (const k of Object.keys(a)) if (k.startsWith(`${at}/`)) { seen.add(k); if (added) added.add(k); if (redrawn) redrawn.add(k); }
    } else if (L.kind === 'instance' && X.kind === 'instance' && !Xm && L.component && L.component !== X.component) { entry.attrs = { 'data-icon': L.component, ...(withSaid(X)['data-with'] && { 'data-with': null }), ...withSaid(L), ...swappedLook(L, inner, rel, e, at, lack) }; if (unread) unread(at, L); }
    // (one the library does not hold, in place of one it does: marked where it goes, as this component marks its own)
    else if (L.kind === 'instance' && Xm && L.component) { entry.render = { icon: L.component, attrs: { ...withSaid(L), ...swappedLook(L, inner, rel, e, at, lack) } }; if (unread) unread(at, L); }
    else if (L.kind === 'text' && X.kind === 'text' && typeof L.content === 'string' && !/^\{.*\}$/.test(L.content) && L.content !== X.content) entry.content = L.content;
    // (a mark the library does not hold, the placed one's own, given another glyph by the prop it names its glyph by: a
    // picker's chevron drawn as a clear icon where a value is held, as that mark's markup takes the glyph, swapKeysOf)
    else if (L.kind === 'instance' && X.kind === 'instance' && !Lm && !Xm && L.component && L.component === X.component) {
      // (the one prop that differs; two that do, neither taken: no-guess row 81)
      const names = [...swapKeysOf(m, back[mk] || mk)], ks = names.filter((q) => typeof (L.with || {})[q] === 'string' && L.with[q] !== (X.with || {})[q]);
      if (ks.length === 1) entry.attrs = { 'data-icon': L.with[ks[0]] };
      else if (ks.length > 1 && gaps && unsaid) { const why = `${partName(`${hid}/${back[mk] || mk}`)}: given ${ks.join(' and ')}, each naming another glyph, and nothing says which it draws: none drawn, frontend-build's to say`; if (!gaps.includes(why)) { gaps.push(why); unsaid.push({ at: `${hid}/${back[mk] || mk}`, kind: 'ambiguous', why }); } }
      // (and its other props, whole, where they are not the placed one's: said on the mark as build says a part's own,
      // the prop naming its glyph left to its data-icon; one drawn open there says every prop, foreignAttrs)
      const open = foreignOpened(m, library).has(back[mk] || mk), glyph = open ? null : ks.length === 1 ? ks[0] : names.find((q) => typeof (X.with || {})[q] === 'string');
      const rest = (w) => Object.fromEntries(Object.entries(w || {}).filter(([k]) => k !== glyph)), mine = rest(L.with), theirs = rest(X.with);
      if ([...new Set([...Object.keys(mine), ...Object.keys(theirs)])].some((k) => !same(mine[k], theirs[k]))) {
        entry.attrs = { ...entry.attrs, 'data-with': null, ...withSaid({ with: mine }) };
        // (drawn open, its layers are the placed component's own, at that one's props: what it draws at these no layer says)
        if (open && gaps && unsaid) { const why = `${partName(at)}: given other props here than in ${m.component}, and the contract records no layer of what it draws at them: drawn as ${m.component} draws it, frontend-build's to draw`; if (!unsaid.some((u) => u.at === at && u.why === why)) unsaid.push({ at, kind: 'not-recorded', why }); if (!gaps.includes(why)) gaps.push(why); }
      }
    }
    // its look, where no sheet reaches it (inside a component placed in the placed one, `sheet` false: to-code writes an
    // override one placed component deep): what the design draws there that the placed component's part does not
    if (!sheet && L.kind !== 'instance' && L.kind === X.kind) {
      // (its parent; the instance itself lays its insides out as its component's root does where it states no layout of
      // its own, derive's OWN leaving out one equal to it, as to-code places them: never a row taken from the absence)
      const up = (k) => inner[k.includes('/') ? k.slice(0, k.lastIndexOf('/')) : ''] || { ...e, layout: e.layout || (M.root || {}).layout };
      // (a vector the placed component's markup draws as an SVG of its paths: its fill and stroke the path's, vectorSvgOf)
      const vector = vectorSvgOf(m, back[mk] || mk, settings);
      const css = (y, par, words = y.kind === 'text' ? y.content : null) => declarations(y, { vector, holds: y.kind === 'container', ...laidOutBy(par), words }, namesFor(settings));
      // (the placed part as its own sheet writes it: words bound to its property are that property's default there, never
      // the words this instance passes, so white space the passed words keep and the default does not is this one's to say:
      // to-code wordsOf, css.mjs kept)
      const raw = X.kind === 'text' && [m.anatomy || {}, ...(m.variants || []).map((v) => v.add || {})].map((A) => A[back[mk] || mk]).find(Boolean);
      const bound = raw && raw.kind === 'text' && typeof raw.content === 'string' && /^\{.+\}$/.test(raw.content);
      const own = css(L, up(rel)), placed = bound ? css({ ...X, content: raw.content }, M[X.parent] || M.root || {}, sheetWords(m, raw)) : css(X, M[X.parent] || M.root || {}), mine = new Map(own.decls), theirs = new Map(placed.decls);
      // (what the contract does not record of its look is in no sheet: said in the file's gap list, save what the placed
      // part's own sheet lacks too, said there)
      const said = new Set(((placed.unstated || {}).gaps || []).map((g) => `${g.at} ${g.why}`));
      if (lack && own.unstated) for (const g of own.unstated.gaps) if (!said.has(`${g.at} ${g.why}`) && !/^(absolute|constraints|cell)\b/.test(g.at)) lack(at, g);
      const placing = /^(position|inset|top|right|bottom|left|order|z-index|translate)/;
      // (and what the placed part's sheet says that the design does not, a paint or a size, unset, as to-code writes it on an
      // override it reaches: the layer counts as carried, so nothing of it may be left unsaid; never its corners)
      const gone = [...theirs.keys()].filter((k) => !mine.has(k) && /^(background|border|box-shadow|outline|(min-|max-)?(inline|block)-size$|flex$|align-self$)/.test(k) && !/radius/.test(k)).map((k) => `${k}: unset`);
      const style = [...[...mine].filter(([k, v]) => theirs.get(k) !== v && !placing.test(k)).map(([k, v]) => `${k}: ${v}`), ...gone].join('; ');
      if (style) entry.attrs = { ...entry.attrs, style };
    }
    // its variable modes, where the design sets others than the placed component's part has there (a checkbox's row
    // the group puts in another mode): each as the attribute the token build writes it as, over the part's own; one
    // drawn in its place takes them from `host` or its mark's look, above (derive leaves out modes the part's own)
    if (!entry.render && L.modes && Object.keys(L.modes).length && !MODES.sameModes(L.modes, X.modes)) entry.attrs = { ...entry.attrs, ...MODES.attributesOf(L.modes) };
    // (one the design takes them away from, where the placed component's part has its own: no attribute takes a mode
    // off, so the part keeps the component's; said, for the design or frontend-build to settle)
    else if (gaps && modesTaken.has(at) && X.modes && Object.keys(X.modes).length) { const g = `${partName(at)}: the design takes away the variable modes ${m.component}'s part has there, which no attribute can: frontend-build's to undo, or the design's to keep`; if (!gaps.includes(g)) gaps.push(g); }
    if (Object.keys(entry).length) seen.add(at);
    put(mk, entry);
  }
  // the name of a layer the holder swaps in by one of the placed component's instance props (a button's Add, its Swap
  // icon given Chevron--left, which the holder's design calls Chevron--left): the holder's design's, on the part the prop
  // swaps, so a reading names it from the code. Found by stated keys only: the prop's own swap target, and the one layer
  // under that target's parent whose component is the value the holder gives the prop; none or several, nothing said
  for (const q of Object.values(m.props || {})) {
    const v = q.type === 'instance' && Object.entries(e.with || {}).find(([k]) => isProp(k, q.figma, figmaNames(m.props), true));
    if (!v || typeof v[1] !== 'string') continue;
    for (const t of q.swaps || []) {
      const mk = Object.keys(M).find((k) => (back[k] || k) === t), X = mk && M[mk];
      // (the part as the placed component draws it unswapped: M is expanded at the holder's props, the swap applied)
      // (as its base has it, else as every variant that adds it does, alike: two variants adding it otherwise say no one part)
      const adds = (m.variants || []).map((x) => (x.add || {})[t]).filter(Boolean), was = (m.anatomy || {})[t] || (adds.every((x) => x.component === adds[0].component && (x.name ?? null) === (adds[0].name ?? null)) ? adds[0] : null);
      if (!X || !was || X.kind !== 'instance' || was.component === v[1] || !own(mk)) continue;
      const up = Object.keys(match).find((r) => match[r] === (X.parent || 'root')) ?? (!X.parent || X.parent === 'root' ? '' : null);
      if (up == null) continue;
      const here = Object.keys(inner).filter((r) => (inner[r].parent || '') === (up ? `${hid}/${up}` : hid) && inner[r].kind === 'instance' && inner[r].component === v[1]);
      // (and one placedMatch pairs with no other part)
      if (here.length !== 1 || (here[0] in match && match[here[0]] !== mk)) continue;
      const name = inner[here[0]].name ?? partName(`${hid}/${here[0]}`);
      if (name === (was.name ?? partName(t))) continue;
      seen.add(`${hid}/${here[0]}`);
      put(mk, { attrs: { ...((out[segOf(mk)] || {}).attrs || {}), 'data-figma-name': name } });
    }
  }
  // a layer the placed component has no part for, under one of its own parts (a state layer over a handle, a headline
  // an app bar shows): drawn into that part at its place, with the look the design gives it (no sheet names it)
  for (const rel of lackedInside(inner, match, M)) {
    // (one directly under the instance goes into its root, the entry named '')
    const up = rel.includes('/') ? rel.slice(0, rel.lastIndexOf('/')) : 'root', mk = up === 'root' ? 'root' : match[up];
    if (mk !== 'root' && !own(mk)) continue;
    const node = addedOf(a, `${hid}/${rel}`, mainOf, { library, lang, settings, refuse: unkeyed, lack, unread });
    if (!node) continue;
    for (const k of Object.keys(a)) if (k === `${hid}/${rel}` || k.startsWith(`${hid}/${rel}/`)) { seen.add(k); if (added) added.add(k); }
    const key = mk === 'root' ? '' : segOf(mk), was = out[key] || {};
    out[key] = { ...was, add: [...(was.add || []), { at: inner[rel].order ?? 0, node }] };
  }
  if (whole.has(hid)) {
    // (not a part a prop of it shows that the instance says is shown: hidden, a reading takes that prop to be off,
    // where the design says it is on; the design's own contradiction, left drawn)
    // (all of them hidden, `hidesAll`: each keeps its room, as a hugging instance then takes the size its component draws it
    // at (figma-fact:emptied-instance-takes-main-size), where taking every part away would leave it none)
    const drawn = new Set(Object.values(match)), shown = new Set(Object.values(m.props || {}).filter((q) => q.type === 'boolean' && q.shows).flatMap((q) => q.shows));
    for (const mk of Object.keys(M)) if (own(mk) && !shown.has(back[mk] || mk) && !drawn.has(mk) && (!M[mk].parent || M[mk].parent === 'root' || drawn.has(M[mk].parent))) put(mk, { hidden: e.hidesAll ? 'room' : true });
  }
  return out;
}

/* The box a placed part `L` (its placed component's own part `X`, in that one's anatomy `M`, placed as the instance `e`)
   is drawn at, each way: its own size, the placed component's where it states none, or where it fills its parent, the
   parent's between its padding (the root's, the instance's size); null a way none says. */
function boxOf(L, X, M, e) {
  const up = (X && X.parent) || 'root', P = M[up] || {}, pad = (P.layout && P.layout.padding) || {}, out = {};
  for (const [f, a, b] of [['width', 'start', 'end'], ['height', 'top', 'bottom']]) {
    const was = L[f] === undefined ? (X || {})[f] : L[f], room = up === 'root' && typeof (e || {})[f] === 'number' ? e[f] : P[f];
    // (a padding stated as a token, not a number, leaves the box unknown)
    const inset = [pad[a], pad[b]].every((x) => x === undefined || typeof x === 'number') ? (pad[a] || 0) + (pad[b] || 0) : NaN;
    const at = typeof was === 'number' ? was : was === 'fill' && typeof room === 'number' ? room - inset : null;
    out[f] = Number.isFinite(at) ? at : null;
  }
  return out;
}

/* What the design sets inside a drawing drawn as a mark (`Lm`, drawn at `box`, boxOf), as insideOf's `nested` says it by the
   drawing's part names, said on the mark instead, the one element it draws: the fill of its one graphic as the mark's
   colour (a token, or currentColor, the colour around it: CSS Color 4, currentcolor on `color` is the inherited value),
   a mode the design's layers under the instance set, as the mark's, with the layer it is set on (data-modes-in), and a size of a box or of the graphic that is only the drawing's own at
   the mark's box (the mark draws the whole drawing at that box, as an SVG's viewBox scales its content: a 16 icon
   placed at 12 draws each layer at 12/16). Attributes for the mark ({ } where nothing is left to say); null where
   anything else is set inside it, left to insideOf's parts and named as a gap. `layers` the design's layers under the
   instance, whose modes are the ones a mode attribute may name. Tested by test-to-markup.mjs. */
function markSays(Lm, box, nested, layers) {
  const A = Lm.anatomy || {}, R = A.root || {}, graphics = Object.keys(A).filter((k) => A[k] && A[k].kind === 'graphic');
  if (graphics.length !== 1) return null;
  const byPart = Object.fromEntries(Object.keys(A).filter((k) => k !== 'root').map((k) => [partSeg(Lm, k), k]));
  const modeAttrs = Object.assign({}, ...layers.map((y) => MODES.attributesOf(y && y.modes)));
  const px = (v) => { const n = /^(-?[\d.]+)(rem|px)$/.exec(String(v).trim()); return n ? +n[1] * (n[2] === 'rem' ? 16 : 1) : null; };
  const out = {}, sized = new Map(), inside = [];
  for (const [seg, x] of Object.entries(nested)) {
    const id = byPart[seg], own = id && A[id];
    if (!own || Object.keys(x).join() !== 'attrs') return null;
    for (const [k, v] of Object.entries(x.attrs)) {
      if (k === 'style') continue;
      if (id !== graphics[0] || modeAttrs[k] !== v) return null;
      out[k] = v; inside.push([k.replace(/^data-/, ''), id]);
    }
    for (const d of String(x.attrs.style || '').split(';').map((s) => s.trim()).filter(Boolean)) {
      const [p, ...rest] = d.split(':'), v = rest.join(':').trim(), prop = p.trim();
      const axis = { 'inline-size': ['width'], 'block-size': ['height'] }[prop];
      if (axis) {
        const [f] = axis, at = typeof box[f] === 'number' && typeof R[f] === 'number' && R[f] && typeof own[f] === 'number' ? own[f] * box[f] / R[f] : null;
        if (at == null || px(v) == null || Math.abs(px(v) - at) > 0.01) return null;
        sized.set(id, [...(sized.get(id) || []), f]);
      } else if (prop === 'background' && id === graphics[0] && /^(var\(--[^)]+\)|currentcolor)$/i.test(v)) out.style = `color: ${v}`;
      else return null;
    }
  }
  // (the mark scales both ways: a part sized one way only, its other a size the box rescales, is set otherwise than it draws)
  for (const [id, fs] of sized) for (const f of ['width', 'height']) if (!fs.includes(f) && typeof A[id][f] === 'number' && typeof box[f] === 'number' && typeof R[f] === 'number' && box[f] !== R[f]) return null;
  // (a mode said on the mark is the graphic's, not the mark's own: each key's layer, its path in the drawing, said beside
  // them (data-modes-in, URL search parameters key=path), so from-code's modesInside puts it back there)
  if (inside.length) out['data-modes-in'] = new URLSearchParams(inside).toString();
  return out;
}

/* The mark of a component the library does not hold, at every depth it is drawn: its name, and the props it is given there
   (data-with, from-code markWithRead), alone in `withSaid`. */
const withSaid = (e) => (e.with && typeof e.with === 'object' && Object.keys(e.with).length ? { 'data-with': JSON.stringify(e.with) } : {});
export const markOf = (e) => ({ 'data-icon': e.component, ...withSaid(e) });

/* What a component the library does not hold, swapped in where no prop swaps it, draws of its own that its mark does not
   (no sheet names it, no prop passes it): its look as an inline style, as its sheet would say it (its fill the mark's
   colour), and its modes, as this
   component's markup says a mode (modeAttrs). */
function swappedLook(L, inner, rel, host, at, lack) {
  const par = inner[rel.includes('/') ? rel.slice(0, rel.lastIndexOf('/')) : ''] || host;
  const { decls, unstated } = declarations({ ...L, kind: 'container' }, { holds: true, ...laidOutBy(par), words: null }, tokenNames);
  // (what the contract does not record of that look is in no sheet: said in the file's gap list, as of a layer added here)
  if (lack && unstated) for (const g of unstated.gaps) if (/^(background|border|radius|shadow)\b/.test(g.at)) lack(at, g);
  const style = decls
    // (its fill as a mark's: the glyph's colour, which a mark is read by, never a box behind it; and the limits the
    // design gives its size, as the sheet writes them where a variant adds it: an icon tile held to 24 both ways)
    .filter(([k]) => /^(background|border|box-shadow|outline|opacity|min-|max-)/.test(k)).map(([k, v]) => `${/^background(-color)?$/.test(k) ? 'color' : k}: ${v}`).join('; ');
  return { ...(style && { style }), ...MODES.attributesOf(L.modes) };
}

/* How a layer's parent lays it out, as css.mjs `declarations` asks it: the same answers to-code gives of a part its sheet
   writes, so a layer said inline keeps its size along a row or column, wraps and runs as that sheet would say it. One
   owner for every layer this file writes a style for. Tested by test-to-markup.mjs. */
const laidOutBy = ({ layout: l } = {}) => ({ row: !isColumn((l || {}).direction), reversed: isReversed((l || {}).direction), wrap: !!(l && l.wrap), flow: !!(l && l.direction), grid: !!l && l.direction === 'grid' });

/* A layer added inside a placed instance (insideOf), as a tree to draw: its element, its name, its look as an inline
   style (css.mjs declarations, as its sheet would say it), its words, its own layers; a component of the library's
   its render function at its props, one it does not hold an icon's mark. */
function addedOf(a, id, mainOf, { library, lang, settings, refuse = null, lack = null, unread = null }) {
  const e = a[id], held = a[e.parent] || {};
  // (its parent a placed instance: that instance's layout is its main's root's, which the holder's record of it omits)
  const main = held.kind === 'instance' && !held.layout ? mainOf(held.component, held.key) : null;
  const up = main && ((main.anatomy || {}).root || {}).layout ? { ...held, layout: main.anatomy.root.layout } : held;
  const name = camel(id.split('/').pop()).replace(/[A-Z]/g, (x) => `-${x.toLowerCase()}`);
  // (and the variable modes the design sets on it, as a part's are said (modeAttrs))
  const attrs = { 'data-part': name, ...(e.name && { 'data-figma-name': e.name }), ...MODES.attributesOf(e.modes) };
  const open = e.kind === 'instance' && !mainOf(e.component, e.key) && Object.keys(a).some((k) => a[k].parent === id);
  // (another library's instance whose layers the design records: drawn open, as openForeign draws one of this
  // component's own, a frame of its layers, its component, key and props said for the reading, foreignAsInstance)
  if (open) Object.assign(attrs, { 'data-component': e.component, ...(typeof e.key === 'string' && { 'data-key': e.key }), ...withSaid(e) });
  // (its box, for a share of it a scaled layer in it is placed by: css.mjs)
  const box = { width: up.width, height: up.height, border: borderBox(up) };
  // (a layer of its own out of the flow makes it the box that layer is placed in, as the sheet's css.mjs `anchors` does)
  const anchors = Object.keys(a).some((k) => a[k].parent === id && (a[k].position === 'absolute' || !!a[k].absolute));
  const { decls, unstated } = declarations(open ? { ...e, kind: 'container' } : e, { holds: open || e.kind === 'container', ...laidOutBy(up), box, anchors, words: e.kind === 'text' ? e.content : null }, namesFor(settings));
  const style = decls.map(([k, v]) => `${k}: ${v}`).join('; ');
  const lacks = (keep) => { if (lack && unstated) for (const g of unstated.gaps) if (keep(g)) lack(id, g); };
  if (e.kind === 'instance' && !open) {
    const m = mainOf(e.component, e.key);
    // (its own look is its sheet's to say; its place is said here)
    if (m) lacks((g) => /^(absolute|constraints)\b/.test(g.at));
    else if (unread) unread(id, e);
    // (a placed component keeps its own place, as the sheet writes a placed instance's (css.mjs declarations))
    return m ? { render: m, props: givenOf(m, e.with, library, lang, settings, { keys: e.withKeys, refuse: refuse && ((why, l) => refuse(why, l, id)) }), attrs: { ...attrs, ...(style && { style }) } } : { tag: 'span', attrs: { ...attrs, ...markOf(e) } };
  }
  lacks(() => true);
  const kids = Object.keys(a).filter((k) => a[k].parent === id).sort((x, y) => (a[x].order ?? 0) - (a[y].order ?? 0)).map((k) => addedOf(a, k, mainOf, { library, lang, settings, refuse, lack, unread })).filter(Boolean);
  return { tag: e.kind === 'container' || open ? 'div' : 'span', attrs: { ...attrs, ...(style && { style }), ...(e.kind === 'graphic' && { 'aria-hidden': 'true' }) }, text: e.kind === 'text' && typeof e.content === 'string' && !/^\{.*\}$/.test(e.content) ? e.content : undefined, kids };
}

/* A swap: among icons (a component the library does not hold), the icon's name; of a part inside a placed component,
   that component's own prop, passed to it; among the library's components, what is placed. */
/* A swap's component is told by its key alone (derive's withKeys, the walk's `swaps`, snapshot 0.135.0): a prop's value is
   the component's name without the page it sits under ("search" for Icons/search), which two components may share, so
   it is never matched by name. `keyOfSwap`, the key a layer of an instance records for its prop `fig` (a variant's own
   over the base's), else undefined; `heldByKey`, the library's one component of that key (derive's keyIndex); UNKEYED, why one with no key is
   refused. */
// (`names`, every property of the component the instance places: a key is told among them, never by its own look)
const swapAt = (keys, fig, names) => {
  if (!keys || typeof keys !== 'object') return undefined;
  const mine = propNamed(names, fig), at = mine !== null && Object.keys(keys).find((k) => isProp(k, mine, names));
  return at ? keys[at] : undefined;
};
export const keyOfSwap = (keys, fig, names) => { const key = swapAt(keys, fig, names); return typeof key === 'string' ? key : undefined; };
// (why one has none: the walk recorded the swap with no published key, a local component (derive's withKeys null), or
// recorded no key at all, a walk before 0.135.0)
export const unkeyedWhy = (keys, fig, names) => (swapAt(keys, fig, names) === null ? LOCAL : UNKEYED);
// (the keys part `id` of `c` has at a variant: its own where the variant states them, a whole object or null, else those
// its combination draws, for derive states a key only where it changes: a compact focused one restates the swap's name
// and leaves the key focus gave it, and the base's there named the resting placeholder. Never one prop's from elsewhere
// where the variant states its own)
export const keysStated = (c, v, id) => {
  const set = v.set || {}, add = (v.add || {})[id];
  return `${id}.withKeys` in set ? set[`${id}.withKeys`] : add ? add.withKeys : (expand(c, { ...variantDefaults(c), ...v.when })[id] || {}).withKeys;
};
const keysOf = (library) => keyIndex(Object.values(library || {}).filter(Boolean).map((m) => [m.folder || m.component, m.figma && m.figma.key, m]));
export const heldByKey = (library, key) => (key ? keysOf(library).get(key) : null);
// (why a key is no one component's, where two of the library's hold it: their names; else null)
export const twiceWhy = (library, key) => { const two = key ? keysOf(library).twice(key) : null; return two && `its key held by ${two.join(' and ')}, and nothing says which`; };
export const LOCAL = "recorded as a local component, with no published key to tell it by: frontend-build's to say";
export const UNKEYED = "recorded by its name alone, which names no one component (a walk records a swap's key from snapshot 0.135.0): retake the library at 0.135.0";
/* The components of the library's (none a drawing alone) that some holder in `library` swaps into `c`'s instance swap
   `p`: by the key of what the holder gives the prop on its instance of `c` (on the part, a variant that adds it or sets
   its props), where the holder draws an instance of that key beside the swapped layer. A value given with no key matches
   nothing and is listed on the result (`unkeyed`, each `<holder>: <value>`), never matched by its name. Tested by
   test-to-markup.mjs. */
const SWAPPED_IN = new WeakMap();
export function swappedIn(library, c, p) {
  if (!library || !c || !p || !p.figma) return Object.assign([], { unkeyed: [] });
  const memo = SWAPPED_IN.get(library) || new Map(); SWAPPED_IN.set(library, memo);
  const k = `${c.component}\u0000${p.figma}`;
  if (memo.has(k)) return memo.get(k);
  const names = figmaNames(c.props), out = new Set(), unkeyed = new Set(), dirs = (p.swaps || []).map((sp) => (sp.includes('/') ? sp.slice(0, sp.lastIndexOf('/')) : ''));
  for (const h of Object.values(library)) {
    if (!h || h.component === c.component) continue;
    const all = { ...(h.anatomy || {}), ...Object.assign({}, ...(h.variants || []).map((v) => v.add || {})) };
    for (const [hid, he] of Object.entries(all)) {
      if (!he || he.kind !== 'instance' || !isSelf(placedOf(library, he), c)) continue;
      // (each value with the keys stated beside it: the base's, a variant's whole props or one of them over the keys it
      // states, else its combination's, or the props of a variant that adds the part with the keys it adds; keysStated)
      const pair = (v, keys) => (typeof v === 'string' ? [[v, keyOfSwap(keys, p.figma, names), keys]] : []);
      const given = [...pair((he.with || {})[p.figma], he.withKeys), ...(h.variants || []).flatMap((v) => { const s = v.set || {}, a = (v.add || {})[hid], whole = (s[`${hid}.with`] || {})[p.figma], one = s[`${hid}.with.${p.figma}`]; if (![whole, one].some((g) => typeof g === 'string')) return a ? pair((a.with || {})[p.figma], a.withKeys) : []; const ks = keysStated(h, v, hid); return [...pair(whole, ks), ...pair(one, `${hid}.withKeys.${p.figma}` in s ? { [p.figma]: s[`${hid}.withKeys.${p.figma}`] } : ks), ...(a ? pair((a.with || {})[p.figma], a.withKeys) : [])]; })];
      for (const [v, key, keys] of given) { const why = key ? twiceWhy(library, key) : unkeyedWhy(keys, p.figma, names); if (why) unkeyed.add(`${h.component}: ${v} (${why})`); }
      for (const [, ke] of Object.entries(all)) {
        if (!ke || ke.kind !== 'instance' || !ke.key || !dirs.some((d) => (ke.parent || '') === (d ? `${hid}/${d}` : hid))) continue;
        const m = twiceWhy(library, ke.key) ? null : placedOf(library, ke);
        if (m && !isDrawing(m) && given.some(([, key]) => key && key === ke.key)) out.add(m.component);
      }
    }
  }
  const list = Object.assign([...out], { unkeyed: [...unkeyed] });
  memo.set(k, list);
  return list;
}
export function swapOf(c, p, library, lang, key) {
  // (the layer it drives where the layer says so, its default the component drawn there: an Icon (selected) on its own layer)
  const id = (p.swaps || []).find((x) => (at(c, x) || {}).swappedBy === key) || (p.swaps || [])[0];
  // (one drawn open as the swap's fallback, layers.mjs openForeign, is the instance it is to the prop)
  const e = id && ((x) => (x && x.fallback ? { ...x, kind: 'instance' } : x))(at(c, id));
  for (let up = id && id.includes('/') ? id.slice(0, id.lastIndexOf('/')) : null; up; up = up.includes('/') ? up.slice(0, up.lastIndexOf('/')) : null) {
    const holder = at(c, up);
    if (!holder || holder.kind !== 'instance' || !placedOf(library, holder)) continue;
    const placed = placedOf(library, holder), rel = id.slice(up.length + 1);
    // the placed component's own swap: by the part it swaps, else by its name, as Figma surfaces a nested instance's
    // property under the name it has there
    const [to, q] = Object.entries(placed.props || {}).find(([, x]) => (x.swaps || []).includes(rel)) || Object.entries(placed.props || {}).find(([, x]) => x.type === 'instance' && x.figma && x.figma === p.figma) || [];
    if (!to) break;
    const theirs = propsOf(placed, library, lang).find((x) => x.key === to);
    const given = (holder.with || {})[q.figma];
    // (a drawing by the one name it has in code; one the placed component draws nothing by, its own default: drawingNamed)
    const drawn = theirs && theirs.type === 'icon' && given != null ? drawingNamed(library, theirs, given, keyOfSwap(holder.withKeys, q.figma, figmaNames(placed.props))) : null;
    return { type: theirs ? theirs.type : 'node', default: (drawn ? (drawn.why ? null : drawn.name) : given) ?? (theirs && theirs.default) ?? '', ...(theirs && theirs.stored && { stored: theirs.stored }), pass: { part: up, to: theirs ? theirs.name : to } };
  }
  // a swap of a drawing the code takes by name, as an icon is: one no main in the library draws, or one whose main is a
  // drawing alone (isDrawing), where a component is the caller's to place; but one a holder in the library fills with a
  // component of the library's (a select's options slot, a placeholder by default, holding a calendar: swappedIn) is
  // content the caller passes, drawn as the slot it is
  // (`placed`: drawn at its placeholder where nothing is passed, as a component's swap is drawn at its instance: the
  // story says so, and a reading takes it back as the design's swap, not as a slot)
  // (a holder's value with no key beside it says nothing either way: the swap is drawn as the icon it is otherwise, and
  // `unkeyed` names each such value, unsaidOf's to say)
  // (the project's own icon, drawn through its icon component (ownIconOf): its default the set's name, which names its
  // file as the values holders give it do, where the two are one; else the component's name, as another library's; one
  // drawn in place (`inline`) alike; `stored`, the sizes either is drawn at: any of the project's icons stored at them drawn by its name, drawingNamed)
  if (e && e.kind === 'instance' && (!placedOf(library, e) || isDrawing(placedOf(library, e)))) {
    const sw = swappedIn(library, c, p);
    if (sw.length) return { type: 'node', swapped: true, placed: { parts: (p.swaps || []).filter((x) => (at(c, x) || {}).kind === 'instance'), component: e.component } };
    const own = ownIconOf(c, id, library), set = own && own.at && own.at[0].set, drawn = !!set && !!own.call.snippet && set === own.at[0].stem;
    const stored = drawn || (!!set && !!own.call.inline && own.at.every((x) => x.component === e.component));
    return { type: 'icon', default: drawn ? set : stored ? own.at[0].name : e.component || '', ...(drawn && { own: id }), ...(stored && { stored: [...new Set(own.at.map((x) => x.size))] }), ...(sw.unkeyed.length && { unkeyed: sw.unkeyed }) };
  }
  // a component of the library's, swapped: content the caller passes, the design's own instance where it passes none
  // (`placed`: each part it swaps drawn so, and the first's component, which a reading of the code takes as its default)
  if (e && e.kind === 'instance' && placedOf(library, e)) {
    const parts = (p.swaps || []).filter((x) => { const y = at(c, x); return y && y.kind === 'instance' && placedOf(library, y); });
    return { type: 'node', placed: { parts, component: e.component } };
  }
  return { type: 'node' };
}
// whether a layer, of `all` (everyLayer), sits inside any instance
const insideInstance = (all, id) => { for (let e = all[id]; e && e.parent; e = all[e.parent]) if ((all[e.parent] || {}).kind === 'instance') return true; return false; };
// a slot prop's part: the slot whose content names it, else the slot part of its name, which a boolean that shows it
// may lead (Show extra content / Extra content slot), base or added by a variant; never a placed component's own slot
export function slotPartOf(c, key) {
  const all = everyLayer(c);
  const slots = Object.entries(all).filter(([id, e]) => e.kind === 'slot' && !insideInstance(all, id));
  const last = (id) => camel(id.split('/').pop());
  // (the slot the prop is bound to, `{key}`, else the one derive named it from (derive keys a slot prop by its layer's
  // name); a name that only ends like the key, or two of either, is no binding: none, no-guess row 81)
  // (several bound to it, a variant drawing it elsewhere, each is the prop's: the first in the contract's order stands for them)
  const bound = slots.filter(([, e]) => e.content === `{${key}}`), named = slots.filter(([id]) => last(id) === key);
  return bound.length ? bound[0][0] : named.length === 1 ? named[0][0] : null;
}
// whether the design holds anything in any of these slot parts, at any combination (its sample)
export function sampled(c, slots) {
  const all = everyLayer(c);
  return Object.values(all).some((e) => e && slots.includes(e.parent));
}
// every part that shows a slot prop: its own, and another a variant draws in its place (a dialog's content moved to
// the root when immersive: the variant takes the slot's own part away and adds one whose content names it), never a
// placed component's own slot, nor a second one drawn beside the first (the content would show twice)
export function slotParts(c, key) {
  const own = slotPartOf(c, key);
  if (!own) return [];
  const all = everyLayer(c);
  const moved = (c.variants || []).flatMap((v) => ((v.remove || []).includes(own) ? Object.entries(v.add || {}) : []))
    .filter(([id, e]) => id !== own && e && e.kind === 'slot' && e.content === `{${key}}` && !insideInstance(all, id)).map(([id]) => id);
  return [...new Set([own, ...moved])];
}

export const inOrder = (c, list) => markupOrder(c, list).order;

/* The placed instance a part sits straight in (no nearer instance between them), where some variant detaches it (sets
   its kind to a frame, a field's menu at read-only); else null. Where it is detached, the part is this component's own,
   named as the sheet names it there (to-code's chain: as the placed component names its own parts). */
// (at the combination of a variant that detaches it, as expand draws it there: a narrower variant may set it back)
const detaches = (c, id) => (c.variants || []).some((v) => !pointerWords(c, v.when) && (v.set || {})[`${id}.kind`] && v.set[`${id}.kind`] !== 'instance' && ((expand(c, { ...variantDefaults(c), ...(v.when || {}) })[id] || {}).kind || 'instance') !== 'instance');
/* The root condition under which every detaching instance a layer sits in is a frame, as the sheet says a prop's value
   (to-code's condition): each variant that detaches one, but where a later one places it again. A layer read by its own
   hook only there; where the instance is placed it is the placed component's, which only its own mapping reads. */
// the kind a variant gives a part: the one it sets, else the one it adds the part again with (an add replaces the part
// whole, as expand applies it, so a narrower re-add of the instance places the component there again)
export const kindIn = (v, id) => (v.set || {})[`${id}.kind`] ?? ((v.add || {})[id] || {}).kind;
/* Whether a frame is a drawing: some variant draws it as a shape (a graphic), and it and every layer inside it are a frame
   or a shape in every variant, never words, a placed component or a slot: a field's divider, a frame holding a line
   that becomes the line at read-only. The markup says it as it says a graphic (aria-hidden), so a reading takes the
   shape from the page (from-code drawnShape) where it holds no layer; never the root, and only where every combination
   drawing it as a frame holds a layer there or lays out. Tested by test-to-markup.mjs. */
export function redrawnAsShape(c, id) {
  const vs = c.variants || [], inside = (k) => k === id || k.startsWith(`${id}/`);
  const kinds = [...Object.entries(c.anatomy || {}).filter(([k]) => inside(k)).map(([, e]) => e && e.kind),
    ...vs.flatMap((v) => [...Object.entries(v.add || {}).filter(([k]) => inside(k)).map(([, e]) => e && e.kind), ...Object.entries(v.set || {}).filter(([k]) => /\.kind$/.test(k) && inside(k.slice(0, -'.kind'.length))).map(([, x]) => x)])];
  if (id === 'root' || !vs.some((v) => kindIn(v, id) === 'graphic') || !kinds.every((k) => k === 'container' || k === 'graphic')) return false;
  // (and at every combination drawing it as a frame, it holds a layer or lays out: an empty frame with no layout is the
  // markup's to say, a div, never a drawing, so it is read as one; past 4096 combinations, not said)
  const all = combinations(c);
  if (all.length > 4096) return false;
  const dflt = variantDefaults(c);
  return all.every((m) => { const M = expand(c, { ...dflt, ...m }), e = M[id]; return !e || e.kind !== 'container' || !!e.layout || Object.values(M).some((x) => x && x.parent === id); });
}
export function detachedWhere(c, n, id, { settings, mains, library }) {
  const whenSel = (w) => { const at = whenIn(c, w), given = Object.fromEntries(at); return at.map(([k, v]) => condition(c, n, k, v, settings, mains, library, given)).join(''); };
  let out = '';
  for (let up = (at(c, id) || {}).parent; up && up !== 'root'; up = (at(c, up) || {}).parent) {
    if ((at(c, up) || {}).kind !== 'instance' || !detaches(c, up)) continue;
    const kinds = (c.variants || []).filter((v) => !pointerWords(c, v.when) && kindIn(v, up)), byOrder = [...kinds.filter((v) => !v.combination), ...stacked(kinds.filter((v) => v.combination))];
    const first = byOrder.findIndex((v) => kindIn(v, up) !== 'instance');
    out += `:is(${byOrder.filter((v) => kindIn(v, up) !== 'instance').map((v) => whenSel(v.when) || '*').join(', ')})` + byOrder.slice(first + 1).filter((v) => kindIn(v, up) === 'instance').map((v) => `:not(${whenSel(v.when)})`).join('');
  }
  return out;
}
export function detachedHost(c, id) {
  for (let up = (at(c, id) || {}).parent; up && up !== 'root'; up = (at(c, up) || {}).parent) if ((at(c, up) || {}).kind === 'instance') return detaches(c, up) ? up : null;
  return null;
}

/* A combination's props and values in the order the component lists its props, one that is no prop after them: the same
   markup whatever order the contract says them in. */
const whenIn = (c, when) => { const ks = Object.keys((c || {}).props || {}), at = (k) => (ks.includes(k) ? ks.indexOf(k) : ks.length); return Object.entries(when || {}).sort(([a], [b]) => at(a) - at(b) || (a < b ? -1 : 1)); };
/* The condition (to-markup-when.mjs) that holds at a variant's props, over the props' names in code: FALSE where the
   markup never draws it, a prop with no name in code holding its default alone. */
export const testAt = (c, props, when, lang = JS) => all(...whenIn(c, when).map(([k, v]) => {
  const x = props.find((y) => y.key === k);
  return x ? is(x, v, lang) : v === ((c.props || {})[k] || {}).default ? TRUE : FALSE;
}));

/* A part's condition, simplified where it stands (`known`: what the parts it sits in already say): TRUE where it is
   always drawn, FALSE where never. */
export function conditionOf(c, part, props, known = EVERYWHERE, lang = JS) {
  const entry = entryOf(c), flag = entry && !props.some((x) => x.key === entry.flag) ? entry.flag : null;
  let unknown = false;
  // (a field's has-value is its input's: no prop says it)
  const term = (when) => { if (flag && flag in when) { unknown = true; const { [flag]: _, ...rest } = when; when = rest; } return testAt(c, props, when, lang); };
  const terms = (list) => any(...list.map(term));
  const drawn = all(part.base ? TRUE : terms(part.adds), not(terms(part.removes)));
  // a base part one variant takes away and a later one puts back (a bar's menu gone at sm, back at sm with end): drawn
  // there too, but for a narrower removal stacked on it (gone again at sm, end and loading); and so a part only variants
  // draw, where an add narrower than a removal puts it back (a tag's close button gone at outline and disabled, back at
  // medium with them): only those adds, as the broader ones are what the removal takes away
  // (in the order the variants are applied, to-code's stepOf: a removal after an add is no put-back over it, and one
  // before a put-back takes nothing from it)
  // and one after it as broad as it, or broader, takes it away whole)
  const before = (r, w) => !(stepOf.get(r) > stepOf.get(w)), after = (r, w) => !(stepOf.get(r) < stepOf.get(w)), later = (r, w) => stepOf.get(r) > stepOf.get(w);
  const narrower = (w) => part.removes.filter((r) => (later(r, w) && meets(r, w)) || (after(r, w) && Object.keys(r).length > Object.keys(w).length && Object.entries(w).every(([k, v]) => r[k] === v)));
  const takenAfter = (w) => part.removes.some((r) => later(r, w) && Object.keys(r).length < Object.keys(w).length && Object.entries(r).every(([k, v]) => w[k] === v));
  const putsBack = (w) => !takenAfter(w) && (part.base || part.removes.some((r) => (stepOf.has(r) && stepOf.has(w) ? before(r, w) && meets(r, w) : Object.keys(r).length < Object.keys(w).length && Object.entries(r).every(([k, v]) => w[k] === v))));
  const back = any(...part.adds.filter(putsBack).map((w) => all(term(w), not(terms(narrower(w))))));
  // a pointer state that puts the part in (partsOf `pointerShown`, base or added) holds it wherever that state's
  // combination is, past any removal the rest make: the sheet hides it where the contract draws none
  return { when: simplified(any(drawn, back, terms(part.pointerShown || [])), known), unknown };
}
