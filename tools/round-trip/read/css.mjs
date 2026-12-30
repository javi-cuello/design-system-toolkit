/* The CSS reader (stage-0-m2-button.md step 6): the stylesheet write --to css wrote, back into the contract's facts,
   through the table and css-words.mjs alone. It reads only the stylesheet, in the shapes the CSS writer writes
   (write/css.mjs): `@property` for a token's type; `:root` for a value any mode takes; a mode's rule `[<attribute>="<mode>"]`,
   the default's selecting `:root` too, and under its media query `:root:not([<attribute>]), [<attribute>="<mode>"]`;
   `:where(.<component>__<part>)` for an attribute that is a property; and `.<component>__<root>[data-<option>="<value>"]…
   <pseudo-classes>( .<component>__<part>)?` for a look, each state's selector a rule of its own. What the writer could not
   carry it named itself, beside the stylesheet, by each fact's home; what this reader cannot read it names here, at its
   place in the stylesheet, in toolkit-standard §D 15's shape ({ at, kind, why }). Nothing here names a component. */
import { fact } from '../contract.mjs';
import { FORM, tokenOfProperty, typeOfSyntax, unquote } from '../css-words.mjs';

/* The index of the quote that closes the string opening at `i`, an escaped character stepped over (css-syntax-3 §4.3.5). */
function stringEnd(t, i) {
  let j = i + 1;
  while (j < t.length && t[j] !== t[i]) j += t[j] === '\\' ? 2 : 1;
  return j;
}
/* Text with its comments dropped, strings kept (css-syntax-3 §4.3.2). */
function uncomment(t) {
  let out = '';
  for (let i = 0; i < t.length; i++) {
    const ch = t[i];
    if (ch === '"' || ch === "'") { const j = stringEnd(t, i); out += t.slice(i, j + 1); i = j; }
    else if (ch === '/' && t[i + 1] === '*') { const e = t.indexOf('*/', i + 2); i = e < 0 ? t.length : e + 1; }
    else out += ch;
  }
  return out;
}
/* Split at `sep` outside strings and brackets. */
function splitTop(t, sep) {
  const out = [];
  let depth = 0, buf = '';
  for (let i = 0; i < t.length; i++) {
    const ch = t[i];
    if (ch === '"' || ch === "'") { const j = stringEnd(t, i); buf += t.slice(i, j + 1); i = j; continue; }
    if (ch === '(' || ch === '[') depth++;
    if (ch === ')' || ch === ']') depth--;
    if (ch === sep && depth === 0) { out.push(buf); buf = ''; continue; }
    buf += ch;
  }
  out.push(buf);
  return out;
}
/* The top-level blocks of a stylesheet: [{ prelude, body }], braces matched outside strings. */
function blocksOf(t) {
  const out = [];
  let depth = 0, start = 0, open = 0;
  for (let i = 0; i < t.length; i++) {
    const ch = t[i];
    if (ch === '"' || ch === "'") { i = stringEnd(t, i); continue; }
    if (ch === '{') { if (depth++ === 0) open = i; }
    else if (ch === '}' && --depth === 0) { out.push({ prelude: t.slice(start, open).trim(), body: t.slice(open + 1, i) }); start = i + 1; }
  }
  return out;
}
const declsOf = (body) => splitTop(body, ';').map((d) => d.trim()).filter(Boolean).map((d) => { const i = d.indexOf(':'); return [d.slice(0, i).trim(), d.slice(i + 1).trim()]; });

