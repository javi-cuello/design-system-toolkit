/* A state's narrower half, folded into the state prop: a design that says keyboard focus with a boolean beside its Focused
 * state ("Show focus indicator") draws one thing CSS tells apart by itself, `:focus` and `:focus-visible` (Selectors 4:
 * whatever matches `:focus-visible` matches `:focus`). The settings rule it, never a name read here (audit-settings
 * `variants.stateValues`, made into `stateFolds` by projects.cjs componentSettings): { prop, on, state, value }, the boolean's
 * key and the side ruled, the state value it narrows and the value the fold adds to the state prop.
 *
 * foldStates(contract, settings) → { contract, folded } or { contract, left }: a view for what writes code; the contract
 * given is never written on. Folded only where nothing is lost, else left as it is, `left` saying why. */
import { createRequire } from 'node:module';
import { stacked, meets, expand, placedOf, isProp, figmaNames } from './layers.mjs';

const { contractSettings, NARROWER } = createRequire(import.meta.url)('../snapshot/projects.cjs');

/* A folded view's own record of its fold (`folded` below), kept through every copy of the contract and out of its JSON: what
   names the design's variants (to-markup-write.mjs toParity) or folds what places it still knows the boolean. */
export const FOLD = Symbol('fold');

const VIEWS = new WeakMap();
export function foldStates(c, settings) {
  const fold = ((settings || {}).stateFolds || [])[0];
  if (!fold || !c || !c.props || !c.props[fold.prop]) return { contract: c };
  const memo = VIEWS.get(c) || VIEWS.set(c, new Map()).get(c);
  if (!memo.has(settings)) memo.set(settings, view(c, fold));
  return memo.get(settings);
}

function view(c, { prop, on, state, value }) {
  const left = (why) => ({ contract: c, left: `${prop} stays a prop of its own: ${why}` });
  const key = Object.keys(c.props).find((k) => c.props[k].role === 'interaction'), p = key && c.props[key];
  if (!p || !(p.values || []).includes(state)) return left(`the design has no ${state} state it narrows`);
  if (p.values.includes(value)) return left(`the state already has a value ${value}`);
  // (the boolean draws nothing away from the state it narrows: every condition that names it names that state)
  const free = [...(c.variants || []).map((v) => v.when || {}), ...['clipFolded', 'hugHeld', 'outgrown'].flatMap((f) => Object.values(c[f] || {}).flat())].find((w) => prop in w && w[key] !== state);
  if (free) return left(`it draws something outside ${state} (${JSON.stringify(free)})`);
  if (Object.values(c.when || {}).some((w) => prop in w)) return left('a layer is drawn at its values');
  // a condition as the folded prop says it: the ruled side is the new value, the other the old, neither named both
  const said = (w) => {
    if (w[key] !== state) return [w];
    const { [prop]: side, ...rest } = w;
    return side === undefined ? [rest, { ...rest, [key]: value }] : [{ ...rest, [key]: side === on ? value : state }];
  };
  // (combination entries apply fewest props first, then as written: written in the order they apply, so one that lost a
  // prop still comes where it came, but before a longer one it came after: left where those two can meet on one layer)
  const all = c.variants || [], inTurn = [...all.filter((v) => !v.combination), ...stacked(all.filter((v) => v.combination))];
  const from = new Map(), variants = inTurn.flatMap((v) => said(v.when || {}).map((when) => { const w = { ...v, when }; from.set(w, inTurn.indexOf(v)); return w; }));
  const applied = stacked(variants.filter((v) => v.combination));
  if (applied.some((v, i) => applied.slice(i + 1).some((w) => from.get(w) < from.get(v) && meets(v.when, w.when) && touchOneLayer(v, w)))) return left('its combinations would apply in another order');
  // (what else a contract says by combination: the ones it lacks, a layer's (clipFolded, hugHeld, outgrown), and the values each layer is drawn at)
  const byLayer = (f) => c[f] && { [f]: Object.fromEntries(Object.entries(c[f]).map(([id, ws]) => [id, ws.flatMap(said)])) };
  // (a set of the combinations drawn, `drawn`: at the state, the value the fold adds where the ruled side is drawn and the
  // state where the other is; at any other state either side is that state)
  const sides = (w) => {
    if (!(prop in w)) return [w[key] && [].concat(w[key]).includes(state) ? { ...w, [key]: [].concat(w[key]).flatMap((v) => (v === state ? [v, value] : [v])) } : w];
    const { [prop]: side, ...rest } = w, has = (v) => [].concat(side).includes(v), at = [].concat(w[key] ?? p.values).flatMap((v) => (v === state ? [...(has(!on) ? [state] : []), ...(has(on) ? [value] : [])] : [v]));
    return at.length ? [{ ...rest, [key]: at }] : [];
  };
  const lists = { ...(Array.isArray(c.drawn) && { drawn: c.drawn.flatMap(sides) }), ...(c.invalid && { invalid: c.invalid.filter((w) => !(prop in w) || w[key] === state).flatMap(said) }), ...byLayer('clipFolded'), ...byLayer('hugHeld'), ...byLayer('outgrown'),
    ...(c.when && { when: Object.fromEntries(Object.entries(c.when).map(([id, w]) => [id, (w[key] || []).includes(state) ? { ...w, [key]: [...w[key], value] } : w])) }) };
  const { [prop]: gone, ...props } = c.props;
  const values = p.values.flatMap((v) => (v === state ? [v, value] : [v]));
  const spelled = p.figmaValues && { figmaValues: p.values.flatMap((v, i) => (v === state ? [p.figmaValues[i], value] : [p.figmaValues[i]])) };
  props[key] = { ...p, values, ...spelled, pointer: [...new Set([...(p.pointer || []), state, value])] };
  const folded = { key, prop, on, state, value, was: gone.default, boolean: gone, figma: { names: figmaNames(c.props), prop: gone.figma, key: p.figma, state: p.figmaValues ? p.figmaValues[p.values.indexOf(state)] : state, rest: p.figmaValues ? p.figmaValues[p.values.indexOf(p.default)] : p.default } };
  return { contract: { ...c, props, variants, ...lists, [FOLD]: folded }, folded };
}

