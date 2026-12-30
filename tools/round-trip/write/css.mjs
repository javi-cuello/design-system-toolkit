/* The CSS writer (stage-0-m2-button.md step 6): the contract's tokens and looks as one stylesheet, through table.json alone.
   It reads the contract and the table, nothing else: a word the table has no CSS side for, a token no fact names, or a
   condition no option or state of the contract states, is refused by its place, never filled (toolkit-standard §D 15).
   The same contract gives the same bytes. A row naming several CSS names is written by its first, the table's own order. */
import { FILE, MODE_TAKEN, pointer, TOKEN_REF } from '../contract.mjs';

/* A fact's place, for a refusal. */
export const at = (i, ...k) => `${FILE}: ${pointer(['facts', i, ...k])}`;

/* A writer's refusals, and the one way it adds one. */
export const faultList = () => { const faults = []; return { faults, say: (place, why) => faults.push(`${place}: ${why}`) }; };
/* A token's custom property: its path, its steps joined by `-`. */
const customProperty = (token) => `--${token.split('.').join('-')}`;
/* A CSS identifier, held to an ASCII subset of css-syntax-3's ident-token (§4.3.11): a letter or `_`, then letters,
   digits, `_` and `-`; a name outside it is refused, never escaped into something the author did not write. */
const CSS_IDENT = /^-?[A-Za-z_][A-Za-z0-9_-]*$/;
/* A custom property: `--` and one or more of the same characters (css-variables-1 §2). */
const CUSTOM_PROPERTY = /^--[A-Za-z0-9_-]+$/;
/* A value inside a CSS string, `"` and `\` escaped and a line break written as its code point (css-syntax-3 §4.3.5). */
const cssString = (v) => `"${String(v).replace(/[\\"]/g, (c) => `\\${c}`).replace(/\n/g, '\\a ')}"`;
/* A declaration's value or a media query written as the contract gives it: refused where it would close the rule it
   stands in (`;`, `{`, `}`) or break its line, since the writer does not parse CSS values. */
const breaksOut = (v) => /[;{}\n]/.test(String(v));
/* A component's root parts: those with no parent, as the contract states it; a component has one. */
export const rootsOf = (c) => (c.part || []).filter((p) => p.value.parent === null);
/* A component's class and a part's: the contract's own ids, its root part (the one with no parent) taking the component's. */
export const partClass = (component, part, root) => (part === root ? component : `${component}__${part}`);

/* `{a.b}` in a value as `var(--a-b)`, each token held to a token fact; → { css } or { why }. */
function withVars(value, tokens) {
  let why;
  const css = String(value).replace(TOKEN_REF, (m, t) => { if (!tokens.has(t)) why = `the token ${t} is named by no token fact`; return `var(${customProperty(t)})`; });
  if (!why && breaksOut(css)) why = `the value ${JSON.stringify(String(value))} holds ;, { , } or a line break, which would close its rule`;
  return why ? { why } : { css };
}

/* The facts of a contract grouped: → { tokens, modes, icons, components: Map(id → { facts by kind }), twice }, each
   fact with its index `i` in the contract. A token or the modes fact stated twice is in `twice`, [place, why], for the
   writer to refuse: neither is written over the other. */
export function grouped(doc) {
  const tokens = new Map(), components = new Map(), icons = [], twice = [];
  let modes = null;
  doc.facts.forEach((f, i) => {
    if (f.kind === 'token' && tokens.has(f.token)) twice.push([at(i, 'token'), `the token ${f.token} is also the fact ${pointer(['facts', tokens.get(f.token).i])}`]);
    else if (f.kind === 'token') tokens.set(f.token, { ...f, i });
    else if (f.kind === 'modes' && modes) twice.push([at(i), `a second modes fact; the first is ${pointer(['facts', modes.i])}`]);
    else if (f.kind === 'modes') modes = { ...f, i };
    else if (f.kind === 'icon') icons.push({ ...f, i });
    else if (f.component) {
      if (!components.has(f.component)) components.set(f.component, {});
      const c = components.get(f.component);
      (c[f.kind] = c[f.kind] || []).push({ ...f, i });
    }
  });
  return { tokens, modes, icons, components, twice };
}

/* A state's selector: one pseudo-class without arguments (selectors-4 §3.6). */
const PSEUDO = /^:[a-z][a-z-]*$/;

/* A caller's state the person's states are held apart from: one with a selector of one pseudo-class. */
const heldApart = (s) => typeof s.is === 'string' && PSEUDO.test(s.is);

/* The selector of a look's condition on a component: options as the root's data attributes, a state by its own `is`;
   the contract's states are one Figma property, one at a time, so a person's state never holds over a caller's (one
   with a `from`). */
