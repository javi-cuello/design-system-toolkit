/* The element tree every framework's markup is written from: `build`, one contract's parts, attributes and states.
   Reached through to-markup.mjs only. */
import { HOUSE, disabledValues, settingsOfContract, namer, partsOf, pointerWordsOf, pointerWithOf, heldOf, entryOf, boundRoleOf, controlOf, childrenOf, partSeg, copyOf, selectorOf, pseudoClasses, focusDrawnAt, focusable, takesFocus, pointerModesOf, turnedParts, scrollBoxes, pointerAt, checkedKey, entryProps, disabledKey, nativeOf, wrappedOf, CHECKED, choiceOf, layerElement, popoverOf, cellOf, ofTable, nativeKeys, formOf, hostedCell, hostCellOf, columnsUnsaid, rowGroupsOf, rolesOf } from './to-code.mjs';
import { stacked, holdsAt, meets, placedOf, partName, variantDefaults, expand, foreignOpened, figmaWord } from './layers.mjs';
import { IDENT } from '../shared/prop-attr.mjs';
import { implicitRole } from '../shared/kb-facts.mjs';
import { optionName, takes, clashSaid, VOID } from '../shared/web-names.mjs';
import { importNames } from '../shared/code-names.mjs';
import { JS, opened, propsOf, callerNamesOf, phrasing, unsaidOf, pointerWords, MODES, wholeIn, isSelf, emptyShape, at, placedFolder, unexposed, overrideHost, iconOnlyOf, namingPartOf, callerLinksOf, namesTaken, mayHold, namedByAlt, hidesInside, kindAsks, roleFor, rootRole, roleRule, interactive, asksInput, roleApart, drawsNoWords } from './to-markup-props.mjs';
import { inOrder, detachedHost, insideOf, testAt, conditionOf } from './to-markup-insides.mjs';
import { drawnThereOf } from './to-markup-part.mjs';
import { atCopyOf, exportOf, PHP_GIVEN } from './to-markup-write.mjs';
import { tiesOf, writeTies, reachedOf } from './to-markup-ties.mjs';
import { TRUE, FALSE, EVERYWHERE, knowing, simplified, whenCode, choice } from './to-markup-when.mjs';
const str = JSON.stringify;
/* Whether one of a component's props has this name in its code: an attribute of that name is then the prop's. */
const holdsName = (props, name) => props.some((x) => x.name === name);
/* The tree, built once for both frameworks: each element as a tag, its attributes (a literal, or code) and its
   children, printed as JSX or as `h()` calls. */
