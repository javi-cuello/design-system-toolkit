/* The CSS writer (stage-0-m2-button.md step 6): the contract's tokens and looks as one stylesheet, through table.json alone.
   It reads the contract and the table, nothing else: a word the table has no CSS side for, a token no fact names, or a
   condition no option or state of the contract states, is refused by its place, never filled (toolkit-standard §D 15).
   The same contract gives the same bytes. A row naming several CSS names is written by its first, the table's own order. */
import { FILE, MODE_TAKEN, home, pointer, TOKEN_REF } from '../contract.mjs';
import { customProperty, FORM, independent, SYNTAX } from '../css-words.mjs';

/* A fact's place, for a refusal. */
export const at = (i, ...k) => `${FILE}: ${pointer(['facts', i, ...k])}`;

/* A writer's refusals, and the one way it adds one. */
export const faultList = () => { const faults = []; return { faults, say: (place, why) => faults.push(`${place}: ${why}`) }; };
/* A CSS identifier, held to an ASCII subset of css-syntax-3's ident-token (§4.3.11): a letter or `_`, then letters,
   digits, `_` and `-`; a name outside it is refused, never escaped into something the author did not write. */
const CSS_IDENT = /^-?[A-Za-z_][A-Za-z0-9_-]*$/;
/* A value inside a CSS string, `"` and `\` escaped and a line break written as its code point (css-syntax-3 §4.3.5). */
const cssString = (v) => `"${String(v).replace(/[\\"]/g, (c) => `\\${c}`).replace(/\n/g, '\\a ')}"`;
/* A declaration's value or a media query written as the contract gives it: refused where it would close the rule it
   stands in (`;`, `{`, `}`) or break its line, since the writer does not parse CSS values. */
const breaksOut = (v) => /[;{}\n]/.test(String(v));
/* A component's root parts: those with no parent, as the contract states it; a component has one. */
export const rootsOf = (c) => (c.part || []).filter((p) => p.value.parent === null);
/* A part's class: the component's id and the part's, joined by `__`, the root's too, so every part's id is in the
   stylesheet and reads back (a part id holding `__` is refused, so the last `__` splits them). */
export const partClass = (component, part) => `${component}__${part}`;

