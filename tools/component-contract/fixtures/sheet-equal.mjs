/*
 * Whether two sheets of one component draw the same: a test helper, read from the sheets' own text, so it judges any two
 * whatever made them (report e4e47068: a generator that says a look once must change no look). `sheetsDiffer(contract,
 * before, after)` gives each place they differ as a line, none where they draw alike, and `excused`, those where the
 * contract promises nothing: at a combination it does not draw, and on a part it does not draw there, where no element is.
 * What a world is a combination of is asked of the sheet's own conditions (to-code condition): two pointer states held at
 * once are drawn where each is. Tested and asked by
 * test-to-code-looks.mjs.
 *
 * Every world is walked, none sampled: each attribute a condition names at each value its prop has and at none, and each
 * other thing it asks (hovered, pressed, focused, checked, disabled, inside a link) held or not, freely, so any states
 * that can hold at once do, and more; with forced colours on and off, on a device that hovers and one that does not, and
 * each @supports true and false. At each world a rule's conditions (its :where parts, which weigh nothing) hold or not,
 * and of the rules at one selector that hold the last says each property. Two sheets draw alike where, at every world, each
 * selector's every property is last said with one value, and any two that could set part of one thing on one element
 * (`propsMeet`, their last box naming one part, or one naming none beside a part of the same box: `slot > *`) are said
 * last in the same order; and the sheets' layers stand in one order. A value marked `!important` turns layers and order
 * about, which is not worked out: a sheet with one is told so, never called alike.
 *
 * Taken as given: a value no contract lists is never written on an attribute; what a `:has()` asks is held where the
 * pseudo-class it names is; and what a sheet leaves to another layer is the same for both.
 */
import { expand, openForeign, variantDefaults, drawnGrid } from '../layers.mjs';
import { chosenBy, namer, HOUSE } from '../component-facts.mjs';
import { condition, selectorOf, heldOf } from '../to-code.mjs';

/* Whether two properties can set one longhand between them, so that which is said last matters: the same one, or two of a
   family, less the pairs that never do. Read wide: a pair it does not know meets. */
const SIZED = /^(min-|max-)?(width|height|inline-size|block-size)$/;
const familyOf = (p) => (SIZED.test(p) ? `${p.match(SIZED)[1] || ''}size` : /^white-space/.test(p) ? 'text' : /^column(s$|-(width|count)$)/.test(p) ? 'columns' : /^(inset|left|right|top|bottom)/.test(p) ? 'inset' : /gap$/.test(p) ? 'gap' : p.split('-')[0]);
// (the names CSS keeps for a property under another: word-wrap, css-text-3; page-break-*, css-break-4 3.4; glyph-orientation-vertical, css-writing-modes-4)
const named = (p) => (p === 'word-wrap' ? 'overflow-wrap' : p === 'glyph-orientation-vertical' ? 'text-orientation' : p.replace(/^page-(?=break-)/, ''));
function propsMeet(a, b) {
  const [p, q] = [a, b].map((x) => named(x.replace(/^-webkit-/, ''))), f = familyOf(p), g = familyOf(q), has = (x, y) => (p.includes(x) && q.includes(y)) || (p.includes(y) && q.includes(x));
  if (p === q || p === 'all' || q === 'all') return true;
  if (p.startsWith('--') || q.startsWith('--')) return false;
  if ((p === 'font' && g === 'line') || (q === 'font' && f === 'line')) return true;
  if ((f === 'place') !== (g === 'place') && [f, g].every((x) => ['place', 'align', 'justify'].includes(x))) return true;
  if (f !== g || f === 'align' || f === 'justify') return false;
  // (a side named by the page and one named by the text can be one, whichever way the text runs)
  if (SIZED.test(p)) return p.endsWith('-size') !== q.endsWith('-size');
  return !(['margin', 'padding', 'inset'].includes(f) && (has('-inline', '-block') || has('-inline-start', '-inline-end') || has('-block-start', '-block-end')));
}