function selectorOf(c, id, root, look, say) {
  let sel = `.${id}`;
  const options = new Set((c.option || []).map((o) => o.name));
  for (const [name, v] of Object.entries(look.when?.prop || {})) {
    if (!options.has(name)) { say(at(look.i, 'when', 'prop', name), `the condition names ${name}, which is no option of ${id}`); continue; }
    sel += `[data-${name}=${cssString(v)}]`;
  }
  if (look.when?.state) {
    const st = (c.state || []).find((s) => s.name === look.when.state);
    if (!st || !st.is) say(at(look.i, 'when', 'state'), `the state ${look.when.state} of ${id} names no selector`);
    else if (!PSEUDO.test(st.is)) say(at(st.i, 'is'), `the state ${st.name}'s selector ${JSON.stringify(st.is)} is not one pseudo-class, :name, the one shape the writer writes`);
    else {
      sel += st.is;
      if (st.value.by === 'person') for (const s of c.state) if (s.value.from && heldApart(s)) sel += `:not(${s.is})`;
    }
  }
  return look.part === root ? sel : `${sel} .${partClass(id, look.part, root)}`;
}

/* → { css, tokens: { path: custom property } } or { faults }. */
export function writeCss(doc, rows) {
  const { faults, say } = faultList();
  const { tokens, modes, components, twice } = grouped(doc);
  for (const [place, why] of twice) say(place, why);
  const byWord = new Map(rows.map((r) => [r.word, r]));
  const out = [], map = {};
  /* The tokens: a value for any mode on :root; each mode's own values under its attribute, the default's on :root too,
     and those of a mode the modes fact gives a media query for under it, where the page chose none. */
  if (tokens.size && !modes) say(`${FILE}: /facts`, 'the contract holds tokens and no modes fact');
  const blocks = new Map([[':root', []]]);
  const push = (sel, line) => { if (!blocks.has(sel)) blocks.set(sel, []); blocks.get(sel).push(line); };
  /* A mode's values sit under the modes fact's attribute; a modes fact naming none is refused by its place. */
  if (modes && (typeof modes.value.attribute !== 'string' || !modes.value.attribute)) say(at(modes.i, 'value', 'attribute'), 'the modes fact names no attribute to set a mode by, and none is taken');
  else if (modes && !CSS_IDENT.test(modes.value.attribute)) say(at(modes.i, 'value', 'attribute'), `the attribute ${JSON.stringify(modes.value.attribute)} is not a CSS identifier`);
  /* A mode's values and media query sit under the mode's name, beside a token's and the modes fact's own keys: a mode
     named as one of them is refused. */
  if (modes && Array.isArray(modes.value.modes)) for (const m of modes.value.modes) if (MODE_TAKEN.includes(m)) say(at(modes.i, 'value', 'modes'), `the mode ${m} is named as a token's or the modes fact's own key`);
  /* Two token paths that give one custom property would write one over the other: refused. */
  const byProperty = new Map();
  for (const [t, f] of tokens) {
    const cp = customProperty(t);
    if (!CUSTOM_PROPERTY.test(cp)) say(at(f.i, 'token'), `the token ${t} gives ${cp}, not a custom property name`);
    else if (byProperty.has(cp)) say(at(f.i, 'token'), `the tokens ${byProperty.get(cp)} and ${t} both give ${cp}`);
    else byProperty.set(cp, t);
  }
  for (const [t, f] of [...tokens].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))) {
    map[t] = customProperty(t);
    for (const [k, v] of Object.entries(f.value)) {
      if (k === 'type') continue;
      const w = withVars(v, tokens);
      if (w.why) { say(at(f.i, 'value', k), w.why); continue; }
      const line = `  ${customProperty(t)}: ${w.css};`;
      if (k === 'any') push(':root', line);
      else if (!modes || !modes.value.modes.includes(k)) say(at(f.i, 'value', k), `${k} is no mode of the modes fact`);
      else {
        if (k === modes.value.default) push(':root', line);
        push(`[${modes.value.attribute}=${cssString(k)}]`, line);
        if (typeof modes.value[k] === 'string' && breaksOut(modes.value[k])) say(at(modes.i, 'value', k), `the media query ${JSON.stringify(modes.value[k])} holds ;, { , } or a line break, which would close its rule`);
        else if (typeof modes.value[k] === 'string') push(`@media ${modes.value[k]}|:root:not([${modes.value.attribute}])`, line);
      }
    }
  }
  /* A mode's colour scheme is the page's own color-scheme where that mode holds (CSS Color Adjustment 1 §2): written
     beside the mode's values, under its attribute, its media query, and on :root for the default mode. */
  for (const [m, scheme] of Object.entries(modes?.value.colorScheme || {})) {
    if (!modes.value.modes.includes(m)) { say(at(modes.i, 'value', 'colorScheme', m), `${m} is no mode of the modes fact`); continue; }
    if (breaksOut(scheme)) { say(at(modes.i, 'value', 'colorScheme', m), `the colour scheme ${JSON.stringify(scheme)} holds ;, { , } or a line break, which would close its rule`); continue; }
    const line = `  color-scheme: ${scheme};`;
    if (m === modes.value.default) push(':root', line);
    push(`[${modes.value.attribute}=${cssString(m)}]`, line);
    if (typeof modes.value[m] === 'string' && !breaksOut(modes.value[m])) push(`@media ${modes.value[m]}|:root:not([${modes.value.attribute}])`, line);
  }
  for (const [sel, lines] of blocks) {
    if (!lines.length) continue;
    const [media, inner] = sel.startsWith('@media') ? sel.split('|') : [null, sel];
    out.push(media ? `${media} {\n${inner} {\n${lines.join('\n')}\n}\n}` : `${inner} {\n${lines.join('\n')}\n}`);
  }
  /* The looks, by component in the contract's order: plain first, then by option, then by state in the states' order,
     so of two rules of equal weight the narrower comes later. */
  for (const [id, c] of components) {
    const roots = rootsOf(c);
    if (roots.length !== 1) { say(`${FILE}: /facts`, `${id} has ${roots.length} root parts, parts with no parent, not one`); continue; }
    const root = roots[0].part;
    /* The component's id and its parts' ids become classes: each a CSS identifier, or refused by its place. */
    if (!CSS_IDENT.test(id)) say(at(roots[0].i, 'component'), `the component id ${JSON.stringify(id)} is not a CSS identifier, so it is no class`);
    for (const p of c.part || []) if (!CSS_IDENT.test(p.part)) say(at(p.i, 'part'), `the part id ${JSON.stringify(p.part)} of ${id} is not a CSS identifier, so it is no class`);
    /* An option is the root's data attribute, data-<name>: a name with no ASCII capital (HTML, custom data attributes)
       that is a CSS identifier, or refused by its place. */
    for (const o of c.option || []) if (!CSS_IDENT.test(o.name) || /[A-Z]/.test(o.name)) say(at(o.i, 'name'), `the option ${JSON.stringify(o.name)} of ${id} is no data attribute name: a CSS identifier without capitals`);
    /* A caller's state with no selector cannot be held apart from a person's: refused by its place, never dropped. */
    if ((c.state || []).some((s) => s.value.by === 'person')) for (const s of c.state) if (s.value.from && !heldApart(s)) say(at(s.i, 'is'), `the state ${s.name} follows ${s.value.from} and names no selector of one pseudo-class, so the person's states cannot be held apart from it`);
    const states = (c.state || []).map((s) => s.name);
    const rank = (l) => [l.when?.state ? 1 + states.indexOf(l.when.state) : 0, Object.keys(l.when?.prop || {}).length];
    const looks = [...(c.look || [])].sort((a, b) => { const x = rank(a), y = rank(b); return x[0] - y[0] || x[1] - y[1] || a.i - b.i; });
    const rules = new Map();
    for (const l of looks) {
      const row = byWord.get(l.word);
      if (!row) { say(at(l.i, 'word'), `the word ${l.word} has no row in the table`); continue; }
      const css = [].concat(row.css || []);
      if (!css.length) { say(at(l.i, 'word'), `the word ${l.word} has no CSS side in the table`); continue; }
      const w = withVars(l.value, tokens);
      if (w.why) { say(at(l.i, 'value'), w.why); continue; }
      const sel = selectorOf(c, id, root, l, say);
      if (!rules.has(sel)) rules.set(sel, []);
      /* A row writes its first name. The gap row writes gap, which the button's CSS must declare (the tests' names.json,
         cssMust, decided it over column-gap); gap also sets row-gap, which acts only where a flex line wraps. The size rows' others
         are the physical twins of a logical name, the same under horizontal-tb, stage 0's only writing mode
         (css-logical-1 §4, https://www.w3.org/TR/css-logical-1/#dimension-properties). */
      rules.get(sel).push(`  ${css[0]}: ${w.css};`);
    }
    for (const [sel, lines] of rules) out.push(`${sel} {\n${lines.join('\n')}\n}`);
  }
  return faults.length ? { faults } : { css: `${out.join('\n')}\n`, tokens: map };
}
