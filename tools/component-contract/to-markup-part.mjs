/* One part of a component's tree, in every framework: a placed component, a slot, a text, an icon or a box, with its
   attributes and what it holds. Called by to-markup-build.mjs `build` alone, which gives it what it holds. */
import { isDeepStrictEqual } from 'node:util';
import { entryOf, controlOf, partSeg, vectorSvgOf, paragraphed, runCuts, runsUncarried, isDrawing, ownPointerOf, placedPseudo, pointerAt, layerElement, drawsEmpty } from './to-code.mjs';
import { roundPaths } from './rules.mjs';
import { stacked, placedOf, partName, variantDefaults, expand, swapIn, isProp, figmaNames } from './layers.mjs';
import { opened, propsOf, argsOf, callerNamesOf, pointerWords, at, ownIconDrawn, swapKeysOf, FOREIGN_ATTRS, ICONS, atProps, asPlaced, placedFolder, lackOf, codeValueOf, linkNamesOf, iconsUnset, drawingNamed, notDrawn } from './to-markup-props.mjs';
import { markOf, kindIn, redrawnAsShape, keyOfSwap, heldByKey, twiceWhy, unkeyedWhy, keysStated } from './to-markup-insides.mjs';
import { atCopyOf } from './to-markup-write.mjs';
import { TRUE, FALSE, raw, not, all, any, simplified, whenCode, choice } from './to-markup-when.mjs';

/* A part drawn where it `holds`, its condition: everything under it asks nothing that says. `b`: what `build` holds of the
   component by then, `hereNow` the conditions known to hold where the walk stands, which moves as it goes, so it is asked; `fill` as in its drawnNode. */