// where the bracket opened at `i` closes; quotes are skipped
const closing = (s, i) => { let d = 0, q = null; for (let j = i; j < s.length; j++) { const ch = s[j]; if (q) { if (ch === '\\') j++; else if (ch === q) q = null; continue; } if (ch === '"' || ch === "'") q = ch; else if ('([{'.includes(ch)) d++; else if (')]}'.includes(ch) && --d === 0) return j; } throw new Error(`sheet-equal: a bracket never closes in ${s.slice(i, i + 80)}`); };
/* A text cut at `at` (a test of one character) outside brackets and quotes. */
const cut = (s, at) => { const out = []; let from = 0; for (let i = 0; i < s.length; i++) { if ('([{'.includes(s[i])) { i = closing(s, i); continue; } if (s[i] === '"' || s[i] === "'") { const q = s[i]; for (i++; i < s.length && s[i] !== q; i++) if (s[i] === '\\') i++; continue; } if (at(s[i])) { out.push(s.slice(from, i)); from = i + 1; } } return [...out, s.slice(from)].map((x) => x.trim()).filter(Boolean); };

/* A sheet's declarations in order: { path, conds, prop, value, media, layer, at }. `path`, the selector less its conditions;
   `layers` on the list, each cascade layer in the order the sheet first names it. */
