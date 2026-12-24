/* A state's narrower half, folded into the state prop: a design that says keyboard focus with a boolean beside its Focused
 * state ("Show focus indicator") draws one thing CSS tells apart by itself, `:focus` and `:focus-visible` (Selectors 4:
 * whatever matches `:focus-visible` matches `:focus`). The settings rule it, never a name read here (audit-settings
 * `variants.stateValues`, made into `stateFolds` by projects.cjs componentSettings): { prop, on, state, value }, the boolean's
 * key and the side ruled, the state value it narrows and the value the fold adds to the state prop.
 *
 * foldStates(contract, settings) → { contract, folded } or { contract, left }: a view for what writes code; the contract
 * given is never written on. Folded only where nothing is lost, else left as it is, `left` saying why.
 * unfold(combo, folded) → the design's own combination, for what compares a reading with the design. */
import { createRequire } from 'node:module';
import { stacked, meets } from './layers.mjs';

const { contractSettings } = createRequire(import.meta.url)('../snapshot/projects.cjs');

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
  const free = [...(c.variants || []).map((v) => v.when || {}), ...['clipFolded', 'hugHeld'].flatMap((f) => Object.values(c[f] || {}).flat())].find((w) => prop in w && w[key] !== state);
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
  // (what else a contract says by combination: the ones it lacks, a layer's (clipFolded, hugHeld), and the values each layer is drawn at)
  const byLayer = (f) => c[f] && { [f]: Object.fromEntries(Object.entries(c[f]).map(([id, ws]) => [id, ws.flatMap(said)])) };
  const lists = { ...(c.invalid && { invalid: c.invalid.filter((w) => !(prop in w) || w[key] === state).flatMap(said) }), ...byLayer('clipFolded'), ...byLayer('hugHeld'),
    ...(c.when && { when: Object.fromEntries(Object.entries(c.when).map(([id, w]) => [id, (w[key] || []).includes(state) ? { ...w, [key]: [...w[key], value] } : w])) }) };
  const { [prop]: gone, ...props } = c.props;
  const values = p.values.flatMap((v) => (v === state ? [v, value] : [v]));
  const spelled = p.figmaValues && { figmaValues: p.values.flatMap((v, i) => (v === state ? [p.figmaValues[i], value] : [p.figmaValues[i]])) };
  props[key] = { ...p, values, ...spelled, pointer: [...new Set([...(p.pointer || []), state, value])] };
  return { contract: { ...c, props, variants, ...lists }, folded: { key, prop, on, state, value, was: gone.default } };
}

/* Whether two entries can write one layer: a shared one, or either takes a layer away (and all it holds with it). */
const layersOf = (v) => new Set([...Object.keys(v.add || {}), ...Object.keys(v.set || {}).map((k) => k.slice(0, k.lastIndexOf('.')))]);
const touchOneLayer = (v, w) => { const b = layersOf(w); return !!((v.remove || []).length || (w.remove || []).length) || [...layersOf(v)].some((id) => [...b].some((o) => o === id || o.startsWith(`${id}.`) || id.startsWith(`${o}.`))); };

export function unfold(combo, folded) {
  if (!folded) return combo;
  const { key, prop, on, state, value, was } = folded, { [key]: at, ...rest } = combo;
  if (at === undefined) return combo;
  return at === value ? { ...rest, [key]: state, [prop]: on } : { ...rest, [key]: at, [prop]: at === state ? !on : was };
}

/* A library as what writes code takes it: each contract folded by its own settings (the ones it carries, where none are
   handed), a component and whatever places it alike. The library given, and its keys and order, are left as they are. */
export const foldedLibrary = (library, settingsOf = () => undefined) => Object.fromEntries(Object.entries(library).map(([k, c]) => [k, foldStates(c, settingsOf(c.folder) ?? contractSettings(c)).contract]));
/* Whether a state drawn by `pseudo` is focus a pointer gives, the component's states (`pseudos`) drawing keyboard focus
   apart: there `:focus` is forced by itself, never with the ring real keyboard focus brings (cdp.mjs forceState `plain`).
   Each is said with its colon or without, as a setting or a mapping writes it. */
const bare = (p) => String(p || '').replace(/^:/, '');
export const plainFocus = (pseudo, pseudos) => bare(pseudo) === 'focus' && pseudos.some((p) => bare(p) === 'focus-visible');
