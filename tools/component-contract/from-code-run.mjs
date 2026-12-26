/* from-code.mjs's run: a component opened, read at its defaults and in each variant, and the contract written.
   Reached through from-code.mjs only. */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { parseColour, shorthandOf, splitTop } from '../parity/values.mjs';
import { contractLibrary, argId, camel } from './layers.mjs';
import { foldedLibrary } from './fold-states.mjs';
import { ringSettings } from './to-code.mjs';
import { toParity, hiddenSwap } from './to-markup.mjs';
import { LINES_CSS, writtenNowrap, linesFromCss, growsDown, autoResizeOf, lengthPx, gridFromSheet, placedModes } from './rules.mjs';
import { writeReport } from '../shared/output.mjs';
import { fieldsStated, statedOut, codeProps, assistProofs, readerCode, roomGiven, assistsOf, isSlot, slotMark, drawnAtZero, swappedLayers, rootBelowHost, hostIn, expand, variantDefaults, looseSelector, paintsAsBox, turnOf, laidOutOf, laidOutRect, wordsDrawn, withStated, changedPaths, atProps, showsNothing, drawnByCode } from './from-code-boxes.mjs';
import { once, librarySettings, tokenTable, namedLayers, layerNames, colouredIn, designCombo, boxSelector, scrollSelector, sayUntold, lengthAt, snappedOffset, flowSelector, mappingArgs, namedBy, designedNames, placeRings, inheritedDisabled, readCleared, colourKept, scratchOf, readInOrder, valuesOffDefault, combinationsToRead, readCombinations } from './from-code-looks.mjs';
import { firstsStanding, figmaNameIn, booleanProp, slotProp, emptyShows, unsetSlots, onlyInCode, startArgs, emptiedArgs, stateHidden, subjectOf, forcedFocus, modeKeysOf, keepsName, placedAxes, axisDefault, shownRead, swapsRead, propSwaps, asDesignSwaps, dropPlaced, axisSlots } from './from-code-props.mjs';
import { markGlyph, heldRead } from './from-code-marks.mjs';
import { instanceInsides, codeKeys, holderOf, keepsRoom, huggedRoom, insetsStretch, stretchedLength, keyInstances, codeName, designDraws, foreignAsInstance, markWithRead, ownIconsRead, joinedValues, joinsOf } from './from-code-parts.mjs';
import { zeroTokens, delta, figmaNamesOf, asFigma, readFrom, addedIn, unstatedOf, cacheSaid } from './from-code-figma.mjs';
import { openSource, giveRoom, slotsDrawn, argsAtDefaults } from './from-code-sources.mjs';
import { restOf, stateProp, EMPTY_FORMS, BOUND_CSS, otherAxis, emptyRuleSource, insetsIn, unturn, passedSwaps, swapLayerOf, placedLayoutOf, unplacedIn, ownClips } from './from-code-places.mjs';
import { CSS_WIDE } from '../shared/web-names.mjs';
import { walkPage, readSizes } from './from-code-page.mjs';
import { refusalLine, readPaint, compareWithDesign, takeDesignNames, secondsStale } from './from-code-paint.mjs';
const TOOLKIT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const req = createRequire(import.meta.url);

/* One render's reading of a value as its token: `tok(kind, value, '<id>.<field>', css properties, from)`, made anew at
   each combination drawn (read), so what it asks of the page once stands for that render alone. */
