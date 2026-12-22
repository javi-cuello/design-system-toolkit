/* The conditions generated markup draws a part, or picks a value, under: data, simplified against what is already known
   where each stands, and only then written as code. Reached through to-markup.mjs only.

   A condition is TRUE, FALSE, a prop at a value (`is`), a test of the code's own that no prop's values say (`raw`: a
   slot given), or `not`, `all` and `any` of those. What is known at a place is the prop values that reach it: a list of
   boxes, no two overlapping, each the values left to every prop it narrows. So a test that could only answer one way
   there is never written: TypeScript refuses it, and a reader takes it for a case. */
export const TRUE = { op: 'true' }, FALSE = { op: 'false' };
export const EVERYWHERE = [new Map()];

/* A prop `x` (propsOf's) at `v`. A choice with no default stated can be left out too, so its values are never all; a
   prop with no list of values is a test of its own at each. One at a value the prop does not offer never holds. */
const NONE = Symbol('not given');
export const is = (x, v, lang) => {
  const values = x.type === 'boolean' ? [true, false] : x.type === 'enum' ? [...x.values, ...(x.default === undefined ? [NONE] : [])] : null, ref = lang.ref(x.name);
  if (values && !values.includes(v)) return FALSE;
  const code = typeof v === 'boolean' ? (v ? ref : `!${ref}`) : `${ref} === ${lang.str(v)}`;
  return values ? { op: 'is', key: x.key, v, values, code } : { op: 'is', key: `${x.key}\0${v}`, v: true, values: [true, false], code };
};
export const raw = (code) => ({ op: 'is', key: `\0${code}`, v: true, values: [true, false], code });
export const not = (t) => (t === TRUE ? FALSE : t === FALSE ? TRUE : t.op === 'not' ? t.of : { op: 'not', of: t });
const join = (op, ts, none, ends) => {
  const of = ts.flatMap((t) => (t.op === op ? t.of : [t])).filter((t) => t !== none);
  return of.includes(ends) ? ends : !of.length ? none : of.length === 1 ? of[0] : { op, of };
};
export const all = (...ts) => join('all', ts, TRUE, FALSE);
export const any = (...ts) => join('any', ts, FALSE, TRUE);

/* Boxes multiply with every `any` crossed, so each question asked here is held to a count of boxes read, never to a time:
   the same condition gives the same code on any machine. Past it, what is known stays as it was (true still, and less) and
   a condition is written as it came. Tested by test-to-markup.mjs. */
export const BOXES = 20000;
const OVER = Symbol('past BOXES');
let left = null;
const counted = (work, otherwise) => {
  if (left !== null) return work();
  left = BOXES;
  try { return work(); } catch (e) { if (e !== OVER) throw e; return otherwise; } finally { left = null; }
};

/* What is known where `t` is also known to hold (or not to, `holds` false): an empty list is a place never reached. */
export const knowing = (known, t, holds = true) => counted(() => narrowed(known, t, holds), known);
function narrowed(known, t, holds) {
  if (!known.length) return known;
  if (t === TRUE || t === FALSE) return (t === TRUE) === holds ? known : [];
  if (t.op === 'not') return narrowed(known, t.of, !holds);
  if (t.op === 'is') {
    if ((left -= known.length) < 0) throw OVER;
    return known.flatMap((box) => { const kept = (box.get(t.key) || t.values).filter((v) => (v === t.v) === holds); return kept.length ? [new Map(box).set(t.key, kept)] : []; });
  }
  if ((t.op === 'all') === holds) return t.of.reduce((k, x) => narrowed(k, x, holds), known);
  // (one of several: where the first decides it, then the next where that one does not, so no two boxes overlap)
  const out = [];
  for (const x of t.of) { out.push(...narrowed(known, x, holds)); known = narrowed(known, x, !holds); }
  return out;
}

/* `t` with every test settled where it stands taken out: by what is known, and by the tests beside it (each read where
   all the others of an `all` hold, or none of an `any`). The same answer at every value `known` leaves; past BOXES, `t`. */
export const simplified = (t, known = EVERYWHERE) => counted(() => simpler(t, known), t);
function simpler(t, known) {
  if (t === TRUE || t === FALSE) return t;
  if (t.op === 'not') { const x = simpler(t.of, known); return x === t.of ? t : not(x); }
  if (t.op === 'is') return !narrowed(known, t, true).length ? FALSE : !narrowed(known, t, false).length ? TRUE : t;
  const of = [...t.of];
  // (the last first, so of two that say the same the one said first stays)
  for (let i = of.length - 1; i >= 0; i--) of[i] = simpler(of[i], of.reduce((k, x, j) => (j === i ? k : narrowed(k, x, t.op === 'all')), known));
  // (one taken out can settle what another was kept for)
  return of.every((x, i) => x === t.of[i]) ? t : simpler((t.op === 'all' ? all : any)(...of), known);
}

/* A condition as code, PHP and JavaScript alike: one of several inside another bracketed. */
export function whenCode(t) {
  if (t === TRUE || t === FALSE) return t.op;
  if (t.op === 'is') return t.code;
  if (t.op === 'not') { const x = whenCode(t.of); return /^[\w$]+$/.test(x) ? `!${x}` : /^![\w$]+$/.test(x) ? x.slice(1) : `!(${x})`; }
  return t.of.map((x) => { const code = whenCode(x); return /&&|\|\|/.test(code) && x.op !== 'not' ? `(${code})` : code; }).join(t.op === 'all' ? ' && ' : ' || ');
}

/* A value picked: `alts` ([condition, code]) in turn, the first that holds, else `other`, each asked only where none
   before it held; a code may be a choice itself, given as what draws it from what is known there. `says`: every code it
   can give; `picked` false where one stands everywhere `known` reaches. A nested choice is bracketed, as PHP 8 requires. */
export function choice(alts, other, known = EVERYWHERE) {
  const kept = [], at = (code, k) => (typeof code === 'function' ? code(k) : { code, picked: false, says: [code] });
  for (const [t, code] of alts) {
    const here = simplified(t, known);
    if (here === FALSE) continue;
    if (here === TRUE) { other = code; break; }
    kept.push([here, at(code, knowing(known, here))]);
    known = knowing(known, here, false);
  }
  const last = at(other, known), bracketed = (x) => (x.picked ? `(${x.code})` : x.code);
  // (one that gives what stands there without it picks nothing)
  while (kept.length && kept[kept.length - 1][1].code === last.code) kept.pop();
  if (!kept.length) return last;
  const test = (t) => { const x = whenCode(t); return /^!?[\w$]+$/.test(x) ? x : `(${x})`; };
  return { code: kept.reduceRight((acc, [t, x], i) => `${test(t)} ? ${bracketed(x)} : ${i === kept.length - 1 ? acc : `(${acc})`}`, bracketed(last)), picked: true, says: [...new Set([...kept.flatMap(([, x]) => x.says), ...last.says])] };
}