function declarationsOf(css) {
  const text = css.replace(/("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|url\([^)]*\))|\/\*[\s\S]*?\*\//g, (_, kept) => kept || ' '), out = Object.assign([], { layers: [] });
  const named = (name, within) => { const at = `${within}/${name.trim().replaceAll('.', '/')}`; if (!name.trim()) throw new Error('sheet-equal: a layer with no name is not read'); if (!out.layers.includes(at)) out.layers.push(at); return at; };
  const visit = (body, media, layer) => {
    for (let i = 0; i < body.length;) {
      const rest = /^[\s;]*/.exec(body.slice(i, i + 400))[0].length; if (rest) { i += rest; continue; }
      let j = i; for (; j < body.length && body[j] !== '{' && body[j] !== ';'; j++) { if ('(['.includes(body[j])) j = closing(body, j); else if (body[j] === '"' || body[j] === "'") { const q = body[j]; for (j++; body[j] !== q; j++) if (body[j] === '\\') j++; } }
      const head = body.slice(i, j).trim();
      // (a statement: the layers in their order, or another at-rule's, kept whole)
      if (body[j] !== '{') { i = j + 1; if (/^@layer\b/.test(head)) for (const x of head.slice(6).split(',')) named(x, layer); else if (head) out.push({ path: head, conds: [], prop: '', value: '', media, layer, at: out.length }); continue; }
      const end = closing(body, j), inner = body.slice(j + 1, end); i = end + 1;
      if (head.startsWith('@layer')) visit(inner, media, named(head.slice(6), layer));
      else if (/^@(media|supports)/.test(head)) visit(inner, [...media, head.replace(/\s+/g, ' ')], layer);
      else if (head.startsWith('@')) out.push({ path: head, conds: [], prop: '', value: inner.replace(/\s+/g, ' ').trim(), media, layer, at: out.length });
      else {
        const said = cut(inner, (ch) => ch === ';').map((d) => { const k = d.indexOf(':'); return [d.slice(0, k).trim(), d.slice(k + 1).replace(/\s+/g, ' ').trim()]; });
        for (const one of cut(head, (ch) => ch === ',').flatMap(spread)) for (const [prop, value] of said) out.push({ ...pathOf(one), prop, value, media, layer, at: out.length });
      }
    }
  };
  visit(text, [], '');
  return out;
}
// (`:is(a, b)rest`, a list written before what follows it: each on its own)
const spread = (s) => { if (!s.startsWith(':is(')) return [s]; const e = closing(s, 3); return cut(s.slice(4, e), (ch) => ch === ',').map((x) => x + s.slice(e + 1)); };
function pathOf(selector) {
  // (a selector that weighs nothing whole: its own path, its conditions inside)
  if (selector.startsWith(':where(') && closing(selector, 6) === selector.length - 1 && !/^:where\(\s*[[:]/.test(selector)) { const x = pathOf(selector.slice(7, -1)); return { path: `:where(${x.path})`, conds: x.conds }; }
  let path = '', conds = [], step = 0;
  for (let i = 0; i < selector.length; i++) {
    if (selector.startsWith(':where(', i)) { const e = closing(selector, i + 6), text = selector.slice(i + 7, e); conds.push({ text, on: step }); i = e; continue; }
    if ('(['.includes(selector[i])) { const e = closing(selector, i); path += selector.slice(i, e + 1); i = e; continue; }
    if (selector[i] === '>') step++;
    path += selector[i];
  }
  return { path: path.replace(/\s+/g, ' ').trim(), conds };
}

/* A condition as a question of its leaves: `[attr="v"]`, or what else it asks of the box, by the pseudo-class it names. */
function asks(text, on) {
  const any = (s) => { const xs = cut(s, (ch) => ch === ',').map(all); return (w) => xs.some((f) => f(w)); }, leaves = [];
  const leaf = (name, value) => { leaves.push([name, value]); return (w) => { const at = w(name); return value === undefined ? at !== null && at !== false : at === value; }; };
  const all = (s) => {
    const fs = [];
    // (a compound that reaches past this box, `a[href] *`: asked whole)
    if (cut(s, (ch) => /[\s>+~]/.test(ch)).length > 1) return leaf(`${on}|${s}`);
    for (let i = 0; i < s.length;) {
      if (s[i] === '[') { const e = closing(s, i), m = /^([\w-]+)\s*(?:=\s*["']?([^"']*)["']?)?$/.exec(s.slice(i + 1, e)); if (!m) throw new Error(`sheet-equal: ${s.slice(i, e + 1)} is not read`); fs.push(leaf(`${on}|[${m[1]}]`, m[2])); i = e + 1; continue; }
      const m = /^(::?[\w-]+|[.#]?[\w-]+|\*)/.exec(s.slice(i)); if (!m) throw new Error(`sheet-equal: ${s} is not read at ${s.slice(i, i + 40)}`);
      const word = m[1]; i += word.length;
      if (s[i] !== '(') { fs.push(word === '*' ? () => true : leaf(`${on}|${word}`)); continue; }
      const e = closing(s, i), inner = s.slice(i + 1, e); i = e + 1;
      if (word === ':not') { const f = any(inner); fs.push((w) => !f(w)); } else if (word === ':is' || word === ':where') fs.push(any(inner));
      else { const named = word === ':has' && !/:not\(|\[/.test(inner) && (inner.match(/:[\w-]+/g) || []); fs.push(leaf(`${on}|${named && named.length === 1 ? named[0] : `${word}(${inner})`}`)); }
    }
    return (w) => fs.every((f) => f(w));
  };
  return { holds: any(text), leaves };
}

const LIMIT = 1 << 24;
export function sheetsDiffer(contract, before, after, { naming = { kind: 'element', prefix: 'ds-' }, folder = contract.folder, library = {}, settingsOf = null, most = 20 } = {}) {
  const c = Object.keys(library).length ? openForeign(contract, library) : contract, n = namer(folder, naming), out = [], excused = new Map(), questions = new Map();
  const ask = (x) => { const k = `${x.on}|${x.text}`; if (!questions.has(k)) questions.set(k, { k, ...asks(x.text, x.on) }); return questions.get(k); };
  // (each attribute's values: its prop's, and none; one no prop is, those the conditions name)
  const propOf = new Map(Object.keys(c.props || {}).map((k) => [n.attr(k), k]));
  const statesOf = (name, qs) => { const m = /^(\d+)\|\[([\w-]+)\]$/.exec(name); if (!m) return [false, true]; const p = m[1] === '0' && c.props[propOf.get(m[2])], named = qs.flatMap((q) => q.leaves).filter(([x, v]) => x === name && v !== undefined).map(([, v]) => v); return [null, ...new Set([...(p && p.type !== 'boolean' ? (p.values || []).map(String) : ['', ...named])])]; };
  const read = [before, after].map(declarationsOf), sheets = read.map((ds) => ds.map((d) => ({ ...d, asks: d.conds.map(ask) })));
  { const [a, b] = read.map((ds, i) => ds.layers.filter((x) => read[1 - i].layers.includes(x))), i = a.findIndex((x, j) => x !== b[j]); if (i >= 0) out.push(`@layer ${a[i].slice(1)} and ${b[i].slice(1)}: in the other order`); }
  for (const at of new Set(read.flat().filter((d) => /!\s*important/i.test(d.value)).map((d) => `${d.path} { ${d.prop} }`))) out.push(`${at}: !important, not judged`);
  // the declarations that could meet on one element: those whose last box names one part, or names none
  const lastOf = (path) => { const box = cut(path.replace(/^:where\((.*)\)$/, '$1'), (ch) => /[\s>+~]/.test(ch)).pop() || ''; return (/\[data-part="[^"]*"\]/.exec(box) || [/^\.[\w-]+/.exec(box)?.[0] || '*'])[0]; };
  // (the box before the last, by the part it names, else its own words; null where any box above will do)
  const boxOf = (path) => { const bare = path.replace(/^:where\((.*)\)$/, '$1'), boxes = cut(bare, (ch) => /[\s>+~]/.test(ch)); if (boxes.length < 2) return undefined; const up = boxes.at(-2); return bare.slice(0, bare.lastIndexOf(boxes.at(-1))).trim().endsWith('>') ? (/\[data-part="[^"]*"\]/.exec(up) || [up])[0] : null; };
  const oneBox = (a, b) => { const [x, y] = [boxOf(a), boxOf(b)]; return x !== undefined && (x === null || y === null || x === y); };
  const groups = new Map();
  sheets.forEach((ds, s) => { for (const d of ds) { const g = `${d.layer} ${lastOf(d.path)}`; if (!groups.has(g)) groups.set(g, [[], []]); groups.get(g)[s].push(d); } });
  // (a rule whose last box names no part draws on a part of the same box too, `slot > *`: a guest of that part's group, for
  // the order the two stand in alone, its own values being judged in its own)
  for (const [g, pair] of groups) {
    if (g.endsWith(' *')) continue;
    const all = groups.get(`${g.slice(0, g.indexOf(' '))} *`), own = [...new Map(pair.flat().map((d) => [`${d.path}\0${d.prop}`, d])).values()];
    if (all) groups.set(g, pair.map((ds, s) => [...ds, ...all[s].filter((d) => own.some((o) => propsMeet(d.prop, o.prop) && oneBox(d.path, o.path))).map((d) => ({ ...d, guest: true }))].sort((a, b) => a.at - b.at)));
  }
  // where the contract draws a part at some state of what no attribute says (its pointer's, its own control's)
  const mains = heldOf(library, settingsOf), partAt = new Map(), dflt = variantDefaults(c), anatomies = new Map();
  for (const id of new Set([...Object.keys(c.anatomy || {}), ...(c.variants || []).flatMap((v) => Object.keys(v.add || {}))])) partAt.set(pathOf(selectorOf(c, n, id, mains, library)).path, id);
  // the values a prop has at a world, by the condition the sheet chooses each by: `sure`, whatever the things this world does
  // not say are, and `may`, for some of them
  const t = settingsOf ? settingsOf(folder) : HOUSE, chosen = chosenBy(c), when = new Map(), stands = new Map(), some = new Map();
  for (const [k, vs] of chosen) for (const v of vs) { const text = condition(c, n, k, v, t, mains, library); when.set(`${k}=${v}`, text ? asks(text.replace(/^:where\((.*)\)$/s, '$1'), 0) : null); }
  const valueAt = (k, v, w) => {
    const q = when.get(`${k}=${v}`); if (!q) return null;
    const names = [...new Set(q.leaves.map(([x]) => x))], known = names.map((x) => w(x)), key = JSON.stringify([k, v, known]);
    if (!stands.has(key)) {
      let worlds = [new Map(names.map((x, i) => [x, known[i]]))];
      for (const [i, x] of names.entries()) { const at = known[i] || statesOf(x, [q]); worlds = worlds.flatMap((m) => at.map((y) => new Map(m).set(x, y))); }
      const held = worlds.map((m) => q.holds((x) => m.get(x))); stands.set(key, { sure: held.every(Boolean), may: held.some(Boolean) });
    }
    return stands.get(key);
  };
  const drawnAt = (path, w) => {
    const id = partAt.get(path), axes = [], states = [];
    for (const [k, vs] of chosen) {
      const at = vs.map((v) => [v, valueAt(k, v, w)]), sure = at.filter(([, x]) => x && x.sure).map(([v]) => v), may = at.filter(([, x]) => x && x.may).map(([v]) => v);
      if (c.props[k].role !== 'interaction') axes.push([k, may.length ? may : [dflt[k]]]);
      else { const held = sure.filter((v) => v !== dflt[k]); states.push([k, held.length ? held.map((v) => [v]) : [[...new Set([dflt[k], ...may])]]]); }
    }
    const drawn = (list) => { const key = JSON.stringify([id, list]); if (!some.has(key)) some.set(key, drawnGrid(c, list).some((m) => { if (!id) return true; const full = { ...dflt, ...m }, at = JSON.stringify(full); if (!anatomies.has(at)) anatomies.set(at, new Set(Object.keys(expand(c, full)))); return anatomies.get(at).has(id); })); return some.get(key); };
    // (each state surely held is asked, with each of any other prop's)
    return states.reduce((lists, [k, each]) => lists.flatMap((l) => each.map((vs) => [...l, [k, vs]])), [axes]).every(drawn);
  };
  for (const [name, pair] of groups) {
    const medias = [...new Set(pair.flat().flatMap((d) => d.media))], qs = [...new Set(pair.flat().flatMap((d) => d.asks))];
    const names = [...new Set(qs.flatMap((q) => q.leaves.map(([x]) => x)))].sort();
    // (two values every question answers alike are one)
    const vars = names.map((x) => { const mine = qs.filter((q) => q.leaves.some(([y]) => y === x)), alone = mine.every((q) => q.leaves.every(([y]) => y === x)), by = new Map(); for (const v of statesOf(x, qs)) { const sig = JSON.stringify(alone ? mine.map((q) => q.holds(() => v)) : v); by.set(sig, [...(by.get(sig) || []), v]); } return { name: x, alike: [...by.values()], states: [...by.values()].map(([v]) => v) }; });
    let N = 1; for (const v of vars) { v.stride = N; N *= v.states.length; }
    if (N > LIMIT) { out.push(`${name}: ${N} worlds, too many to walk: not judged`); continue; }
    const at = (w) => { const m = new Map(vars.map((v) => [v.name, v.states[Math.floor(w / v.stride) % v.states.length]])); return (x) => m.get(x); };
    const stood = (w) => (x) => { const v = vars.find((y) => y.name === x); return v && v.alike[Math.floor(w / v.stride) % v.states.length]; };
    // where each question holds, a bit a world
    const words = Math.ceil(N / 32), bits = new Map(qs.map((q) => {
      const mine = vars.filter((v) => q.leaves.some(([y]) => y === v.name)), b = new Uint32Array(words), memo = new Map();
      for (let w = 0; w < N; w++) { let k = 0; for (const v of mine) k = k * v.states.length + (Math.floor(w / v.stride) % v.states.length); if (!memo.has(k)) memo.set(k, q.holds(at(w))); if (memo.get(k)) b[w >> 5] |= 1 << (w & 31); }
      return [q, b];
    }));
    const holding = new Map(), where = (d) => { const k = d.asks.map((q) => q.k).join('\0'); if (!holding.has(k)) { const b = new Uint32Array(words).fill(0xffffffff); for (const q of d.asks) { const x = bits.get(q); for (let i = 0; i < words; i++) b[i] &= x[i]; } holding.set(k, b); } return holding.get(k); };
    const keys = [...new Set(pair.flat().map((d) => `${d.path}\0${d.prop}`))], texts = new Map([[undefined, -1]]), text = (v) => { if (!texts.has(v)) texts.set(v, texts.size); return texts.get(v); };
    const guests = new Set(pair.flat().filter((d) => d.guest).map((d) => `${d.path}\0${d.prop}`));
    // (each pair by the part's own path first: whether it is drawn is asked of that)
    const meets = keys.flatMap((a, i) => keys.slice(i + 1).filter((b) => propsMeet(a.split('\0')[1], b.split('\0')[1]) && (guests.has(a) ? !guests.has(b) && oneBox(a.split('\0')[0], b.split('\0')[0]) : !guests.has(b) || oneBox(b.split('\0')[0], a.split('\0')[0]))).map((b) => (guests.has(a) ? [b, a] : [a, b])));
    const seen = new Set();
    for (let m = 0; m < 2 ** medias.length; m++) {
      const on = new Set(medias.filter((_, i) => m & (1 << i)));
      // (a device hovers or it does not)
      if (on.has('@media (hover: hover)') && on.has('@media not (hover: hover)')) continue;
      if (medias.includes('@media (hover: hover)') && medias.includes('@media not (hover: hover)') && !on.has('@media (hover: hover)') && !on.has('@media not (hover: hover)')) continue;
      const [A, B] = pair.map((ds) => {
        const last = new Map(keys.map((k) => [k, new Int32Array(N).fill(-1)]));
        ds.forEach((d, i) => { if (!d.media.every((x) => on.has(x))) return; const b = where(d), to = last.get(`${d.path}\0${d.prop}`); for (let j = 0; j < words; j++) if (b[j]) for (let w = j * 32; w < Math.min(N, j * 32 + 32); w++) if (b[j] & (1 << (w & 31))) to[w] = i; });
        return { ds, last };
      });
      const tell = (w, path, line) => {
        const world = vars.map((v) => `${v.name.replace(/^0\|/, '')}=${v.states[Math.floor(w / v.stride) % v.states.length]}`).join(' ');
        if (!drawnAt(path, stood(w))) { excused.set(path, (excused.get(path) || 0) + 1); return false; }
        if (!seen.has(line)) { seen.add(line); if (out.length < most) out.push(`${line} at ${world || 'every world'}${on.size ? ` in ${[...on].join(' and ')}` : ''}`); }
        return true;
      };
      const values = [A, B].map(({ ds, last }) => new Map([...last].map(([k, xs]) => { const v = ds.map((d) => text(d.value)); return [k, Int32Array.from(xs, (i) => (i < 0 ? -1 : v[i]))]; })));
      const said = [...texts.keys()];
      for (const k of keys) { if (guests.has(k)) continue; const a = values[0].get(k), b = values[1].get(k), [path, prop] = k.split('\0'); let told = 0; for (let w = 0; w < N && told < 2; w++) if (a[w] !== b[w] && tell(w, path, `${path} { ${prop} }: ${said[a[w]] ?? (a[w] < 0 ? 'nothing' : said[a[w]])} before, ${b[w] < 0 ? 'nothing' : said[b[w]]} after`)) told++; }
      for (const [x, y] of meets) { const [a, b, p, q] = [A.last.get(x), A.last.get(y), B.last.get(x), B.last.get(y)]; for (let w = 0; w < N; w++) if (a[w] >= 0 && b[w] >= 0 && p[w] >= 0 && q[w] >= 0 && (a[w] < b[w]) !== (p[w] < q[w]) && tell(w, x.split('\0')[0], `${x.replace('\0', ' { ')} } and ${y.replace('\0', ' { ')} }: said last in the other order`)) break; }
    }
  }
  return { lines: out, excused: [...excused].map(([path, worlds]) => ({ path, worlds })), groups: groups.size };
}
