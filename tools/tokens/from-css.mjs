/* A project's stylesheets as its tokens file: the custom properties its CSS sets on the root and under its modes, in the
   shape the snapshot store writes (tools/snapshot/owns.cjs canonical), so a project with only code has the file every
   token reader reads.

     node tools/tokens/from-css.mjs <tokens.json> <sheet.css>...   # the sheets in the order the page loads them

   Nothing is guessed: a name is the property's own, less its `--`, with no group split off (a hyphen in CSS states
   none); a type is what the value's syntax or its @property states; what is not read is a named gap, printed and kept
   in `_meta.unstated`. A tokens file this did not write is never written over: exit 4 (snapshot-standard rule 7). */
import { readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { basename, dirname, extname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseColour, splitTop } from '../parity/values.mjs';
import { winning } from '../parity/external.mjs';
import { NUMBER } from '../component-contract/rules-paint.mjs';
import { ROOT_PX } from './build-tokens.mjs';
import { cssWide } from '../shared/web-names.mjs';
import { cssName } from './names.mjs';

const require = createRequire(import.meta.url);
const { rulesOf } = require('./sheet.cjs'), MODES = require('./modes.cjs'), { canonical, sortMap } = require('../snapshot/owns.cjs');

const ROOT = ':root', SCHEMES = ['light', 'dark'];
const uncommented = (s) => s.replace(/\/\*[\s\S]*?\*\//g, ' ');
const descriptor = (own, name) => { const m = new RegExp(`(?:^|[;\\s])${name}\\s*:\\s*([^;]*)`, 'i').exec(uncommented(own)); return m ? m[1].trim() : null; };
const LENGTH = new RegExp(`^(${NUMBER})(px|rem)$`, 'i'), PLAIN = new RegExp(`^${NUMBER}$`), ROOT_SIZE = new RegExp(`^(${NUMBER})(px|rem|em|%)$`, 'i');

/* A whole value that is one var(): { to, fallback }, else null. */
function reference(value) {
  const m = /^var\(\s*(--[^\s,)]+)\s*(,)?/i.exec(value);
  if (!m) return null;
  for (let i = 3, d = 0; i < value.length; i++) {
    if (value[i] === '(') d++;
    else if (value[i] === ')' && --d === 0) return i === value.length - 1 ? { to: m[1], fallback: !!m[2] } : null;
  }
  return null;
}

/* What a value's own syntax states: { type, value, kind (the @property words it is) }, or { why }. */
function literal(value, rootPx) {
  const c = parseColour(value);
  if (c && c.every(Number.isFinite)) return { type: 'COLOR', kind: ['<color>'], value: c[3] === 1 ? `#${c.slice(0, 3).map((x) => x.toString(16).padStart(2, '0')).join('')}` : `rgb(${c.slice(0, 3).join(' ')} / ${c[3]})` };
  if (PLAIN.test(value)) return { type: 'FLOAT', kind: ['<number>', ...(/^[+-]?\d+$/.test(value) ? ['<integer>'] : []), ...(+value === 0 ? ['<length>'] : [])], value: +value };
  const l = LENGTH.exec(value);
  if (l && l[2].toLowerCase() === 'px') return { type: 'FLOAT', kind: ['<length>'], value: +l[1] };
  if (l) return rootPx === null ? { why: `${value}: a rem, and the root font size the sheets set is no one px size` } : { type: 'FLOAT', kind: ['<length>'], value: +(l[1] * rootPx).toFixed(4) };
  const s = /^(["'])((?:(?!\1)[^\\\n])*)\1$/.exec(value);
  if (s) return { type: 'STRING', kind: ['<string>'], value: s[2] };
  return { why: `${value || 'an empty value'}: states no type this reads (a colour in hex, rgb(), oklab() or oklch(), a number, a px or rem length, a quoted string)` };
}

/* Where a selector sets its properties: { root }, { source, mode, bare } (bare: any element, not only the root), or null. */
function placeOf(sel, scheme, own) {
  const weight = [(sel.match(/\[|\.|:root/g) || []).length, /^html/.test(sel) ? 1 : 0];
  if (sel === ROOT || sel === 'html') return scheme ? { source: 'media', mode: scheme, weight } : { root: true, weight };
  // (the system's scheme, unless the attribute asks for the other: that scheme's own mode)
  const not = /^(?::root|html):not\(\s*\[data-[\w-]+=["']?([\w-]+)["']?\]\s*\)$/.exec(sel);
  if (not) return scheme && SCHEMES.includes(not[1]) && not[1] !== scheme ? { source: 'media', mode: scheme, weight } : null;
  if (scheme) return null;
  const a = /^(:root|html)?\[data-([\w-]+)=(?:"([^"]+)"|'([^']+)'|([\w-]+))\]$/.exec(sel);
  if (a) return { source: a[2], mode: a[3] || a[4] || a[5], bare: !a[1], weight };
  // (a class says nothing of being a mode; one whose rule sets the colour scheme does: css-color-adjust-1 §2)
  const c = /^(:root|html)?\.[\w-]+$/.exec(sel), s = c && /^(?:only\s+)?(light|dark)(?:\s+only)?$/i.exec(descriptor(own, 'color-scheme') || '');
  return s ? { source: '.', mode: s[1].toLowerCase(), bare: !c[1], weight } : null;
}

/* Whether a selector matches the root element: { sure, weight ([ids, classes, types], Selectors 4 §17) }, not sure where
   it may (`html[lang]`), its weight then the most it could be; null where it cannot (another element, a pseudo-element, one below or
   beside another: the root has no parent and no sibling), or where a class, an id or an attribute alone names no root. */
function onRoot(sel) {
  const s = sel.trim(), weight = [0, 0, 0], add = (w) => w.forEach((x, k) => { weight[k] += x; });
  let sure = true, named = false, other = false;
  const maybe = () => { sure = false; weight[0] = Infinity; };
  for (let i = 0; i < s.length;) {
    const m = /^(?:\*|&|::?[\w-]+|\[(?:"[^"]*"|'[^']*'|[^\]"'])*\]|[.#]?(?:[\w-]|\\.|[^\x00-\x7f])+)/.exec(s.slice(i));
    if (!m) { if (/[\s>+~|]/.test(s[i])) return null; maybe(); named = true; break; }
    const t = m[0].toLowerCase(); let args = null; i += t.length;
    if (t[0] === ':' && s[i] === '(') { const from = i + 1; for (let d = 0; i < s.length; i++) if (s[i] === '(') d++; else if (s[i] === ')' && --d === 0) break; args = splitTop(s.slice(from, i++)); }
    if (t === '*') named = true;
    else if (t === '&') { named = true; maybe(); }
    else if (t === ROOT) { named = true; weight[1]++; }
    else if (/^::|^:(?:before|after|first-line|first-letter|host|host-context)$/.test(t)) return null;
    else if (args && (t === ':is' || t === ':where')) {
      const on = args.map(onRoot), hit = on.filter(Boolean);
      if (!hit.length) return null;
      named = true; if (!hit.some((x) => x.sure)) sure = false;
      // (:is() weighs its heaviest argument, one that misses the root too: where that one is more than a type, not weighed)
      if (t === ':is') { if (args.some((a, k) => !on[k] && /[.#:[]/.test(a))) maybe(); else add(hit.map((x) => x.weight).sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]).pop()); }
    } else if (args && t === ':not') { if (args.some((a) => (onRoot(a) || {}).sure)) return null; maybe(); }
    else if (t[0] === ':') { sure = false; if (args) maybe(); else weight[1]++; }
    else if (/^[.#[]/.test(t)) { other = true; sure = false; weight[t[0] === '#' ? 0 : 1]++; }
    else if (t === 'html') { named = true; weight[2]++; }
    else return null;
  }
  return named || !other ? { sure, weight } : null;
}

/* The font size a rule's own declarations give the root, `font` read as the size it holds (css-fonts-4 §2.7: the first
   length, before any `/`): [{ px, important }], px null where it is no size this reads. A relative one, or a word that
   leaves it unset, is of the initial size (css-values-4 §6.1.1), the browsers' default. */
const UNSET = cssWide(['medium'], ['revert-layer']);
function rootSizes(own) {
  const out = [];
  for (const d of uncommented(own).replace(/"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'/g, '""').match(/(?:[^;()]|\((?:[^()]|\([^()]*\))*\))+/g) || []) {
    const m = /^\s*(font|font-size)\s*:\s*([\s\S]*?)\s*(!\s*important)?\s*$/i.exec(d);
    if (!m) continue;
    let v = m[2];
    if (m[1].toLowerCase() === 'font' && !UNSET(v)) { const [head, line] = v.split('/'), words = head.trim().split(/\s+/); v = v.includes('(') ? '' : line !== undefined ? words.pop() : words.find((x) => ROOT_SIZE.test(x) || UNSET(x)) || ''; }
    const q = ROOT_SIZE.exec(v);
    out.push({ important: !!m[3], px: UNSET(v) ? ROOT_PX : !q || +q[1] < 0 ? null : q[2].toLowerCase() === 'px' ? +q[1] : (q[1] * ROOT_PX) / (q[2] === '%' ? 100 : 1) });
  }
  return out;
}
/* The one px size the cascade leaves on the root (css-cascade-5 §6), or null: a rule that may match and would win, giving
   another size, or rules in layers whose order is not read, leave it open. */
function rootPxOf(sizes) {
  if (new Set(sizes.map((e) => e.layer)).size > 1) return null;
  const by = [...sizes].sort((a, b) => a.important - b.important || (a.weight[0] === b.weight[0] ? 0 : a.weight[0] - b.weight[0]) || a.weight[1] - b.weight[1] || a.weight[2] - b.weight[2] || a.order - b.order);
  const at = by.findLastIndex((e) => e.sure), left = new Set([at < 0 ? ROOT_PX : by[at].px, ...by.slice(at + 1).map((e) => e.px)]);
  return left.size === 1 ? [...left][0] : null;
}

/** Sheets ([{ name, text }], in the order the page loads them) → { tokens, gaps: [{ at, kind, why }] }, the gaps also `_meta.unstated` (toolkit-standard §D 15). */
export function fromCss(sheets) {
  const gaps = [], gap = (at, kind, why) => { if (!gaps.some((g) => g.at === at && g.why === why)) gaps.push({ at, kind, why }); };
  const props = new Map(), registered = new Map(), sizes = [];
  const add = (p, e) => { if (!props.has(p)) props.set(p, []); props.get(p).push(e); };
  let order = 0;
  for (const { name, text } of sheets) {
    for (const m of uncommented(text).matchAll(/@import\s+([^;]+);/g)) gap(name, 'import', `@import ${m[1].trim()}: not followed; name that sheet before this one`);
    for (const b of rulesOf(text)) {
      const reg = /^@property\s+(--\S+)$/.exec(b.prelude);
      if (reg) { registered.set(reg[1], { syntax: (descriptor(b.own, 'syntax') || '').replace(/^["']|["']$/g, ''), initial: descriptor(b.own, 'initial-value') }); continue; }
      const chain = [...b.within, b.prelude], ats = chain.filter((x) => x.startsWith('@')), styles = chain.filter((x) => !x.startsWith('@'));
      let scheme = null, layer = '', unread = false;
      for (const x of ats) {
        const q = /^@media\s+(?:(?:only\s+)?(?:screen|all)\b\s*(?:and\s+)?)?(.*)$/is.exec(x), s = q && /^\(\s*prefers-color-scheme\s*:\s*(light|dark)\s*\)$/i.exec(q[1]);
        if (/^@layer\b/.test(x)) layer += x;
        else if (s && (!scheme || scheme === s[1].toLowerCase())) scheme = s[1].toLowerCase();
        else if (!q || q[1]) unread = true;
      }
      // (a rule nested in one selector, its `&` that selector: css-nesting-1 §3)
      const nested = styles.length === 2 && !styles[0].includes(',') && splitTop(styles[1]).every((x) => x.trim().startsWith('&'));
      const list = (nested ? splitTop(styles[1]).map((x) => x.trim().replace('&', styles[0])) : styles.length === 1 ? splitTop(styles[0]) : [styles.join(' ')]).map((x) => x.trim());
      const places = list.map((sel) => ({ sel, place: unread ? null : placeOf(sel, scheme, b.own) }));
      const sized = rootSizes(b.own);
      if (sized.length) for (const { sel, place } of places) {
        // (a mode's own selector is on the root, whatever it names; a nested one this does not resolve may be)
        const on = onRoot(sel) || (place ? { sure: false, weight: [0, 1, 0] } : styles.length > 1 && !nested && styles.at(-1).includes('&') && splitTop(styles[0]).some(onRoot) ? { sure: false, weight: [Infinity, 0, 0] } : null);
        if (on) for (const s of sized) sizes.push({ ...s, ...on, sure: on.sure && !unread && !scheme, layer, order: order + b.from });
      }
      for (const { sel, place } of places) {
        // (:host beside :root is the same rule for a shadow tree)
        if (!place && sel === ':host' && places.some((x) => x.place)) continue;
        for (const d of b.decls) {
          if (place) add(d.name, { ...place, layer, order: order + d.start, value: uncommented(d.value).trim().replace(/\s+/g, ' ') });
          else gap(d.name, 'rule', `set under ${[...ats, sel].filter(Boolean).join(' ').replace(/\s+/g, ' ')}, no root or mode this reads: that value is not read`);
        }
      }
    }
    order += text.length + 1;
  }
  for (const [p, r] of registered) if (r.initial !== null) add(p, { root: true, weight: [-1, 0], layer: null, order: -1, value: r.initial });
  const rootPx = rootPxOf(sizes);

  /* The value the cascade leaves (external.mjs winning, over the rules in their weight's order). */
  const winner = (list, p) => winning([...list].sort((a, b) => a.weight[0] - b.weight[0] || a.weight[1] - b.weight[1] || a.order - b.order).map((e) => ({ cssProperties: [{ name: p, value: e.value }] })), p, { raw: true }) ?? undefined;
  const lost = new Set(), lose = (p, kind, why) => { lost.add(p); gap(p, kind, `${why}: not written`); };
  for (const [p, es] of props) if (new Set(es.filter((e) => e.layer !== null).map((e) => e.layer)).size > 1) lose(p, 'cascade', 'set in more than one @layer, or in one and outside it, whose order is not read');

  // the axes: each attribute one, those whose modes are a theme's (modes.cjs kindOf) one with the system's scheme
  const modesOf = new Map(), axes = new Map();
  for (const es of props.values()) for (const e of es) if (e.source) { if (!modesOf.has(e.source)) modesOf.set(e.source, new Set()); modesOf.get(e.source).add(e.mode); }
  if (modesOf.has('media')) modesOf.set('media', new Set(SCHEMES));
  for (const [s, modes] of modesOf) { const key = MODES.kindOf([...modes]) === 'theme' ? 'theme' : s; if (!axes.has(key)) axes.set(key, []); axes.get(key).push(s); }

  const raws = new Map(), collections = {}, moved = new Map();
  for (const [key, sources] of axes) {
    const media = sources.includes('media'), modes = media ? SCHEMES : [...new Set(sources.flatMap((s) => [...modesOf.get(s)]))], rows = new Map();
    for (const [p, es] of props) {
      if (lost.has(p) || !es.some((e) => sources.includes(e.source))) continue;
      const root = es.filter((e) => e.root), values = {};
      for (const m of modes) {
        const said = new Set();
        for (const s of sources) {
          if (!modesOf.get(s).has(m)) continue;
          const mine = es.filter((e) => e.source === s && e.mode === m), all = winner([...root, ...mine], p);
          if (mine.some((e) => e.bare) && winner(mine, p) !== all) lose(p, 'cascade', `a ${ROOT} rule outranks its ${m} value on the root and not below it`);
          said.add(all);
        }
        if (said.size > 1) lose(p, 'cascade', `${m} is set at more than one value (${[...said].map((v) => v ?? 'none').join(' and ')}) by the ways the code turns it on`);
        values[m] = [...said][0];
      }
      // (the modes the rule that sets the root's value names beside the root: `:root, [data-theme="light"]`)
      const base = winner(root, p), named = new Set(es.filter((e) => sources.includes(e.source) && root.some((r) => r.order === e.order && r.value === base)).map((e) => e.mode));
      if (!lost.has(p)) rows.set(p, { base, values, named });
    }
    // the root's own state: light where the system's scheme turns it (mediaqueries-5: no preference reads as light),
    // else the mode its own rules name beside it for every value it has, else unnamed: a mode of equal values is not it
    const rooted = [...rows.values()].filter((r) => r.base !== undefined);
    let base = media ? 'light' : modes.length > 1 && rooted.length ? modes.find((m) => rooted.every((r) => r.named.has(m) && r.values[m] === r.base)) : undefined;
    if (base === undefined) { base = ROOT; for (const r of rows.values()) r.values[ROOT] = r.base; }
    const order = [base, ...modes.filter((m) => m !== base)];
    let any = false;
    for (const [p, r] of rows) {
      if (r.base !== undefined && order.every((m) => r.values[m] === r.base)) continue;
      const none = order.filter((m) => r.values[m] === undefined);
      if (none.length) { lose(p, 'value', `it has no value in ${none.join(', ')}`); continue; }
      moved.set(p, [...(moved.get(p) || []), key]); raws.set(p, { col: key, values: r.values }); any = true;
    }
    if (any) { collections[key] = { base, modes: order }; if (base === ROOT) gap(key, 'mode', `the root's own state has no name in the code: its mode is ${ROOT}`); }
    else if (rows.size && ![...rows.keys()].some((p) => lost.has(p))) gap(key, 'mode', `${modes.join(' and ')} ${modes.length > 1 ? 'set' : 'sets'} no value the root does not have: no mode is written for it`);
  }
  for (const [p, on] of moved) if (on.length > 1) { lose(p, 'mode', `it moves with ${on.join(' and ')}, and a variable is in one collection`); raws.delete(p); }
  for (const [p, es] of props) {
    const v = lost.has(p) || raws.has(p) ? undefined : winner(es.filter((e) => e.root), p);
    if (v === undefined) continue;
    collections[ROOT] ||= { base: ROOT, modes: [ROOT] }; raws.set(p, { col: ROOT, values: { [ROOT]: v } });
  }

  /* A property's value in a mode, through its aliases: { type, value, alias, led }, or { why }. `led`: where the alias leads, as
     the snapshot plugin records it (its `aliasTo`), but for how many modes that collection has: it is written in this file, which says so. */
  const seen = new Map(), idOf = (...at) => `css:${at.join('/')}`; // (its own ids: a sheet has none of Figma's)
  const valueIn = (p, mode, path = []) => {
    if (path.includes(p)) return { why: `a cycle: ${[...path.slice(path.indexOf(p)), p].join(' → ')}`, cycle: true };
    const key = `${p}\0${mode}`, r = raws.get(p), raw = r.values[mode], ref = reference(raw), syntax = (registered.get(p) || {}).syntax;
    if (seen.has(key)) return seen.get(key);
    let got;
    if (ref && !raws.has(ref.to)) got = { why: `names ${ref.to}, which ${lost.has(ref.to) ? 'is itself not written' : 'no root or mode rule here sets'}` };
    else if (ref) {
      // (a target of another collection is read in its default mode, as Figma resolves one)
      const to = raws.get(ref.to), its = to.col === r.col ? mode : collections[to.col].base, v = valueIn(ref.to, its, [...path, p]);
      const further = v.led ? [...(collections[v.led.collection].modes.length > 1 ? [v.led.collection] : []), ...v.led.further] : [];
      got = v.cycle ? v : v.why ? { why: `names ${ref.to}, itself not written (${v.why})` } : { ...v, alias: ref.to, led: { id: ref.to, collection: to.col, collectionId: idOf(to.col), modeId: idOf(to.col, its), further } };
      if (!v.why && ref.fallback) gap(p, 'fallback', `${raw}: its fallback has no place in an alias`);
    } else got = literal(raw, rootPx);
    if (!got.why && syntax && syntax !== '*' && !got.kind.includes(syntax)) got = { why: `${raw}: its type registered as ${syntax}, which this does not read it as` };
    if (!got.why && !got.alias && /^(?:color|oklab|oklch)\(/i.test(raw) && parseColour(raw).slice(0, 3).some((x) => x === 0 || x === 255)) gap(p, 'colour', `${raw}: a channel at its end in sRGB, where a colour past sRGB is cut to it`);
    // (a cycle met part way round is said from where it was asked, so it is not kept for another)
    if (!got.cycle) seen.set(key, got);
    return got;
  };
  const out = {};
  for (const name of [ROOT, ...axes.keys()].filter((n) => collections[n])) {
    const c = collections[name], each = () => Object.fromEntries(c.modes.map((m) => [m, {}])), o = { id: idOf(name), modes: c.modes, modeIds: Object.fromEntries(c.modes.map((m) => [m, idOf(name, m)])), defaultMode: c.base, values: each(), alias: each(), aliasTo: each(), types: {}, codeSyntax: {} };
    for (const [p, r] of raws) {
      if (r.col !== name) continue;
      const got = c.modes.map((m) => [m, valueIn(p, m)]), bad = got.filter(([, v]) => v.why), n = p.slice(2);
      for (const [m, v] of bad) gap(p, 'value', `${m === ROOT ? '' : `in ${m}, `}${v.why}: not written`);
      if (bad.length) continue;
      if (new Set(got.map(([, v]) => v.type)).size > 1) { gap(p, 'type', `its modes are of different types (${got.map(([m, v]) => `${m} ${v.type}`).join(', ')}): not written`); continue; }
      for (const [m, v] of got) { o.values[m][n] = v.value; if (v.alias) { o.alias[m][n] = v.alias.slice(2); o.aliasTo[m][n] = v.led; } }
      o.types[n] = got[0][1].type; o.codeSyntax[n] = { WEB: `var(${p})` };
      if (got.some(([m, v]) => !v.alias && v.type === 'FLOAT' && v.value !== 0 && PLAIN.test(r.values[m]))) gap(p, 'number', 'a number with no unit, which the file has no word for: the token build writes it as a length unless its name says otherwise');
      if (cssName('', n) !== p) gap(p, 'name', `the token build would write it ${cssName('', n)}`);
    }
    o.types = sortMap(o.types); o.codeSyntax = sortMap(o.codeSyntax);
    if (Object.keys(o.types).length) out[name] = o;
  }
  // (a target left out for another of its modes is in no collection: said, never another's of its name)
  for (const c of Object.values(out)) for (const m of c.modes) for (const [n, led] of Object.entries(c.aliasTo[m])) {
    if (Object.hasOwn((out[led.collection] || { types: {} }).types, led.id.slice(2))) continue;
    delete c.aliasTo[m][n]; gap(`--${n}`, 'alias', `names ${led.id}, itself not written: ${m === ROOT ? '' : `in ${m}, `}no collection is recorded for it`);
  }
  const { collections: cols, ...styles } = canonical({ collections: out });
  return { tokens: { _meta: { from: 'css', file: null, fileKey: null, fileId: null, collections: Object.keys(cols), sheets: sheets.map((s) => s.name), unstated: { gaps, assisted: {} } }, collections: cols, ...styles }, gaps };
}

if (process.argv[1] && (() => { try { return realpathSync(process.argv[1]); } catch { return null; } })() === fileURLToPath(import.meta.url)) {
  const [out, ...files] = process.argv.slice(2), stop = (line, code = 1) => { console.error(line); process.exit(code); };
  if (!out || !files.length) stop('usage: from-css.mjs <tokens.json> <sheet.css>...   (the sheets in the order the page loads them)');
  const read = (f) => { try { return readFileSync(f, 'utf8'); } catch (e) { return stop(`${f}: ${e.code === 'ENOENT' ? 'no such file' : e.message}`); } };
  const at = resolve(out), other = files.find((f) => extname(f) !== '.css');
  if (other) stop(`${other}: not a .css file; name the CSS its build writes`);
  // a project's own tokens are refused from a toolkit branch (shared/trial.cjs)
  require('../shared/trial.cjs').refuseProjectWrite(dirname(at));
  let held = null, from = null;
  try { held = readFileSync(at, 'utf8'); } catch (e) { if (e.code !== 'ENOENT') stop(`${out}: ${e.message}: not written`); }
  if (held !== null) try { from = JSON.parse(held)._meta.from; } catch { /* not this writer's */ }
  if (held !== null && from !== 'css') stop(`${out}: holds tokens this did not write (a Figma snapshot's, or another's): not written`, 4);
  const { tokens, gaps } = fromCss(files.map((f) => ({ name: basename(f), text: read(f) }))), text = `${JSON.stringify(tokens, null, 2)}\n`;
  if (text !== held) writeFileSync(at, text);
  console.log(`${Object.values(tokens.collections).reduce((a, c) => a + Object.keys(c.types).length, 0)} token(s) in ${Object.keys(tokens.collections).length} collection(s) → ${out}${text === held ? ' (identical: nothing written)' : ''}`);
  for (const g of gaps) console.log(`  ${g.at}: ${g.why}`);
}