export const drawnThereOf = (b) => {
  const { c, library, lang, settings, jsx, settingsOf, nameIn, props, ref, names, links, copied, spoken, parts, control, inline, gaps, refuse, used, kids, hook, hereNow, within, testOf, byVariant, ownPick, ownIconCall, ownIconInline, tiedGap, wordsFrom, textOf, withParts, partsCode, node, heldNodes, drew } = b;
  return (part, holds, fill) => {
    drew.add(part.id);
    const { id, e } = part, when = holds === TRUE ? null : whenCode(holds);
    // (of two swaps of this layer, the one that drives it, as the layer says: an Icon (selected) on its own layer)
    // (and the project's own icon, drawn through its icon component or in place where its markup says how: ownIconDrawn;
    // where it cannot be, unsaidOf says why)
    const { own, icons, icon, slot, toHeld, snippet: ownDrawn, inline: ownInline } = ownIconDrawn(c, part, library, props, !!lang.php);
    if (icons.length > 1 && !icon) refuse(id, 'ambiguous', `${partName(id)}: swapped by ${icons.map((x) => x.name).join(' and ')}, and the layer says which drives it by none: frontend-build's to say`);
    const tag = layerElement(c, id) || (e.kind === 'text' || control || inline ? 'span' : 'div');
    let out, shown = null;
    if (!toHeld && (icon || (e.kind === 'instance' && !placedOf(library, e)))) {
      // (one no prop swaps is unsaidOf's, said once there)
      // (a drawing alone of the library's own (isDrawing): its own component where the caller passes nothing but the
      // default, as every placed one is; another by name, which this file imports none of, its mark)
      const held = !!icon && !own && icons.length === 1 && !!placedOf(library, e);
      if (held) gaps.push(`${partName(id)}: draw what its ${icon.name} names where it is not ${icon.default}, marked by that name with nothing in it`);
      else if (icon && !own) gaps.push(`${partName(id)}: draw what its ${icon.name} names, a component of a library the project does not read, as the project draws that library's${iconsUnset(library)}`);
      // the glyph a variant changes (an alert's error icon): the one its condition draws, else the part's own
      let glyph = icon ? { code: ref(icon.name) } : { lit: e.component };
      // (a variant that hands this layer to another of its swaps: that one's name where it holds)
      const glyphAt = (copy) => { const ck = copy && copy !== 'rest' && copied.get(id).key; const code = byVariant((c.variants || []).map((v) => (!copy ? v : pointerWords(c, v.when) && !(ck && ck in (v.when || {})) ? null : atCopyOf(ck, copy)(v))).filter((v) => v && icons.some((x) => x.key === (v.set || {})[`${id}.swappedBy`])), (v) => ref(icons.find((x) => x.key === v.set[`${id}.swappedBy`]).name), glyph.code); return code ? { code } : glyph; };
      if (icons.length > 1 && !copied.has(id)) glyph = glyphAt(null);
      // (a wrapper the library does not hold, its glyph named by a prop of its own (a <icon>: Warning that places
      // Warning): that glyph, as its variants change it)
      const wrapped = !icon && [...swapKeysOf(c, id)].find((k) => e.with && typeof e.with[k] === 'string');
      if (wrapped) {
        // (set by a variant, or the part added by one at props of its own: a status icon each type adds)
        const at = (v) => { const w = (v.set || {})[`${id}.with`] ?? ((v.add || {})[id] || {}).with; return w && typeof w === 'object' ? w[wrapped] : (v.set || {})[`${id}.with.${wrapped}`]; };
        const code = byVariant((c.variants || []).filter((v) => typeof at(v) === 'string'), (v) => lang.str(at(v)), lang.str(e.with[wrapped]));
        glyph = code ? { code } : { lit: e.with[wrapped] };
      }
      if (!icon && !wrapped) {
        const at = (v) => (swapIn(v, id) || {}).component, code = byVariant((c.variants || []).filter((v) => typeof at(v) === 'string' && !library[at(v)]), (v) => lang.str(at(v)), lang.str(e.component));
        if (code) glyph = { code };
      }
      // the props it is given, each combination's (a component the library does not hold, placed by no prop: a search's
      // base at Large and Expanded), as the mark says them, so a reading reads them from the code (from-code markWith);
      // the glyph a wrapper's prop names is its data-icon already. One a prop swaps holds the caller's glyph, its props
      // the caller's, except where a variant hands the layer back from the prop (swappedBy none) and gives it props of
      // its own: a flag's status icon per appearance, said there alone
      const givenW = (w) => { const o = Object.fromEntries(Object.entries(w && typeof w === 'object' ? w : {}).filter(([k]) => k !== wrapped)); return Object.keys(o).length ? JSON.stringify(o) : ''; };
      const handedBack = (v) => (v.set || {})[`${id}.swappedBy`] === null;
      const withSets = (c.variants || []).filter((v) => (!icon || handedBack(v)) && (`${id}.with` in (v.set || {}) || ((v.add || {})[id] || {}).with));
      const base = icon ? '' : givenW(e.with), mark = () => {
        const code = byVariant(withSets, (v) => lang.str(givenW(`${id}.with` in (v.set || {}) ? v.set[`${id}.with`] : v.add[id].with)), lang.str(base)), given = code ? { code } : base ? { lit: base } : null;
        return { tag: 'span', attrs: [...hook(id).filter(([k]) => !FOREIGN_ATTRS.has(k)), ['data-icon', glyph], ...(given ? [['data-with', given]] : [])], children: [] };
      };
      if (icon && icons.length > 1 && copied.has(id) && !ownDrawn && !ownInline) {
        const all = ['rest', ...copied.get(id).at].map((u) => { const g = glyphAt(u), x = mark(); return { ...x, attrs: [...hook(id, u).filter(([k]) => !FOREIGN_ATTRS.has(k)), ...x.attrs.filter(([k]) => k === 'data-icon').map(([k]) => [k, g]), ...x.attrs.filter(([k]) => k === 'data-with')] }; });
        return when ? all.map((x) => ({ when, node: x })) : all;
      }
      if (held) {
        const r = ref(icon.name), own = simplified(any(raw(`${r} == null`), raw(`${r} === ${lang.str(icon.default)}`)), hereNow());
        return [...within(own, () => instanceOut(all(holds, own))), { when: whenCode(all(holds, not(own))), node: within(not(own), mark) }];
      }
      out = mark();
      if (ownDrawn) { out.children = [ownIconCall(own, icon ? ref(icon.name) : null)]; return when ? { when, node: out } : out; }
      if (ownInline) {
        // (its Size said where the mark says no props, a prop giving the glyph: each variant's)
        const { key, children } = ownIconInline(own, library[ICONS], icon ? ref(icon.name) : null), sized = out.attrs.some(([k]) => k === 'data-with') || own.at.every((x) => x.stated) ? [] : [['data-with', ownPick(own, (x) => JSON.stringify({ Size: x.size }))]];
        const drawn = { ...out, attrs: [...out.attrs, ...(key ? [['data-key', key]] : []), ...sized], children };
        return when ? { when, node: drawn } : drawn;
      }
      if (icon && own && own.at && !lang.php && !ownInline) { const g = `${partName(id)}: ${e.component}, the project's own icon, given by ${icon.name}, which a variant changes to another component: drawn as a mark of the name passed; frontend-build's to draw it as the project draws its icons`; if (!gaps.includes(g)) gaps.push(g); }
      if (icon && own && own.at && lang.php && !ownDrawn) { const g = `${partName(id)}: ${e.component}, the project's own icon, given by ${icon.name}, whose set's name is not its file's: drawn as a mark of the name passed; frontend-build's to draw it through the project's icon component`; if (!gaps.includes(g)) gaps.push(g); }
      // another library's instance a swap drives, its default's layers recorded (layers.mjs openForeign's `fallback`):
      // drawn open, a frame of this component's own saying the component, key and props, where the caller passes nothing
      // but that default, or a variant hands the layer back from the prop; the mark of what the caller passes elsewhere,
      // as a <slot>'s own content stands until something is assigned (HTML, the slot element)
      if (e.foreign && e.fallback && icon && !wrapped && icons.length === 1) {
        const r = ref(icon.name), open = simplified(any(...(c.variants || []).filter(handedBack).map((v) => testOf(v.when)), raw(`${r} == null`), raw(`${r} === ${lang.str(icon.default ?? e.component)}`)), hereNow());
        const frame = within(open, () => ({ tag, attrs: hook(id), children: (kids.get(id) || []).flatMap((k) => node(k, fill)).filter(Boolean) }));
        if (!own && !gaps.includes(`${partName(id)}: ${e.component}, another library's, drawn from the layers the design records where the caller passes its default (a glyph as a box of its size and colour): draw it as the project draws that library's${iconsUnset(library)}`)) gaps.push(`${partName(id)}: ${e.component}, another library's, drawn from the layers the design records where the caller passes its default (a glyph as a box of its size and colour): draw it as the project draws that library's${iconsUnset(library)}`);
        return open === TRUE ? (when ? { when, node: frame } : frame) : [{ when: whenCode(all(holds, open)), node: frame }, { when: whenCode(all(holds, not(open))), node: within(not(open), mark) }];
      }
    } else if (slot && slot.swapped && !lang.php) {
      // a swap that takes content (swapOf's `swapped`): what the caller passes stands in the swapped layer's place, as
      // the design swaps that layer for it; a drawing passed by name (a holder's own choice: givenOf), marked by that
      // name as an icon is; else the design's own placeholder, so marked
      const r = ref(slot.name), mark = { tag: 'span', attrs: [...hook(id).filter(([k]) => !FOREIGN_ATTRS.has(k)), ['data-icon', { code: `typeof ${r} === "string" ? ${r} : ${lang.str(e.component)}` }]], children: [] };
      const and = (t) => (when ? `(${when}) && (${t})` : t);
      // (another library's default, its layers recorded, drawn open as the swap's fallback (layers.mjs openForeign) where
      // the caller passes nothing or that default by name, as the icon branch draws it)
      if (e.foreign && e.fallback) {
        const open = `${r} == null || ${r} === ${lang.str(e.component)}`, frame = { tag, attrs: hook(id), children: (kids.get(id) || []).flatMap((k) => node(k, fill)).filter(Boolean) };
        return [{ when: and(`${r} != null && typeof ${r} !== "string"`), node: { code: r } }, { when: and(open), node: frame }, { when: and(`typeof ${r} === "string" && ${r} !== ${lang.str(e.component)}`), node: mark }];
      }
      return [{ when: and(`${r} != null && typeof ${r} !== "string"`), node: { code: r } }, { when: and(`${r} == null || typeof ${r} === "string"`), node: mark }];
    } else if (slot) {
      // marked as a slot, so a reading of a component that fills it finds it (from-code)
      const given = lang.php ? `$slots->${slot.name}()` : ref(slot.name);
      // what the design holds in the slot, its sample, is the slot's fallback: drawn while the caller passes nothing, as a
      // <slot>'s own content is (a card's header and subhead, a rail's items), each part as the design draws it there
      const none = `${given} == null`, fallback = (e.kind === 'slot' ? kids.get(id) || [] : []).flatMap((k) => node(k, true)).filter(Boolean)
        .map((x) => (x.comment ? x : x.when ? { when: `${none} && (${x.when})`, node: x.node } : { when: none, node: x }));
      // (given nothing, no box round nothing, which would still take its frame's gap; one with a sample draws that, and one
      // the design sizes or paints is drawn empty: drawsEmpty)
      // (a list of nothing is nothing, at any depth, as React and the element's own h draw it)
      const some = lang.php ? `(string) ${given} !== ''` : `[${given}].flat(Infinity).some((x) => x != null && x !== true && x !== false && x !== "")`;
      if (!fallback.length && e.kind === 'slot' && !drawsEmpty(c, id)) shown = some;
      out = { tag, attrs: [...hook(id), ...((slot.slots || [slot.slot]).includes(id) ? [['data-slot', { lit: slot.key }]] : [])], children: [lang.php ? { code: given, raw: true } : { code: given }, ...fallback] };
      // a swapped component of the library's: what the caller passes, else the design's own instance, as Figma draws
      // the swap at its default (a snippet takes no markup from its caller: there the slot stays)
      // (each layer the swap drives, and as a variant swaps that instance for another of the library's: instanceOut)
      if (!lang.php && e.kind === 'instance' && slot.p.type === 'instance' && ((slot.placed || {}).parts || []).includes(id) && placedOf(library, e)) {
        // (a name passed, a holder's own swap to a drawing (placedItem's valueOf passes the component's name): marked by
        // that name in the layer's place, as a swap that takes content marks one, never written as the layer's words: an
        // instance swap's value is a component, so any string passed here is one's name, never text for it)
        const r = ref(slot.name), given = `${r} != null && typeof ${r} !== "string"`, and = (t) => (when ? `(${when}) && ${/&&|\|\|/.test(t) ? `(${t})` : t}` : t);
        const mark = { tag: 'span', attrs: [...hook(id).filter(([k]) => !FOREIGN_ATTRS.has(k)), ['data-icon', { code: r }]], children: [] };
        return [{ when: and(given), node: out }, { when: and(`typeof ${r} === "string"`), node: mark }, ...instanceOut(all(holds, raw(`${r} == null`)))];
      }
    } else if (e.kind === 'instance') {
      // an instance a variant detaches (Figma's detach: a frame of its own with the layers listed under it, a field's
      // menu at read-only): that frame, its layers drawn as this component's own, where the variant holds; the placed
      // component elsewhere
      // (each variant that sets its kind, in the order expand applies them, the combinations last as they stack: a narrower one that sets it
      // back to an instance places the component again there)
      const kinds = (c.variants || []).filter((v) => !pointerWords(c, v.when) && kindIn(v, id)), byOrder = [...kinds.filter((v) => !v.combination), ...stacked(kinds.filter((v) => v.combination))];
      const detached = simplified(byOrder.reduce((d, v) => (kindIn(v, id) !== 'instance' ? any(testOf(v.when), d) : all(not(testOf(v.when)), d)), FALSE), hereNow());
      if (detached === FALSE) return instanceOut(holds);
      // (one the library holds that a variant swaps another library's in for, opened there alone, layers.mjs openForeign:
      // its component, key and props said on the frame, as that variant gives them; where several do, each where it holds)
      const opens = byOrder.filter((v) => (v.set || {})[`${id}.foreign`] === true);
      const said = (f, name, say) => {
        const vals = opens.map((v) => say(`${id}.${f}` in v.set ? v.set[`${id}.${f}`] : e[f]));
        if (vals.every((x) => !x)) return [];
        return vals.every((x) => x === vals[0]) ? [[name, { lit: vals[0] }]] : [[name, { code: byVariant(opens, (v) => lang.str(say(`${id}.${f}` in v.set ? v.set[`${id}.${f}`] : e[f])), lang.str('')) }]];
      };
      const openAttrs = () => (opens.length ? [...said('component', 'data-component', (x) => (typeof x === 'string' ? x : '')), ...said('key', 'data-key', (x) => (typeof x === 'string' ? x : '')), ...said('with', 'data-with', (w) => (w && typeof w === 'object' && Object.keys(w).length ? JSON.stringify(w) : ''))] : []);
      const frame = within(detached, () => ({ tag: control || inline ? 'span' : 'div', attrs: [...hook(id), ...openAttrs()], children: (kids.get(id) || []).flatMap((k) => node(k, true)).filter(Boolean) }));
      return [...(detached === TRUE ? [] : within(not(detached), () => instanceOut(all(holds, not(detached))))), detached === TRUE && !when ? frame : { when: whenCode(all(holds, detached)), node: frame }];
    } else if (e.kind === 'graphic' && vectorSvgOf(c, id)) {
      // a vector no clip or mask of a box draws (an open path, a stroke along it: rules.mjs vectorAsSvg), as an SVG of its
      // own paths in its own pixels, its corners rounded vertex by vertex drawn as arcs (rules.mjs roundPaths), stretched
      // over its box; its stroke may run past the box, as Figma's does (overflow visible, over SVG's own hidden); the
      // sheet gives the path its fill and stroke (css.mjs); data-vector says the drawing is the design's, no icon's
      const ps = (e.vertexRadii && roundPaths(e.paths, e.vertexRadii)) || e.paths;
      out = { tag: 'svg', attrs: [...hook(id), ['data-vector', { lit: true }], ['viewBox', { lit: `0 0 ${e.width} ${e.height}` }], ['preserveAspectRatio', { lit: 'none' }], ['overflow', { lit: 'visible' }], ['aria-hidden', { lit: 'true' }]], children: ps.map((p) => ({ tag: 'path', attrs: [['d', { lit: p.data }]], children: [] })) };
    } else if (e.kind === 'graphic') {
      // (a shape a variant turns into a frame of shapes, a radio's circle that holds a dot once checked: those, inside it)
      out = { tag: 'span', attrs: [...hook(id), ['aria-hidden', { lit: 'true' }]], children: (kids.get(id) || []).flatMap((k) => node(k, fill)).filter(Boolean) };
    } else if (e.kind === 'text') {
      // (words a pointer state changes: a span of the rest's words and one of each such state's, the sheet showing the one
      // its state draws, to-code's pointerWordsOf; each state's over the rest's where its variants say nothing)
      const ws = spoken.get(id);
      // (on a text the design spaces between paragraphs, the words one block per paragraph: to-code paragraphed)
      const para = paragraphed(c, id, settings), wordsOf = (w) => (para ? { paragraphs: textOf(id, e, w) } : textOf(id, e, w));
      // (words of several colours: a span per piece the sheet colours, cut where any combination's runs start or end,
      // to-code's runCuts; where the words are not the design's own literal, a prop's, the runs are a gap)
      const cuts = !ws && !para && runCuts(c, id, settings), words = !ws ? textOf(id, e, part.words) : null;
      if ((!cuts || !(words && words.lit === e.content)) && runsUncarried(c, id, settings)) { const g = `${partName(id)}'s colour runs are drawn only on the design's own words, and these are not (a prop's, or a state's): drawn in its one colour, frontend-build's to colour`; if (!gaps.includes(g)) gaps.push(g); }
      if (cuts && words && words.lit === e.content) { out = { tag, attrs: hook(id), joined: true, children: cuts.slice(1).map((end, i) => ({ tag: 'span', attrs: [['data-run', { lit: String(i) }]], children: [{ lit: e.content.slice(cuts[i], end) }] })) }; return when ? { when, node: out } : out; }
      out = { tag, attrs: [...hook(id), ...(!ws ? wordsFrom(id, e, part.words) : wordsFrom(id, e, part.words).length ? tiedGap(id) : [])], children: !ws ? [para ? { paragraphs: words } : words] : [['rest', part.words], ...[...ws.at].map(([v, w]) => [v, [...part.words, ...w]])].map(([v, w]) => ({ tag: 'span', attrs: [['data-words', { lit: v }], ...(v !== 'rest' ? [['hidden', { lit: true }]] : [])], children: [wordsOf(w)] })) };
      // (each state's but the rest's hidden, which the sheet shows at its state: without the sheet, the rest's words alone)
    } else {
      // (another library's instance drawn open: its glyphs boxes of their size and colour, no path data being recorded)
      if (ownDrawn) { out = { tag, attrs: hook(id), children: [ownIconCall(own)] }; return when ? { when, node: out } : out; }
      // (drawn in place: its mark names the glyph (data-icon) where the frame says its component, the key and props kept)
      if (ownInline) { out = { tag: 'span', attrs: hook(id).map(([k, v]) => (k === 'data-component' ? ['data-icon', v] : [k, v])), children: ownIconInline(own, library[ICONS]).children }; return when ? { when, node: out } : out; }
      if (e.foreign && !own) { const gap = `${partName(id)}: ${e.component}, another library's, drawn from the layers the design records (a glyph as a box of its size and colour): draw it as the project draws that library's${iconsUnset(library)}`; if (!gaps.includes(gap)) gaps.push(gap); }
      // (a frame of shapes a variant draws as a shape itself, a field's divider drawn as one line at read-only: a drawing,
      // said as a graphic is, so a reader takes its kind there from the page: redrawnAsShape)
      out = { tag, attrs: [...hook(id), ...(redrawnAsShape(c, id) ? [['aria-hidden', { lit: 'true' }]] : [])], children: heldNodes(id, fill) };
      // (props a pointer state gives it: a frame per such state beside the rest's, each saying its state's, the sheet
      // showing the one its state draws, to-code's pointerWithOf)
      if (e.foreign && copied.has(id)) { const kidsOut = out.children; const all = ['rest', ...copied.get(id).at].map((u) => ({ tag, attrs: hook(id, u), children: kidsOut })); return when ? all.map((x) => ({ when, node: x })) : all; }
    }
    // (words a prop gives, given none: no box round nothing, which would still take its frame's gap; a "0" is words:
    // https://react.dev/learn/conditional-rendering)
    const texts = e.kind === 'text' && !slot ? out.children.flatMap((x) => (x.children || [x]).map((y) => y.paragraphs || y)) : [];
    if (!shown && texts.length && texts.every((x) => x.given)) shown = [...new Set(texts.map((x) => x.code))].map((x) => (/^[$\p{ID_Continue}]+$/u.test(x) ? x : `(${x})`)).map((x) => (lang.php ? `(string) ${x} !== ''` : `${x} != null && ${x} !== ""`)).join(' || ');
    const drawn = shown && when ? `(${when}) && ${/\|\|/.test(shown) ? `(${shown})` : shown}` : shown || when;
    return drawn ? { when: drawn, node: out } : out;
    // a placed instance under the condition `w`: each component a variant swaps in where it holds, the base's elsewhere
    // (a list either way)
    function instanceOut(w) {
      // a variant that places another of the library's components here (a card's Elevated state for its Outlined one,
      // an app bar's Text Large at Large): each drawn where its variant holds and no later one swaps it again, the
      // base's where none does, as expand layers them (a combination last)
      // (the combinations last, in the order they stack: of those that hold, the last swaps, as expand applies them)
      // (not one that detaches it there too, an instance opened in that variant, layers.mjs openForeign: the frame
      // stands there, so its swap is never drawn, and the instance is asked for only where that variant does not hold)
      // (and one that places it by its key alone, the part's name kept, where the library holds that key: another main of
      // that name, a copy deleted from the file, drawn there, and one that sets the base's key back, the base drawn again; one
      // it does not hold is drawn as the base, said by unsaidOf)
      const swapAt = (v) => { const sw = swapIn(v, id); if (sw) return sw; const k = (v.set || {})[`${id}.key`]; return typeof k === 'string' && placedOf(library, { component: e.component, key: k }) ? { component: e.component, key: k } : null; };
      const swaps = (c.variants || []).filter((v) => swapAt(v) && !(typeof v.set[`${id}.kind`] === 'string' && v.set[`${id}.kind`] !== 'instance'));
      const layers = [...swaps.filter((v) => !v.combination), ...stacked(swaps.filter((v) => v.combination))]
        .map((v) => ({ t: testOf(v.when), e: { ...e, component: swapAt(v).component, key: swapAt(v).key } }))
        .filter((x) => simplified(x.t, hereNow()) !== FALSE);
      if (layers.some((x) => placedOf(library, x.e) !== placedOf(library, e))) {
        const alts = [{ t: all(...layers.map((x) => not(x.t))), e }, ...layers.map((x, i) => ({ t: all(x.t, ...layers.slice(i + 1).map((y) => not(y.t))), e: x.e }))].map((x) => ({ ...x, t: simplified(x.t, hereNow()) })).filter((x) => x.t !== FALSE);
        return alts.map((x) => { const t = all(w, x.t), item = within(x.t, () => (placedOf(library, x.e) ? placedItem(x.e) : foreignMark(x.e))); return t === TRUE ? item : { when: whenCode(t), node: item }; });
      }
      // (props a pointer state gives it: a copy per such state beside the rest's, each with its state's props, the sheet
      // showing the one its state draws, to-code's pointerWithOf)
      const copies = copied.get(id);
      const items = copies ? ['rest', ...copies.at].map((s) => placedItem(e, s)) : [placedItem(e)];
      return items.map((item) => (w === TRUE ? item : { when: whenCode(w), node: item }));
    }
    // a component the library does not hold that a variant swaps in (a status icon set of its own at the error state):
    // marked where it goes, as any such instance is, its drawing the project's; never the base's component drawn on
    function foreignMark(x) {
      // (said by unsaidOf, the base's and each a variant swaps in, once each)
      // (and the props it is given there, as any such mark says them: data-with, from-code markWithRead)
      return { tag: 'span', attrs: [...hook(id), ...Object.entries(markOf(x)).map(([k, v]) => [k, { lit: v }])], children: [] };
    }
    // a placed instance of the library's: the component, the props it is given and what this one puts in its slots
    function placedItem(e, copy = null) {
      const placed = placedOf(library, e), theirs = propsOf(placed, library, lang, settings), figmas = figmaNames(placed.props), { left } = argsOf(placed, library, lang, settings);
      const valueOf = (fig, v, w = e.with || {}, keys = e.withKeys) => {
        const x = theirs.find((y) => (y.figmas || [y.p.figma]).some((f) => isProp(fig, f, figmas)));
        // (one it cannot take, unsaidOf's to say: lackOf)
        if (!x || lackOf(placed, fig, v, library, lang, settings, left)) return null;
        if (v === undefined) return [x.name, { lit: undefined }];
        // Figma's word for it ("False", "Secondary") as the placed component's own value in code; a pointer state the browser's
        if (x.type === 'boolean') return [x.name, { lit: v === true || /^true$/i.test(String(v)) }];
        // a placed field's Value is its input's first text, and only where the instance is drawn holding one
        if (x.type === 'value') { const f = entryOf(placed), on = f && w[(placed.props[f.flag] || {}).figma]; return f && String(on).toLowerCase() === String(f.on) ? [jsx ? 'defaultValue' : 'value', { lit: v }] : null; }
        // (a drawing by the one name it has in code; one the placed component draws nothing by, not passed, said, its
        // default there and never what another variant gives: drawingNamed)
        const drawn = x.type === 'icon' ? drawingNamed(library, x, v, keyOfSwap(keys, fig, figmas)) : null, lit = drawn ? drawn.name : codeValueOf(x, v);
        if (drawn && (drawn.why || drawn.unsure)) { const g = `${partName(id)}: ${notDrawn(x, drawn, placed)}`; if (!gaps.includes(g)) gaps.push(g); }
        if (drawn && drawn.why) return [x.name, { lit: undefined }];
        return x.type === 'enum' && !x.values.includes(lit) ? null : [x.name, { lit }];
      };
      // a value a variant sets on the placed component (a selected list item selects its checkbox): the value at each of
      // those props, the base's elsewhere, said by this component's props; a variant at a prop code has no name for (a
      // pointer state) is the stylesheet's, not the markup's
      // each variant that states the instance's props (a whole `with`, one of them, or the `with` it adds the instance
      // with), in the order the props resolve them (expand: later layers over earlier, a combination's last): the first of
      // this list that holds wins
      // (a layer's `with` replaces the one before it whole, as expand applies it: a prop it leaves out is the placed
      // component's default there)
      // (every prop any layer gives it, the base's and each variant's: a whole `with` that leaves one out sets it back to
      // the placed component's default, even one the base leaves to that default too, which a reading never states)
      const vs = c.variants || [], wholeOf = (v) => (v.set || {})[`${id}.with`] ?? ((v.add || {})[id] || {}).with;
      const every = new Set([...Object.keys(e.with || {}), ...vs.flatMap((v) => { const w = wholeOf(v); return w && typeof w === 'object' ? Object.keys(w) : []; })]);
      const stated = (v) => {
        // (a variant that sets it to null draws the instance at its own defaults: every prop any layer gives it, unset; so
        // does one that adds it again with no `with`, as the add replaces the part whole)
        if ((v.set || {})[`${id}.with`] === null || ((v.add || {})[id] && !(v.add[id].with && typeof v.add[id].with === 'object') && !(`${id}.with` in (v.set || {})))) return { when: v.when || {}, w: {}, sets: every };
        const whole = wholeOf(v);
        if (!whole || typeof whole !== 'object') return { when: v.when || {}, w: {}, sets: new Set() };
        return { when: v.when || {}, w: whole, sets: every, keys: keysStated(c, v, id) };
      };
      // (the combinations stack, the more specific last (layers.mjs expand): one that holds and states nothing here leaves
      // it to those under it)
      // (an instance only a pointer state draws, held by the markup and shown there alone (partsOf `pointerHeld`): a
      // variant at that state and other props (a radio's icon at focus and checked) is said by those props, as the
      // instance is drawn nowhere else; one at another pointer state stays untestable). Only where one pointer state
      // draws it: held at two (a hover and a focus), one element shows at both, so a value one state's variant gives it
      // would be drawn at the other too; there it stays untestable, and the gap below names props only a pointer state gives
      const heldAt = new Set(((parts.get(id) || {}).pointerHeld && (parts.get(id).pointerAdds || []).flatMap((w) => Object.entries(w).filter(([k, x]) => ((c.props || {})[k] || {}).role === 'interaction' && (c.props[k].pointer || []).includes(x)).map(([k, x]) => `${k}=${x}`))) || []);
      const unheld = (s) => (heldAt.size === 1 ? { ...s, when: Object.fromEntries(Object.entries(s.when).filter(([k, x]) => !heldAt.has(`${k}=${x}`))) } : s);
      // (a copy for one pointer state (`copy`, pointerWithOf): the variants at that state said by their other props, those
      // at any other value of it never holding there; the rest's copy, as any instance, tests none of them)
      const ck = copy && copy !== 'rest' && copied.get(id).key;
      const atCopy = atCopyOf(ck, copy);
      // (the most specific first, as they stack: of those that hold and state a value, that one is drawn)
      const combos = stacked(vs.filter((v) => v.combination)).reverse().map(stated).map(unheld).map(atCopy).filter(Boolean), varied = vs.filter((v) => !v.combination).reverse().map(stated).map(unheld).map(atCopy).filter((s) => s && s.sets.size);
      const litCode = (l) => (l === undefined ? (lang.php ? 'null' : 'undefined') : typeof l === 'boolean' || typeof l === 'number' ? String(l) : lang.str(String(l)));
      const figs = [...new Set([...Object.keys(e.with || {}), ...[...combos, ...varied].flatMap(({ sets }) => [...sets])])];
      const codeOf = (g) => litCode(g[1].lit);
      // (each by the Figma prop it is given for, figOf: a swap's key is recorded by that name)
      const figOf = new Map();
      const given = figs.map((fig) => {
        const base = fig in (e.with || {}) ? valueOf(fig, e.with[fig]) : null, at0 = base ? base[1].lit : undefined;
        // (each as its value in code, so Figma's "False" and false are one value)
        let alts = varied.filter(({ sets }) => sets.has(fig)).map(({ when, w, keys }) => [testOf(when), valueOf(fig, w[fig], w, keys)]).filter(([t, g]) => t !== FALSE && g);
        // one that gives the base's value matters only where one after it, which it outranks, gives another
        alts = alts.filter(([, g], k) => !isDeepStrictEqual(g[1].lit, at0) || alts.slice(k + 1).some(([, h]) => !isDeepStrictEqual(h[1].lit, at0)));
        // the combinations that state this one first, the most specific first: the first that holds gives its value, else
        // the layers' below (one that holds and states nothing here leaves it to those under it)
        const gate = combos.filter(({ sets }) => sets.has(fig)).map(({ when, w, keys }) => [testOf(when), valueOf(fig, w[fig], w, keys)]).filter(([t, g]) => t !== FALSE && g);
        if (!alts.length && !gate.some(([, g]) => g)) return base;
        const name = (base || (alts[0] || [])[1] || gate.find(([, g]) => g)[1])[0];
        // a flag that follows this component's own: the test itself
        if (!gate.length && alts.length === 1 && alts[0][1][1].lit === true && (at0 === false || at0 === undefined)) return [name, { code: whenCode(simplified(alts[0][0], hereNow())) }];
        const below = (known) => choice(alts.map(([t, g]) => [t, codeOf(g)]), litCode(at0), known), { code, picked } = choice(gate.map(([t, g]) => [t, g ? codeOf(g) : below]), below, hereNow());
        return !picked && code === litCode(at0) ? base : [name, { code }];
        // (one not passed at any state: none written)
      }).map((g, i) => { if (g) figOf.set(g, figs[i]); return g; }).filter((g) => g && !('lit' in g[1] && g[1].lit === undefined));
      // one icon for a swap Figma keeps per size: the one the instance draws (its glyph's own name, where its insides are
      // stated), else the swap its component draws that part by at the instance's props (Size xs: Icon (16)), else the first
      for (const x of theirs.filter((y) => y.figmas)) {
        // (on any layer the swap drives that the instance states: a nav item swaps its icon and its icon_2, and a
        // selected one states only icon_2's)
        // (the one it draws by the key of the instance drawn there, as the swap's own key records it: derive's withKeys;
        // never by the drawn one's name, which names no one component)
        // (every layer stated there: two drawing different keys say no one, none taken)
        const drawns = x.p.swaps.map((s) => at(c, `${id}/${s}`)).filter((y) => y && y.component), drawnKeys = new Set(drawns.map((y) => y.key).filter(Boolean));
        const drawnKey = drawnKeys.size === 1 ? [...drawnKeys][0] : null;
        const by = (atProps(placed, e.with)[x.p.swaps[0]] || {}).swappedBy, byFigma = by && (placed.props[by] || {}).figma;
        // (neither said, and more than one given: none kept, never the first; no-guess row 81)
        const mine = given.filter(([k]) => k === x.name), keyOf = (g) => keyOfSwap(e.withKeys, figOf.get(g), figmas);
        // (by the key drawn there, else the one given for the prop that drives the layer, by its Figma name)
        // (or every one given the one component, by its key, and so one value: whichever drives the layer, that is it)
        const one = mine.length > 1 && keyOf(mine[0]) && mine.every((g) => keyOf(g) === keyOf(mine[0]) && isDeepStrictEqual(g[1].lit, mine[0][1].lit));
        const keep = (drawnKey && mine.find((g) => keyOf(g) === drawnKey)) || (byFigma && mine.find((g) => isProp(figOf.get(g) || '', byFigma, figmas))) || (mine.length === 1 || one ? mine[0] : null);
        for (const g of mine) if (g !== keep) given.splice(given.indexOf(g), 1);
        // (one drawn there, and a value with no key to hold it to: why, as the walk says it)
        const unkeyedG = drawns.length ? mine.find((g) => !keyOf(g)) : null;
        if (mine.length > 1 && !keep) refuse(id, unkeyedG ? 'unkeyed' : 'ambiguous', unkeyedG ? `${partName(id)}: ${x.name}, which Figma keeps one swap of per size, given ${mine.map(([, v]) => String(v.lit)).join(' and ')}, ${unkeyedWhy(e.withKeys, figOf.get(unkeyedG), figmas)}: none passed` : `${partName(id)}: ${x.name}, which Figma keeps one swap of per size, given ${mine.map(([, v]) => String(v.lit)).join(' and ')}, the instance drawing none of them: frontend-build's to say which`);
      }
      // (a placed control with no words of its own, or a holder of one, is given the name this one's caller gives for it,
      // callerNamesOf: never one of the design's, which states none, figma-standard rule 40)
      // (only where the one placed here requires it: a variant that swaps in another component, a worded link, is passed none)
      const takes = new Set(names.some((y) => y.part === id) ? callerNamesOf(opened(placed, library), library).map((y) => y.name) : []);
      for (const x of names.filter((y) => y.part === id && takes.has(y.passes))) given.push([x.passes, { code: ref(x.name) }]);
      const hrefs = new Set(links.some((y) => y.part === id) ? linkNamesOf(opened(placed, library), library) : []);
      for (const x of links.filter((y) => y.part === id && hrefs.has(y.passes))) given.push([x.passes, { code: ref(x.name) }]);
      // (content given for a prop, over whatever it was given before)
      const giveContent = (name, items) => {
        for (let i = given.length - 1; i >= 0; i--) if (given[i][0] === name) given.splice(i, 1);
        given.push([name, { nodes: items }]);
      };
      // what this component puts in the placed one's slot (a menu's items): that slot's content, each drawn as its own
      // component; a snippet's slot takes no markup from its caller, so there it is frontend-build's
      for (const x of theirs.filter((y) => y.type === 'node' && y.slot)) {
        // (under any part that shows that slot: its own, or one a variant draws in its place)
        const { back } = asPlaced(atProps(placed, e.with));
        const under = [...new Set((x.slots || [x.slot]).flatMap((sp) => kids.get(`${id}/${Object.keys(back).find((k) => back[k] === sp) || sp}`) || []))];
        if (!under.length) continue;
        if (lang.php) { gaps.push(`${partName(id)}: what it puts in ${placed.component}'s ${x.name} (a snippet takes no markup there)`); continue; }
        // under the instance's own condition (known), so an item repeats none of it
        const items = under.flatMap((k) => node(k, true)).filter(Boolean);
        if (!items.length) continue;
        giveContent(x.name, items);
      }
      // a component of the library's this one swaps into the placed one's swap that takes content (swapOf's `swapped`: a
      // select's options slot holding a calendar): that component, drawn as the swap's content, never its name
      for (const x of theirs.filter((y) => y.type === 'node' && y.swapped && !lang.php)) {
        // (each value by its key at its own combination, keysStated: a value given with no
        // key draws nothing, said; never by its name)
        const keysAt = (v) => keysStated(c, v, id);
        const pairs = [[(e.with || {})[x.p.figma], keyOfSwap(e.withKeys, x.p.figma, figmas), e.withKeys, {}], ...vs.map((v) => [(stated(v).w || {})[x.p.figma], keyOfSwap(keysAt(v), x.p.figma, figmas), keysAt(v), v.when])].filter(([g]) => typeof g === 'string');
        const unkeyedHere = [...new Set(pairs.filter(([, k]) => !k).map(([g, , ks]) => `${g} (${unkeyedWhy(ks, x.p.figma, figmas)})`))];
        if (unkeyedHere.length) refuse(id, 'unkeyed', `${partName(id)}: ${x.name} given ${unkeyedHere.join(', ')}: not drawn there`);
        const twiceHere = [...new Set(pairs.flatMap(([g, k]) => { const why = twiceWhy(library, k); return why ? [`${g} (${why})`] : []; }))];
        if (twiceHere.length) refuse(id, 'ambiguous', `${partName(id)}: ${x.name} given ${twiceHere.join(', ')}: not drawn there`);
        const keys = new Set(pairs.map(([, k]) => k).filter((k) => k && !twiceWhy(library, k)));
        const dirs = (x.p.swaps || []).map((sp) => (sp.includes('/') ? `${id}/${sp.slice(0, sp.lastIndexOf('/'))}` : id));
        // (never a drawing alone, which givenOf passes by its name, so the placed one draws its mark where its own part
        // is read; drawn here under this one's hook, no reading found it)
        // (a drawing at one combination and a component at another: one value cannot be both a name and markup, so said,
        // the name kept; splicing it out lost the drawing where it is given)
        // (held to the combinations that draw the swap's place: a menu the design draws only open holds nothing while it is
        // closed, so the placeholder named there draws nowhere and competes with nothing. A place no part of this one
        // stands for is not known to be undrawn, so its value counts)
        const placeAt = (when) => { const at = expand(c, { ...variantDefaults(c), ...when }); return !dirs.some((d) => parts.has(d)) || dirs.some((d) => at[d]); };
        const shownKeys = new Set(pairs.filter(([, , , when]) => placeAt(when)).map(([, k]) => k));
        const drawn = [...keys].filter((k) => shownKeys.has(k)).map((k) => heldByKey(library, k)).filter(Boolean);
        if (drawn.some(isDrawing) && !drawn.every(isDrawing)) { refuse(id, 'ambiguous', `${partName(id)}: ${x.name} given a drawing at one combination and a component at another (${drawn.map((m) => m.component).join(', ')}): the component not drawn there`); continue; }
        const under = [...parts.values()].filter((k) => dirs.includes(k.e.parent) && k.e.kind === 'instance' && placedOf(library, k.e) && !isDrawing(placedOf(library, k.e)) && !!k.e.key && keys.has(k.e.key));
        const items = under.flatMap((k) => node(k, 'swap')).filter(Boolean);
        if (!items.length) continue;
        giveContent(x.name, items);
      }
      // props only a pointer state gives the instance: one of its own (a definition item drawn hovered), or ones this
      // component's pointer state alone sets on it (a slider's item active at hover): no markup holds them, so a gap
      const ownAt = (w) => !!ownPointerOf(placed, w);
      // (one with a pseudo-class this component's sheet draws where nothing forwards it, to-code's drawnAsOf: no gap)
      const ownUndrawn = (w) => { const o = ownPointerOf(placed, w); return !!o && !placedPseudo(placed, o.v, settingsOf, settings); };
      // (its own pointer state at one of this component's is the browser's: hovering or focusing this one lands inside it
      // too; one this component's other props give it, or props its pointer state gives that no copy draws, are not)
      // (held to the same combination with its pointer state at rest, as pointerWithOf holds it: a prop another of this
      // one's props gives there, a compact spacing, is that prop's attribute)
      const restWith = (when) => { const d = variantDefaults(c), w = { ...d, ...when }; for (const k of Object.keys(when)) if (pointerAt(c, k, when[k])) w[k] = d[k]; return (expand(c, w)[id] || {}).with || {}; };
      const byMine = !copied.has(id) && vs.some((v) => pointerWords(c, v.when) && ((r) => Object.entries(stated(v).w).some(([k, w]) => !isDeepStrictEqual(w, r[k]) && !ownAt({ [k]: w })))(restWith(v.when)));
      const gap = `${partName(id)} is given props only a pointer state draws: the stylesheet's, or frontend-build's to add`;
      if ((ownUndrawn(e.with) || vs.map(stated).some(({ w, when }) => ownUndrawn(w) && !pointerWords(c, when)) || byMine) && !gaps.includes(gap)) gaps.push(gap);
      for (const x of props.filter((y) => y.pass && y.pass.part === id && y.type !== 'value')) { const i = given.findIndex(([k]) => k === x.pass.to); if (i >= 0) given.splice(i, 1); given.push([x.pass.to, { code: ref(x.name) }]); }
      used.add(Object.keys(library).find((k2) => library[k2] === placed) || placed.component);
      // (and what its caller gives it: its snippet's own variables, an aria-label or an options)
      const callersOwn = lang.php ? callerNamesOf(opened(placed, library), library).map((x) => x.name) : [];
      return { placed: placed, bound: nameIn(placed), folder: placedFolder(placed), attrs: given, hook: hook(id, copy), own: [...theirs.map((x) => x.name), ...callersOwn], ...(withParts && { parts: partsCode(id, e, copy), key: partSeg(c, id) }) };
    }
  };
};