export function build(c, folder, { naming, library = {}, jsx, lang = JS, settings = HOUSE, settingsOf = null }) {
  c = opened(c, library);
  const n = namer(folder, naming);
  // (what the file binds each component it places to, code-names.mjs importNames; its own set's sibling is this file's own)
  const mine = exportOf(c, jsx), bind = importNames(jsx ? [mine, `${mine}Props`] : [mine], jsx ? '' : 'render');
  const nameIn = (x) => (isSelf(x, c) ? exportOf(x, jsx) : bind(placedFolder(x), exportOf(x, jsx)));
  const props = propsOf(c, library, lang, settings), ref = lang.ref;
  // (the accessible names its caller gives, callerNamesOf: arguments of their own, required, with no default and no Figma
  // prop; the snippet, which no type makes its caller give them, says them)
  const names = callerNamesOf(c, library);
  // (and, in React, the destination of each link it places, callerLinksOf)
  const links = jsx ? callerLinksOf(c, library, namesTaken(c, library)) : [];
  for (const x of [...names, ...links]) props.push({ key: x.name, p: {}, name: x.name, type: x.type || 'string', default: undefined, caller: x });
  const parts = partsOf(c, settings), spoken = pointerWordsOf(c, settings), copied = pointerWithOf(c, settings, heldOf(library || {}));
  const entry = entryOf(c);
  // (an element HTML allows only in a parent the markup never gives it, an option: a div in its ARIA role, boundRoleOf)
  const role = boundRoleOf(controlOf(c)), celled = hostedCell(n, c), control = role || celled ? 'div' : controlOf(c);
  // (a native input its kind asks for, inside the label this is: wrappedOf; what is said of the control is said on it)
  const wrapped = wrappedOf(c), native = wrapped ? wrapped.element : control;
  const inline = phrasing(c);
  // (what no source states, so nothing is written for it: unsaidOf's, counted by eval)
  const unsaid = unsaidOf(c, library, lang, settings).filter((u) => !(celled && u.at === 'root' && u.kind === 'content-model')), gaps = [...new Set(unsaid.map((u) => u.why))];
  // (a refusal the drawing meets, said and counted as unsaidOf's are: one list, the file's and eval's)
  const refuse = (at, kind, why) => { if (!gaps.includes(why)) { gaps.push(why); unsaid.push({ at, kind, why }); } };
  const used = new Set(); // the placed components the markup draws, each imported once
  // (what the kind its project states asks of it and of each layer the row ties to a part: control-kinds.mjs)
  const asks = kindAsks(c), told = (why) => { if (!gaps.includes(why)) gaps.push(why); };
  // (which part refers to which, and each layer's node as it is drawn, to write it on)
  const ties = tiesOf(c, library), marks = new Map(), marked = new Set([...Object.keys(asks.parts), ...(ties.label ? [ties.label.from] : [])]);
  const tieAt = (x, id) => { if (Array.isArray(x)) x.forEach((y) => tieAt(y, id)); else if (x && x.node) tieAt(x.node, id); else if (x && x.attrs) marks.set(x, id); };
  // (a property its caller gives instead, a heading's level, is asked of it by an argument: no gap of the file)
  for (const g of asks.unstated.gaps) if (!(g.kind === 'states' && ties.asked.some((x) => x.part === g.at && g.why.includes(` no ${x.attr}, `)))) told(`its kind: ${g.at === 'root' || g.at === 'layers' ? '' : `${partName(g.at)}: `}${g.why}`);
  // (a <select>, and the texts it shows its choice in)
  const select = !!wrapped && wrapped.element === 'select', shows = select ? choiceOf(c) : null, chose = shows && props.find((x) => ((c.props[x.key] || {}).sets || []).includes(shows.value));
  for (const id of shows ? [shows.value, shows.placeholder] : []) if (id) marked.add(id);
  ties.gaps.forEach(told);
  const kids = childrenOf(parts);
  for (const [up, list] of kids) kids.set(up, inOrder(c, list));
  const seg = (id) => partSeg(c, copyOf(c, id) || id);
  // a part's hook: its class (React) or its data-part (a web component)
  // and the design's own name for a layer whose name its id does not give back (Icon on a part called show-icon-icon), so
  // reading the code back names it as the design does
  // (and where a variant renames it, that variant's name there, the later variant first, as modeAttrs says a mode; one
  // a variant takes away, null, is empty there, which names nothing)
  // (and a part variants add under names of their own, a "Rectangle " in one and none in another: each add's; adds and
  // renames taken in the order expand applies them, every variant in its stored order and a combination last, a
  // variant's rename over its own add, so the later one is the name there as in the design)
  // the variants that change what a placed part holds: those that name it, a part inside it or one it sits in
  const variantsNaming = (id) => {
    const ups = new Set([id]), layers = [c.anatomy || {}, ...vs0.map((v) => v.add || {})];
    const parentsOf = (k) => [...layers.map((A) => (A[k] || {}).parent), ...vs0.map((v) => (v.set || {})[`${k}.parent`])].filter(Boolean);
    for (const k of ups) for (const p of parentsOf(k)) ups.add(p);
    const names = (k) => ups.has(k) || k.startsWith(`${id}/`);
    return vs0.filter((v) => [...(v.remove || []), ...Object.keys(v.add || {}), ...Object.keys(v.set || {}).map((k) => k.slice(0, k.indexOf('.')))].some(names));
  };
  // what a placed part holds, each condition that holds adding its own over the ones before it, by part name, merged where
  // it is drawn: no combination is listed. A condition is a variant's, or two that hold together where they draw what one
  // laid over the other does not (a look each sets half of), each read with every prop it does not name at none of its
  // values, so a default's own variant is a condition as any other. The fewest props first, as expand lays them.
  // `fixed`: the pointer state a copy is drawn at, which the markup never asks. Three that draw together what no two of
  // them do would be missed: a part's fields each take one variant's value, so none is known
  const mergedOf = (id, e, insideAt, fixed) => {
    const none = Object.fromEntries(Object.keys(c.props || {}).map((k) => [k, undefined])), read = (w) => insideAt(id, e, { ...none, ...w }, true);
    const keyOf = (x) => JSON.stringify(x, (k, v) => (k === 'render' && v && v.component ? v.component : v)) || '';
    const sizes = [], met = new Set(), known = [], start = read({}) || {}, rules = [];
    const add = (when, own) => { const k = JSON.stringify(Object.entries(when).sort(([x], [y]) => (x < y ? -1 : 1))); if (!met.has(k)) { met.add(k); (sizes[Object.keys(when).length] ||= []).push({ when, own }); } };
    const held = (parts.get(id) || {}).pointerHeld;
    for (const v of variantsNaming(id)) {
      if (!meets(fixed, v.when || {})) continue;
      // (a part held for a pointer state is drawn as that state places it: what that state's variants name beside it)
      const when = Object.fromEntries(Object.entries(v.when || {}).filter(([k, x]) => !(k in fixed) && !(held && pointerWords(c, { [k]: x }))));
      if (!pointerWords(c, when)) add(when, true);
    }
    for (let i = 0; i < sizes.length; i++) for (const { when, own } of sizes[i] || []) {
      const test = simplified(testOf(when), here);
      if (test === FALSE) continue;
      const got = read(when), was = Object.assign({}, start, ...rules.filter((r) => holdsAt(r.when, when)).map((r) => r.set));
      // (null where the part is not drawn there: nothing to hold anything)
      const set = got ? Object.fromEntries([...new Set([...Object.keys(was), ...Object.keys(got)])].filter((k) => keyOf(was[k]) !== keyOf(got[k])).map((k) => [k, got[k]])) : {};
      if (Object.keys(set).length) rules.push({ when, test, set });
      else if (!own) continue;
      // (read as the props' defaults draw it too, for what that reading says in the gap list)
      insideAt(id, e, when);
      for (const x of known) if (meets(x, when) && !holdsAt(x, when)) add({ ...x, ...when }, false);
      known.push(when);
    }
    const lit = (x) => { const [kept, gone] = [true, false].map((y) => Object.entries(x).filter(([, v]) => (v !== undefined) === y)); return `{ ${[...gone.map(([k]) => `${str(k)}: undefined`), ...(kept.length ? [partsLit(Object.fromEntries(kept)).slice(2, -2)] : [])].join(', ')} }`; };
    if (!rules.length) return Object.keys(start).length ? partsLit(start) : null;
    return `{ ${[...(Object.keys(start).length ? [partsLit(start).slice(2, -2)] : []), ...rules.map((r) => (r.test === TRUE ? `...${lit(r.set)}` : `...((${whenCode(r.test)}) && ${lit(r.set)})`))].join(', ')} }`;
  };
  // (`copy`: a pointer state's copy of it, to-code's pointerWithOf: the name that state gives it said on that copy, the
  // variants at another value of it never holding there, as foreignAttrs says its props)
  const nameAttr = (id, copy = null) => {
    const nm = ((parts.get(id) || {}).e || {}).name, ck = copy && copy !== 'rest' && copied.get(id).key;
    const atCopy = (v) => (!copy ? v : pointerWords(c, v.when) && !(ck && ck in (v.when || {})) ? null : atCopyOf(ck, copy)(v));
    // (adds count where any add names the part otherwise or any variant renames it: an add after a rename gives back
    // its own name there)
    // (stacked before the copy takes its state key out of a `when`, as foreignAttrs: the design's order, not the copy's)
    const raw = c.variants || [], vs = [...raw.filter((v) => !v.combination), ...stacked(raw.filter((v) => v.combination))].map(atCopy).filter(Boolean);
    const addNamed = vs.some((v) => (v.add && v.add[id] && (v.add[id].name ?? '') !== (nm ?? '')) || (v.set && `${id}.name` in v.set));
    const sets = vs.filter((v) => (v.set && `${id}.name` in v.set) || (addNamed && v.add && v.add[id]));
    const code = byVariant(sets, (v) => lang.str((v.set && `${id}.name` in v.set ? v.set[`${id}.name`] : v.add[id].name) || ''), lang.str(nm || ''));
    return code ? [['data-figma-name', { code }]] : nm ? [['data-figma-name', { lit: nm }]] : [];
  };
  // (a part in an instance a variant detaches: the hook the sheet styles it by there, detachedHost)
  const detachedHook = (id) => {
    if (!detachedHost(c, id)) return null;
    const last = selectorOf(c, n, id, Object.assign((name, key = null) => placedOf(library, { component: name, key }), { library }), library).split(' > ').pop();
    // (a numbered copy's hook is its first's, the sheet counting it among those: partSelector's :nth-child)
    const m = n.element ? /^\[data-part="([^"]+)"\](?::nth-child\([^)]*\))?$/.exec(last) : /^\.([\w-]+)(?::nth-child\([^)]*\))?$/.exec(last);
    if (!m) gaps.push(`${partName(id)}: inside ${partName(detachedHost(c, id))}, which a variant detaches, the sheet reaches it by ${last}, no hook the markup can draw: drawn by its own name, which nothing styles or reads`);
    return m && [n.element ? 'data-part' : 'className', { lit: m[1] }];
  };
  const hook = (id, copy = null) => [detachedHook(id) || (n.element ? ['data-part', { lit: seg(id) }] : ['className', { lit: n.part(seg(id)).slice(1) }]), ...nameAttr(id, copy), ...modeAttrs(id), ...foreignAttrs(id, copy), ...(copy ? [['data-pointer', { lit: copy }]] : [])];
  // another library's instance drawn open (openForeign): the component it is, its key and the props it is given, as the
  // design places it, so a reading gives the instance back (from-code foreignAsInstance); each as the variants change them, in
  // the order expand applies them, a combination last
  // (`copy`: a pointer state's copy of it, to-code's pointerWithOf: the variants at that state said by their other props,
  // those at any other value of it never holding there)
  const foreignAttrs = (id, copy = null) => {
    const e = ((parts.get(id) || {}).e) || {}, ck = copy && copy !== 'rest' && copied.get(id).key;
    const atCopy = (v) => (pointerWords(c, v.when) && !(ck && ck in (v.when || {})) ? null : atCopyOf(ck, copy)(v));
    const vs = c.variants || [], order = [...vs.filter((v) => !v.combination), ...stacked(vs.filter((v) => v.combination))].map(atCopy).filter(Boolean);
    const at = (v, f) => (v.set && `${id}.${f}` in v.set ? { x: v.set[`${id}.${f}`] } : v.add && v.add[id] ? { x: v.add[id][f] } : null);
    if (!e.foreign) return [];
    const attr = (f, name, say) => {
      // (none where every variant gives the base's own: an instance only variants add says it once)
      const sets = order.filter((v) => at(v, f)), code = sets.some((v) => say(at(v, f).x) !== say(e[f])) && byVariant(sets, (v) => lang.str(say(at(v, f).x)), lang.str(say(e[f])));
      return code ? [[name, { code }]] : say(e[f]) ? [[name, { lit: say(e[f]) }]] : [];
    };
    return [...attr('component', 'data-component', (x) => (typeof x === 'string' ? x : '')), ...attr('key', 'data-key', (x) => (typeof x === 'string' ? x : '')), ...attr('with', 'data-with', (w) => (w && typeof w === 'object' && Object.keys(w).length ? JSON.stringify(w) : ''))];
  };
  const named = (key) => props.find((x) => x.key === key);
  // what the parts around the one being drawn already say, so nothing under them asks it again
  let here = EVERYWHERE;
  const within = (t, draw) => { const was = here; here = knowing(here, t); try { return draw(); } finally { here = was; } };
  const testOf = (when) => testAt(c, props, when, lang);
  // a value each variant says in turn over `base`, the later variant first: the choice that picks it, and its code alone,
  // null where no variant the markup can test says another
  const saidBy = (sets, base) => choice(sets.map(([when, code]) => [testOf(when), code]).reverse(), base, here);
  const byVariant = (sets, valueOf, base) => { const { code } = saidBy(sets.map((v) => [v.when, valueOf(v)]), base); return code === base ? null : code; };
  // the project's own icon drawn through its icon component (ownIconOf): the call, its glyph's name `name` where a prop
  // gives it (the caller's), else each variant's set's, and its size each variant's, the later variant first, as
  // foreignAttrs says the props
  // (each variant's value of `f`, the later variant first, as foreignAttrs says the props)
  const ownPick = (own, f) => {
    const vs = own.at.slice(1), byV = new Map(vs.map((x) => [x.v, x])), order = [...vs.filter((x) => !x.v.combination), ...stacked(vs.filter((x) => x.v.combination))].map((x) => x.v);
    const base = f(own.at[0]), got = saidBy(order.map((v) => [v.when, lang.str(f(byV.get(v)))]), lang.str(base));
    return got.picked ? got : { lit: own.at.map(f).find((x) => lang.str(x) === got.code) };
  };
  const ownIconCall = (own, name = null) => {
    return { snippet: own.call.snippet, args: [[own.call.name, name ? { code: name } : ownPick(own, (x) => x.stem)], [own.call.size, ownPick(own, (x) => x.size)]] };
  };
  // the project's own icon drawn in place (ownIconOf, `inline`): its stored SVG, the file each variant's set and Size
  // name, under the mark that says the component, its key (data-key) and its Size (data-with), which a reading takes
  // back as that instance (from-code glyphBox, markWithRead); one tree for both languages, React's attribute names
  // camelCased as JSX spells them, the glyph hidden from assistive tech as a vector's is. Its size is the mark's, the
  // placed layer's box the sheet gives it as every placed instance's: the file's own width and height (its export's,
  // 24 where the design places it at 18, 20, 32 or 40) give way to the whole mark, a block so no line box moves it,
  // over the file's viewBox (its width and height where it states none), so the glyph scales to the box; marked
  // data-own-icon, which a reading takes as one mark drawn whole (from-code ownIconsRead, eval.mjs inPlaceOf)
  const jsxName = (k) => (/^(data|aria)-/.test(k) ? k : k === 'class' ? 'className' : k.replace(/[-:]([a-z])/g, (_, x) => x.toUpperCase()));
  const svgNode = (t, root = true) => {
    const own = new Map(t.attrs.map(([k, v]) => [k, v.lit])), box = !own.has('viewBox') && [own.get('width'), own.get('height')].every((x) => /^\d+(\.\d+)?$/.test(x || '')) ? [['viewBox', { lit: `0 0 ${own.get('width')} ${own.get('height')}` }]] : [];
    const attrs = root ? [...t.attrs.filter(([k]) => k !== 'width' && k !== 'height' && k !== 'display' && k !== 'aria-hidden' && k !== 'data-own-icon'), ...box, ['width', { lit: '100%' }], ['height', { lit: '100%' }], ['display', { lit: 'block' }], ['aria-hidden', { lit: 'true' }], ['data-own-icon', { lit: true }]] : t.attrs;
    return { tag: t.tag, attrs: attrs.map(([k, v]) => [jsx ? jsxName(k) : k, v]), children: t.children.map((x) => svgNode(x, false)) };
  };
  const ownIconInline = (own, I) => {
    const file = ownPick(own, (x) => x.file), files = [...new Set(own.at.map((x) => x.file))].filter((f) => file.code && file.says.includes(lang.str(f)));
    const children = file.code ? files.map((f) => ({ when: `(${file.code}) === ${lang.str(f)}`, node: svgNode(I.svg(f)) })) : [svgNode(I.svg(file.lit))];
    const key = own.at.some((x) => x.key) ? ownPick(own, (x) => x.key || '') : null;
    return { key, children };
  };
  // a text's words: its property's, else its own, else, where a variant puts it back with other words (a label's * that
  // reads Optional when not required), those there, the later variant first
  // one text two string props set (a placeholder, and the value a variant shows instead): the one no variant swaps in,
  // and each variant's own where it is drawn (textOf, wordsFrom)
  const boundOf = (id, e, words = []) => {
    const xs = props.filter((y) => y.type === 'string' && !y.input && (y.p.sets || []).includes(id));
    if (!xs.length) return null;
    const swapped = (w) => xs.find((y) => `{${y.key}}` === w);
    const first = xs.find((y) => `{${y.key}}` === e.content) || xs.find((y) => !words.some(([, w]) => swapped(w) === y)) || xs[0];
    // (a literal the text holds where every prop setting it is swapped in by a variant, a date field's "Select a
    // date", is drawn as it stands where none is)
    // (and where a pointer state swaps it in, a label whose prop drives it only at one size's focus: pointerWordsOf, the
    // rest's span drawing the literal and that state's span the prop where it holds)
    const pointerSays = spoken.has(id) ? [...spoken.get(id).at.values()].flat() : [];
    const literal = e.content && !/^\{[^}]*\}$/.test(e.content) && xs.every((y) => [...words, ...pointerSays].some(([, w]) => swapped(w) === y));
    return { swapped, first, literal };
  };
  // which prop a text's words are, as textOf draws them, said on the text (data-words-of, the code prop's name), where
  // another string prop holds the same words by default (a field's value and its suffix, both Label): there the words
  // alone do not say which, and a reading took the design's word for it. None where the words are the text's own, or
  // no prop it draws shares its words. Where it cannot be said (a choice by variant in PHP, words a pointer state
  // changes), a gap: the reading binds those by the design's word
  const tiedGap = (id) => { const g = `${partName(id)}'s words are one of two props of the same words, and the markup cannot say which here: a reading binds them by the design's word`; if (!gaps.includes(g)) gaps.push(g); return []; };
  // (by the words each draws: its default, else its layer's own, else none, so two with no default stated, both drawing
  // no words, are tied too)
  // (none stated is none drawn, never '' taken for it: two such are tied as two of the same words are)
  const drawn = (y) => (typeof y.default === 'string' ? y.default : null);
  const tied = (y) => y.type === 'string' && props.some((z) => z !== y && z.type === 'string' && drawn(z) === drawn(y));
  // (words that are another prop's, one that sets this text nowhere, are no words of its own)
  const ownWords = (words, swapped) => words.filter(([, w]) => swapped(w) || !/^\{.*\}$/.test(w));
  const wordsFrom = (id, e, words = []) => {
    const bound = boundOf(id, e, words);
    if (!bound) return [];
    const { swapped, first, literal } = bound;
    if (![...(literal ? [] : [first]), ...words.map(([, w]) => swapped(w)).filter(Boolean)].some(tied)) return [];
    const { code, picked } = saidBy(ownWords(words, swapped).map(([when, w]) => [when, swapped(w) ? lang.str(swapped(w).name) : 'null']), literal ? 'null' : lang.str(first.name));
    if (code === 'null') return [];
    return picked ? (lang.php ? tiedGap(id) : [['data-words-of', { code }]]) : [['data-words-of', { lit: props.find((y) => lang.str(y.name) === code).name }]];
  };
  const textOf = (id, e, words = []) => {
    // words a pointer state draws (a field's "Search" at focus) where the markup cannot hold them beside the rest's
    // (pointerWordsOf: a placed component's text, an input, a state with no pseudo-class): a gap, never a silent drop
    // (and words that change at a hover or a focus change what the control is called there: said, for frontend-build)
    if (spoken.has(id)) { const at = [...spoken.get(id).at.keys()].filter((v) => /hover|focus/.test(pseudoClasses(settings)[v] || '')); const g = `${partName(id)}'s words change at ${at.join(' and ')}, and its accessible name with them: frontend-build's to judge`; if (at.length && !gaps.includes(g)) gaps.push(g); }
    if ((parts.get(id) || {}).pointerWords && !spoken.has(id)) gaps.push(`${partName(id)}'s words change at a pointer state: frontend-build's to add, or the design's to drop`);
    const bound = boundOf(id, e, words);
    if (bound) {
      const { swapped, first, literal } = bound;
      // (and words of its own a variant gives it, a status label's "Incomplete" beside the props' words: a literal stays
      // one where it equals a prop's default too, as the design unbound the text there, so the caller's words do not
      // reach it)
      // (`given`: drawn only where there are words. Figma's text property always has a default, so one with none was not
      // recorded, derive's text-default gap, and the text's own box stands)
      return { code: saidBy(ownWords(words, swapped).map(([when, w]) => [when, swapped(w) ? ref(swapped(w).name) : lang.str(w)]), literal ? lang.str(e.content) : ref(first.name)).code, given: [first, ...words.map(([, w]) => swapped(w))].every((x) => !x || x.default !== undefined) };
    }
    const code = byVariant(words.map(([when, w]) => ({ when, w })), ({ w }) => lang.str(w), lang.str(e.content || ''));
    return code ? { code } : { lit: e.content || '' };
  };
  // a part's variable modes, each under the attribute the token build writes it as (tools/tokens/modes.cjs): its own,
  // else what a variant sets, the later variant first; one a variant leaves unset is empty there, which no mode matches
  const modeAttrs = (id) => {
    const e = id === 'root' ? (c.anatomy || {}).root || {} : ((parts.get(id) || {}).e || {});
    // (as expand() layers them: a combination last, over the rest)
    // (and a part only variants draw, where they draw it with different modes, a flag's close button toned only at one
    // appearance: each variant's own, the modes its add gives, none where it gives none)
    // (a variant that adds the part again gives it the modes it names, none where it names none, a base part's too,
    // where no variant sets them as much: the add replaces the part whole, as expand applies it, a form message's icon
    // toned only where it is valid)
    const setAny = (c.variants || []).some((v) => v.set && `${id}.modes` in v.set && !pointerWords(c, v.when));
    const own = (v) => id !== 'root' && (v.add || {})[id] && !pointerWords(c, v.when);
    const apart = setAny || (c.variants || []).some((v) => own(v) && !MODES.sameModes(v.add[id].modes, e.modes));
    const named = (c.variants || []).filter((v) => (v.set && `${id}.modes` in v.set) || (apart && own(v)))
      .map((v) => (v.set && `${id}.modes` in v.set ? v : { ...v, set: { [`${id}.modes`]: v.add[id].modes || {} } }));
    const sets = [...named.filter((v) => !v.combination), ...stacked(named.filter((v) => v.combination))];
    // (modes a pointer state sets, a card's at focus: the markup's attributes, which no pointer state changes; the sheet
    // sets them there where the token build declares each (to-code's pointerModesOf), else a gap)
    if (sets.some((v) => pointerWords(c, v.when)) && !pointerModesOf(c, settings).has(id)) gaps.push(`${partName(id)}'s variable modes change at a pointer state: frontend-build's to add, or the design's to drop`);
    // (and a pointer state's variant that adds the part again where no other state draws it, a link's icon at press where
    // its tone takes the icon away: it carries only the modes it says, which the markup holds under the rest of its props,
    // as only that state draws the part there; where the rest draws it at any such combination, it stays the gap)
    const restAt = (w) => Object.fromEntries(Object.entries(w).filter(([k, v]) => !pointerWords(c, { [k]: v })));
    // (every combination of the props variants are chosen by, the variant's own fixed: an interaction prop at each value
    // no pointer state is, a disabled the product sets as much as the default; past 4096 of them, none read and the gap
    // kept)
    const onlyThere = (w) => {
      const fixed = restAt(w), P = c.props || {};
      const ks = [...new Set((c.variants || []).flatMap((v) => Object.keys(v.when || {})))].filter((k) => P[k] && !(k in fixed));
      const valuesOf = (k) => (P[k].type === 'boolean' ? [false, true] : P[k].values || [P[k].default]).filter((v) => !pointerWords(c, { [k]: v }));
      const xs = ks.reduce((acc, k) => (acc.length > 4096 ? acc : acc.flatMap((m) => valuesOf(k).map((v) => ({ ...m, [k]: v })))), [{}]);
      return xs.length <= 4096 && xs.every((x) => !expandAt({ ...D, ...x, ...fixed })[id]);
    };
    const readds = id === 'root' ? [] : (c.variants || []).filter((v) => (v.add || {})[id] && pointerWords(c, v.when) && Object.keys(restAt(v.when)).length && onlyThere(v.when))
      .map((v) => ({ when: restAt(v.when), set: { [`${id}.modes`]: v.add[id].modes || {} } }));
    sets.push(...readds);
    const keys = new Set([...Object.keys(e.modes || {}), ...sets.flatMap((v) => Object.keys(v.set[`${id}.modes`] || {}))]);
    // (on a placed instance, unset is no attribute at all (null, which h() leaves out): its component's own mode stands
    // there, as an instance with no mode override keeps its component's)
    const none = e.kind === 'instance' && !lang.php ? 'null' : lang.str('');
    const said = (m) => (m && m !== '' ? lang.str(m) : none);
    return [...keys].sort().map((k) => {
      const code = byVariant(sets, (v) => said((v.set[`${id}.modes`] || {})[k]), said((e.modes || {})[k]));
      return [MODES.attribute(k), code ? { code } : { lit: (e.modes || {})[k] || '' }];
    }).filter(([, v]) => !(e.kind === 'instance' && !lang.php && v.lit === ''));
  };
  // what this component sets inside a placed instance that no prop of it carries (insideOf), as each combination draws
  // it: the placed component's third argument, `parts` (a web component's alone: React and a snippet keep the gap)
  const withParts = !jsx && !lang.php;
  const carried = new Set(), mainOf = (name, key) => placedOf(library, { component: name, key });
  const D = variantDefaults(c), vs0 = c.variants || [];
  const expanded = new Map(), expandAt = (w) => { const k = JSON.stringify(w); if (!expanded.has(k)) expanded.set(k, expand(c, w)); return expanded.get(k); };
  // (`quiet`: read at props no caller can give, so nothing it meets is said, and null where the part is not drawn)
  const insideOfAt = (id, e, when, quiet = false) => {
    let a = expandAt({ ...D, ...when });
    // (one the markup holds only for a pointer state (partsOf `pointerHeld`: a menu list drawn while open, the design
    // opening it only at focus), at the values it holds: its insides as the design sets them at the state that places
    // it (its `pointerAdds`). Never where `when` names a pointer state already (a copy for that state, pointerWithOf):
    // what it draws there is that state's)
    const ptr = (k, x) => ((c.props || {})[k] || {}).role === 'interaction' && (c.props[k].pointer || []).includes(x);
    const held = (parts.get(id) || {}).pointerHeld && parts.get(id).pointerAdds;
    if (!a[id] && held && !Object.entries(when).some(([k, x]) => ptr(k, x))) {
      const at = held.flatMap((w) => Object.entries(w).filter(([k, x]) => ptr(k, x)).map(([k, x]) => ({ ...when, [k]: x }))).find((w) => expandAt({ ...D, ...w })[id]);
      if (at) { when = at; a = expandAt({ ...D, ...when }); }
    }
    if (!a[id] || a[id].kind !== 'instance' || placedOf(library, a[id]) !== placedOf(library, e)) return quiet ? null : {};
    // (a numbered copy's look too: no sheet rule reaches inside one, to-code's copySelector)
    const copied = !!copyOf(c, id) || Object.keys(a).some((k) => k !== id && copyOf(c, k) === id);
    // (the layers inside it whose modes a variant drawn here takes away: set to none)
    const w = { ...D, ...when }, modesTaken = new Set((c.variants || []).filter((v) => Object.entries(v.when || {}).every(([k, x]) => w[k] === x))
      .flatMap((v) => Object.entries(v.set || {}).filter(([k, m]) => /\.modes$/.test(k) && (m == null || !Object.keys(m).length)).map(([k]) => k.slice(0, -'.modes'.length))));
    return insideOf(a, id, mainOf, { whole: wholeIn(a, mainOf), seen: quiet ? new Set() : carried, library, lang, settings, sheet: !copied, opened: foreignOpened(c, library), modesTaken, gaps: quiet ? [] : gaps, unsaid: quiet ? [] : unsaid });
  };
  // (`host`: the attributes of the part it takes the place of, its hook, said first so the node's own name stays)
  const nodeLit = (x, host = null) => {
    const attrs = `{ ${[...(host ? [`...${host}`] : []), ...Object.entries(x.attrs || {}).filter(([k]) => !(host && k === 'data-part')).map(([k, v]) => `${str(k)}: ${str(v)}`)].join(', ')} }`;
    if (x.render) { const name = Object.keys(library).find((k2) => library[k2] === x.render) || x.render.component; if (!isSelf(x.render, c)) used.add(name); return `${nameIn(x.render)}({ ${Object.entries(x.props || {}).map(([p, l]) => `${IDENT.test(p) ? p : str(p)}: ${str(l)}`).join(', ')} }, ${attrs})`; }
    return `h(${str(x.tag)}, ${attrs}${x.text !== undefined ? `, ${str(x.text)}` : ''}${(x.kids || []).map((k) => `, ${nodeLit(k)}`).join('')})`;
  };
  const partsLit = (x) => `{ ${Object.entries(x).map(([k, v]) => `${str(k)}: { ${[
    ...(v.hidden ? [`hidden: ${str(v.hidden)}`] : []),
    ...(v.render && v.render.node ? [`render: (_, host) => ${nodeLit(v.render.node, 'host')}`] : []),
    ...(v.render && v.render.icon ? [`render: (_, host) => h("span", { ...host, "data-icon": ${str(v.render.icon)}, ${Object.entries(v.render.attrs || {}).map(([k, x]) => `${str(k)}: ${str(x)}, `).join('')} })`] : []),
    ...(v.render && !v.render.icon && !v.render.node ? (() => { const name = Object.keys(library).find((k2) => library[k2] === v.render) || v.render.component; if (!isSelf(v.render, c)) used.add(name); return [`render: ${nameIn(v.render)}`]; })() : []),
    ...(v.props ? [`props: { ${Object.entries(v.props).map(([p, l]) => `${IDENT.test(p) ? p : str(p)}: ${str(l)}`).join(', ')} }`] : []),
    ...(v.parts ? [`parts: ${partsLit(v.parts)}`] : []),
    ...(v.content !== undefined ? [`content: ${str(v.content)}`] : []),
    ...(v.add ? [`add: [${v.add.map((x) => `{ at: ${x.at}, node: ${nodeLit(x.node)} }`).join(', ')}]`] : []),
    ...(v.attrs ? [`attrs: { ${Object.entries(v.attrs).map(([p, l]) => `${str(p)}: ${str(l)}`).join(', ')} }`] : []),
    ...(v.host ? [`host: { ${Object.entries(v.host).map(([p, l]) => `${str(p)}: ${str(l)}`).join(', ')} }`] : []),
  ].join(', ')} }`).join(', ')} }`;
  // (the most particular variant that holds first, each as the whole combination draws there; the defaults' last; never a
  // pointer state's, which no markup holds)
  // every combination of the props a variant names, where they are few enough (a pointer state's values left out, which
  // no markup holds): each combination as it draws, since variants that hold together draw what neither does alone
  // (past that many, the same values merged at run time instead, mergedOf: the count picks how it is written, never what)
  const axesOf = (() => {
    const keys = [...new Set(vs0.flatMap((v) => Object.keys(v.when || {})))].filter((k) => props.some((y) => y.key === k));
    const vals = (k) => { const p = c.props[k] || {}; return p.type === 'boolean' ? [false, true] : p.type === 'enum' ? (p.values || []).filter((v) => !(p.pointer || []).includes(v)) : null; };
    if (keys.some((k) => !vals(k))) return null;
    let combos = [{}];
    for (const k of keys) { combos = combos.flatMap((x) => vals(k).map((v) => ({ ...x, [k]: v }))); if (combos.length > 1024) return null; }
    return { keys, combos };
  })();
  // (`copy`: a pointer state's copy of it, to-code's pointerWithOf, whose insides are drawn at that state)
  const partsCode = (id, e, copy = null) => {
    const ck = copy && copy !== 'rest' && copied.get(id).key, insideAt = (i, x, w, quiet) => insideOfAt(i, x, ck ? { ...w, [ck]: copy } : w, quiet);
    const base = insideAt(id, e, {});
    // (a placed render compared by its component, an icon's mark by all it carries: its look and modes)
    const keyOf = (x) => JSON.stringify(x, (k, v) => (k === 'render' && v.component ? v.component : v)), same = (x, y) => keyOf(x) === keyOf(y);
    if (axesOf) {
      // (looked up by the combination, the one most combinations draw the fallback)
      const got = axesOf.combos.map((w) => [w, insideAt(id, e, w)]), counts = new Map();
      for (const [, x] of got) { const k = keyOf(x); counts.set(k, (counts.get(k) || 0) + 1); }
      const top = [...counts].sort((x, y) => y[1] - x[1])[0][0], most = got.find(([, x]) => keyOf(x) === top)[1];
      const rest = got.filter(([, x]) => !same(x, most));
      if (!rest.length) return Object.keys(most).length ? partsLit(most) : null;
      const names = axesOf.keys.map((k) => ref(props.find((y) => y.key === k).name));
      // (each different one written once, the combinations naming it by its place)
      const kinds = [most];
      const at = (x) => { let i = kinds.findIndex((y) => same(x, y)); if (i < 0) { kinds.push(x); i = kinds.length - 1; } return i; };
      const table = rest.map(([w, x]) => `${lang.str(axesOf.keys.map((k) => String(w[k])).join('|'))}: ${at(x)}`).join(', ');
      return `[${kinds.map(partsLit).join(', ')}][({ ${table} })[[${names.join(', ')}].join("|")] ?? 0]`;
    }
    return mergedOf(id, e, insideAt, ck ? { [ck]: copy } : {});
  };
  const busy = props.find((x) => x.busy && x.busy.length);
  const busyCode = busy && busy.busy.map((v) => `${ref(busy.name)} === ${lang.str(v)}`).join(' || ');
  // what disables the control: its Disabled boolean, and each value of a state ruled as its own `disabled`, which
  // else only looks disabled and still clicks (code-standard rule 9)
  const disables = entryOf(c) || takes(nativeOf(c), 'disabled');
  const ruledOff = props.filter((x) => x.attr && x.values).flatMap((x) => disabledValues(c.props[x.key], x.key, settingsOfContract(c)).filter((v) => x.values.includes(v)).map((v) => ({ name: `${x.name} ${v}`, code: `${ref(x.name)} === ${lang.str(v)}` })));
  const nativeOff = [...props.filter((x) => x.native).map((x) => ({ name: x.name, code: ref(x.name) })), ...(disables || role ? ruledOff : [])], offCode = nativeOff.map((x) => x.code).join(' || ');
  // a part turned a quarter in some combination (to-code turnedParts) is drawn inside its wrapper, the box its turn is
  // laid out by, in every combination: where it is not turned so, the sheet makes the wrapper no box (display: contents)
  const turned = turnedParts(c);
  /* A placed component in the cell its row holds it in (to-code cellOf): the cell carries what its page asks of the part, the
     component its own. Its copies for a pointer state stand in one cell, the sheet showing one. */
  const inCell = (id, tag, got, own = null) => {
    if (!got) return got;
    const said = own || (() => askedOf(id, asks.parts[id], tag)), el = (children) => ({ tag, attrs: [['data-part-cell', { lit: seg(id) }], ...said(children[0])], children });
    const list = [].concat(got), bare = (x) => (x.node && 'when' in x ? x.node : x), wrap = (xs) => (xs[0].comment ? xs[0] : xs[0].node && 'when' in xs[0] ? { ...xs[0], node: el(xs.map(bare)) } : el(xs.map(bare)));
    return copied.has(id) ? wrap(list) : list.map((x) => wrap([x]));
  };
  /* What a cell says that its row writes round a component drawn in an element of its own (to-code hostCellOf): what the
     component's own kind asks of the element it would be, its states from the props it is given here, or that its caller
     gives it over them (`parts`, dom.js placed). */
  const cellAsks = (id, tag, placed) => (x) => {
    const m = opened(placed, library), ask = kindAsks(m).parts.root || asks.parts[id]; if (!ask) return [];
    const own = propsOf(m, library, lang, settings).filter((y) => !y.caller), given = new Map((x && x.attrs) || []), key = x && x.key;
    const word = (v) => (typeof v === 'string' ? lang.str(v) : String(v));
    const asGiven = (y) => { const g = given.get(y.name), v = g && g.lit !== undefined ? g.lit : y.default; const code = g && g.code !== undefined ? `(${g.code})` : null; return key ? { code: `(parts[${lang.str(key)}]?.props?.${y.name} ?? ${code || word(v)})` } : code ? { code } : { lit: v }; };
    return askedOf(id, ask, tag, [], { row: m, props: own, asGiven });
  };
  /* What a component's own rows straight in its table stand in, a run of them at a time (to-code rowGroupsOf). */
  const groups = rowGroupsOf(c, n, heldOf(library));
  const grouped = (pairs) => {
    const out = [];
    for (const [id, xs] of pairs) {
      const tag = groups.get(id), last = out.at(-1);
      if (!tag || !xs.length) { out.push(...xs.map((x) => ({ x }))); continue; }
      if (last && last.tag === tag) last.x.children.push(...xs); else out.push({ tag, x: { tag, attrs: [['data-part-rows', { lit: true }], ['role', { lit: implicitRole(tag, rolesOf()) }]], children: [...xs] } });
    }
    // (a group whose every row is drawn only sometimes is written only where one is: a row group holds a row)
    return out.map(({ tag, x }) => {
      const whens = tag && x.children.every((y) => y.when) ? [...new Set(x.children.map((y) => y.when))] : [];
      if (!whens.length) return x;
      return whens.length === 1 ? { when: whens[0], node: { ...x, children: x.children.map((y) => y.node) } } : { when: whens.map((w) => `(${w})`).join(' || '), node: x };
    });
  };
  const node = (part, fill = false) => {
    const cell = !fill && cellOf(c, part.id, heldOf(library)), drawn = drawnNode(part, fill), hosted = !fill && !cell && hostCellOf(c, part.id, n, heldOf(library)), got = cell ? inCell(part.id, cell, drawn) : hosted ? inCell(part.id, hosted, drawn, cellAsks(part.id, hosted, placedOf(library, part.e))) : asks.parts[part.id] ? asPart(part.id, drawn) : drawn;
    if (marked.has(part.id)) tieAt(got, part.id);
    if (!got || fill || !turned.has(part.id)) return got;
    // (a pointer state's copy's wrapper marked with its state too, the sheet showing and hiding it there: to-code's chain)
    const mark = (x) => (x.hook || x.attrs || []).filter(([k]) => k === 'data-pointer');
    const wrap = (x) => (!x || x.comment ? x : x.node && 'when' in x ? { ...x, node: wrap(x.node) } : { tag: control || inline ? 'span' : 'div', attrs: [['data-turn', { lit: partSeg(c, part.id) }], ...mark(x)], children: [x] });
    return Array.isArray(got) ? got.map(wrap) : wrap(got);
  };
  // what a frame holds: where its parts scroll beside one fixed in it (to-code scrollBoxes), those that scroll in one box,
  // at the first one's place, in every combination (where the frame does not scroll, the sheet makes it no box)
  const boxes = scrollBoxes(c);
  /* The attributes a kind's part asks on `el` (null: a box), beside those it has: its type, role and states, each only as
     a source states it, and what the element alone does not do said (roleFor). */
  const tabKey = jsx ? 'tabIndex' : 'tabindex', nothing = jsx ? 'undefined' : 'null';
  /* What its page's selector says the element has at every value, `th[scope=col]`, `a[rel=next]`: an attribute with a word of
     its own. Not whether it has one (`[href]`: its caller's), nor a popover's button's (writeTies). */
  const fixedOn = (ask, el, has) => (el && el === ask.element.value ? Object.entries(ask.attributes.value || {}).filter(([k, v]) => typeof v === 'string' && !has.includes(k) && !k.startsWith('popovertarget')).map(([k, v]) => [k, { lit: v }]) : []);
  /* The keys and focus its page asks that the element drawn does not do itself (nativeKeys), nor, on a placed component, that
     one's own row (`theirs`) says already: the page's script gives them. A popover's are the browser's own
     (https://html.spec.whatwg.org/multipage/popover.html). */
  const keysTold = (id, ask, el, theirs = null) => {
    if ((popoverOf(c) || { popover: [] }).popover.includes(id)) return;
    const moved = !(ask.role.native && interactive(el)) && ask.focus.some((f) => f !== 'self'), known = [...(interactive(el) ? nativeKeys(el, ask.type.value) : []), ...(theirs ? theirs.keys : [])];
    const keys = !theirs && moved ? ask.keys : ask.keys.filter((k) => !known.includes(k));
    if (keys.length || (!theirs && moved)) told(`${id === 'root' ? 'its kind' : `its kind: ${ask.part}`}: ${keys.length ? `its keys (${keys.join(', ')})` : 'where its focus goes'}: the page's script gives them, knowledge/ui/components/${asks.kind}.md`);
  };
  const askedOf = (id, ask, el, has = [], from = undefined) => {
    const at = id === 'root' ? 'its kind' : `its kind: ${partName(id)}`, out = [], rule = roleRule(ask.role.value);
    if (ask.type.value && el === ask.element.value && !has.includes('type')) out.push(['type', { lit: ask.type.value }]);
    const states = statesOn(ask, rule, at, from).filter(([k]) => !has.includes(k));
    const { role: asked, why } = roleFor(ask, el, [...has, ...states.map(([k]) => k), ...(id === 'root' && wrapped && wrapped.checks ? ['aria-checked'] : [])]);
    if (why) told(`${at}: ${why}`);
    // (one of a <table>'s own says its role too: the sheet lays it out, to-code ofTable)
    const role = asked || (!why && ask.role.native && el === ask.element.value && ofTable(el) ? ask.role.value : null);
    if (role && !has.includes('role')) out.push(['role', { lit: role }]);
    // (a state is its role's to have: none on a box whose role is not written)
    if (!why) out.push(...states);
    out.push(...fixedOn(ask, el, [...has, ...out.map(([k]) => k)]));
    // focus: a part that is a tab stop of its own, or one its holder's script moves to, on an element a browser gives none
    if (!why && ask.focus.length && !focusable(el) && !has.includes(tabKey) && ask.focus[0] !== 'active-descendant' && !(ask.focus[0] === 'roving' && holdsRoving(ask))) { const v = ask.focus[0] === 'self' ? 0 : -1; out.push([tabKey, { lit: jsx ? v : String(v) }]); }
    if (!why) keysTold(id, ask, el);
    return out;
  };
  // (a composite, whose items carry the roving tab stop: WAI-ARIA gives its role aria-activedescendant or an orientation)
  const holdsRoving = (ask) => { const r = roleRule(ask.role.value); return !!r && r.props.includes('aria-activedescendant') && !r.context.length; };
  /* The row's States as attributes: `Prop=Value -> aria-x`, "true" where the prop is that value and "false" elsewhere;
     `aria-x=token`, the token there and no attribute elsewhere. */
  // (the element it is where its kind's page gives it another by a prop it has, formOf)
  const form = formOf(c);
  const statesOn = (ask, rule, at, from = { row: c, props }) => {
    const by = new Map();
    for (const { prop, value, attr } of ask.states.stated) {
      const [name, token = 'true'] = attr.split('='), say = `${prop}${value === null ? '' : `=${value}`} → ${attr}`;
      // (the state its input holds, written as its own attribute below)
      if (wrapped && props.some((y) => y.checks && (y.key === prop || y.p.figma === prop)) && CHECKED.test(attr)) continue;
      if (!name.startsWith('aria-')) { told(`${at}: its States say ${say}, the element's own state and no attribute: frontend-build's to give`); continue; }
      if (rule && ![...rule.requiredProps, ...rule.props].includes(name)) { told(`${at}: its States say ${say}, which a ${ask.role.value} does not take (aria-query): not written`); continue; }
      const xs = from.props.filter((y) => !y.caller && (y.key === prop || y.p.figma === prop)), x = xs.length === 1 ? xs[0] : null;
      const lit = !x ? null : x.type === 'boolean' ? (value === null ? true : /^(true|false)$/i.test(value) ? /^true$/i.test(value) : null) : x.type === 'enum' && value !== null ? (x.p.values || []).find((v, i) => ((x.p.figmaValues || [])[i] ?? figmaWord(v)) === value) : null;
      if (lit === null || lit === undefined || (x.type === 'enum' && !x.values.includes(lit))) { told(`${at}: its States say ${say}, and no one prop in code has that value${(from.row.props[prop] || {}).role === 'interaction' ? ' (a pointer state is the browser\'s)' : ''}: not written`); continue; }
      // (a placed component's prop is a value given it here, known as it is written, or an expression)
      const now = from.asGiven ? from.asGiven(x) : { code: ref(x.name) };
      const cond = now.code === undefined ? now.lit === lit : x.type === 'boolean' ? (lit ? now.code : `!${now.code}`) : `${now.code} === ${lang.str(lit)}`;
      by.set(name, [...(by.get(name) || []), [cond, token]]);
    }
    return [...by].flatMap(([name, all]) => {
      const known = all.find(([cond]) => cond === true), xs = all.filter(([cond]) => cond !== false), no = all.some(([, v]) => v === 'true');
      // (a number's token, aria-level=1, is a number to React's types)
      const word = (v) => (jsx && /^\d+$/.test(v) ? Number(v) : v);
      if (known) return [[name, { lit: word(known[1]) }]];
      if (!xs.length) return no ? [[name, { lit: 'false' }]] : [];
      const off = no ? lang.str('false') : null;
      const code = xs.reduceRight((rest, [cond, v]) => `${cond} ? ${typeof word(v) === 'number' ? v : lang.str(v)} : ${/\?/.test(rest) && lang.php ? `(${rest})` : rest}`, off || (lang.php ? 'null' : nothing));
      const on = xs.filter(([, v]) => v === 'true').map(([cond]) => cond); // (what turns it on, for sayOff to join)
      return [[name, { code, ...(lang.php && !off && { when: xs.map(([cond]) => cond).join(' || ') }), on }]];
    });
  };
  /* A tied layer as its kind's part: the attributes on the element drawn; on a placed component, only what its own kind
     does not say, passed down to its element. */
  const asPart = (id, got) => {
    // (what its caller alone says of it, and what it is tied to once all is drawn: a role that requires either has it)
    const said = names.filter((y) => y.part === id && y.attr), owed = [...said.map((y) => y.attr), ...(ties.opens.some((x) => x.controls && x.from.includes(id)) ? ['aria-controls'] : [])];
    const saidOn = (x) => said.map((y) => [y.attr, lang.php && !x.placed ? { code: ref(y.name), when: `${ref(y.name)} != null` } : { code: ref(y.name) }]);
    const ask = asks.parts[id], on = (x) => {
      if (!x || x.comment || (!x.tag && !x.placed && !x.node)) return x;
      if (x.node && 'when' in x) return { ...x, node: on(x.node) };
      if (x.placed) {
        const mine = opened(x.placed, library), theirs = kindAsks(mine).parts.root, el = reachedOf(mine), given = [...x.attrs.map(([k]) => k), ...owed];
        // (an attribute whose name is a prop's of its own, a card's Role, would set that prop: said, never written over it)
        const free = (list) => list.filter(([k]) => { const held = holdsName(propsOf(mine, library, lang, settings), k); if (held) told(`its kind: ${partName(id)}: ${k} is a prop of ${x.placed.component}'s own in code, so its element's ${k} is not written: that file's to give`); return !held; });
        // (one HTML allows in its parent alone says its role and focus itself: boundRoleOf)
        if (boundRoleOf(el)) return x;
        // (a step button, a native control its page gives no focus of its own: out of the tab order)
        const still = focusable(el) && !ask.focus.length && !given.includes(tabKey) ? [[tabKey, { lit: jsx ? -1 : '-1' }]] : [];
        // (the button its page says submits, a save: the placed one takes its type as an argument, where no prop has that name)
        if (el === 'button' && ask.element.value === el && ask.type.value && ask.type.value !== 'button' && !given.includes('type') && free([['type']]).length) { still.push(['type', { lit: ask.type.value }]); x = { ...x, own: [...x.own, 'type'] }; }
        // (a role its element has of itself is written by no attribute, so what this place makes of it is: a text field, a combobox)
        const remade = theirs && theirs.role.native && theirs.role.value !== ask.role.value;
        // (a state this one's row gives it, beside those its own row writes)
        const states = theirs && !remade ? statesOn(ask, roleRule(ask.role.value), `its kind: ${partName(id)}`).filter(([k]) => !given.includes(k) && !theirs.states.stated.some((s) => s.attr.split('=')[0] === k)) : [];
        if (theirs && !remade) { keysTold(id, ask, el, theirs); if (theirs.role.value !== ask.role.value) told(`its kind: ${partName(id)} is a ${ask.part}, a ${ask.role.value || 'part of no role'}, and ${x.placed.component}'s own row says ${theirs.role.value || 'no role'}: that row's is written`); const own = [...states, ...still].map(([k]) => k); return { ...x, attrs: [...x.attrs, ...saidOn(x), ...free([...states, ...still, ...fixedOn(ask, el, [...given, ...own, ...Object.keys(theirs.attributes.value || {})])])] }; }
        return { ...x, attrs: [...x.attrs, ...saidOn(x), ...free([...askedOf(id, ask, el, given).filter(([k]) => k !== 'type'), ...still])] };
      }
      // (a mark that is all the component says, named by its caller: a picture, told where it has that name)
      if (said.length && x.attrs.some(([k]) => k === 'aria-hidden')) {
        const y = said[0], r = ref(y.name), rest = x.attrs.filter(([k]) => k !== 'aria-hidden');
        return { ...x, attrs: [...rest, ...(lang.php ? [['role', { code: lang.str(ask.role.value), when: `${r} != null` }], [y.attr, { code: r, when: `${r} != null` }], ['aria-hidden', { code: lang.str('true'), when: `${r} == null` }]] : [['role', { code: `${r} ? ${lang.str(ask.role.value)} : ${nothing}` }], [y.attr, { code: r }], ['aria-hidden', { code: `${r} ? ${nothing} : ${lang.str('true')}` }]])] };
      }
      // (a line drawn between items: its role is all a reader is told of it, so it is told, where the role needs no name)
      if (x.attrs.some(([k]) => k === 'aria-hidden') && ask.asRole && roleRule(ask.asRole) && !ask.states.value.includes('aria-hidden=true') && !roleRule(ask.asRole).accessibleNameRequired && !ask.name.value.length) { const got = askedOf(id, ask, null, x.attrs.map(([k]) => k)); if (got.some(([k]) => k === 'role')) return { ...x, attrs: [...x.attrs.filter(([k]) => k !== 'aria-hidden'), ...got] }; }
      if (x.entry || x.attrs.some(([k]) => k === 'aria-hidden')) return x;
      // (a part its page says is for the eye alone, a label's required mark: out of the name)
      if (ask.states.value.includes('aria-hidden=true')) return { ...x, attrs: [...x.attrs, ['aria-hidden', { lit: 'true' }]] };
      return { ...x, attrs: [...x.attrs, ...saidOn(x), ...askedOf(id, ask, x.tag === layerElement(c, id) ? x.tag : null, [...x.attrs.map(([k]) => k), ...owed])] };
    };
    return Array.isArray(got) ? got.map(on) : on(got);
  };
  const heldNodes = (id, fill = false) => {
    const list = kids.get(id) || [], fixed = boxes.get(id), draw = (ks) => grouped(ks.map((k) => [k.id, [].concat(node(k, fill)).filter(Boolean)]));
    if (!fixed) return draw(list);
    const first = list.findIndex((k) => !fixed.has(k.id)), scrolled = list.filter((k) => !fixed.has(k.id));
    return [...draw(list.slice(0, first)), { tag: control || inline ? 'span' : 'div', attrs: [['data-scroll', { lit: true }]], children: draw(scrolled) }, ...draw(list.slice(first).filter((k) => fixed.has(k.id)))];
  };
  const drawnNode = (part, fill = false) => {
    const { id, e } = part;
    // (`fill`: what this component puts in a placed component's slot, drawn as that slot's content)
    if (part.ring || ((part.inside || part.slotted) && !fill)) return null;
    // (a shape the design draws nothing in: drawn as its box, what it holds said in the gap list, emptyShape)
    if (e.kind === 'graphic' && emptyShape(c, id)) { const g = `${partName(id)}: a shape the design draws nothing in (no fill, stroke or effect): drawn as its box; what it holds (an image a caller gives, or nothing) no source says, frontend-build's to fill`; if (!gaps.includes(g)) gaps.push(g); }
    if (entry && (id === entry.value || id === entry.placeholder)) return id === entry.value || !at(c, entry.value) ? input() : null;
    // (`fill` 'swap': a component this one passes into a placed component's swap, drawn as that content at every
    // combination, the placed component's own sheet showing its swap where it draws it: a select's menu at focus)
    if (part.pointerOnly && fill !== 'swap') { gaps.push(`${partName(id)} is drawn only at a pointer state: the stylesheet's, or frontend-build's to add`); return { comment: `frontend-build: ${partName(id)}, drawn only at a pointer state` }; }
    const { when, unknown } = conditionOf(c, part, props, here, lang), holds = fill === 'swap' && when === FALSE ? TRUE : when;
    if (part.pointerGone) gaps.push(`${partName(id)} is taken away at a pointer state: the stylesheet's, or frontend-build's to take away`);
    if (part.pointerHeld) gaps.push(`${partName(id)} is drawn only at a pointer state: held here, the stylesheet's to show there and hide elsewhere`);
    else if (part.pointerShown && (!part.base || part.removes.length)) gaps.push(`${partName(id)} is also drawn at a pointer state: held here, the stylesheet's to show there and hide elsewhere`);
    if (unknown) gaps.push(`${partName(id)} is drawn by whether the field holds a value: the input's own :placeholder-shown, or frontend-build's to say`);
    if (holds === FALSE) return null;
    return within(holds, () => drawnThere(part, holds, fill));
  };
  const drew = new Set(); // the parts the markup draws, by id
  const drawnThere = drawnThereOf({ c, library, lang, settings, jsx, settingsOf, nameIn, props, ref, names, links, copied, spoken, parts, control, inline, gaps, refuse, used, kids, hook, hereNow: () => here, within, testOf, byVariant, ownPick, ownIconCall, ownIconInline, tiedGap, wordsFrom, textOf, withParts, partsCode, node, heldNodes, drew });
  const figmaWordOf = (k) => (c.props[k] || {}).figma || k;
  // a text entry: one input, its own value the Value text and its ::placeholder the Placeholder (to-code's entryOf)
  // (the part its input is: the component's own where that is an input, else the one the row ties to the entry's layers)
  const entryAsk = entry && [asksInput(c, asks.parts.root) && asks.parts.root, ...[entry.value, entry.placeholder, entry.input, entry.box].map((id) => asks.parts[id])].find((x) => x && ['input', 'textarea'].includes(x.element.value));
  const input = () => {
    const ph = props.find((x) => x.input === 'placeholder');
    // a snippet has no rest to carry the field's value to its input: it is the snippet's own, left out while empty
    const value = lang.php && props.find((x) => x.type === 'value');
    // (a textarea's value is its text, a module's taken from the rest it is passed in; React's takes it as a prop: it has
    // no value attribute, https://html.spec.whatwg.org/multipage/form-elements.html#the-textarea-element)
    const tag = entry.element || 'input', inside = tag === 'textarea', words = !inside || jsx ? null : value ? ref(value.name) : lang.php ? null : 'rest.value';
    const attrs = [...hook('input'), ...(ph ? [['placeholder', { code: ref(ph.name), firm: true }]] : []), ...(value && !inside ? [['value', { code: ref(value.name), filled: true, firm: true }]] : []), ...(words === 'rest.value' ? [['value', { code: 'null', firm: true }]] : []), ...(offCode ? [['disabled', { code: offCode, bool: true, firm: true }]] : []), ...(nameArg && !control && !boxRole ? [callerName()] : [])];
    if (entryAsk) putAsked(attrs, entryAsk === asks.parts.root ? 'root' : entry.value, entryAsk, tag);
    return { tag, control: true, entry: true, attrs, children: words ? [{ code: words }] : [] };
  };
  // the root's hooks: each prop value an attribute (a boolean "true" or "false", as the sheet reads both defaults),
  // Disabled the control's own, a busy state the control's aria-disabled
  // (and a string prop carried as an attribute, `carried`, wherever it is given otherwise than its stated default (one at
  // its default is unstated, as a reading holds it; with none stated, whenever a value is passed), and only on a custom element, whose attributes are its own (HTML, any
  // attribute of no namespace: https://html.spec.whatwg.org/multipage/custom-elements.html#autonomous-custom-element);
  // never as a data- attribute (a class-named element's, or a name HTML takes), which a reading takes for an axis's value)
  const given = (x) => (x.default === undefined ? `${ref(x.name)} != null` : `${ref(x.name)} !== ${lang.str(x.default)}`);
  // (and its modes, save one whose attribute a prop's value has: an element holds an attribute once, and the component's own
  // sheet reads the prop's there. The mode is the prop's value at each it takes, or it is said)
  const valued = props.filter((x) => x.attr), modes = modeAttrs('root').filter(([k]) => {
    const x = valued.find((y) => n.attr(y.key) === k);
    if (!x) return true;
    const key = k.slice(MODES.attribute('').length), whens = [{}, ...(c.variants || []).map((v) => v.when)];
    if (whens.some((w) => (x.type === 'boolean' ? [true, false] : x.values || []).some((v) => (expandAt({ ...D, ...w, [x.key]: v }).root.modes || {})[key] !== String(v)))) gaps.push(`its ${key} mode: ${k} holds its ${x.name} prop's value, so the mode the design sets there has no attribute: frontend-build's to set, or the design's to name apart`);
    return false;
  });
  const hooks = [...valued.map((x) => [n.attr(x.key), x.type === 'boolean' ? { code: lang.php ? `${ref(x.name)} ? 'true' : 'false'` : `String(${ref(x.name)})` } : { code: ref(x.name) }]),
    ...(n.element ? props.filter((x) => x.carried && !n.attr(x.key).startsWith('data-')).map((x) => [n.attr(x.key), lang.php ? { code: ref(x.name), when: given(x) } : { code: `${given(x)} ? ${ref(x.name)} : undefined` }]) : []), ...modes];
  const own = [];
  /* aria-disabled, written once on an element, true wherever anything says so: a Disabled, a value ruled as one, a busy
     state, and what its kind's row states (statesOn). `attrs`: the element's, `on`: each condition; one there is joined. */
  const sayOff = (attrs, ...on) => {
    const at = attrs.findIndex(([k]) => k === 'aria-disabled'), was = at < 0 ? {} : attrs[at][1], all = [...new Set([...on.filter(Boolean), ...(was.on || [])])];
    if (was.lit === 'true' || !all.length) return;
    const code = all.map((x) => (x === busyCode && all.length > 1 ? `(${x})` : x)).join(' || ');
    attrs.splice(at < 0 ? attrs.length : at, 1, ['aria-disabled', { on: all, off: code, ...(lang.php ? { code, bool: 'true' } : { code: jsx ? `${code} || undefined` : `(${code}) ? 'true' : null` }) }]);
  };
  // (what its kind asks of an element, put beside what is written on it: its aria-disabled joined, the rest never twice)
  const putAsked = (attrs, id, ask, el) => { const said = askedOf(id, ask, el, attrs.map(([k]) => k).filter((k) => k !== 'aria-disabled')), off = said.find(([k]) => k === 'aria-disabled'); attrs.push(...said.filter((x) => x !== off || !attrs.some(([k]) => k === 'aria-disabled'))); if (off) sayOff(attrs, ...(off[1].on || [])); return said; };
  // (`type` as a button's kind is a <button>'s alone: an <input>'s is another list, which of it unstated, and an <a>'s or
  // an <ol>'s means something else, https://html.spec.whatwg.org/multipage/indices.html#attributes-3)
  // (each argument the function takes for its element is its own where no prop has that name, `ours`: one that has is the
  // prop's, as code named it, and the element is given what it needs without it)
  const ours = (name) => !holdsName(props, name);
  // (whose an element's attributes may be besides its own: its argument's or its holder's. `box`: said on the box, which
  // where a control or an entry is inside is its holder's alone. Which of its own give way to theirs is to-markup-write's,
  // yieldsBy: `firm` is one that does not, its caller's already read in it or never its caller's to give)
  const givers = (box) => (!box ? ['rest'] : control || entry ? (jsx ? [] : ['host']) : jsx ? ['rest'] : ['rest', 'host']);
  // (a title names it only where no aria-label is given, as aria-labelledby would win over that one)
  const unlessNamed = (x, from) => {
    const value = x.code ?? lang.str(x.lit), none = from.map((g) => (lang.php ? `!isset(${PHP_GIVEN[g]}['aria-label'])` : `${g}["aria-label"] == null`)).join(' && ');
    return !none ? x : lang.php ? { code: value, when: x.when ? `(${x.when}) && ${none}` : none } : { code: `${none} ? ${/ \? /.test(value) ? `(${value})` : value} : ${jsx ? 'undefined' : 'null'}` };
  };
  const typed = control === 'button', takenArg = (name, so) => { if (!ours(name)) gaps.push(`${name}: a prop of its own in code, so its ${control ? `<${control}>` : 'element'}'s ${name} is no argument: ${so}`); };
  if (typed) takenArg('type', 'written button, so no caller makes it submit');
  if (jsx) takenArg('className', 'its class is its own alone');
  if (jsx && entry) takenArg('style', 'none is written');
  if (!lang.php && busyCode) takenArg('onClick', 'the click it refuses while busy is that prop\'s to refuse');
  const rootAsk = !entry || entryAsk !== asks.parts.root ? asks.parts.root : null;
  if (control === 'input' && !(rootAsk && rootAsk.type.value)) gaps.push('its input type: the settings name an <input>, not which kind (a checkbox, a radio button, text), so none is written and the browser takes it for text');
  // busy, a submit button is a plain one, so the form it is in is not sent either
  if (typed) own.push(['type', !ours('type') ? { lit: 'button' } : { code: busyCode ? (lang.php ? `(${busyCode}) ? 'button' : $type` : `${busyCode} ? "button" : type`) : ref('type'), firm: true }]);
  const dis = props.find((x) => x.native);
  // (one in its ARIA role, an option outside a select: the role, its checked state aria-selected, disabled or busy
  // aria-disabled, code-standard rules 9 and 62)
  const checked = role && checkedKey(c) && props.find((x) => x.key === checkedKey(c));
  // (an option focusable by script, tabindex -1, so its Focus variant's :focus-visible can match; the arrow keys its holder's)
  if (role) own.push(['role', { lit: role, firm: true }], ...(role === 'option' ? [[jsx ? 'tabIndex' : 'tabindex', { lit: jsx ? -1 : '-1', firm: true }]] : []), ...(checked ? [['aria-selected', { firm: true, code: lang.php ? `${ref(checked.name)} ? 'true' : 'false'` : `${ref(checked.name)} ? "true" : "false"` }]] : []));
  // (a control whose focus the design does not draw keeps the browser's ring, which to-code leaves it: said)
  const focusAt = focusDrawnAt(c, settings);
  if ((entry || takesFocus(c, 'root', nativeOf(c))) && (!focusAt || focusAt.length)) gaps.push(`its focus: the design draws ${focusAt ? `it only where ${focusAt.map((w) => w.map(([k, v]) => `${k} is ${v}`).join(' and ')).join(', or ')}, so elsewhere` : 'none, so'} the browser's own ring shows: the design's to draw`);
  if (role === 'option') gaps.push(`its listbox's script moves focus and selection by the arrow keys, this one focusable by script alone (tabindex -1): APG listbox, knowledge/code/accessibility.md, *Composite widgets and roving tabindex*`);
  if (role) sayOff(own, ...nativeOff.map((x) => x.code), busyCode);
  if (offCode && control && !role) own.push(['disabled', { code: offCode, bool: true, firm: true }]);
  if (wrapped && wrapped.checks) {
    const x = props.find((y) => y.checks);
    // (React's is where the input starts: from there it is the browser's, or its caller's who gives `checked` and onChange)
    if (x) own.push(jsx ? ['defaultChecked', { code: ours('checked') ? `rest.checked === undefined ? ${ref(x.name)} : undefined` : ref(x.name) }] : ['checked', { code: ref(x.name), bool: true }]);
    else gaps.push(`its checked state: audit-settings variants.checkedAxis, or "<Prop>=True → checked" in its Component kinds row, names the boolean the ${wrapped.type} is checked by; until one does, a click checks the input and the drawing does not follow`);
    if (asks.parts.root.role.value === 'radio') gaps.push('its group: radios are one choice where they share a name, its caller\'s to give each');
  }
  if (wrapped && !wrapped.checks && !select) gaps.push(`its <input type="${wrapped.type}"> lies unseen over what the design draws, which shows no value it takes: the page\'s script draws that`);
  // the element it is at a destination (formOf), what that one says itself: its href, its kind's role and states, and disabled
  // as a link is (code-standard rule 62): no href, aria-disabled, and the role it no longer has of its own. A busy one keeps
  // its href, its state said. Nothing of the button's alone is on it (its type, disabled)
  const to = form && props.find((x) => x.key === form.key);
  let other = null;
  if (to) {
    const off = offCode, dest = ref(to.name), attrs = [['href', off ? { code: `${lang.php ? off : `(${off})`} ? ${lang.php ? 'null' : jsx ? 'undefined' : 'null'} : ${dest}`, when: `!(${off})`, firm: true } : { code: dest, firm: true }]];
    if (lang.php && off) attrs[0][1].code = dest;
    sayOff(attrs, ...nativeOff.map((x) => x.code), busyCode);
    const said = putAsked(attrs, 'root', form.ask, form.element), roled = said.some(([k]) => k === 'role');
    if (off && !roled) attrs.push(['role', lang.php ? { code: off, bool: form.ask.role.value } : { code: `(${off}) ? ${lang.str(form.ask.role.value)} : ${jsx ? 'undefined' : 'null'}` }]);
    other = { tag: form.element, when: lang.php ? `(string) ${dest} !== ''` : dest, attrs };
    if (off) told(`${nativeOff.map((x) => x.name).join(', ')}: at a destination it is an <${form.element}>, which HTML gives no disabled: it drops its href and says aria-disabled (code-standard rule 62); a click handler its caller adds still runs, frontend-build's to refuse`);
  }
  // (a destination given a component no setting says the element of: its page's link is in the place of none)
  if (!to && rootAsk && !control && !entry) for (const f of rootAsk.forms) if (props.some((x) => x.type === 'string' && x.name === f.when)) told(`its kind: with ${f.when} given it is an <${f.element.value}>, and no element is said for it without: audit-settings components.elements names that one, until which it stays a box`);
  // (an element HTML gives no disabled: the state is the attribute its sheet keys on, propsOf, and what else it takes no
  // source states, so it is said)
  const offProp = props.find((x) => x.attr && x.key === disabledKey(c, settings)), offs = [...(offProp ? [{ name: offProp.name, code: ref(offProp.name) }] : []), ...ruledOff], offSaid = offs.map((x) => x.code).join(' || ');
  const offAll = offs.length ? { name: offs.map((x) => x.name).join(', ') } : null, undisabled = control && !takes(nativeOf(c), 'disabled') && offAll;
  // (a link takes aria-disabled, WAI-ARIA 1.2 https://www.w3.org/TR/wai-aria-1.2/#aria-disabled: its state is stated there,
  // beside a busy one; an element of no such role is not given one, so it is said)
  const offLink = undisabled && control === 'a' && !role;
  if (offLink) sayOff(own, ...offs.map((x) => x.code), busyCode);
  // (and, disabled, no destination: an <a> with no href is no link to follow, so it says role="link" itself (HTML,
  // https://html.spec.whatwg.org/multipage/links.html#links-created-by-a-and-area-elements; code-standard rule 62); a
  // snippet takes the href out of what it is given, toSnippet)
  if (offLink) {
    const off = offSaid;
    if (lang.php) own.push(['role', { code: off, bool: 'link' }]);
    else own.push(...(ours('href') ? [['href', { code: `(${off}) ? ${jsx ? 'undefined' : 'null'} : rest.href`, firm: true }]] : []), ['role', { code: `(${off}) ? "link" : ${jsx ? 'undefined' : 'null'}` }]);
  }
  const mute = !control && !role && !dis && !disables && offAll;
  // (what its kind asks of its own element: on the control where it has one, else on the box, its hooks)
  if (celled) told(`its <${celled}>: the element of its own a file of this kind draws it in is none HTML allows in a <tr>, so it is drawn as a <div> in no role, and the row that places it writes the <${celled}> round it, with its role and states; placed in one written by hand, that is frontend-build's to write`);
  else if (rootAsk) putAsked(control ? own : hooks, 'root', rootAsk, native);
  const apart = n.element && !own.some(([k]) => k === 'role') ? roleApart(control) : null;
  if (apart) own.push(['role', { lit: apart }]);
  // (a part its page gives no role a name could go on, drawn with no words: what it stands for is told by nothing)
  if (rootAsk && !names.some((y) => y.attr === 'aria-label') && rootAsk.asRole === 'generic' && drawsNoWords(c)) gaps.push(`its kind: it draws no words${[...parts.values()].some((p) => p.e.kind === 'text') ? ' at some values' : ''}, and a ${rootAsk.part} takes no name, so a reader is told nothing: the words it stands for, visually hidden in it or beside it, are frontend-build's to write, knowledge/ui/components/${asks.kind}.md`);
  const boxRole = !control && rootRole(c), rolled = boxRole && roleRule(boxRole);
  if ((mute || busyCode) && rolled && [...rolled.props, ...rolled.requiredProps].includes('aria-disabled')) sayOff(hooks, ...(mute ? offs.map((x) => x.code) : []), busyCode);
  else if (mute) gaps.push(`${mute.name}: no element or role is stated for it, so only the look is drawn and nothing announces it: aria-disabled is a widget role's to take`);
  if (offLink) gaps.push(`${undisabled.name}: aria-disabled says it, but HTML gives an <a> no disabled attribute, so while it is one it drops its href and takes role="link" (code-standard rule 62); a click handler its caller adds still runs, frontend-build's to refuse`);
  else if (undisabled) gaps.push(`${undisabled.name}: HTML gives ${/^[aeiou]/.test(control) ? 'an' : 'a'} <${control}> no disabled attribute, so only the look is drawn and nothing announces it: frontend-build's to say what it is there`);
  // (its accessible name, its caller's (figma-standard rule 40): the control's aria-label, a caller's own aria-label where
  // none is given (the snippet takes it from $attrs, toSnippet), left out where neither is)
  // (a picture's is its alt, namedByAlt)
  const nameArg = props.find((x) => x.caller && !x.caller.part), nameBy = namedByAlt(control) ? 'alt' : 'aria-label';
  const callerName = () => [nameBy, lang.php ? { firm: true, code: ref(nameArg.name), when: `${ref(nameArg.name)} != null` } : { firm: true, code: `${ref(nameArg.name)} ?? rest["${nameBy}"]` }];
  if (nameArg && control) own.push(callerName());
  // (on a box it may be its holder's to give as well)
  else if (nameArg && boxRole) hooks.push([nameBy, { ...callerName()[1], ...(jsx ? {} : { firm: false, yields: ['host'] }) }]);
  if (nameArg && other) other.attrs.push(callerName());
  if (busyCode && control) {
    if (!role && !offLink) sayOff(own, busyCode);
    gaps.push(`${busy.name}: say it in the page's status region as it starts and ends (knowledge/code/react.md, *The native element first*)`);
    // a server's markup has no handler to refuse the click: the page's script does, as a busy control is not disabled
    if (lang.php) gaps.push(`${busy.name}: the page's script refuses the click while aria-disabled is "true", as a busy control stays enabled`);
  }
  // (an element HTML gives no content, web-names.mjs VOID, is written with none: React throws on a child of one and a
  // browser puts it outside; what the design draws there is said, by name)
  const empty = VOID.has(control), drawnIn = kids.get('root') || [];
  const children = empty ? [] : heldNodes('root');
  if (empty && drawnIn.length) gaps.push(`its <${control}> holds nothing inside it in HTML, so what the design draws there is not drawn: ${[...new Set(drawnIn.map((k) => partName(k.id || k)))].join(', ')}`);
  // what a pointer state alone changes in a part the markup draws, which no prop says and no sheet can: its name, the
  // component drawn there, its icon, what kind of layer it is. Held to the same combination with that state at rest, so
  // one restating what the rest of its props give loses nothing; a part's words, modes and a placed one's props are said
  // where each is drawn (a copy per state says its name, and another library's all of it)
  { const base = variantDefaults(c), mark = (e) => (e.kind === 'instance' || e.foreign) && !placedOf(library, e), json = (x) => JSON.stringify(x ?? null), lost = new Map();
    for (const v of (c.variants || []).filter((x) => pointerWords(c, x.when))) {
      const at0 = Object.fromEntries(Object.keys(v.when).filter((k) => pointerAt(c, k, v.when[k])).map((k) => [k, base[k]]));
      const there = expand(c, { ...base, ...v.when }), rest = expand(c, { ...base, ...v.when, ...at0 });
      for (const id of drew) {
        const a = there[id], r = rest[id] || parts.get(id).e, own = copied.has(id);
        if (!a) continue;
        const say = (what, to) => { const k = `${partName(id)}'s ${what}`; lost.set(k, (lost.get(k) || new Set()).add(to)); };
        if (!own && (a.name || '') !== (r.name || '')) say('name', a.name || 'none');
        if (a.kind !== r.kind) say('kind of layer', a.kind);
        else if (own && a.foreign) continue;
        else if (own && a.swappedBy) continue;
        else if (a.component !== r.component || placedOf(library, a) !== placedOf(library, r)) say('component', a.component === r.component ? `another named ${a.component}` : a.component);
        else if ((a.swappedBy || null) !== (r.swappedBy || null)) say('icon', a.swappedBy ? `given by ${figmaWordOf(a.swappedBy)}` : a.component);
        else if (mark(a) && !a.swappedBy && json(a.with) !== json(r.with)) say('props', Object.entries(a.with || {}).map(([k, w]) => `${k} ${w}`).join(', ') || 'none');
      }
    }
    for (const [what, to] of lost) gaps.push(`${what} at a pointer state ${what.endsWith(' props') ? 'are others' : 'is another'} (${[...to].join('; ')}): frontend-build's to add, or the design's to drop`); }
  // an override a placed component has no prop for: the markup cannot pass it (only the outermost such part is named)
  const ancestors = (id) => { const out = []; for (let up = (at(c, id) || {}).parent; up && up !== 'root'; up = (at(c, up) || {}).parent) out.push(up); return out; };
  { const placed = (name, key) => placedOf(library, { component: name, key });
    // (a part inside one no prop passes as a whole is said once, as that part; one the component exposes, as its own)
    for (const part of partsOf(c).values()) {
      const u = !carried.has(part.id) && unexposed(c, part.id, placed);
      if (!u || empty || ancestors(part.id).some((up) => /^(exposed-)?part$/.test(String(unexposed(c, up, placed))))) continue;
      gaps.push(/^exposed/.test(u) ? `${partName(part.id)}: inside ${partName(overrideHost(c, part.id))}, which exposes it in Figma: forward its props` : `${partName(part.id)}: drawn here inside ${partName(overrideHost(c, part.id))}, which has no prop for it — an override frontend-build adds, or a prop to give that component`);
    } }
  if (boxRole) gaps.push(`its element: a ${n.element ? 'custom element' : inline ? 'span' : 'div'} in the role ${boxRole}${rootAsk.element.value && !interactive(rootAsk.element.value) ? `; audit-settings components.elements naming ${rootAsk.element.value} has it written as one` : ''}`);
  else if (!control && !entry) gaps.push(`its element and role: a ${n.element ? 'custom element' : inline ? 'span' : 'div'} until frontend-build says what it is (code-standard rule 8)`);
  if (entry) gaps.push(`its text entry: ${entryAsk && entryAsk.type.value ? `a <${entry.element || 'input'}> of the type ${entryAsk.type.value}, as its kind's page says; ${nameArg ? 'its name is its caller\'s' : 'its label is stated by no source, so not written: frontend-build\'s to give'}` : `${entry.element ? `audit-settings components.elements says a <${entry.element}>` : 'an <input>, as audit-settings components.elements does not say whether it is an input or a textarea'}; ${entry.element === 'textarea' ? 'its label is' : 'its type (text, search, email) and its label are'} stated by no source, so not written: frontend-build's to give`}`);
  // (the settings name its texts, and the design does not draw them as the two an entry is read from: entryOf)
  const texts = entry || select ? {} : entryProps(c);
  // (and what becomes of the texts there: an <input> shows nothing inside it, a <textarea> words alone)
  const held = control === 'input' ? 'the settings name an <input>, which shows nothing inside it, so its texts are not drawn' : control === 'textarea' ? 'the settings name a <textarea>, and what the design draws is put inside it, where HTML takes words alone' : 'drawn as its texts';
  if (texts.ph && !texts.val) gaps.push(`a field drawn with a Placeholder and no Value text: its <${control === 'textarea' ? control : 'input'}>, and its text the ${control === 'textarea' ? control : 'input'}'s ::placeholder (to-code reads a text entry from the two texts); ${held}`);
  else if (texts.ph) gaps.push(`its text entry: audit-settings variants.textEntry names ${figmaWordOf(texts.ph)} and ${figmaWordOf(texts.val)}, and the design draws them otherwise than as two texts one boolean swaps, so nothing states which layer the entry is: ${held}`);
  else if (control === 'textarea') gaps.push(`its text entry: audit-settings variants.textEntry names no texts for it; ${held}`);
  for (const x of props) if (x.type === 'event') gaps.push(`${x.name}: when it fires, frontend-build's to wire (taken here, so it reaches no element)`);
  for (const x of props) if (x.type === 'number') gaps.push(`${x.name}: what the number does`);
  for (const x of props.filter((y) => y.clash || y.callerName)) gaps.push(x.callerName ? `${x.name}: Figma's ${x.p.figma || x.renamed} shares its name with the accessible name its caller gives (figma-standard rule 40), so it is ${x.name} here` : `${x.name}: Figma's ${x.p.figma || x.renamed} is ${clashSaid(x.clash)}, so it is ${x.name} here; name it for what it means`);
  // (a snippet's caller is made to give no name by any type: each said, as what it does no design says)
  // (a link placed where a kind is stated: a snippet hands it no destination, and an <a> without one is read as no link)
  if (lang.php && asks.kind) for (const x of callerLinksOf(c, library, namesTaken(c, library))) gaps.push(`${partName(x.part)}: where it leads, ${x.passes === 'href' ? 'its href' : `its ${x.passes}`}, is its caller's to give, and nothing here passes it: with none, a link is read as no link; frontend-build's to add`);
  if (lang.php) for (const x of names) gaps.push(`${x.name}: ${x.type === 'options' ? 'what it chooses from, its caller\'s to give' : x.type && x.type !== 'string' ? `${partName(x.part)}'s ${x.passes}, its caller's to give` : `${x.part ? `${partName(x.part)}'s accessible name, passed down as its ${x.passes}` : 'its accessible name, its caller\'s to give'} (figma-standard rule 40)`}; nothing here requires it`);
  // (a group named by its visible title: aria-labelledby that part, by an id each drawing makes its own (`titleId`: dom.js
  // uid, React's useId, PHP's random_bytes), so two on a page never share one; code-standard rule 9)
  // (and a dialog, a meter or a progress bar by the one part its contract states as its title, namingPartOf; drawn only at
  // some values, `when`, the name is its there alone)
  // (in React a fieldset's legend is its own child, which names it; a web component's host stands between the two)
  const naming0 = namingPartOf(c, library), title = naming0 && naming0.child && jsx ? null : naming0, titleHook = title && title.id && hook(title.id)[0], isTitle = (y) => [...(y.attrs || []), ...(y.hook || [])].some(([k, v]) => k === titleHook[0] && v && v.lit === titleHook[1].lit);
  const found = titleHook && (function find(list, when) { for (const x of list || []) { const y = x.node || x, on = x.when ? [...when, x.when] : when; if (isTitle(y)) return { y, on }; const z = !y.placed && find(y.children, on); if (z) return z; } return null; })(children, []);
  const titleNode = found && found.y;
  if (title && title.many) gaps.push(`its accessible name: a <${control}> needs one and ${title.many.map(partName).join(', ')} could each be it, the contract stating none as its title: aria-label or aria-labelledby, its caller's to give`);
  if (titleNode && title.first) gaps.push(`its accessible name: taken from ${partName(title.id)}, the first of its ${title.first} texts; which one is its title the design does not say`);
  const titleId = lang.php ? '$titleId' : 'titleId';
  const on = found ? found.on.map((w) => `(${w})`).join(' && ') : '', none = jsx ? 'undefined' : 'null';
  const nameAs = (attr, x) => {
    const said = !on ? x : lang.php ? { code: x.code ?? lang.str(x.lit), when: on } : { code: `${on} ? ${x.code ?? lang.str(x.lit)} : ${none}` }, from = givers(!control);
    (control ? own : hooks).push([attr, attr === 'aria-labelledby' ? unlessNamed(said, from) : said]);
  };
  // (a meter or a progress bar draws nothing put inside it and a reader is told nothing of it, ARIA's children
  // presentational, so an id there names nothing in Chrome: the title's own words are its aria-label)
  const words = titleNode && (titleNode.children || []).length === 1 && titleNode.children[0], shut = !!titleNode && hidesInside(control);
  // (a placed title whose own prop is an id takes none of its element's: to-markup-ties.mjs `holds`)
  const idless = !!titleNode && !shut && !!titleNode.placed && holdsName(propsOf(titleNode.placed, library, lang, settings), 'id'), labelled = !!titleNode && !shut && !idless;
  if (idless) told(`its accessible name: its title is ${titleNode.placed.component}, whose id in code is a prop of its own, so nothing can name this by it: aria-label, its caller's to give`);
  if (labelled) { titleNode.attrs.push(['id', { code: titleId }]); nameAs('aria-labelledby', { code: titleId }); }
  if (shut) {
    if (words && !words.when && !words.raw && (words.code !== undefined || typeof words.lit === 'string')) nameAs('aria-label', words);
    else gaps.push(`its accessible name: ${partName(title.id)} is its title, and its words are not one text this file holds: aria-label, its caller's to give`);
    gaps.push(`${partName(title.id)}: a browser draws nothing put inside a <${control}>, so its words are its aria-label alone: to be seen, frontend-build's to write beside it`);
  }
  // (each is drawn as the browser's own bar, https://html.spec.whatwg.org/multipage/rendering.html#the-meter-element-2, so a
  // track and a fill the design draws in it show nowhere)
  const unseen = ['meter', 'progress'].includes(control) ? [...partsOf(c).values()].filter((x) => x.id !== 'root' && !x.inside && x.id !== (title && title.id)) : [];
  if (unseen.length) gaps.push(`${unseen.map((x) => partName(x.id)).join(', ')}: a browser draws a <${control}> as its own bar and nothing put inside it: to be seen, the project's to style that bar, or to take the element off components.elements and give its kind's row the value, its role then written on a box that draws them`);
  if (titleNode && on) gaps.push(`its accessible name: ${partName(title.id)} names it, and is not drawn at every value: where it is not, aria-label is its caller's to give`);
  // a <select>'s own options, its caller's, and the drawing of the one chosen: hidden from a reader, as the select says it
  let options = null, chosen = null;
  if (select) {
    const list = names.some((x) => x.type === 'options' && x.part === 'root') ? (lang.php ? '$options' : jsx ? 'options' : '(options || [])') : null, at = [...marks].filter(([, id]) => shows && (id === shows.value || id === shows.placeholder));
    const word = chose && at.filter(([, id]) => id === shows.value).map(([y]) => y.children), one = word && word.length && word.every((x) => x.length === 1 && x[0].code === ref(chose.name));
    for (const [y] of at) y.attrs.push(['aria-hidden', { lit: 'true' }]);
    if (!list) gaps.push('its options: a prop of its own has the name options, so what it chooses from is frontend-build\'s to give');
    else if (!one) gaps.push('its options are drawn, and the one chosen is not: audit-settings variants.textEntry names the one text that shows its value; until it does, the words drawn stay the design\'s');
    else {
      const taken = new Set(['titleId', 'option', ...props.map((x) => x.name)]), name = taken.has('chosen') ? optionName('chosen', taken) : 'chosen', held = lang.ref(name), v = ref(chose.name), f = shows.flag && props.find((x) => x.key === shows.flag);
      const found = lang.php ? `(current(array_filter(${list}, fn ($option) => $option['value'] === ${v})) ?: null)` : `${list}.find((option) => option.value === ${v})`, on = f && (shows.on ? ref(f.name) : `!${ref(f.name)}`);
      chosen = { name, code: on ? `${on} ? ${found} : ${jsx ? 'undefined' : 'null'}` : found };
      for (const x of word) x[0].code = `${held} ? ${held}${lang.php ? "['label']" : '.label'} : ${v}`;
      const ph = shows.placeholder && props.find((x) => ((c.props[x.key] || {}).sets || []).includes(shows.placeholder)), words = f && ph ? `${on} ? ${v} : ${ref(ph.name)}` : v;
      // (none chosen: the words drawn are the placeholder label option, https://html.spec.whatwg.org/multipage/form-elements.html#placeholder-label-option: knowledge/ui/components/select.md)
      options = [{ when: `!${held}`, node: { tag: 'option', attrs: [['value', { lit: '' }], ['disabled', { lit: jsx || '' }], ['hidden', { lit: jsx || '' }], ...(jsx ? [] : [['selected', { lit: '' }]])], children: [{ code: words }] } }];
      if (jsx) own.push(['value', { code: `${held} ? ${held}.value : ""`, yields: ['rest'] }]);
      gaps.push(`its choice: it draws the ${chose.name} it is given, so its caller draws it again with the one chosen (${jsx ? 'onChange' : 'the select\'s change event'})`);
    }
    if (list) options = [...(options || []), { options: list, chosen: chosen && !jsx ? lang.ref(chosen.name) : null }];
    if (!nameArg && ![...parts.values()].some((p) => p.e.kind === 'text' && !(shows && [shows.value, shows.placeholder].includes(p.id)))) gaps.push('its accessible name: a <label for> or an aria-label, its caller\'s to give');
  }
  // (after its own name, whose id the parts share)
  const ids = writeTies(c, ties, { children, marks, asks: asks.parts, propsOfPlaced: (m) => propsOf(m, library, lang, settings), lang, jsx, taken: ['titleId', ...props.map((x) => x.name)], told });
  // (a web component's host stands round its element, so a list's own children are hosts, which HTML allows in no <ul>)
  if (n.element && control && !empty && !mayHold(control, null) && drawnIn.some((k) => { const e = (parts.get(k.id || k) || {}).e; return e && e.kind === 'instance' && placedOf(library, e) && !hostCellOf(c, k.id || k, n, heldOf(library)); })) gaps.push(`its <${control}> holds each component it places in that one's own element (<${n.root}>'s kind), which HTML does not allow there: ${apart ? `its role ${apart} and theirs are written, so a reader is told them as drawn, and the element between stays` : 'the parts it takes sit one element too deep'}`)
  // (a table whose cells of one column the design does not say one width for: to-code columnsOf)
  for (const why of columnsUnsaid(c, heldOf(library))) told(`its columns: ${why}`);
  // (and a layer drawn as such an element, a row of a table)
  if (n.element) for (const [id, held] of kids) { const up = id !== 'root' && layerElement(c, id); if (up && !mayHold(up, null) && held.some((k) => k.e.kind === 'instance' && placedOf(library, k.e) && !cellOf(c, k.id, heldOf(library)) && !hostCellOf(c, k.id, n, heldOf(library)))) gaps.push(`${partName(id)}: its <${up}> holds each component it places in that one's own element (<${n.root}>'s kind), which HTML does not allow there, so a page's parser moves it out: frontend-build's to write`); }
  // (one a prop of its own is named as is no argument its caller gives besides: a select's value, a prop named Role)
  (function hold(list) { for (const x of list || []) { const y = x.node || x; if (y.entry) for (const [k, v] of y.attrs) if (!ours(k)) v.firm = true; hold(y.children); } })([{ entry: true, attrs: [...hooks, ...own, ...(other ? other.attrs : [])], children }]);
  return { n, other, props, gaps, unsaid, hooks, own, children, control, wrapped, native, options, chosen, typed: typed && ours('type'), ours, entry, busy: busyCode, inline, placed: [...used].sort(), nameIn, ids: [...(labelled ? ['titleId'] : []), ...ids], iconOnly: iconOnlyOf(c, library) && !nameArg, nameBy, offLink: !!offLink && offSaid, modeNames: new Set(modes.map(([k]) => k)) };
}