/* A string inside a CSS attribute selector or a declaration: its text. */
const textOf = (s) => (/^["']/.test(s) ? unquote(s) : s);
/* `var(--a--b)` back to `{a.b}`, for a custom property the stylesheet declares as a token. */
const withRefs = (v, tokens) => v.replace(/var\((--[A-Za-z0-9_-]+)\)/g, (m, p) => (tokens.has(p) ? `{${tokenOfProperty(p)}}` : m));
const wholeRef = (v) => { const m = /^\{([^{}]+)\}$/.exec(v); return m ? m[1] : null; };

/* A mode's rule: `:root, [a="m"]`, `[a="m"]`, or under a media query `:root:not([a]), [a="m"]` → { attribute, mode, root, media }. */
const MODE = /^\[([A-Za-z_][\w-]*)=("(?:[^"\\]|\\.)*")\]$/;
function modeRule(selector) {
  const parts = splitTop(selector, ',').map((s) => s.trim());
  const named = parts.map((p) => MODE.exec(p)).filter(Boolean);
  if (named.length !== 1) return null;
  const [, attribute, q] = named[0];
  const rest = parts.filter((p) => !MODE.test(p));
  if (rest.length > 1 || (rest.length && rest[0] !== ':root' && rest[0] !== `:root:not([${attribute}])`)) return null;
  return { attribute, mode: unquote(q), root: rest[0] === ':root', unset: rest[0] === `:root:not([${attribute}])` };
}
/* A component's rule: `.X__p[data-o="v"]…:pseudo…( .X__q)?` → { component, root, part, props, pseudos }. */
const CLASS = /^\.([A-Za-z_][\w-]*)__([A-Za-z0-9_-]+)$/;
function ruleShape(selector) {
  const m = /^(\.[A-Za-z_][\w-]*)((?:\[data-[\w-]+="(?:[^"\\]|\\.)*"\])*)((?::[a-z-]+|:not\([^()]*\))*)(?:\s+(\.[A-Za-z_][\w-]*))?$/.exec(selector);
  if (!m) return null;
  const head = lastSplit(m[1]);
  if (!head) return null;
  const props = Object.fromEntries([...m[2].matchAll(/\[data-([\w-]+)=("(?:[^"\\]|\\.)*")\]/g)].map((x) => [x[1], unquote(x[2])]));
  const pseudos = [...m[3].matchAll(/:not\(([^()]*)\)|(:[a-z-]+)/g)].map((x) => (x[2] ? { is: x[2] } : { not: splitTop(x[1], ',').map((s) => s.trim()) }));
  let part = head.part;
  if (m[4]) { const sub = lastSplit(m[4]); if (!sub || sub.component !== head.component) return null; part = sub.part; }
  return { component: head.component, root: head.part, part, props, pseudos };
}
/* `.X__p` → { component: X, part: p }, split at the last `__` (the writer refuses a part id holding one). */
function lastSplit(cls) {
  if (!CLASS.test(cls)) return null;
  const name = cls.slice(1), i = name.lastIndexOf('__');
  return i > 0 ? { component: name.slice(0, i), part: name.slice(i + 2) } : null;
}

/* styles.css → { facts, losses }. `file` the stylesheet's name; `rows` the table. */
export function readCss(text, file, rows) {
  const facts = [], losses = [];
  const lose = (at, kind, why) => losses.push({ at: `${file}: ${at}`, kind, why });
  const src = (at) => `${file}#${at}`;
  const wordOf = new Map();
  for (const r of rows) for (const c of [].concat(r.css ?? [])) wordOf.set(c, r.word);
  /* Every rule, an @media's inner rules with its query. */
  const rules = [], types = new Map();
  for (const b of blocksOf(uncomment(text))) {
    if (b.prelude.startsWith('@property')) {
      const name = b.prelude.slice('@property'.length).trim();
      const syntax = declsOf(b.body).find(([p]) => p === 'syntax')?.[1];
      const type = syntax && typeOfSyntax(textOf(syntax));
      if (type) types.set(name, type); else lose(b.prelude, 'token', `the syntax ${syntax} is no type a token has`);
    } else if (b.prelude.startsWith('@media')) for (const r of blocksOf(b.body)) rules.push({ selector: r.prelude, decls: declsOf(r.body), media: b.prelude.slice('@media'.length).trim() });
    else if (b.prelude.startsWith('@')) lose(b.prelude, 'look', 'an at-rule the CSS writer does not write');
    else rules.push({ selector: b.prelude, decls: declsOf(b.body), media: null });
  }
  /* The tokens and the modes. */
  const tokenRules = rules.filter((r) => r.selector === ':root' || modeRule(r.selector));
  const tokens = new Set(tokenRules.flatMap((r) => r.decls.filter(([p]) => p.startsWith('--')).map(([p]) => p)));
  const values = new Map(), modes = { modes: [], colorScheme: {} };
  const valueOf = (p) => { if (!values.has(p)) values.set(p, {}); return values.get(p); };
  for (const r of tokenRules) {
    const m = r.selector === ':root' ? null : modeRule(r.selector);
    if (m) {
      if (modes.attribute !== undefined && modes.attribute !== m.attribute) { lose(r.selector, 'modes', `a second attribute ${m.attribute} beside ${modes.attribute}`); continue; }
      modes.attribute = m.attribute;
      if (r.media !== null) { if (m.unset) modes[m.mode] = r.media; continue; }
      if (!modes.modes.includes(m.mode)) modes.modes.push(m.mode);
      if (m.root) modes.default = m.mode;
    }
    for (const [p, v] of r.decls) {
      if (p === 'color-scheme' && m) modes.colorScheme[m.mode] = v;
      else if (p.startsWith('--')) valueOf(p)[m ? m.mode : 'any'] = withRefs(v, tokens);
      else lose(`${r.selector}: ${p}`, m ? 'modes' : 'token', `${p} is no custom property or colour scheme`);
    }
  }
  if (modes.attribute !== undefined) {
    if (!Object.keys(modes.colorScheme).length) delete modes.colorScheme;
    facts.push(fact({ kind: 'modes' }, modes, src('modes')));
  }
  for (const [p, v] of values) facts.push(fact({ kind: 'token', token: tokenOfProperty(p) }, { ...(types.has(p) ? { type: types.get(p) } : {}), ...v }, src(p)));

  /* The attributes, the states and the looks of each component. */
  const states = new Map();
  for (const { selector, decls, media } of rules) {
    if (selector === ':root' || modeRule(selector)) continue;
    const at = (p) => `${selector}: ${p}`;
    if (media !== null) { lose(at('*'), 'look', `a rule under the media query ${media} the CSS writer writes for no look`); continue; }
    const where = /^:where\((\.[^()]+)\)$/.exec(selector);
    if (where) {
      const s = lastSplit(where[1]);
      if (!s) { lose(at('*'), 'attribute', 'a :where() of no part class'); continue; }
      for (const [name, raw] of decls) {
        const v = FORM[name] ? FORM[name].read(raw) : raw;
        if (v === null) { lose(at(name), 'attribute', `${raw} is not ${name}'s form`); continue; }
        facts.push(fact({ kind: 'attribute', component: s.component, part: s.part, name }, v, src(at(name))));
      }
      continue;
    }
    const s = ruleShape(selector);
    if (!s) { lose(at('*'), 'look', 'a selector not in the shape the CSS writer writes'); continue; }
    const is = s.pseudos.filter((x) => x.is), not = s.pseudos.filter((x) => x.not);
    if (is.length > 1) { lose(at('*'), 'look', `${is.length} pseudo-classes, and a look is under one state`); continue; }
    /* A state is each pseudo-class a rule of the root selects by; the state no selector names is the root's empty rule
       while none of the others holds, :not() alone. */
    const key = `${s.component}\0${is.length ? is[0].is : ''}`;
    if (is.length && !states.has(key)) states.set(key, fact({ kind: 'state', component: s.component, is: is[0].is }, {}, src(selector)));
    if (!is.length && not.length && !decls.length && s.part === s.root && !Object.keys(s.props).length) { if (!states.has(key)) states.set(key, fact({ kind: 'state', component: s.component }, {}, src(selector))); continue; }
    const when = {};
    if (Object.keys(s.props).length) when.prop = s.props;
    if (is.length) when.state = is[0].is;
    for (const [p, raw] of decls) {
      const word = wordOf.get(p);
      if (!word) { lose(at(p), 'look', `no row of the table holds ${p}`); continue; }
      const v = withRefs(raw, tokens), t = wholeRef(v);
      facts.push(fact({ kind: 'look', component: s.component, part: s.part, when: Object.keys(when).length ? when : null, word, ...(t ? { token: t } : {}) }, v, src(at(p))));
    }
  }
  facts.push(...states.values());
  return { facts, losses };
}