/* Whether two entries can write one layer: a shared one, or either takes a layer away (and all it holds with it). */
const layersOf = (v) => new Set([...Object.keys(v.add || {}), ...Object.keys(v.set || {}).map((k) => k.slice(0, k.lastIndexOf('.')))]);
const touchOneLayer = (v, w) => { const b = layersOf(w); return !!((v.remove || []).length || (w.remove || []).length) || [...layersOf(v)].some((id) => [...b].some((o) => o === id || o.startsWith(`${id}.`) || id.startsWith(`${o}.`))); };

/* A library as what writes code takes it: each contract folded by its own settings (the ones it carries, where none are
   handed), a component and whatever places it alike. The library given, and its keys and order, are left as they are. */
export function foldedLibrary(library, settingsOf = null) {
  const views = Object.entries(library).map(([k, c]) => [k, foldStates(c, settingsOf?.(c.folder) ?? contractSettings(c))]);
  const out = Object.fromEntries(views.map(([k, v]) => [k, v.contract]));
  return views.some(([, v]) => v.folded) ? Object.fromEntries(Object.entries(out).map(([k, c]) => [k, placing(c, (e) => placedOf(out, e)?.[FOLD])])) : out;
}
/* A draft no library holds, as foldedLibrary would take it once stored: folded by the settings it carries (recordSettings),
   and what it gives the components of `library`, a folded one, said as their views take it. */
export function foldedDraft(c, library) {
  const { contract } = foldStates(c, contractSettings(c)), held = { ...library, [c.component]: contract };
  return placing(contract, (e) => placedOf(held, e)?.[FOLD]);
}
/* Why a component's ruled boolean is still a prop of its own, a line for whoever runs what writes code, or null. */
export const unfolded = (c) => foldStates(c, contractSettings(c)).left || null;
/* What a component gives the ones it places (`with`, by Figma's own names), said as their folded view takes it: the
   boolean goes, and the state it narrowed is the new value where the ruled side was given at that state. One bound to a
   prop of the holder's, where the state it lands on is not stated, stays as it is, and is said as a prop the placed one lacks. */
function placing(c, foldOf) {
  const said = (w, e) => {
    const name = w && typeof w === 'object' && Object.keys(w), fold = name && name.length && foldOf(e), f = fold && fold.figma;
    const at = f && name.find((k) => isProp(k, f.prop, f.names));
    if (!at) return w;
    const { [at]: given, ...rest } = w, side = typeof given === 'boolean' ? given : { true: true, false: false }[String(given).toLowerCase()];
    if (side === undefined) return w;
    const state = name.find((k) => isProp(k, f.key, f.names)) ?? f.key, now = rest[state] ?? f.rest;
    if (side !== fold.on) return rest;
    return /^\{.*\}$/.test(String(now)) ? w : now === f.state ? { ...rest, [state]: fold.value } : rest;
  };
  const parts = (o) => { let hit = false; const next = Object.fromEntries(Object.entries(o || {}).map(([id, e]) => { const w = said(e.with, e); return [id, w === e.with ? e : (hit = true, { ...e, with: w })]; })); return hit ? next : o; };
  const sets = (v) => {
    let hit = false;
    const next = Object.fromEntries(Object.entries(v.set || {}).map(([path, w]) => {
      if (!path.endsWith('.with') || !w || typeof w !== 'object') return [path, w];
      const id = path.slice(0, -'.with'.length), e = expand(c, v.when || {})[id], to = e ? said(w, { ...e, ...(v.set[`${id}.component`] && { component: v.set[`${id}.component`], key: v.set[`${id}.key`] }) }) : w;
      if (to !== w) hit = true;
      return [path, to];
    }));
    return hit ? next : v.set;
  };
  const anatomy = parts(c.anatomy), variants = (c.variants || []).map((v) => { const add = parts(v.add), set = sets(v); return add === v.add && set === v.set ? v : { ...v, ...(add && { add }), ...(set && { set }) }; });
  return anatomy === c.anatomy && variants.every((v, i) => v === c.variants[i]) ? c : { ...c, anatomy, ...(c.variants && { variants }) };
}
/* Whether a state drawn by `pseudo` is focus a pointer gives, the component's states (`pseudos`) drawing keyboard focus
   apart: there `:focus` is forced by itself, never with the ring real keyboard focus brings (cdp.mjs forceState `plain`).
   Each is said with its colon or without, as a setting or a mapping writes it. */
const bare = (p) => String(p || '').replace(/^:/, '');
export const plainFocus = (pseudo, pseudos) => pseudos.some((p) => NARROWER[`:${bare(p)}`] === `:${bare(pseudo)}`);
/* The same of a placed component `main`, by the pseudo-class `pseudoFor(main, value)` gives each of its pointer values:
   what everything that forces a placed component's own state asks (to-code's drawnAsOf, from-code's forwardedAt). */
export const plainOf = (main, pseudo, pseudoFor) => plainFocus(pseudo, Object.values(main.props || {}).flatMap((p) => (p.pointer || []).map((v) => pseudoFor(main, v))));