export function tokenNamer({ tab, call, styles, styledAt, table, prefixed, tokenNames, drawnHere, heldAt, authoredVars, authoredSideVars, authoredLayerVars, authoredStrokeVars, authoredValue }) {
  const asRgba = (v) => { const c = parseColour(v); return c ? `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${c[3]})` : v; };
  // an element's direction, asked once a render (the question kept, not its answer: sides are read at once)
  const dirs = new Map();
  const rtlOf = (at) => { if (!dirs.has(at)) dirs.set(at, call(tab, ([q]) => { const n = document.querySelector(q); return !!n && getComputedStyle(n).direction === 'rtl'; }, [at])); return dirs.get(at); };
  // the token the code wrote a value with: one the custom properties of the css it came from name exactly (namedBy),
  // else the value as read. Never a token found by value, nor the design's own at the spot: a value the code wrote
  // raw is the code's raw value, and the compare holds it to the design's token by value (to-figma roundTrip)
  return async (kind, v, at, css = [], from = null) => {
    let r = null;
    // (the part's field it is read for, `<id>.<field>`: the css loop below names its own `at`, a selector)
    const field = at;
    // (`from`: the part whose css says it, or the selector of its box where that is not the part's own element)
    const el = from || at.slice(0, at.lastIndexOf('.'));
    // (`background:base`: the colour layer at the bottom of a layered background, the last of its layers, written
    // var() there; `box-shadow:width`, `box-shadow:colour`: that part of the inset stroke a border is drawn with, as written, through
    // the custom properties it names to the tokens set there, external.mjs authoredStrokeVars; `box-shadow:layer<i>of<n>`:
    // the i-th of its n computed layers alone, external.mjs authoredLayerVars). Only a
    // token one of a property's vars names settles it: a guess by value there (a reset's var that holds another value)
    // leaves the next property to say
    // (a side's token from whichever of its longhands and shorthands wins, physical and logical by the element's
    // direction: external.mjs authoredSideVars, values.mjs sideWinner; the direction: rtlOf)
    const varsOf = async (at, p) => (shorthandOf(p) ? authoredSideVars(tab, at, p, await rtlOf(at), styles) : authoredVars(tab, at, p, styles));
    for (const p of css) { const [prop, part] = p.includes('::') ? [p, null] : p.split(':'), at = el.startsWith('[') ? el : styledAt(el); const rawOf = part === 'base' ? await authoredValue(tab, at, prop, styles) : null; const layerAt = part && /^layer(\d+)of(\d+)$/.exec(part); const vars = layerAt ? await authoredLayerVars(tab, at, prop, +layerAt[1], +layerAt[2], styles) : part === 'base' ? (() => { const ls = splitTop(String(rawOf || '')), m = ls.length && /^\s*var\(\s*(--[\w-]+)/.exec(ls[ls.length - 1]); return m ? [m[1]] : []; })() : part ? await authoredStrokeVars(tab, at, prop, part, styles) : await varsOf(at, p); if (vars.length) { const said = namedBy(kind, v, table, vars, tokenNames, designedNames(drawnHere()[field.slice(0, field.lastIndexOf('.'))], field.slice(field.lastIndexOf('.') + 1))); if (said) { r = { token: said }; const h = heldRead(field, said, vars, table, prefixed, tokenNames.slugs); if (h) heldAt.push(h); break; } } }
    return r ? r.token : ['background', 'text', 'icon', 'stroke'].includes(kind) ? asRgba(v) : v;
  };
}

/* A read stopped from outside (SIGTERM: eval's ceiling, a `timeout`) says where it was and exits 143, which closes the
   browser it opened (cdp.mjs tidies on 'exit', which a signal alone never fires). Returns the setter of where it is.
   Tested by test-from-code-run.mjs. */
export function sayWhereStopped(name, { proc = process, say = console.error } = {}) {
  let at = 'opening its source';
  proc.on('SIGTERM', () => { say(`${name}: stopped while ${at}`); proc.exit(143); });
  return (where) => { at = where; };
}

/* Another component's instance at the props its markup shows, by Figma's names (`w`), with the axes it would take were it not
   disabled (`enabledAs`) and the swaps naming the glyph it draws (`glyphOf`), as a function of its id and the element read: each
   prop read as the first of several alike is tagged (`A`, firstsStanding). Tested by test-from-code-run.mjs. */
export function placedPropsOf({ L, C, A, official, props, raw, figmaContract, swapSpelling }) {
  return (id, x) => {
    const fc = official.get(x.slug);
    const axes = L.axesOf ? L.axesOf(x.slug, fc) : null;
    const w = {};
    // the arg's own attribute (size, data-size) first; else a data attribute holding the value (data-hierarchy for
    // variant); a flag by its presence. Never class, style or the walk's own marks
    // (and each axis's value were it not disabled, where that differs: inheritedDisabled's mark; a mapping that names
    // whole combinations read the same way; the value that asks for no args only where the markup states every other
    // off, an enum at its contract's own default: placedAxes, restStated)
    // (every arg the mapping names, so no axis is read off another's attribute; each axis's default by its word, so a
    // forced pointer state beats it)
    // (a mapping that names whole combinations, where it has no axes: its args are the mapping's too)
    const combos = !axes && L.combosOf ? L.combosOf(x.slug) : null;
    const taken = mappingArgs([...Object.values(axes || {}), combos]);
    const firsts = []; // (each prop read as the first of several alike: firstsStanding)
    const pa = placedAxes(axes, combos, x.attrs, { innerDisabled: x.innerDisabled, takes: x.takes, inner: x.inner, pseudo: C.forwarded.get(id), defaults: fc && L.defaultsOf ? L.defaultsOf(x.slug, fc) : null, taken, dfltOf: (ax, vals) => axisDefault(fc, ax, vals), say: (ax) => firsts.push([ax, 'first-value']) });
    Object.assign(w, pa.w);
    if (fc && x.texts) Object.assign(w, wordsDrawn(fc, x.texts, props, x.shown, { ...w }));
    // (a text prop it binds to no layer, carried on its element as an attribute (to-markup propsOf `carried`): read
    // from that one attribute alone, as the code gives it; none where the element carries none. S2 F45)
    if (fc && L.carriedAttr) for (const [k, p] of Object.entries(fc.props || {})) if (p.type === 'string' && p.figma && !(p.sets || []).length && w[p.figma] === undefined) { const at = L.carriedAttr(k), v = at.startsWith('data-') ? null : x.attrs[at]; if (v != null) w[p.figma] = v; }
    Object.assign(w, shownRead(fc, w, x.shown));
    // the glyphs it draws and the content it is passed, each to the swap it is given to (swapsRead)
    const untold = new Map(), doubts = [], given = fc ? swapsRead(fc, w, x, passedSwaps(fc, id, raw, (sl) => official.get(sl), (nm) => [...official.values()].find((y) => y.component === nm), w, (k, p, under) => !!figmaContract && swapLayerOf(figmaContract, id, k, fc, p, under), untold, (f) => doubts.push(f), !!L.sheetOwner, x.shown || {}), swapSpelling, untold, (f, names, lost) => (lost ? sayUntold(C, `${id}: its slot "${f}" shows ${names.join(', ')}, the first of which the design has no name for; not read`) : firsts.push([f, 'first-glyph']))) : { w: {}, glyphOf: [] }, glyphOf = given.glyphOf;
    Object.assign(w, given.w);
    // (a drawing's swap its own boolean shows, given where that boolean hides its layer: carried on its element
    // (to-markup hiddenSwap), read from that one attribute where nothing drawn said it, as Figma keeps it on the
    // hidden layer, and spelt as a drawn one is (swapSpelling): the markup gives a drawing by its component's name. S2 I9)
    if (fc && L.carriedAttr) for (const [k, p] of Object.entries(fc.props || {})) if (p.figma && w[p.figma] === undefined && hiddenSwap(fc, p)) { const at = L.carriedAttr(k), v = at.startsWith('data-') ? null : x.attrs[at]; if (v != null) w[p.figma] = swapSpelling(String(v)) ?? v; }
    // (the props the sheet states at the forced state, by Figma's names, over the markup's: withStated)
    withStated(w, x.statedWith); firstsStanding(A, id, firsts, x.statedWith);
    for (const f of doubts) if (w[f] === undefined) sayUntold(C, `${id}: what its slot "${f}" holds cannot be told from the page; not read`);
    return { w, enabledAs: pa.enabledAs, glyphOf };
  };
}
// (the reader's hash, taken once as the run starts: the code it reads with is the code it started with)
let READER = null;
export async function main() {
  READER = readerCode();
  const argv = process.argv.slice(2);
  const opt = (k) => { const i = argv.indexOf(k); return i >= 0 ? argv.splice(i, 2)[1] : null; };
  const label = opt('--project');
  const rebuild = argv.includes('--rebuild'); if (rebuild) argv.splice(argv.indexOf('--rebuild'), 1);
  const codeOnly = argv.includes('--code-only'); if (codeOnly) argv.splice(argv.indexOf('--code-only'), 1);
  const second = argv.includes('--second'); if (second) argv.splice(argv.indexOf('--second'), 1);
  const self = argv.includes('--self') || second; if (argv.includes('--self')) argv.splice(argv.indexOf('--self'), 1);
  const name = argv[0];
  if (!label || !name) { console.error('usage: from-code.mjs --project <label> <component> [--rebuild] [--code-only | --self | --second]'); process.exit(2); }
  // every run writes its reading into the project (parity/ or round-trip/): refused from a toolkit branch (shared/trial.cjs)
  req('../shared/trial.cjs').refuseLabelWrite(label);
  // a run by hand, or a loop of them, holds the measuring lock; one eval.mjs started already holds it (tools/shared/lock.mjs)
  await (await import('../shared/lock.mjs')).hold(`from-code.mjs ${process.argv.slice(2).join(' ')}`);
  // (after the lock: a wait for it has its own end on a signal, lock.mjs)
  const nowAt = sayWhereStopped(name);
  const { judge, whyUnread, elementIn, authoredWidth, authoredVars, authoredLayerVars, authoredStrokeVars, layerVars, authoredValue, authoredOwn, authoredStated, authoredSideVars, authoredSide, authoredRule, authoredSelector, authoredCurrentColor, authoredPaintKeyword, compareProps, invisibleBorder, cssShadows, shadowKey, fetchLevels, prefetchLevels, throughInherit, winning, forcedStates } = await import('../parity/external.mjs');
  const { call } = await import('../shared/cdp.mjs');
  let L;
  // (a refusal is a finding about this component, exit 3: its story not found by name, an exception with no why;
  // a usage error, a project or host that cannot be opened, exit 2)
  try { L = await openSource(label, name, { rebuild, codeOnly, self, second }); } catch (e) { if (e.refusal) { console.error(refusalLine(e)); process.exit(3); } if (!e.usage) throw e; console.error(e.message); process.exit(2); }
  // the library's official contracts (official.mjs): Figma's readings, or the project's own where it takes the contract as its source
  const { contracts: officialContracts } = await import('./official.mjs');
  // (the toolkit's own page draws a keyboard-focus boolean folded into the state, fold-states.mjs: read against the same view)
  const listed = officialContracts(req('../snapshot/projects.cjs').layout(null, label)), storedOf = new Map(listed.map((x) => [x.folder, x.contract]));
  const official = self ? new Map(Object.values(foldedLibrary(contractLibrary([...storedOf]))).map((c) => [c.folder, c])) : storedOf;
  // (the swap values' spellings the snapshot records, indexed once for every placed instance read: figmaNameIn)
  const swapSpelling = figmaNameIn(official.values());
  // the library's own settings, the ones to-code and to-markup write its sheet under (its pointer states' pseudo-classes:
  // which outline is a focus ring, and which design value a forced state is)
  let settings = librarySettings(req('../snapshot/projects.cjs').layout(null, label).paths.components)(name);
  // (the names its token build writes per collection: a token read from one of them says which, heldBy)
  const prefixed = new Set((settings && settings.prefixedTokens) || []);
  // a component only in code has no Figma contract: nothing to pair its elements with or compare it to
  const figmaContract = codeOnly ? null : official.get(name);
  if (!codeOnly && !figmaContract) { console.error(`from-code: ${name} has no contract: snapshot the library first`); process.exit(2); }
  // (a project's own code is read under the settings its sheet was written under: a ring its markup holds no element for
  // is its box's outline there, to-code ringSettings; the toolkit's own page, self and second, holds the element)
  if (!self && figmaContract) {
    const where = req('../snapshot/projects.cjs').layout(null, label), naming = ((where.repo && req('../shared/repo-config.cjs').repoConfig(where.repo, 'from-code').styles) || {}).naming;
    const library = contractLibrary([...official]);
    // (what its markup holds is what its own parity mapping says, by each part's layer path: to-markup toParity's)
    // (a source that reads the project's own markup hands its mapping, null where it has none; one that reads none, an
    // outside library's Storybook, hands none at all, and ringSettings refuses being asked of markup by hand without one)
    const mapping = L.mapping, paths = mapping ? toParity(figmaContract, name, { naming, library, settings }).paths : null;
    settings = ringSettings(settings, { dir: where.paths.components, folder: name, contract: figmaContract, naming, library, mapping, paths });
  }
  const t0 = Date.now();
  // which element is which Figma element: the mapping's, where it states them, else the pairing rule's
  let m = { ...L.m, elements: await L.elements(figmaContract) };

  // the token table, in the mode the code is compared in, and what the library's own contracts use
  const table = tokenTable(L.tokens, L.mode);
  const contracts = [...official.values()];
  // the ancestor as the design draws it: in the base anatomy, or added at some props (text input's feedback message)
  const kindIn = (c, id) => (c.anatomy[id] || (c.variants || []).map((v) => (v.add || {})[id]).find(Boolean) || {}).kind;
  for (const x of m.elements.skipped || []) if (!figmaContract || kindIn(figmaContract, x.up) !== 'instance') { console.error(`${name}'s mapping: the layer ${x.path} is no layer of the design`); process.exit(2); }
  // (and a layer the store keeps by its own path inside such an instance, which the contract cuts: skipped alike)
  // (only where the instance's component holds that layer: one it does not is read, and said)
  const insides = figmaContract ? instanceInsides(m.elements, figmaContract, (n) => [...official.values()].find((c) => c.component === n) || null) : null;
  if (insides) m = { ...m, elements: insides.elements };
  const layered = new Set(), ownIcon = new Set(), boxKept = new Set(), boxGone = new Set(), inherited = new Set();
  // every field this reading takes from the design, by the rule that takes it (eval.mjs: the same only as assisted)
  const A = assistsOf();
  const a11y = new Map();
  // (the declaration each value came from at a field no design can be held against, by its place: fieldsStated)
  const stated = new Map(), dated = new Set(Object.values(req('./walk-releases.json').facts).flat());
  const ties = [], notes = (m.elements.skipped || []).map((x) => `${x.path}: inside another component's instance (${x.up}), which is compared in its own audit`);
  for (const x of (insides && insides.unowned) || []) notes.push(`${x.id}: mapped inside another component's instance (${x.up}), whose component holds no such layer: read as this one's`);
  // the library's other components, by the name the code's markup gives them (a framework's, or the
  // project's instance pattern), where one name is one component (a framework's TextField is five inputs: none)
  const byName = {};
  for (const [fig, code] of Object.entries(L.lib.frameworkComponents || {})) (byName[code] = byName[code] || []).push(fig);
  if (!Object.keys(byName).length && L.instancePattern) for (const [f, c] of official) (byName[f] = byName[f] || []).push(c.component);
  const ownName = (figmaContract && (L.lib.frameworkComponents || {})[figmaContract.component]) || name;
  const others = Object.fromEntries(Object.entries(byName).filter(([code, figs]) => figs.length === 1 && code !== ownName).map(([code, figs]) => [code, figs[0]]));
  // and the key of each such component, from the library's own contract: a reading names what it places, and that
  // contract says which component that is, so the reading resolves its instances as the design's do (layers.mjs
  // keyMatches; an icon of the same name is not it). A framework's name kept by more than one contract has none.
  const keyOfPlaced = {};
  for (const [code, fig] of Object.entries(others)) {
    const by = L.instancePattern && official.get(code), named = [...official.values()].filter((c) => c.component === fig);
    const c = by && by.component === fig ? by : named.length === 1 ? named[0] : null;
    // (two code names for one Figma name with different keys say none: which one the reading placed is the name's)
    const k = (c && c.figma && c.figma.key) || null;
    keyOfPlaced[fig] = fig in keyOfPlaced && keyOfPlaced[fig] !== k ? null : k;
  }
  const keyFromCode = codeKeys(others, L.figmaOf);
  // what the code declares of itself, its modules' labels (codeName, keyInstances): identity, kept apart from `assisted`
  const declared = new Set();
  // how the markup names a part and an icon: the library's own (code.partClass, code.iconClass), else its framework's (audit-defaults frameworks)
  const partClass = (L.lib.code && L.lib.code.partClass) || L.lib.frameworkProfile?.partClass || null;
  const partModifiers = L.lib.frameworkProfile?.partModifiers || null;
  const iconClass = (L.lib.code && L.lib.code.iconClass) || null;

  try {
    // a contract's values are words: an option the story lists as null (no icon) is "null" in it, and null to the story
    let nullable = new Set();
    // a slot's stand-in: a Storybook will not take a word for content through its address (an object control), so
    // it is set through the preview's own channel once the story has drawn, and waited for on screen
    const slotArgs = {};
    // (what a read holds of the run, `C`: this tab, its notes and the rest; the run's own, or one's held apart beside others, scratchOf)
    const show = async (all, C = RUN) => {
      const { L, notes, undrawn } = C;
      const fill = Object.fromEntries(Object.entries(all).filter(([k]) => k in slotArgs));
      const viaChannel = Object.keys(fill).length && await call(L.tab, () => !!window.__STORYBOOK_PREVIEW__);
      const given = Object.fromEntries(Object.entries(all).filter(([k]) => !(viaChannel && k in fill)).map(([k, v]) => [k, v === 'null' && nullable.has(k) ? null : v]));
      for (const x of (await L.render(given, { reload: !!viaChannel })) || []) C.lacking.add(x);
      // (the placed components this render forced a pointer state of their own on, or found drawn at one, by part id: their
      // state, read below)
      const fw = L.forwardedOf ? L.forwardedOf(given) : [], asked = fw.filter((x) => x.selector);
      C.forwarded = new Map([...fw.filter((x) => !x.selector), ...(asked.length ? await L.seenAs(asked) : [])].map((x) => [x.id, x.pseudo]));
      if (!viaChannel) return;
      const missing = await slotsDrawn(L.tab, fill, Object.keys(fill).filter((k) => !undrawn.has(k)), (L.pseudoOf || {})[all.__state]);
      // a slot the story draws only at some props (date input's error, section marker's description on lg) is placed
      // where it draws, if anywhere; it neither stops the read nor is waited for again
      for (const k of missing) if (!undrawn.has(k)) {
        undrawn.add(k);
        const said = `${k}: a slot the story does not draw at its starting props (the story may not render it at all); placed where a read draws it`;
        once(notes, said);
      }
    };
    const undrawn = new Set();
    const RUN = { L, notes, ties, A, declared, layered, ownIcon, boxKept, boxGone, inherited, a11y, undrawn, forwarded: new Map(), remPx: null, lacking: new Set(), untold: new Set() };
    await show({});
    // the code's own props and their starting values
    const story = await L.api();
    nullable = new Set(Object.entries(story.argTypes).filter(([, a]) => (a.options || []).includes(null)).map(([k]) => k));
    const props = {};
    // (each keyed by the prop id its argument names, argId: the one transform to-markup's names agree with)
    for (const [k, a] of Object.entries(story.argTypes)) {
      const start = story.args[k];
      // required as the source says it (the docgen's), for the props a contract holds
      const must = a.required ? { required: true } : {};
      if (a.options && a.options.length) props[argId(k)] = { type: 'enum', values: a.options.map(String), default: String(a.default ?? start ?? a.options[0]), code: k, ...must, ...(a.default == null && { undeclared: true }) };
      else if (a.control === 'boolean' || a.type === 'boolean') {
        props[argId(k)] = booleanProp(k, a, start, story.argTypes);
        if (a.undefaulted) notes.push(`${k}: the contract states no default for it; read from off, and none written`);
      }
      // (its sample, the words that bind a text to it: the story's, else its own default where the story starts it empty)
      else if ((a.control === 'text' || a.type === 'string') && typeof start === 'string') props[argId(k)] = { type: 'string', code: k, sample: start || (typeof a.default === 'string' ? a.default : start), ...must };
      else if (a.control === 'number' || a.type === 'number') props[argId(k)] = { type: 'number', code: k, ...((a.default ?? start) != null && { default: a.default ?? start }), ...must };
      // content a caller passes (a ReactNode, a snippet, a template): a slot, found where a stand-in for it lands
      else if (isSlot(a, (L.lib.codeProfile || {}).slotTypes)) props[argId(k)] = slotProp(k, a, must);
    }
    if (story.declared === 'slots') notes.push('the props are Figma\'s slots alone, which the host fills at its own content (the mapping lists no `controls`): each read as the slot it is, its content as drawn');
    else if (story.declared === 'none') notes.push('no props: Figma gives it none and the mapping lists no `controls`, and the host does not say the code\'s, so any the code takes are not read');
    else if (story.declared) notes.push('the props are the ones the mapping declares (`controls`): the host does not say them, so they are taken as stated, not read');
    // the pointer states the mapping says how to force: a State prop of the contract's own kind (role
    // interaction), read like any other prop. A governed mapping states them per variant; a compared one
    // through its joins, where the rules supply a state's pseudo classes when a person gave none
    // (the mapping's joins, design key to code prop: which prop a read text binds to, where names differ)
    const joinedProps = figmaContract ? (((L.joins(figmaContract, story.argTypes) || {}).map || {}).props || {}) : {};
    if (!Object.keys(L.pseudoOf).length && figmaContract) {
      L.pseudoOf = forcedStates(L.joins(figmaContract, story.argTypes).map.props) || L.pseudoOf;
    }
    // a state the code sets as a prop (loading) stays one of its values beside the forced ones: the source passes it on
    // (the code prop is the contract's interaction prop, whatever its axis is called; its rest is its default)
    const stateKey = L.statesAsArg && figmaContract && Object.keys(figmaContract.props || {}).find((k) => figmaContract.props[k].role === 'interaction');
    const asArg = stateKey && props[stateKey] && props[stateKey].type === 'enum' ? props[stateKey] : null;
    const setStates = asArg ? asArg.values.filter((v) => v !== asArg.default && v !== restOf(figmaContract) && !(v in L.pseudoOf)) : [];
    if (asArg && Object.keys(L.pseudoOf).length) { L.stateArg = asArg.code; delete props[stateKey]; }
    if (Object.keys(L.pseudoOf).length) props.state = stateProp(Object.keys(L.pseudoOf), setStates, figmaContract, L.self && L.m ? L.m.axes : null);
    if (L.governed && figmaContract) A.take('empty-shows', { props }, () => emptyShows(props, figmaContract.props, joinedProps, story.args, (L.joins(figmaContract, story.argTypes) || {}).twice,
      { ...argsAtDefaults((L.m || {}).axes, figmaContract), ...L.argsOf(variantDefaults(figmaContract), L.m) }, (x) => once(notes, x)));
    // (and a design axis the mapping says by whether a slot is given: read both ways, its default with the slot unset)
    if (L.governed && figmaContract) A.take('unset-slots', { props }, () => unsetSlots(props, figmaContract.props, joinedProps, (L.joins(figmaContract, story.argTypes) || {}).twice));
    const textsOnlyInCode = onlyInCode(props, figmaContract && figmaContract.props, joinedProps);
    let defaults = startArgs(props);
    // each slot's stand-in, by the prop it stands in for: the element it lands in is the slot
    // (a slot the self story draws its sample in while given nothing, `sample`: no stand-in, found by the name the markup
    // marks it with, data-slot, its sample read as its parts)
    const marks = Object.entries(props).filter(([, p]) => p.type === 'slot' && !p.placed).map(([k, p]) => (p.sample ? [null, k, p.sample] : [slotMark(p.code), k]));
    // for another component drawn inside this one: each of its booleans that shows a layer, by that layer's selector in its own mapping
    const partsBySlug = new Map(Object.keys(others).map((slug) => [slug, L.partsOf ? L.partsOf(slug) : null]));
    const shownSel = Object.fromEntries(Object.keys(others).map((slug) => {
      const fc = official.get(slug), parts = partsBySlug.get(slug);
      if (!fc || !parts) return [slug, {}];
      // (with the layers around it in its main, by their ids there: one this component takes away whole takes the layer
      // with it, which then says nothing of the boolean, shownState)
      const around = (id) => { const out = []; for (let up = (fc.anatomy[id] || {}).parent; up && up !== 'root' && fc.anatomy[up]; up = fc.anatomy[up].parent) out.push(up); return out; };
      return [slug, Object.fromEntries(Object.values(fc.props).filter((q) => q.type === 'boolean' && q.shows && parts[q.shows[0]]).map((q) => [q.figma, [parts[q.shows[0]], around(q.shows[0])]]))];
    }));
    // (and those its own design draws at opacity 0, a tooltip until hovered: shown there at 0, layerShown)
    const zeroShown = Object.fromEntries(Object.keys(others).map((slug) => {
      const fc = official.get(slug);
      return [slug, fc ? Object.values(fc.props).filter((q) => q.type === 'boolean' && q.shows && drawnAtZero(fc, q.shows[0])).map((q) => q.figma) : []];
    }));
    // and the layers its swaps swap, so a glyph goes to the swap of the layer it is drawn in (a select's caret is no
    // glyph of its menu's slot), as to-markup draws a swap's icon in its own layer
    const swapSel = Object.fromEntries(Object.keys(others).map((slug) => [slug, swappedLayers(official.get(slug), L, slug)]));
    // and the box each draws on, as its own mapping names its root under its host (rootBelowHost): its styling read there
    const ownRoots = Object.fromEntries(Object.keys(others).map((slug) => { const ps = partsBySlug.get(slug); return [slug, rootBelowHost(ps && ps.root, L.instanceOf ? L.instanceOf(slug) : null)]; }));
    // (a root its mapping names under the host in a shape rootBelowHost does not take: said, read off the host as before)
    for (const [slug, ps] of partsBySlug) { if (!ps) continue; const h = hostIn(ps.root, L.instanceOf ? L.instanceOf(slug) : null); if (h && h.other) notes.push(`${slug}: its mapping's root (${ps.root}) is under its host in a shape not read as its own box, so a placed ${slug}'s styling is read off the host`); }
    for (const [k, p] of Object.entries(props)) if (p.type === 'slot' && !p.placed && !p.sample) slotArgs[p.code] = slotMark(p.code);

    // one render, read as anatomy. The walk starts at the component's own root: the mapping's `root`, or
    // the framework's root class for it, which holds every part (the first paired element may be one part
    // of it, a switch's track beside its thumb); none, the first paired element
    const own = !L.root && L.instanceOf(ownName);
    const ownRoot = L.root ? `${L.container} ${L.root}` : own && await call(L.tab, (sel) => !!document.querySelector(sel), `${L.container} .${own}`) ? `${L.container} .${own}` : null;
    const firstPaired = Object.values(m.elements || {})[0];
    if (!ownRoot && !firstPaired) throw Object.assign(new Error(`${name}: no element of the story was paired with the design's, and the mapping names none: name its root layer's element in the mapping's \`layers\``), { refusal: true, kind: 'nothing-paired' });
    // (a mapped layer given as a bare selector, as the mapping format allows, is that element)
    const rootSel = ownRoot || (typeof firstPaired === 'string' ? firstPaired : firstPaired.selector);
    // pointer states are forced on the component itself, where the mapping names no element that takes them
    for (const at of Object.values(L.pseudoOf)) if (!at.on) at.on = rootSel;
    // a governed mapping states which element is which Figma layer: those take Figma's ids; a compared
    // library's are paired by rule, a guess, so its parts keep the names their markup gives them
    // (each with its kind in the design, for where a placed component's layer lands: elementOfLayer)
    const named = L.governed ? namedLayers(m.elements, (id) => (figmaContract ? kindIn(figmaContract, id) || null : null)) : [];
    // and its name there (none where its id spells it), for a layer placed inside another component's markup: nameInside
    // (on --second, the first reading's, which the markup was drawn from: layerNames)
    const designNames = L.governed ? layerNames(named.map(([, id]) => id), figmaContract, L.drawnFrom) : null;
    // the room the component is given: Figma's own, so a root that fills its room fills the width Figma draws it at
    // (a canvas fact, as derive records a root fill's), and a fixed or hugging root is read in the same room. Its
    // fixed width, else the room a root that fills, or is a share of it, is given (roomGiven); a width a token says is not resolved here, and the story's
    // room stays
    const fr = figmaContract && figmaContract.anatomy && figmaContract.anatomy.root || {};
    const room = roomGiven(fr);
    if (room) notes.push(`read in a room ${room} wide, the width Figma draws the component at`);
    const { ownStyling, ownInsides, normalForm, byComponentName, placedAs, innerMatch, wholeHosts } = req('./derive.cjs');
    // (held to the library's token build its contracts were read under: byComponentName's `written`)
    const mainOf = byComponentName([...official.values()]);
    // the instances the design keeps whole (one hides a layer no prop shows): there it keeps layers equal to its component's,
    // which a partial cut would drop (derive's wholeHosts, the one roundTrip fills by)
    const wholeIn = wholeHosts(figmaContract, mainOf);
    // (and the layers it states a colour for: inside an instance kept whole, only there is the reading's icon colour kept)
    const colouredOf = figmaContract ? colouredIn(figmaContract) : null;
    // the room at the combination read: a variant that sets the root's width (a small breakpoint's 404) gives its own.
    // Joined by name, as the code's props are the design's on the toolkit's own render; a project's own names that
    // differ fall back to the base room, as before
    const comboOf = (args, design = figmaContract) => designCombo(design, props, joinedProps, args, L.pseudoOf, settings);
    const roomOf = (args) => {
      if (!figmaContract) return room;
      const combo = comboOf(args);
      const r = expand(figmaContract, { ...variantDefaults(figmaContract), ...combo }).root || {};
      return roomGiven(r) ?? room;
    };
    const read = async (asked, C = RUN) => {
      nowAt(`reading ${JSON.stringify(asked)}`);
      const { L, notes, ties, A, declared, layered, ownIcon, boxKept, boxGone, inherited, a11y } = C;
      // (the code's args; `asked` keeps a boolean said by an empty text a boolean, as the design's combination names it)
      const words = { words: L.container !== '#storybook-root' };
      let args = emptiedArgs(asked, props, words);
      try { await show(args, C); } catch (e) {
        if (!stateHidden(e, asked, props, L.pseudoOf, restOf(figmaContract))) throw e;
        // only where the boolean is what took it away: shown, the state finds it; hidden, no element of its own kind is left
        await show(emptiedArgs({ ...asked, ...Object.fromEntries(Object.values(props).filter((p) => p.emptied !== undefined).map((p) => [p.code, true])) }, props, words), C);
        await show({ ...args, __state: restOf(figmaContract) }, C);
        const on = ((L.pseudoOf || {})[asked.__state] || {}).on;
        if (!on || await call(L.tab, ([r, s]) => { const box = document.querySelector(r); return !box || !!box.querySelector(s); }, [L.container, subjectOf(on)])) throw e;
        const said = `${asked.__state}: with what takes it hidden by an empty text, nothing takes that state; read as rest there`;
        once(notes, said);
        args = { ...args, __state: restOf(figmaContract) };
      }
      // whether this combination is drawn focused (a forced :focus or :focus-visible): only there is an outline a focus
      // ring, as to-code writes one (ringOf) and code shows one; at any other state it is the box's own stroke (css.mjs
      // draws a centred or outside stroke as a solid outline). Read from the forced state alone (forcedFocus), never from an
      // arg whose value says "focus": a word is no proof the code drew a ring
      const focused = forcedFocus(L.pseudoOf, args.__state);
      const room = roomOf(asked);
      // the walk's root at this combination: its path, else the same element found apart from its positions where it
      // alone matches (looseSelector), else the path, which then draws nothing and says so
      const loose = looseSelector(rootSel), rootAt = loose ? await call(L.tab, ([s, l]) => (document.querySelector(s) || document.querySelectorAll(l).length !== 1 ? s : l), [rootSel, loose]) : rootSel;
      // the design at the combination read, expanded once where a part asks it
      let here = null;
      const drawnHere = () => here || (here = figmaContract ? expand(figmaContract, { ...variantDefaults(figmaContract), ...comboOf(asked) }) : {});
      if (room) await giveRoom(L.tab, { root: rootAt, container: L.container, climb: !L.root, width: room });
      // a text entry the design draws as two texts (to-code's entryOf): the <input> is its Placeholder until it holds a
      // value, then its Value; the ids, for the walk
      const entry = figmaContract ? (await import('./to-code.mjs')).entryOf(figmaContract) : null, entryIds = entry ? [entry.placeholder, entry.value] : null;
      // the mode axes of the project's tokens, each an attribute an element may carry (tools/tokens/modes.cjs)
      const P = req('../snapshot/projects.cjs');
      // (the tokens this read already holds, the self leg's included, which has no project paths to load them by)
      const modeKeys = modeKeysOf(req('../tokens/modes.cjs').axesOfTokens(L.tokens || (L.where && L.where.paths ? P.tokensOf(L.where.paths) : null)), figmaContract);
      // (and at a forced pointer state, the keys its variants set modes under, worked out from computed values there)
      // (each part to-code re-declares a mode of at that state, with the modes the design gives it under each key, and
      // its own answer here, null where the state takes the mode away: what a reading tries first, stateModes)
      const setByState = figmaContract && (L.pseudoOf || {})[args.__state] ? (await import('./to-code.mjs')).pointerModesOf(figmaContract, settings) : new Map();
      const stateKeyed = setByState.size ? { keys: [...setByState.values()].reduce((o, x) => { for (const [k, vs] of Object.entries(x.values)) o[k] = [...new Set([...(o[k] || []), ...vs])]; return o; }, {}), expect: Object.fromEntries([...setByState.keys()].map((id) => [id, Object.fromEntries(Object.keys(setByState.get(id).values).map((k) => [k, ((drawnHere()[id] || {}).modes || {})[k] ?? null]))])), stated: Object.fromEntries([...setByState].filter(([, x]) => (x.stated || []).length).map(([id, x]) => [id, x.stated])) } : null;
      // each element two layers of the design share, by what it draws (namedAt): its icon's name, else the first inside it
      const twice = [...new Set(named.map((x) => x[0]).filter((sl, i, a) => a.indexOf(sl) !== i))];
      const glyphs = twice.length ? await call(L.tab, (sels) => Object.fromEntries(sels.map((sl) => { const n = document.querySelector(sl), g = n && (n.getAttribute('data-icon') || (n.querySelector('[data-icon]') || { getAttribute: () => null }).getAttribute('data-icon')); return [sl, g || null]; })), twice) : {};
      const raw = await walkPage({
        call, figmaContract, others, partClass, partModifiers, iconClass, marks, shownSel, zeroShown, swapSel,
        ownRoots, named, designNames, L, rootAt, drawnHere, entryIds, modeKeys, stateKeyed, glyphs });
      if (!raw) throw new Error(`${rootAt} drew nothing with ${JSON.stringify(args)}`);
      // a box whose children say by z-index how they stack but not the design's order of them (one in the flow, no CSS
      // order: rules.mjs stackedFirst): its children read as painted, and said so; the box keeps the mark (stackUnknown),
      // to-figma's one row for it, its children's order compared in the design's direction (ranked)
      for (const e of raw) if (e.stackUnknown) {
        const said = `${e.id}: its children say how they stack by z-index, but not the design's order of them (one child in the flow, no CSS order), so not which way it counts; read as painted`;
        once(notes, said);
      }
      // a name its id here spells back is no name of its own (a placed menu's "Action footer" at actionFooter), by
      // derive's own test, which keeps one the id does not say ("Context menu item / Default", "Item 2" at item2)
      for (const e of raw) if (e.name && (e.parent == null || !keepsName(e.name, e.id))) delete e.name;
      // each element's matched styles fetched once for all the properties this render reads of it
      // (through the read cache, where the reading has one: read-cache.mjs; fetchLevels' source is part of the question)
      const styles = L.cache ? Object.assign(new Map(), { through: (sel, f) => L.cache.step('levels', `${fetchLevels}\0${sel}`, f) }) : new Map();
      // (with no read cache, the browser leg: the selectors the last render asked for, fetched together first, and this
      // render's asks noted for the next. A component's renders ask much the same: board-card's 15,808 asks over 894
      // renders, 205 of its 590 s, 2026-12-06; a `::` key is not noted: its base selector's fetch fills it)
      if (!L.cache) {
        await prefetchLevels(L.tab, L.levelsAsked || [], styles);
        const asked = L.levelsAsked = [], get = styles.get.bind(styles);
        styles.get = (k) => { if (!k.includes('::')) asked.push(k); return get(k); };
      }
      // the element each part's own styling is written on: a placed instance whose host draws no box (display: contents),
      // its control (ownBoxOf, where boxStyling read it; to-code writes its override there), else the part itself
      // (each placed instance's box, as the walk chose it, boxAt: its styling's declarations are found on that box, and
      // its place in its parent's flow on the box there, its control where the host draws none, never an inner root)
      const boxAt = new Map(raw.filter((e) => e.boxAt).map((e) => [e.id, e.boxAt])), flowBoxAt = new Map(raw.filter((e) => e.flowAt).map((e) => [e.id, e.flowAt]));
      for (const e of raw) { if (e.rootUnread) notes.push(`${e.id}: its component's root (${e.rootUnread}) is no selector the browser parses, so its styling is read off its host`); delete e.boxAt; delete e.flowAt; delete e.rootUnread; }
      // (a text entry's words are styled on the entry)
      const entryAt = new Map(raw.filter((e) => e.entryOf).map((e) => [e.id, e.entryOf])); for (const e of raw) delete e.entryOf;
      const styledAt = (part) => { const id = entryAt.get(part) ?? part; return boxAt.has(id) ? `[data-contract-id="${id}"] ${boxAt.get(id)}` : boxSelector(id, null); };
      // (where a frame's layout, padding and gaps are written: its box for what scrolls, where it has one)
      const scrolled = new Set(raw.filter((e) => e.scrollBox).map((e) => e.id)), layoutAt = (id) => (scrolled.has(id) ? scrollSelector(id) : styledAt(id));
      // whether this component's own rule (or a host's it places) writes `prop` on the placed one, holderOf: untold, no
      // rule is called this one's, and the reading says so and carries it (sayUntold)
      const slugs = new Map(raw.map((e) => [e.id, e.slug])), parentOf = new Map(raw.map((e) => [e.id, e.parent]));
      // (what holds a part: the placed ones it stands in, by the page or by its id, and the component read, the root)
      const holdersOf = (id) => { const ids = new Set(); for (let p = parentOf.get(id); p && p !== 'root' && !ids.has(p); p = parentOf.get(p)) ids.add(p); const up = id.split('/'); for (let i = up.length - 1; i > 0; i--) ids.add(up.slice(0, i).join('/')); return [...[...ids].filter((p) => slugs.get(p)).map((p) => [slugs.get(p), boxSelector(p, null)]), [name, '[data-contract-id="root"]']]; };
      const hookOf = (id) => { const e = (m.elements || {})[id]; if (e) return typeof e === 'string' ? e : e.selector || null; const up = id.split('/'); for (let i = up.length - 1; i > 0; i--) { const ps = partsBySlug.get(slugs.get(up.slice(0, i).join('/'))); if (ps) return ps[up.slice(i).join('/')] || null; } return null; };
      const ruledAt = async (id, at, prop, slugOf = slugs.get(id), say = (why) => sayUntold(C, why)) => {
        const held = holdersOf(id), rule = await authoredRule(L.tab, at, prop, styles);
        const by = await holderOf(L.tab, call, rule, at, boxSelector(id, null), { slug: slugOf, owner: L.sheetOwner ? L.sheetOwner() : null, hook: hookOf(id), holders: held.map(([f]) => f), outer: held.filter(([f]) => f === slugOf).map(([, q]) => q) });
        if (by === null) say(`${id}: whose rule writes its ${prop} cannot be told (${rule.selector}); not read as this component's`);
        return [rule && rule.selector, by === true];
      };
      const flowAt = (id) => (flowBoxAt.has(id) ? `[data-contract-id="${id}"] ${flowBoxAt.get(id)}` : boxSelector(id, null));
      await ownClips(raw, { authoredWidth, throughInherit, winning, call, tab: L.tab, styles, styledAt });
      // a whole computed border may be a floored one (1.5px reads 1px): the cascade's, as the code audit reads it
      for (const e of raw) if (e.border && Number.isInteger(e.border.width)) { const w = await authoredWidth(L.tab, styledAt(e.id), 'border-top-width', { cache: styles }); if (w != null && Math.floor(w) === e.border.width) e.border.width = w; }
      // and a whole computed outline offset may be a snapped one (Chrome rounds it as a border width, CSSWG #12906: a 1px
      // stroke across the edge, calc(1px / -2), computes -1px, as one inside would): the cascade's, resolved where it is
      // written (a custom property, a calc), kept where its snapping gives back what computed
      // (only an outline on the element itself, never a ring a ::after draws, whose offset is its own rule's; and only a
      // negative one, a stroke across or inside the edge: a positive half pixel stays as computed)
      for (const e of raw) for (const o of [e.outline, e.ownOutline]) if (o && !o.after && o.offset + (o.auto || 0) < 0 && Number.isInteger(o.offset)) {
        const said = await authoredWidth(L.tab, styledAt(e.id), 'outline-offset', { raw: true, cache: styles });
        const v = said && (/^-?(?:\d+(?:\.\d+)?|\.\d+)(?:[eE][+-]?\d+)?px$/.test(said.trim()) ? parseFloat(said) : await call(L.tab, lengthAt, [styledAt(e.id), said, CSS_WIDE]));
        if (typeof v === 'number' && Number.isFinite(v) && snappedOffset(v) === o.offset + (o.auto || 0)) o.offset = v - (o.auto || 0);
      }
      // a box the code sizes itself (height: 24px, a minimum), which a hug would lose: the cascade's own value,
      // as the contract's minHeight/minWidth (Figma's min sizes on an auto layout)
      // written physically or logically (block-size is height in a horizontal writing mode), in px or rem
      // (the root's font size the page computes, for a rem: none readable, said, and no rem length is read (lengthPx refuses
      // it), never 16 taken in its place)
      if (C.remPx == null) {
        C.remPx = await call(L.tab, () => parseFloat(getComputedStyle(document.documentElement).fontSize) || null);
        const why = 'the root font size could not be read: no length written in rem is read';
        if (C.remPx == null) once(notes, why);
      }
      // where a text is cut: the declarations of the element that holds its words; white-space as it computes, as a
      // parent's nowrap reaches the words (an inherited property)
      const readCut = async (e, loose) => {
        const sel = `[data-contract-id="${loose ? e.parent : e.id}"]`, cut = {};
        for (const p of LINES_CSS) cut[p] = await authoredWidth(L.tab, sel, p, { raw: true, cache: styles });
        // (a text written never to wrap, and not cut, grows both ways whatever size it states: rules.mjs autoResizeOf)
        const nowrap = e.kind === 'text' && writtenNowrap(cut['white-space'], loose, e.width === 'fill');
        cut['white-space'] = await call(L.tab, (q) => { const n = document.querySelector(q); return n ? getComputedStyle(n).whiteSpace : null; }, sel);
        const lines = linesFromCss(cut, e.content);
        // (and one whose minimum height is its words' own grows down at the height it states: css.mjs)
        const grows = e.kind === 'text' && !loose && !lines && growsDown(await authoredWidth(L.tab, sel, 'min-block-size', { raw: true, cache: styles }) || await authoredWidth(L.tab, sel, 'min-height', { raw: true, cache: styles }));
        if (e.kind === 'text') e.autoResize = autoResizeOf(e.width, e.height, nowrap && !lines, grows);
        // (the overflow a cut needs is the cut's, as css.mjs writes it for one: no clip of the text's own beside it)
        if (lines) { Object.assign(e, lines); if (e.kind === 'text' && e.overflow === 'hidden') delete e.overflow; if (e.unsaid) e.unsaid = e.unsaid.filter((w) => !w.startsWith('`overflow-x: clip`')); }
      };
      // (the number as Chrome serves it, kept: never rounded further, nor the design's put in its place, at the precision
      // Chrome serialises it (browser-fact:number-serialised-six-significant-digits); the compare holds the two within
      // that (rules.mjs sameAsRead). Only the float noise of the rem's scaling is cut, at twelve significant digits)
      const lengthOf = (v) => { const px = lengthPx(v, C.remPx); return px == null ? null : +px.toPrecision(12); };
      // a minimum or maximum the code writes (a set size is the size's own, read with the sizing below)
      // (one taken from a var's computed length: kept only where the tokens name it back, never as the length a window gave)
      const viaVar = new Set();
      // the icon marks (the walk's `mark`), kept here and off the reading
      // (and those of them whose glyph is the box's own masked background, paintsAsBox: the rest paint by an svg's fill)
      const boxMark = new Set(raw.filter((e) => paintsAsBox(!!e.mark, !!e.svgInside)).map((e) => e.id)), svgWrap = new Set(raw.filter((e) => e.mark && e.svgInside).map((e) => e.id)); for (const e of raw) delete e.svgInside;
      const mark = new Set(raw.filter((e) => e.mark).map((e) => e.id)); for (const e of raw) delete e.mark;
      // a box laid out as a grid: its tracks as the sheet writes them, the one place their sizing is said (the computed
      // list is px alone, css-grid-1 §7.2.6); one whose code states no grid, no tracks nor a child's lines (a box centring
      // what it holds), is no Figma grid, read as before (rules.mjs gridFromSheet)
      for (const e of raw) if (e.layout && e.layout.direction === 'grid') {
        const written = Object.fromEntries(await Promise.all([['columns', 'grid-template-columns'], ['rows', 'grid-template-rows'], ['areas', 'grid-template-areas']].map(async ([k, p]) => [k, await authoredWidth(L.tab, layoutAt(e.id), p, { raw: true, cache: styles })])));
        const r = gridFromSheet(e.layout, written, { lined: raw.some((x) => x.parent === e.id && x.cell && !x.cell.landed && !x.cell.unplaced), remPx: C.remPx });
        if (r.layout) e.layout = r.layout; else delete e.layout;
        for (const m of r.notes) notes.push(`${e.id}: ${m}`);
      }
      // (a layer's alignment in its cell that is none of Figma's: said, the cell kept without it; and a cell in a box read
      // as no Figma grid, a text's blocks, dropped; and one no line can be read of, said)
      for (const x of raw) if (x.cell) {
        if (x.cell.alignUnread) { notes.push(`${x.id}: its ${x.cell.alignUnread.join(', ')} in its grid cell is none of Figma's alignments: not read`); delete x.cell.alignUnread; }
        const up = raw.find((y) => y.id === x.parent);
        const none = !up || !up.layout || up.layout.direction !== 'grid', { unplaced } = x.cell;
        if (unplaced && !none) notes.push(`${x.id}: its cell in its grid is not read, as ${unplaced}`);
        if (none || unplaced) delete x.cell; else delete x.cell.landed;
      }
      // (a placed instance's too, on the box in its parent's flow: flowAt)
      // the parts turned a quarter (turnOf): laid out by their wrapper, which the parent lays out, never by a place of their
      // own; their minimum and maximum are the wrapper's, on the swapped axis (to-code writes them so)
      const turnedIds = new Set(await call(L.tab, () => [...document.querySelectorAll('[data-contract-turn]')].map((n) => n.getAttribute('data-contract-turn'))));
      const celledIds = new Set(await call(L.tab, () => [...document.querySelectorAll('[data-contract-cell]')].map((n) => n.getAttribute('data-contract-cell'))));
      // the boxes a part's size may be written on, the one that says it first, each with whether it stands on the other axis:
      // its turn's wrapper or its cell, then `own`, its own in its parent's flow (a cell or a wrapper that states none leaves it there)
      const sizeBoxes = (id, own) => [...(turnedIds.has(id) || celledIds.has(id) ? [[flowSelector(id, turnedIds, null, celledIds), turnedIds.has(id)]] : []), [own, false]];
      // a length the code writes for a property on a box: its own (px or rem), or one written as a token, var(), the length it
      // computes to, which the tokens below name back as that token
      const authoredLength = async (q, css) => {
        const w = await authoredWidth(L.tab, q, css, { raw: true, cache: styles }), own = lengthOf(w);
        return { own, v: own ?? (/^\s*var\(/.test(w || '') ? lengthOf(await call(L.tab, ([q, prop]) => { const n = document.querySelector(q); return n ? getComputedStyle(n).getPropertyValue(prop) : null; }, [q, css])) : null) };
      };
      // (a rule's selector that holds only while the box holds no element: to-code's whileEmpty, EMPTY_FORMS)
      const emptyOnly = (sel) => EMPTY_FORMS.some((f) => String(sel || '').trim().endsWith(f));
      // (a size said to hold only while the box is empty, beside any already said, in derive's order: width, then height)
      const keptWhileEmpty = (e, f) => [...(e.whileEmpty || []), f].sort((x, y) => (x === 'minWidth' ? -1 : y === 'minWidth' ? 1 : 0));
      // (a part inside a placed instance: sized there by its component's rules)
      const byId = new Map(raw.map((x) => [x.id, x]));
      const insideInstance = (e) => { for (let p = byId.get(e.parent); p; p = byId.get(p.parent)) if (p.kind === 'instance') return true; return false; };
      // (a mark's minimum over its content box is its glyph's room, which keeps it hugging: to-code markRoom; no minimum)
      for (const e of raw) if (['container', 'slot', 'text', 'instance'].includes(e.kind) || mark.has(e.id)) { const [[q, turnedHere]] = sizeBoxes(e.id, flowAt(e.id)); const room = keepsRoom(e, mark) && (await authoredWidth(L.tab, q, 'box-sizing', { raw: true, cache: styles }) || '').trim() === 'content-box'; for (const [css, side] of BOUND_CSS) {
        if (room && side.startsWith('min')) continue;
        const field = turnedHere ? otherAxis(side) : side;
        const { own, v } = await authoredLength(q, css);
        // (a 0 written as a token, var(), is a minimum the design binds to a token worth 0, read and named back below;
        // a bare 0 is the sheet's own reset (css.mjs: a filling flex item's min-width: 0), no minimum of the design's)
        if ((v || (v === 0 && own == null)) && !(field in e)) {
          // written to hold only while the box holds no element (to-code's whileEmpty, EMPTY_FORMS): said so; inside a
          // placed instance, its component's rule, which derive keeps none of there: not read
          const whileEmpty = emptyOnly(await authoredSelector(L.tab, q, css, styles));
          if (whileEmpty && insideInstance(e)) continue;
          e[field] = v; if (own == null) viaVar.add(`${e.id}.${field}`);
          if (whileEmpty && !(e.whileEmpty || []).includes(field)) e.whileEmpty = keptWhileEmpty(e, field);
        }
      } }
      // a box holding elements at this combination that the sheet sizes while it holds none (to-code's whileEmpty,
      // EMPTY_FORMS: a group a boolean empties, which Figma keeps at its size): the rule is the code's at every
      // combination, so it is read here too, from the stylesheet (emptyRuleOf: nothing on the page is moved); a size its
      // own rule already says, or one no such rule writes, is not. Where every element it holds is drawn as none, the rule
      // cannot apply (the box still holds them), so it is not read: the minimum the design keeps there is missing, a row.
      // What it cannot weigh, and an empty-only rule no part's box matches, are notes
      const sheetEmpty = await call(L.tab, ([src, forms, within]) => new Function(`return ${src}`)()(null, forms, {}, within), [emptyRuleSource(), EMPTY_FORMS, styledAt('root')]);
      for (const why of sheetEmpty.said) once(notes, why);
      if (sheetEmpty.rules.length) {
        const MIN = Object.fromEntries(['minWidth', 'minHeight'].map((f) => [f, BOUND_CSS.filter(([, side]) => side === f).map(([css]) => css)]));
        const held = new Set();
        // (every part's box asked which rules name it, so one no part's box matches is said; only a container's or a
        // slot's sizes read)
        for (const e of raw) {
          const got = await call(L.tab, ([src, q, forms, min]) => { const n = document.querySelector(q); return n ? { ...new Function(`return ${src}`)()(n, forms, min), empty: !n.firstElementChild } : null; }, [emptyRuleSource(), flowAt(e.id), EMPTY_FORMS, MIN]);
          if (!got) continue;
          for (const x of got.seen) held.add(x);
          // (nor a part inside a placed instance: its component's rules size it there, as derive keeps none for it)
          if (!['container', 'slot'].includes(e.kind) || mark.has(e.id) || turnedIds.has(e.id) || insideInstance(e)) continue;
          // (empty here, its rule holds and the reading above took it)
          if (got.empty) continue;
          if (got.hiddenAll) { if (got.matched.length) { const why = `${e.id}: every element it holds drawn as none, so its rule sized while empty never applies; its size while empty not read`; once(notes, why); } continue; }
          for (const why of got.said) once(notes, `${e.id}: ${why}`);
          for (const [side, { raw: w, resolved }] of Object.entries(got.sides)) {
            if (side in e || !resolved) continue;
            const v = lengthOf(resolved);
            if (!v) continue;
            e[side] = v; if (lengthOf(w) == null) viaVar.add(`${e.id}.${side}`);
            e.whileEmpty = keptWhileEmpty(e, side);
          }
        }
        // (one naming a box not in the component at this combination is another combination's, read there, or another
        // component's)
        for (const { sel, present } of sheetEmpty.rules) if (present && !held.has(sel)) { const why = `${sel}: a rule sized while empty that no part's box matches; not read`; once(notes, why); }
      }
      // layout and sizing as the code wrote them, read through the one table (rules.mjs) from the element's and its
      // parent's authored declarations: never a measured box, which keeps no hug or fill (CSSOM gives used pixels).
      // A fixed size keeps the length it renders at, which is the length written; a placed part is phase 5's.
      // where no rule sets display, the box's own (a span is inline, a div block): the computed value, which for
      // display is what was written or the element's default, never a measurement
      const unsized = [], pulledBy = {}, insetBy = {};
      const shown = await call(L.tab, (src) => { const turnOf = new Function(`return ${src}`)(); return Object.fromEntries([...document.querySelectorAll('[data-contract-id]')].map((n) => { const P = turnOf(n, getComputedStyle).up; return [n.getAttribute('data-contract-id'), [getComputedStyle(n).display, P ? getComputedStyle(P).display : 'block']]; })); }, turnOf.toString());
      // where each part sits in its parent, all four edges measured from the parent's box (as Figma measures x and y),
      // for an offset written as a token and for a point placed() never measured
      const insets = await call(L.tab, ([src, usrc, tsrc, osrc]) => new Function(`return ${src}`)()(document, usrc, tsrc, osrc), [insetsIn.toString(), unturn.toString(), turnOf.toString(), `[${laidOutOf.toString()}, ${laidOutRect.toString()}]`]);
      // (each placed instance's props, read once the walk is done, for where its insides sit (layoutOf, unplacedIn) and for its
      // `with` below)
      const placedProps = placedPropsOf({ L, C, A, official, props, raw, figmaContract, swapSpelling });
      // (a part with no place of its own inside a placed component, unplacedIn: the walk's place for it is left out too)
      // (a placed instance's main's root at the props it is drawn at, `with`, as derive lays its insides out there: an
      // avatar whose root lays out a row but at one appearance places its parts absolutely)
      const withOf = new Map(raw.filter((e) => e.kind === 'instance' && e.attrs).map((e) => [e.id, placedProps(e.id, e).w]));
      const rawWith = raw.map((e) => (withOf.has(e.id) ? { ...e, with: withOf.get(e.id) } : e));
      const layoutOf = placedLayoutOf(mainOf, withOf);
      for (const e of raw) if (e.parent != null && unplacedIn(rawWith, e, layoutOf, mainOf)) { delete e.absolute; if (e.position === 'absolute') delete e.position; }
      // (the parent's length a share of it resolves against, as its sheet writes it, px or rem, at every decimal written:
      // its reading's two decimals would move a share of it past the half hundredth sameAsRead allows; else as read)
      // (`written`: the sheet's length only, null where it writes none, never the reading's own: stretchedLength)
      const writtenRoom = async (u, axis, { written = false, hugged = false } = {}) => {
        if (!(u.id in shown)) return written ? null : u[axis];
        // (the logical property first, as css.mjs writes it, else the physical one; one that is no px or rem length, none)
        const sel = boxSelector(u.id, shown[u.id][0]), len = (w) => { const px = lengthPx(w, C.remPx); return px != null && px >= 0 ? px : null; };
        const sizes = await Promise.all([axis === 'width' ? 'inline-size' : 'block-size', axis].map((p) => authoredWidth(L.tab, sel, p, { raw: true, cache: styles })));
        const own = len(sizes[0]) ?? len(sizes[1]);
        if (own != null) return own;
        // (asked so, one that writes no length hugs what it holds: its box, huggedRoom)
        const hug = hugged ? huggedRoom(sizes, u.box ? u.box[axis === 'width' ? 0 : 1] : null) : null;
        if (hug != null) return hug;
        // (one written no length but placed absolute and stretched between two insets it writes, in a positioned
        // parent: that parent's written room less both, where its box confirms it (stretchedLength), a frame pinned top and
        // bottom whose line is 100% of it; insets only stretch an absolutely positioned box, CSS 2 §10.3.7; a fixed one is placed against the viewport, not its
        // parent, so it is none. Each inset the
        // logical property first, as css.mjs writes it, else the physical one, as insetsOf reads)
        const up = raw.find((r) => r.id === u.parent), ends = axis === 'width' ? [['inset-inline-start', 'left'], ['inset-inline-end', 'right']] : [['inset-block-start', 'top'], ['inset-block-end', 'bottom']];
        const placed = insetsStretch(await authoredWidth(L.tab, sel, 'position', { raw: true, cache: styles }));
        const inset = async ([l, ph]) => lengthOf(String(await authoredWidth(L.tab, sel, l, { raw: true, cache: styles }) ?? '')) ?? lengthOf(String(await authoredWidth(L.tab, sel, ph, { raw: true, cache: styles }) ?? ''));
        const [near, far] = placed ? await Promise.all(ends.map(inset)) : [null, null];
        const between = up && near != null && far != null ? stretchedLength(await writtenRoom(up, axis, { written: true }), near, far, { positioned: await positionedUp(up), border: !!(up.border && up.border.inLayout), box: u.box ? u.box[axis === 'width' ? 0 : 1] : null }) : null;
        return between ?? (written ? null : u[axis]);
      };
      // (whether a part's parent is positioned, so the containing block a share of it resolves against: shareOf)
      const positionedUp = async (u) => u.id in shown && /^(relative|absolute|fixed|sticky)$/.test(String(await authoredWidth(L.tab, boxSelector(u.id, shown[u.id][0]), 'position', { raw: true, cache: styles }) || '').trim());
      await readSizes({
        authoredWidth, call, figmaContract, mainOf, L, notes, A, room, raw, styles, readCut, lengthOf, mark,
        turnedIds, celledIds, unsized, pulledBy, insetBy, shown, insets, rawWith, layoutOf, writtenRoom, positionedUp });
      // values to tokens
      const anatomy = {}, drawn = {}, ring = [];
      // (the collection each token was read from where the build writes its name per collection: heldBy, by where it was read)
      const heldAt = [];
      const tokenNames = { kept: prefixed, slugs: (settings && settings.collectionSlugs) || null };
      const tok = tokenNamer({ tab: L.tab, call, styles, styledAt, table, prefixed, tokenNames, drawnHere, heldAt, authoredVars, authoredSideVars, authoredLayerVars, authoredStrokeVars, authoredValue });
      // (each part read, by id: where a text sits, for placedEcho)
      const partsRead = Object.fromEntries(raw.map((e) => [e.id, e]));
      // (the combination read, in the words of the contract the markup was drawn from; code-only reads have none)
      const combo = figmaContract ? comboOf(asked, L.drawnFrom || figmaContract) : null;
      await readPaint({
        self, name, authoredWidth, authoredVars, layerVars, authoredValue, authoredOwn, authoredStated, authoredSide, authoredRule, authoredSelector,
        authoredCurrentColor, authoredPaintKeyword, cssShadows, shadowKey, call, official, settings, figmaContract,
        table, props, joinedProps, mainOf, C, L, notes, ties, A, declared, layered, ownIcon, boxKept, boxGone,
        inherited, args, focused, drawnHere, raw, styles, styledAt, layoutAt, ruledAt, flowAt, sizeBoxes, viaVar, boxMark, svgWrap, mark,
        pulledBy, insetBy, shown, placedProps, anatomy, drawn, ring, heldAt, tok, tokenNames, partsRead, combo });
      // (as the design's own ring layer where it draws one: ringKeyOf)
      // (the rings and the combination both in the contract the markup was drawn from: drawnFrom is set only on --second,
      // which runs beside a design, from-code exiting without one; code-only reads have neither, and no combination)
      // (the ring as the design keys, names and places it, against what the reading alone would place: taken from the design)
      // (a ring the module's label names, to-markup's ringKeys, keyed and named by the code: never taken)
      { const saidRings = L.self && L.figmaOf ? (L.figmaOf(name) || {}).rings || {} : {};
        const alone = ring.length && (L.drawnFrom || figmaContract) ? placeRings(JSON.parse(JSON.stringify(anatomy)), ring, null, null, settings, saidRings) : null;
        placeRings(anatomy, ring, L.drawnFrom || figmaContract, combo, settings, saidRings);
        for (const x of anatomy.unkeyed) once(notes, x);
        if (alone) A.add('design-ring-layer', ...changedPaths(alone, JSON.parse(JSON.stringify(anatomy))).map((p) => `anatomy.${p}`));
        if (ring.some(([id]) => Object.hasOwn(saidRings, id) && anatomy.rings.includes((saidRings[id] || {}).key))) declared.add('ring-keys'); }
      // a placed component not opened (its insides its own audit's) that draws one graphic, coloured by the colour the
      // code writes on the instance (an svg in currentColor): that colour, said as Figma says it, on the glyph inside,
      // named by the token the code wrote (never one guessed by value), keyed as an instance names it (derive asPlaced);
      // one equal to its component's own is folded below
      // (the key the placed module declares first, the code's own; else the library contract's, taken from the design)
      if (keyInstances(anatomy, keyFromCode, keyOfPlaced, A)) declared.add('placed-key');
      for (const [hid, h] of Object.entries(anatomy)) {
        const hm = h.kind === 'instance' && mainOf(h.component, h.key);
        if (!hm || Object.keys(anatomy).some((k) => k.startsWith(`${hid}/`))) continue;
        const M = atProps(hm, h.with || {});
        const drawing = markGlyph(M);
        if (!drawing) continue;
        const q = `[data-contract-id="${hid}"]`, written = await authoredWidth(L.tab, q, 'color', { raw: true, cache: styles });
        if (!written || !/var\(/.test(written)) continue;
        const shown = await call(L.tab, (sel) => { const n = document.querySelector(sel); return n ? getComputedStyle(n).color : null; }, q);
        const t = shown && await tok('icon', shown, `${hid}.color`, ['color'], hid);
        if (typeof t === 'string' && !/^rgba?\(/.test(t)) for (const [k, { absolute, constraints, paths, ...g }] of drawing.layers) anatomy[`${hid}/${k === drawing.key && g.name && drawing.up.length === 0 ? camel(g.name) : k}`] = k === drawing.key ? { ...g, parent: g.parent === 'root' ? hid : `${hid}/${g.parent}`, background: t } : { ...g, parent: g.parent === 'root' ? hid : `${hid}/${g.parent}` };
      }
      inheritedDisabled(anatomy, mainOf, figmaContract ? expand(figmaContract, { ...variantDefaults(figmaContract), ...comboOf(args) }) : null, L.value);
      // each combination in the one spelling, and a placed instance's own styling left to its component, as derive does
      // each of its flats before folding them: so base and variants are cut alike
      // and a layer read inside it that equals its component's there (a contract keeps an override only where it differs)
      // (a zero the code leaves unsaid inside it is its component's own token there, as zeroTokens says it of this one's)
      for (const [hid, h] of Object.entries(anatomy)) {
        const hm = h.kind === 'instance' && mainOf(h.component, h.key);
        if (!hm) continue;
        // (and the instance's own styling against its component's root at its props, a zero there that root's token)
        { const R = atProps(hm, h.with || {}).root; if (R) A.take('placed-main-token', { anatomy: { [hid]: h } }, () => zeroTokens(h, { ...R, modesIn: placedModes(anatomy, hid, { root: R }) }, L.value, { fill: true })); }
        const inner = Object.fromEntries(Object.keys(anatomy).filter((k) => k.startsWith(`${hid}/`)).map((k) => [k.slice(hid.length + 1), anatomy[k]]));
        if (!Object.keys(inner).length) continue;
        const { M } = placedAs(anatomy, hid, hm, mainOf), { match } = innerMatch(anatomy, hid, M); // (what it leaves unsure: colourKept says it, by-place)
        for (const [rel, e] of Object.entries(inner)) if (match[rel] && M[match[rel]].kind === e.kind) A.take('placed-main-token', { anatomy: { [`${hid}/${rel}`]: e } }, () => zeroTokens(e, { ...M[match[rel]], modesIn: placedModes(anatomy, hid, M, match[rel]) }, L.value, { fill: true }));
      }
      readCleared(anatomy, mainOf, L.value, { squared: !!L.self }); normalForm(anatomy); colourKept(A, anatomy, mainOf, { partial: true, whole: wholeIn, coloured: colouredOf, reading: true });
      // (an instance the design hides a layer of, with nothing shown in it on the page (`nothingIn`), of a component that
      // draws some at the props read, hides them all: the word derive gives one walked so. Of one the design keeps no
      // layer of hidden, a page that shows nothing in it is not judged here: its component may draw it on its own box)
      for (const [id, e] of Object.entries(anatomy)) { if (!e.nothingIn) continue; delete e.nothingIn; const m = wholeIn.has(id) && mainOf(e.component, e.key); if (m && Object.keys(placedAs(anatomy, id, m, mainOf).M).some((k) => k !== 'root')) e.hidesAll = true; }
      if (!self) await fieldsStated(anatomy, stated, { tab: L.tab, call, styles, at: (id, p) => (/^flex-/.test(p) ? flowAt(id) : styledAt(id)), dated, authoredValue, authoredRule });
      Object.defineProperty(anatomy, 'drawn', { value: drawn });
      // what assistive technology is told at this combination and what Tab reaches (parity/ax.mjs), once per combination,
      // last (it presses Tab); a question the read cache keeps as any other, by the reader's source and the container.
      // Kept with the combination as the design names it, for eval to judge against the knowledge base's kind
      // (reads beside each other in a wave that ask this same combination each read it, and the later is dropped as it is
      // taken: the run keeps the first, as the serial read does, which skipped the second)
      // (the window it was read at is no part of the combination: one row each)
      const at = JSON.stringify({ ...args, __window: undefined });
      if (!a11y.has(at)) {
        const AX = await import('../parity/ax.mjs');
        const got = L.cache ? await L.cache.step('a11y', `${AX.A11Y_SOURCE}\0${L.container}`, (t) => AX.a11yRead(t, L.container)) : await AX.a11yRead(L.tab, L.container);
        a11y.set(at, { when: figmaContract ? comboOf(asked) : Object.fromEntries(Object.entries(args).filter(([, v]) => v !== undefined)), ...got });
      }
      return anatomy;
    };

    // the tabs a run of independent reads goes through: this one alone, or, where the source can fork, up to four (the
    // browser leg's session pool, the self leg's one Chrome, each fork with its own read cache chain), each read on its
    // own tab and taken in its place (readInOrder, scratchOf); with the read cache, only once it has sent a read to Chrome:
    // a fork costs some 1.5 s to build, and a reading the cache answers whole took 12 s on four tabs, 7 on one
    const forks = [];
    const lanesFor = async (n) => {
      if (!L.fork || n < 2 || (L.cache && !L.cache.stats.launched)) return [null];
      const more = Math.min(4, n) - 1;
      while (forks.length < more) forks.push(await L.fork());
      return [L, ...forks.slice(0, more)];
    };
    const readOn = async (asked, lane) => {
      if (!lane) return { got: await read(asked) };
      const C = scratchOf(RUN, lane);
      // (a read that failed says so with what it began without: readInOrder reads it again where the run knows more)
      return read(asked, C).then((got) => ({ got, merge: C.merge, stale: C.stale }), (error) => ({ error, stale: C.stale }));
    };
    let base, variants, renders;
    const build = async () => {
    base = await read(defaults); variants = []; renders = [[{}, base]];
    for (const [k, p] of Object.entries(props)) {
      if (p.type === 'swap') continue;
      const others = p.type === 'enum' ? p.values.filter((v) => v !== p.default) : p.type === 'boolean' ? [!p.default] : [];
      // a value that draws what the default draws picks content, not style (an icon by name):
      // two such in a row make the prop a swap, as Figma's instance swap is, and none of the rest is rendered
      // a value that shows nothing: named so, and drawn with a layer fewer in the design at that combination (showsNothing);
      // with no design, in the code's own drawing at it (drawnByCode), each value drawn once
      const drawn = new Map([[p.default, base]]);
      const draw = async (v) => { if (!drawn.has(v)) drawn.set(v, await read({ ...defaults, [p.code]: v })); return drawn.get(v); };
      const at = figmaContract ? (v) => expand(figmaContract, { ...variantDefaults(figmaContract), ...comboOf({ ...defaults, [p.code]: v }) }) : await drawnByCode(p, draw);
      const empty = (v) => p.type === 'enum' && showsNothing(v, p.values.filter((o) => o !== v), at), defaultEmpty = empty(p.default);
      const absent = others.filter(empty);
      let alike = 0;
      // a change only to the glyph drawn (an icon's asset, or a nested icon's swap; avatar's icon by name) is content
      // too: else every glyph of the set was a value, and avatar's pairs and triples ran to some 30 000 reads
      const glyphOnly = (d, got, from = base) => !d.add && !d.remove && !!d.set && Object.keys(d.set).every((sk) => {
        const at = sk.lastIndexOf('.'), id = sk.slice(0, at);
        if (sk.slice(at + 1) === 'asset') return true;
        if (sk.slice(at + 1) !== 'with') return false;
        const a = from[id].with || {}, b = got[id].with || {}, g = got[id].glyphOf || [];
        return [...new Set([...Object.keys(a), ...Object.keys(b)])].every((q) => a[q] === b[q] || g.includes(q));
      });
      // where the default shows nothing (button's icon, unset), each glyph adds the icon: one is alike to the glyph
      // before it, and the first says what the prop shows
      let prev = null, shownBy = null;
      for (const v of [...absent, ...others.filter((x) => !absent.includes(x))]) {
        const got = await draw(v);
        const d = delta(base, got);
        if (defaultEmpty && !absent.includes(v) && !shownBy && d.add && !d.remove) { shownBy = String(v); props[k].shows = Object.keys(d.add); }
        const dp = prev && delta(prev, got, base);
        // a pointer state that changes nothing here (a checked switch's hover) is still a state, never a swap
        const same = !absent.includes(v) && p.type === 'enum' && p.role !== 'interaction' && (!Object.keys(d).length || glyphOnly(d, got) || (defaultEmpty && !!dp && (!Object.keys(dp).length || glyphOnly(dp, got, prev))));
        if (!absent.includes(v)) prev = got;
        // two in a row, as said: a value between them that draws more (a password field's reveal) keeps it an enum
        alike = same ? alike + 1 : 0;
        if (same && alike === 2) { props[k] = { type: 'swap', default: p.default, code: p.code, ...(p.required && { required: true }), ...(props[k].shows && { shows: props[k].shows }), ...(shownBy && { glyph: shownBy }), ...(at && { empty: [...absent, ...(defaultEmpty ? [p.default] : [])].map(String) }) }; break; }
        renders.push([{ [k]: p.type === 'boolean' ? v : String(v) }, got]);
        if (absent.includes(v) && d.remove && !d.add) props[k].shows = d.remove;
        if (Object.keys(d).length) variants.push({ when: { [k]: p.type === 'boolean' ? v : String(v) }, ...d });
      }
      // what the first glyph showed is a swap's; a prop that stays an enum (badge's none, dot, count) keeps none of it
      if (shownBy && props[k].type !== 'swap') delete props[k].shows;
      // a swap's renders are the default's: nothing to rebuild beyond it
      if (props[k].type === 'swap') {
        // (but the one that shows it, where the default shows nothing: it is the boolean's true)
        for (let i = renders.length - 1; i > 0; i--) if (k in renders[i][0] && !empty(renders[i][0][k]) && renders[i][0][k] !== shownBy) renders.splice(i, 1);
        // and its layers: a glyph value read before the second showed it a swap (avatar's arrow-down-narrow-wide)
        variants = variants.filter((x) => !(k in x.when && !empty(x.when[k]) && x.when[k] !== shownBy));
      }
    }
    };
    await build();
    // an enum the component declares no default for starts where it draws with the prop unset,
    // not where the story starts it; one at a time, each against renders made with the defaults so far
    for (const [k, p] of Object.entries(props)) {
      if (p.type !== 'enum' || !p.undeclared) continue;
      // a prop the component needs (sidebar menu item's icon) does not draw unset: the story's start stays the default
      const drew = ([w]) => k in w || !Object.keys(w).length;
      const unset = await read({ ...defaults, [p.code]: undefined }).catch((e) => { if (!/sb-show-errordisplay/.test(e.message)) throw e; return null; });
      if (!unset) { notes.push(`${k}: unset, the story does not draw; the default is the story's, ${p.default}`); continue; }
      const hit = renders.find((x) => drew(x) && !Object.keys(delta(unset, x[1])).length);
      const v = hit && (k in hit[0] ? hit[0][k] : p.default);
      if (!hit) notes.push(`${k}: unset, the component draws none of its values; the default is the story's, ${p.default}`);
      else if (v !== p.default) { p.default = v; defaults = { ...defaults, [p.code]: v }; await build(); }
    }
    for (const p of Object.values(props)) delete p.undeclared;

    // what two props do together that each alone does not explain: read every pair of
    // non-default values, and where expand() mispredicts it, a pair layer (as derive.cjs has)
    const codeNamed = codeName(name, L.figmaOf); if (codeNamed.declared) declared.add('component-name');
    const fromCode = { contract: 1, component: codeNamed.component, code: readFrom(L, m.story), props: Object.fromEntries(Object.entries(props).map(([k, p]) => { const { sample, emptied, unsetAt, unsent, words, ...rest } = p; return [k, rest]; })), anatomy: base, variants };
    const argOf = (p, v) => (p.type === 'boolean' ? v : String(v));
    const keys = Object.keys(props);
    const combos = (n) => { const out = []; const go = (i, acc) => { if (acc.length === n) { out.push(acc); return; } for (let j = i; j < keys.length; j++) for (const v of valuesOffDefault(props[keys[j]])) go(j + 1, [...acc, [keys[j], v]]); }; go(0, []); return out; };
    const askOf = (list) => ({ ...defaults, ...Object.fromEntries(list.map(([k, v]) => [props[k].code, v])) });
    const pairs = combos(2);
    await readInOrder(pairs, await lanesFor(pairs.length), (pair, lane) => readOn(askOf(pair), lane), (got, i) => {
      const when = Object.fromEntries(pairs[i].map(([k, v]) => [k, argOf(props[k], v)]));
      const d = delta(expand(fromCode, when), got, base);
      if (Object.keys(d).length) variants.push({ when, ...d });
      renders.push([when, got]);
    });
    // the self-check reads what built nothing: every three-prop combination, which the layers must predict
    const unread = [];
    const threes = combos(3);
    await readInOrder(threes, await lanesFor(threes.length), (three, lane) => readOn(askOf(three), lane), (got, i) => {
      const when = Object.fromEntries(threes[i].map(([k, v]) => [k, argOf(props[k], v)]));
      if (Object.keys(delta(expand(fromCode, when), got, base)).length) unread.push([when, got]);
    });
    // what three props together do beyond their pairs is a layer of its own, read the way a grid is read:
    // it applies wherever those three hold, whatever the rest (a combination layer naming every prop applied
    // at the default of the others alone, and the four-prop check below found it wrong in every feedback)
    const allDefaults = Object.fromEntries(Object.entries(fromCode.props).filter(([, p]) => 'default' in p).map(([k, p]) => [k, p.default]));
    for (const [when, got] of unread) {
      const d = delta(expand(fromCode, when), got, base);
      if (Object.keys(d).length) variants.push({ when, ...d });
    }
    // read once more after: a combination still not rebuilt is a defect of the contract, reported
    const stillUnread = unread.filter(([when, got]) => Object.keys(delta(expand(fromCode, { ...allDefaults, ...when }), got, base)).length).map(([w]) => JSON.stringify(w));
    // and every four-prop combination, which the layers, pairs and three-prop combinations must predict: what four
    // do beyond them is a layer of its own, as three's is (a loading button's icon colour at a size, a hierarchy and
    // a feedback), so the reading rebuilds it; and so every combination of more the design draws (combinationsToRead)
    // (counted and said with the self-check: layers kept from one read each, not a check passed)
    // (a prop the design has no counterpart for is never varied by the comparison, which draws its default alone: a
    // combination that moves one is not compared, and not read)
    const drawsIt = figmaContract && ((list) => designDraws(figmaContract, props, defaults, list, comboOf, (L.m || {}).axes));
    const beyond = combinationsToRead(keys, (k) => valuesOffDefault(props[k]), drawsIt);
    let fourLayers = 0;
    const { read: readBeyond } = await readCombinations(beyond, (four, lane) => readOn(askOf(four), lane), (four, got) => {
      const when = Object.fromEntries(four.map(([k, v]) => [k, argOf(props[k], v)]));
      const d = delta(expand(fromCode, { ...allDefaults, ...when }), got, base);
      // (held only where it was read, every other prop at its default, as derive pins what is left over: an open four-prop
      // layer reached combinations no read saw, a tag's close button Cyan where its icon draws it Blue)
      if (!Object.keys(d).length) return false;
      variants.push({ when: { ...allDefaults, ...when }, combination: true, ...d }); fourLayers++;
      return true;
    }, await lanesFor(beyond.length));

    // self-check, as derive.cjs's: every render rebuilt by expand(), and every unread one predicted
    // (by delta, so a corner a focus ring takes off its box counts as rebuilt)
    const bad = [...renders.filter(([when, got]) => Object.keys(delta(expand(fromCode, when), got, base)).length).map(([w]) => JSON.stringify(w)), ...stillUnread];

    // compared with Figma's, element by element where the map pairs them, at each
    // combination Figma's grid reads as a layer (the default, then one prop at a time),
    // the code rendered at the same combination through the map's args; a component only in code, with nothing
    const compare = [], structure = [], whens = [{}];
    let side = { map: {}, code: story.argTypes };
    if (figmaContract) {
      const figma = figmaContract;
      // the map as the code audit uses it: its props joined by rule where a person joined none
      side = L.joins(figma, story.argTypes);
      for (const [k, args] of Object.entries(side.twice || {})) notes.push(`${k}: its variants move ${args.join(' and ')}; joined to ${args[0]}, the first, and the rest are not compared`);
      m = { ...side.map, elements: m.elements };
      await compareWithDesign({
        judge, whyUnread, elementIn, invisibleBorder, call, L, m, layered, props, defaults, read, base, fromCode, compare,
        structure, whens, side, figma });

    }

    // a part that is another library component is that component's to compare, in its own audit: said
    const nested = Object.assign({}, base, ...variants.map((v) => v.add || {}));
    for (const [id, e] of Object.entries(nested)) if (e.kind === 'instance' && e.component) structure.push(`${id}: the ${e.component} component, drawn as its instance; its own values are compared in ${e.component}'s audit, not here`);

    // another library's instance the markup drew open, read back as that instance: its component, key and props as the
    // markup says them
    const foreignIds = foreignAsInstance(fromCode);
    // (what the code and the page say of each code prop, before the design's names are taken: assistProofs)
    const known = codeProps(fromCode, story.declared ? null : story.argTypes);
    // where a governed mapping gives the design's layers: a slot the code fills with words where the design draws
    // a text is the design's text prop, under its name and with its sample (a slot has no default of its own);
    // an enum with the design's values lists them in the design's order, its own default kept
    takeDesignNames({
      name, L, official, settings, figmaContract, contracts, ownIcon, boxKept, boxGone, inherited, A, notes,
      keyOfPlaced, keyFromCode, declared, mainOf, base, fromCode, compare, side });
    // the props a mark says its component is given (to-markup's data-with), on each that became an instance
    markWithRead(fromCode);
    // (and the marks the project's own icon is drawn in place in, said beside the drawing: ownIconsRead)
    const ownIcons = ownIconsRead(fromCode);
    // (a size a mark said that did not become an instance's is no field of a graphic's, with a design or without one;
    // a variant's change of it, none)
    for (const e of [...Object.values(fromCode.anatomy), ...fromCode.variants.flatMap((v) => Object.values(v.add || {}))]) if (e) delete e.iconSize;
    for (const v of fromCode.variants) for (const k of Object.keys(v.set || {})) if (k.endsWith('.iconSize')) delete v.set[k];
    // (whether a box's children were drawn overlapping is stackLikeDesign's to read, a placed instance's, no field of the drawing)
    for (const e of [...Object.values(fromCode.anatomy), ...fromCode.variants.flatMap((v) => Object.values(v.add || {}))]) if (e) delete e.overlap;
    for (const v of fromCode.variants) for (const k of Object.keys(v.set || {})) if (k.endsWith('.overlap')) delete v.set[k];
    // in the house's Figma conventions; its props against Figma's as the code audit judges them (one comparison, compareProps)
    // (the layers a placed component does not have, the design's own: their place kept, statedIn)
    // a compared library's enums under the design's names and values, as its joins say them (governed or compared: the
    // round trip pairs props by design name and value words)
    if (figmaContract) {
      A.take('joined-values', fromCode, () => {
      joinedValues(fromCode, figmaContract.props, (side.map || {}).props);
      });
    }
    const figmaNames = figmaNamesOf(official.values());
    const shaped = asFigma(fromCode, { axisOrder: (L.lib.tokens && L.lib.tokens.axisOrder) || [], foreign: foreignIds, added: addedIn(fromCode, mainOf, (id) => A.add('by-place', `anatomy.${id}`)), figmaNames });
    // a prop the design has under no key or name is the code's alone (the contract editor's "Exists in: Code only"):
    // the drawing leaves it out, as Figma has no such property
    // only where the code follows the design (governed): a compared library's props are joined by rule, under the
    // code's own names, and none is the code's alone for having another name. A prop the mapping joins, or one
    // sharing its code prop with one the design has (a swap's half beside its boolean), is the design's too
    if (L.governed && figmaContract) {
      // (self: the swaps the module says its arguments answer to, read from the code first: propSwaps, declared)
      if (L.self && L.figmaOf && propSwaps(shaped.contract.props, (L.figmaOf(name) || {}).props, shaped.contract, story.args, story.argTypes, (L.figmaOf(name) || {}).glyphs)) declared.add('prop-swaps');
      A.take('design-swaps', shaped.contract, () => {
      asDesignSwaps(shaped.contract.props, figmaContract.props, shaped.contract, (side.map || {}).props, figmaContract);
      });
    }
    // (a slot read at its placed default that no design swap took is a slot: the mark is the reading's, never the contract's)
    // (from the reading as written too: asFigma copies each prop, so both carry it)
    dropPlaced(shaped.contract.props, fromCode.props);
    if (L.governed && figmaContract) {
      const sq = (x) => String(x).toLowerCase().replace(/[^a-z0-9]/g, '');
      const theirs = new Set(Object.entries(figmaContract.props).flatMap(([k, p]) => [k, sq(p.figma || k)]));
      const joined = new Set(Object.values((side.map || {}).props || {}).map((x) => (typeof x === 'string' ? x : x && (x.arg || x.code))).filter(Boolean));
      const all = Object.entries(shaped.contract.props);
      const matched = new Set(all.filter(([k, p]) => theirs.has(k) || theirs.has(sq(p.figma || k))).map(([, p]) => p.code).filter(Boolean));
      // (a text a boolean of the design's speaks for by being empty shares its code prop, and is still the code's alone)
      {
      // (and a slot an axis of the design's speaks for by whether it is given, unsetSlots: the axis is the design's, the
      // slot's content the code's alone, as the design draws the mapping's words there)
      const spoken = axisSlots(props);
      for (const [k, p] of all) if (p.role !== 'interaction' && !theirs.has(k) && !theirs.has(sq(p.figma || k)) && ((!joined.has(p.code) && !matched.has(p.code)) || (p.type === 'string' && textsOnlyInCode.has(p.code)) || (p.type === 'slot' && spoken.has(p.code)))) p.only = 'code';
      }
    }
    const propsCompare = figmaContract ? compareProps(figmaContract, side.map, side.code, side.framework, side.fw || {}) : [];
    // a check that read nothing the layers were not built from cannot fail: said, not passed
    const heldOut = readBeyond;
    for (const x of [...(L.tokensUnread || [])].sort()) notes.push(`a token's value not read: ${x}`);
    const doubt = req('../snapshot/tokens.cjs').doubtNote(L.tokensUnsaid || []);
    if (doubt) console.error(`${name}: ${doubt}`);
    for (const x of compare) if (x.why) once(notes, x.verdict === 'not compared' ? `${x.figma}: its ${x.field} is not compared: ${x.why}` : x.why);
    for (const x of L.tied || []) once(notes, x);
    // (a glyph the project's faces lack, drawn in a face of this machine's: the project's fact, said; the sizes of the text
    // around it are this machine's face's)
    for (const x of RUN.lacking) { const said = `a glyph the project's faces lack, so drawn in this machine's face, and the text around it sized by that face: ${x}`; once(notes, said); }
    const proofs = assistProofs(A.out(), fromCode.props, known), kept = { ...(!self && statedOut(stated)), ...proofs };
    const report = { at: new Date().toISOString(), seconds: Math.round((Date.now() - t0) / 1000), ...(figmaContract && { of: (await import('./official.mjs')).hashOf(storedOf.get(name)) }), chrome: (await import('../shared/cdp.mjs')).installedChrome(), ...(!L.self && READER && { reader: READER }),
      // (the combinations left unread, as a number: none now, every one the design draws is read; eval.mjs holds any predicted)
      unread: 0, selfCheck: bad.length ? { notRebuilt: bad } : heldOut ? `every render rebuilt, ${heldOut} combination(s) of four props or more among them, each read: ${heldOut - fourLayers} rebuilt by the layers, ${fourLayers} kept as layers of their own, each from one read` : 'every render rebuilt, but fewer than four props vary: nothing was left unread to check the layers against',
      // (what the page could not tell, each among the notes too: eval counts it as a field not compared)
      ...(notes.length && { notes }), ...(RUN.untold.size && { untold: [...RUN.untold] }), ties, compare, propsCompare, structure, renamed: shaped.renamed,
      // (each combination read, what its accessibility tree and Tab said: parity/ax.mjs a11yRead)
      a11y: [...a11y.values()],
      // (every field taken from the design, by rule: eval.mjs counts a component holding one the same only as assisted)
      // (and the same with what could not be read, in the one shape a translator counts its gaps in: unstatedOf)
      ...((!self || Object.keys(proofs).length) && { stated: kept }), assisted: A.out(), unstated: unstatedOf(fromCode, { notes, gaps: shaped.gaps, assisted: A.out() }), declared: [...declared].sort(), contract: fromCode, asFigma: shaped.contract, ...(ownIcons.length && { ownIcons }),
      // (a compared library's joins as read, the person's exceptions among them; each design prop no join reached, listed and
      // never guessed; and every design value not rendered, by prop: eval.mjs leaves those combinations uncounted)
      ...(figmaContract && !L.governed && joinsOf(figmaContract, (side.map || {}).props, fromCode, L.m || {})), ...(L.built && { built: L.built }) };
    const out = path.join(L.out, 'from-code', `${name}.json`);
    fs.mkdirSync(path.dirname(out), { recursive: true });
    // the same code reads back to the same file: a run that found nothing new leaves it as it was, save its `seconds`
    // gone stale (secondsStale), which eval.mjs orders a leg's queue by. Only a run that went to Chrome times a reading:
    // one the read cache answered whole keeps the stored seconds, as eval's queue matters when the cache misses
    const was = (() => { try { return JSON.parse(fs.readFileSync(out, 'utf8')).seconds; } catch { return null; } })();
    const cold = !L.cache || L.cache.stats.launched;
    writeReport(out, cold || typeof was !== 'number' ? report : { ...report, seconds: was }, secondsStale(was, report.seconds, cold) ? [] : undefined);
    const n = (v) => compare.filter((x) => x.verdict === v).length;
    console.log(`${name}: ${Object.keys(props).length} props, ${Object.keys(base).length} elements, ${variants.length} variant layers; self-check ${bad.length ? `${bad.length} not rebuilt` : heldOut ? `ok on ${heldOut} unread combination(s)` : 'nothing left unread to check'}; ${ties.length} tie(s); ${figmaContract ? `against Figma at ${whens.length} combinations: ${n('same token')} same token, ${n('same on screen')} same on screen, ${compare.length - n('same token') - n('same on screen') - n('not compared')} differ${n('not compared') ? `, ${n('not compared')} not compared` : ''}; props ${propsCompare.filter((x) => x.findings.every((f) => f.kind === 'ok')).length} of ${propsCompare.length} without a finding` : 'only in code: nothing in Figma to compare'} — ${path.relative(TOOLKIT, out)}, ${report.seconds}s${forks.length ? ` on ${forks.length + 1} tabs` : ''}`);
    // what the run could not read as asked reaches whoever ran it, not only the file
    for (const x of notes) console.log(`  note: ${x}`);
  } finally {
    if (L.cache) console.log(cacheSaid(L.cache.stats));
    L.close();
  }
}