/* `{a.b}` in a value as `var(--a-b)`, each token held to a token fact; → { css } or { why }. */
function withVars(value, tokens) {
  let why;
  const css = String(value).replace(TOKEN_REF, (m, t) => { if (!tokens.has(t)) why = `the token ${t} is named by no token fact`; return `var(${customProperty(t).name})`; });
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


/* The root's own selector in a state: its class and the state's pseudo-class, a person's state held apart from each
   caller's state (one with a `from`), since the contract's states are one Figma property, one at a time. */
function stateSelector(c, rootSel, st) {
  let sel = `${rootSel}${st.is}`;
  if (st.value.by === 'person') for (const s of c.state) if (s.value.from && heldApart(s)) sel += `:not(${s.is})`;
  return sel;
}

/* The selector of a look's condition on a component: options as the root's data attributes, a state by its own `is`. */
function selectorOf(c, id, root, look, say) {
  let sel = `.${partClass(id, root)}`;
  const options = new Set((c.option || []).map((o) => o.name));
  for (const [name, v] of Object.entries(look.when?.prop || {})) {
    if (!options.has(name)) { say(at(look.i, 'when', 'prop', name), `the condition names ${name}, which is no option of ${id}`); continue; }
    sel += `[data-${name}=${cssString(v)}]`;
  }
  if (look.when?.state) {
    const st = (c.state || []).find((s) => s.name === look.when.state);
    if (!st || !st.is) say(at(look.i, 'when', 'state'), `the state ${look.when.state} of ${id} names no selector`);
    else if (!PSEUDO.test(st.is)) say(at(st.i, 'is'), `the state ${st.name}'s selector ${JSON.stringify(st.is)} is not one pseudo-class, :name, the one shape the writer writes`);
    else sel = stateSelector(c, sel, st);
  }
  return look.part === root ? sel : `${sel} .${partClass(id, look.part)}`;
}

/* Why a stylesheet holds no field for a fact of each kind it drops whole; one gap per such fact, at its home. */
const WHOLE = {
  component: "a stylesheet holds a component's id in its parts' classes, never its name, folder or description",
  option: "an option's type, values and default: a stylesheet holds only the values a rule selects",
  part: "a part's parent, order and element: the markup holds them, never the stylesheet",
  text: 'the option a part shows: the markup holds it',
  placed: 'the component a part places: the markup holds it',
  role: "the element's role and its settings: the markup holds them",
  spoken: 'the spoken name: the markup holds it',
  event: 'what the component hands on: its code holds it',
  unstated: 'a fact left for a person to settle: a comment is kept by no rule (css-syntax-3 §4.3.2)',
  file: "the made file's name: the stylesheet names none",
  icon: "an icon's import: the markup holds it",
};

/* → { css, tokens: { path: custom property }, losses } or { faults }. `losses`: one gap per fact the stylesheet does not
   hold whole, at its home, in toolkit-standard §D 15's shape ({ at, kind, why }). */
export function writeCss(doc, rows) {
  const { faults, say } = faultList();
  const losses = [];
  const lose = (i, kind, why) => losses.push({ at: home(i), kind, why });
  const { tokens, modes, icons, components, twice } = grouped(doc);
  for (const [place, why] of twice) say(place, why);
  const byWord = new Map(rows.map((r) => [r.word, r]));
  const cssNames = new Set(rows.flatMap((r) => [].concat(r.css ?? [])));
  const out = [], map = {};
  if (tokens.size && !modes) say(`${FILE}: /facts`, 'the contract holds tokens and no modes fact');
  /* A mode's values sit under the modes fact's attribute; a modes fact naming none is refused by its place. */
  if (modes && (typeof modes.value.attribute !== 'string' || !modes.value.attribute)) say(at(modes.i, 'value', 'attribute'), 'the modes fact names no attribute to set a mode by, and none is taken');
  else if (modes && !CSS_IDENT.test(modes.value.attribute)) say(at(modes.i, 'value', 'attribute'), `the attribute ${JSON.stringify(modes.value.attribute)} is not a CSS identifier`);
  /* A mode's values and media query sit under the mode's name, beside a token's and the modes fact's own keys: a mode
     named as one of them is refused. */
  const modeList = Array.isArray(modes?.value.modes) ? modes.value.modes : [];
  for (const m of modeList) if (MODE_TAKEN.includes(m)) say(at(modes.i, 'value', 'modes'), `the mode ${m} is named as a token's or the modes fact's own key`);
  /* The tokens: a value for any mode on :root; each mode's own values in a rule of its own, under its attribute, the
     default's selecting :root too, so the default reads back from the rule that names it; and a mode the modes fact
     gives a media query for, under it too, where the page chose none, its rule naming the mode as well. Each mode has
     its rule, empty where no token varies, so every mode reads back. */
  const blocks = new Map([[':root', []]]);
  const push = (sel, line) => { if (!blocks.has(sel)) blocks.set(sel, []); blocks.get(sel).push(line); };
  const attr = modes?.value.attribute;
  const modeSel = (m) => `${m === modes.value.default ? ':root, ' : ''}[${attr}=${cssString(m)}]`;
  const mediaSel = (m) => `@media ${modes.value[m]}|:root:not([${attr}]), [${attr}=${cssString(m)}]`;
  const media = (m) => typeof modes.value[m] === 'string' && !breaksOut(modes.value[m]);
  for (const m of modeList) blocks.set(modeSel(m), []);
  for (const m of modeList) {
    if (typeof modes.value[m] === 'string' && breaksOut(modes.value[m])) say(at(modes.i, 'value', m), `the media query ${JSON.stringify(modes.value[m])} holds ;, { , } or a line break, which would close its rule`);
    else if (media(m)) blocks.set(mediaSel(m), []);
  }
  if (modes && Object.hasOwn(modes.value, 'name')) lose(modes.i, 'modes', `the axis's own name, ${modes.value.name}: the rules hold its attribute, its modes and their media queries, and no name for the set of them`);
  /* Two token paths that give one custom property would write one over the other: refused. */
  const byProperty = new Map();
  for (const [t, f] of tokens) {
    const cp = customProperty(t);
    if (cp.why) say(at(f.i, 'token'), cp.why);
    else if (byProperty.has(cp.name)) say(at(f.i, 'token'), `the tokens ${byProperty.get(cp.name)} and ${t} both give ${cp.name}`);
    else byProperty.set(cp.name, t);
  }
  /* A token's type is its custom property's @property syntax (css-words.mjs SYNTAX), registered where every value is a
     literal it can start from; else the type is a named loss. Its collection has no field. */
  const registered = [];
  for (const [t, f] of [...tokens].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))) {
    const cp = customProperty(t);
    if (cp.why) continue;
    map[t] = cp.name;
    const values = Object.entries(f.value).filter(([k]) => k !== 'type');
    for (const [k, v] of values) {
      const w = withVars(v, tokens);
      if (w.why) { say(at(f.i, 'value', k), w.why); continue; }
      const line = `  ${cp.name}: ${w.css};`;
      if (k === 'any') push(':root', line);
      else if (!modeList.includes(k)) say(at(f.i, 'value', k), `${k} is no mode of the modes fact`);
      else { push(modeSel(k), line); if (media(k)) push(mediaSel(k), line); }
    }
    const lost = [];
    if (Object.hasOwn(f, 'collection')) lost.push(`its collection ${f.collection}: a custom property has a name and a value (css-variables-1 §2), no collection`);
    const type = f.value.type, syntax = SYNTAX[type];
    if (syntax && values.length && values.every(([, v]) => independent(type, v))) {
      const first = values.find(([k]) => k === 'any' || k === modes?.value.default) ?? values[0];
      registered.push(`@property ${cp.name} {\n  syntax: "${syntax}";\n  inherits: true;\n  initial-value: ${first[1]};\n}`);
    } else if (type !== undefined) lost.push(`its type ${type}: ${syntax ? 'a value is no literal @property can start from' : 'no @property syntax stands for it'}`);
    if (lost.length) lose(f.i, 'token', `${t}: ${lost.join('; ')}`);
  }
  /* A mode's colour scheme is the page's own color-scheme where that mode holds (CSS Color Adjustment 1 §2): written
     beside the mode's values. */
  for (const [m, scheme] of Object.entries(modes?.value.colorScheme || {})) {
    if (!modeList.includes(m)) { say(at(modes.i, 'value', 'colorScheme', m), `${m} is no mode of the modes fact`); continue; }
    if (breaksOut(scheme)) { say(at(modes.i, 'value', 'colorScheme', m), `the colour scheme ${JSON.stringify(scheme)} holds ;, { , } or a line break, which would close its rule`); continue; }
    const line = `  color-scheme: ${scheme};`;
    push(modeSel(m), line);
    if (media(m)) push(mediaSel(m), line);
  }
  out.push(...registered);
  for (const [sel, lines] of blocks) {
    if (sel === ':root' && !lines.length) continue;
    const [head, inner] = sel.startsWith('@media') ? sel.split('|') : [null, sel];
    const body = lines.length ? `\n${lines.join('\n')}\n` : '';
    out.push(head ? `${head} {\n${inner} {${body}}\n}` : `${inner} {${body}}`);
  }
  for (const x of icons) lose(x.i, 'icon', WHOLE.icon);
  /* The looks, by component in the contract's order: plain first, then by option, then by state in the states' order,
     so of two rules of equal weight the narrower comes later. */
  for (const [id, c] of components) {
    for (const [kind, list] of Object.entries(c)) if (!['look', 'state', 'attribute'].includes(kind)) for (const f of list) lose(f.i, kind, WHOLE[kind] ?? `a stylesheet holds no field for a fact of kind ${kind}`);
    const roots = rootsOf(c);
    if (roots.length !== 1) { say(`${FILE}: /facts`, `${id} has ${roots.length} root parts, parts with no parent, not one`); continue; }
    const root = roots[0].part, rootSel = `.${partClass(id, root)}`;
    /* The component's id and its parts' ids make the classes: each a CSS identifier, a part's without `__`, or refused by
       its place. */
    if (!CSS_IDENT.test(id)) say(at(roots[0].i, 'component'), `the component id ${JSON.stringify(id)} is not a CSS identifier, so it is no class`);
    for (const p of c.part || []) if (!CSS_IDENT.test(p.part) || p.part.includes('__')) say(at(p.i, 'part'), `the part id ${JSON.stringify(p.part)} of ${id} is not a CSS identifier without __, so its class would not read back`);
    /* An option is the root's data attribute, data-<name>: a name with no ASCII capital (HTML, custom data attributes)
       that is a CSS identifier, or refused by its place. */
    for (const o of c.option || []) if (!CSS_IDENT.test(o.name) || /[A-Z]/.test(o.name)) say(at(o.i, 'name'), `the option ${JSON.stringify(o.name)} of ${id} is no data attribute name: a CSS identifier without capitals`);
    /* A caller's state with no selector cannot be held apart from a person's: refused by its place, never dropped. */
    if ((c.state || []).some((s) => s.value.by === 'person')) for (const s of c.state) if (s.value.from && !heldApart(s)) say(at(s.i, 'is'), `the state ${s.name} follows ${s.value.from} and names no selector of one pseudo-class, so the person's states cannot be held apart from it`);
    /* An attribute that is a CSS property (a row of the table names it) is written as that property at no weight,
       :where(), as SVG 2 gives a presentation attribute (styling.html#PresentationAttributes): any look over it wins,
       and the reader tells it from a look by the :where(). Any other has no field. */
    const attrRules = new Map();
    for (const a of c.attribute || []) {
      if (!cssNames.has(a.name)) { lose(a.i, 'attribute', `${a.name} on ${a.part}: no CSS property is ${a.name}, so the markup holds it alone`); continue; }
      const v = FORM[a.name] ? FORM[a.name].write(a.value, cssString) : String(a.value);
      if (!FORM[a.name] && breaksOut(v)) { say(at(a.i, 'value'), `the value ${JSON.stringify(v)} holds ;, { , } or a line break, which would close its rule`); continue; }
      const sel = `:where(.${partClass(id, a.part)})`;
      if (!attrRules.has(sel)) attrRules.set(sel, []);
      attrRules.get(sel).push(`  ${a.name}: ${v};`);
    }
    for (const [sel, lines] of attrRules) out.push(`${sel} {\n${lines.join('\n')}\n}`);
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
      const lost = [];
      if (l.when?.state) lost.push(`under the state ${l.when.state}: its selector stands for it, and the state's own name is not in the stylesheet`);
      const yesNo = Object.entries(l.when?.prop || {}).filter(([, v]) => typeof v === 'boolean').map(([k]) => k);
      if (yesNo.length) lost.push(`under the yes-or-no option ${yesNo.join(', ')}: an attribute selector matches the word (Selectors 4 §6.1), not the boolean`);
      if (lost.length) lose(l.i, 'look', `${l.word} on ${l.part} ${lost.join('; ')}`);
    }
    /* Every state has a rule, empty where no look is under it, so each reads back; the state no selector names (the one
       the component rests in) is the root while none of the others holds, :not() of their selectors. */
    for (const s of c.state || []) {
      lose(s.i, 'state', `${s.name}: a rule holds its selector${s.is ? ` (${s.is})` : ''}; the state's own name, its Figma name, who enters it and the option it follows have no field`);
      if (s.is && PSEUDO.test(s.is)) { const sel = stateSelector(c, rootSel, s); if (!rules.has(sel)) rules.set(sel, []); continue; }
      if (s.is) continue;
      const others = c.state.filter((x) => x.is && PSEUDO.test(x.is)).map((x) => x.is);
      if (others.length) { const sel = `${rootSel}:not(${others.join(', ')})`; if (!rules.has(sel)) rules.set(sel, []); }
    }
    for (const [sel, lines] of rules) out.push(lines.length ? `${sel} {\n${lines.join('\n')}\n}` : `${sel} {}`);
  }
  return faults.length ? { faults } : { css: `${out.join('\n')}\n`, tokens: map, losses };
}
