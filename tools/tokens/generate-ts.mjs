#!/usr/bin/env node
/* Generates TypeScript modules from a folder of DTCG token files.
 *
 *   node generate-ts.mjs <tokens-dir> [out-dir]     (default out: <tokens-dir>/dist/ts)
 *
 * Input layout is one folder per collection, one file per mode — see discover.mjs.
 *
 * One module per collection, mirroring the export and nothing else. Every name,
 * mode and group is discovered from the files present — this script knows no
 * collection names, no mode names and no brands.
 *
 * Modes live INSIDE a module (`{ light, dark }`), which is the opposite of the
 * JSON layer where the mode is the file name. Both are right for the same
 * reason: JSON has no way to express a mode and TypeScript does.
 *
 * Aliases are emitted as expressions into the module that owns the target, not
 * as resolved values. That is what keeps the tier alive in TypeScript: change a
 * primitive and everything under it changes, exactly as `outputReferences` does
 * for CSS. It is also why a wrong path shows up as `undefined` at import time
 * rather than as a plausible wrong colour — see verify-ts.mjs.
 *
 * Node's standard library only; no install step.
 */
import fs from 'fs';
import path from 'path';
import { createRequire } from 'module';
import { discover, camel, keyIn, moduleName } from './discover.mjs';

const [, , TOKENS_DIR, OUT_ARG] = process.argv;
if (!TOKENS_DIR) {
  console.error('usage: generate-ts.mjs <tokens-dir> [out-dir]');
  process.exit(2);
}
const DIR = path.resolve(TOKENS_DIR);
// Generated output lives under dist/ beside every other generated artefact:
// TypeScript is a build product exactly as CSS is, and the convention that has
// settled in shipping token repos is source at the root, everything generated in
// dist/ (gitignored, published). Style Dictionary prescribes nothing here and
// DTCG says nothing about directories at all — this is convention, not a rule.
const OUT = path.resolve(OUT_ARG ?? path.join(DIR, 'dist', 'ts'));
// into a project's tree only from a toolkit checkout on its upstream (shared/trial.cjs)
createRequire(import.meta.url)('../shared/trial.cjs').refuseProjectWrite(OUT);
const load = f => JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8'));

/* ---- discovery ---- */
const collections = discover(DIR);
if (!collections.size) { console.error(`no collection folders in ${DIR}`); process.exit(1); }

/* ---- naming ---- */
const key = k => (/^[A-Za-z_$][\w$]*$/.test(k) ? k : `'${k}'`);
const access = k => (/^[A-Za-z_$][\w$]*$/.test(k) ? `.${k}` : `['${k}']`);
const raw = expr => ({ __raw: expr });

/* ---- values ---- */
const hex2 = n => Math.round(Math.max(0, Math.min(1, n)) * 255).toString(16).padStart(2, '0');
function colorLiteral(v) {
  if (typeof v === 'string') return v;                 // legacy hex-string exports
  // no alpha is a stated fact, opaque: the DTCG Color Module (2025.10) makes `alpha` optional and 1 where it is left out
  const a = v.alpha === undefined ? 1 : v.alpha;
  if (a >= 1) return v.hex ?? `#${v.components.map(hex2).join('')}`;
  const [r, g, b] = v.components.map(c => Math.round(c * 255));
  return `rgba(${r}, ${g}, ${b}, ${+a.toFixed(4)})`;
}

/* ---- serialisation ---- */
function serialise(node, indent = 2) {
  const pad = ' '.repeat(indent);
  if (node && node.__raw) return node.__raw;
  if (Array.isArray(node)) return `[${node.map(n => serialise(n, indent)).join(', ')}]`;
  if (node !== null && typeof node === 'object') {
    const body = Object.entries(node)
      .map(([k, v]) => `${pad}${key(k)}: ${serialise(v, indent + 2)},`)
      .join('\n');
    return `{\n${body}\n${' '.repeat(indent - 2)}}`;
  }
  return typeof node === 'string' ? `'${node.replace(/'/g, "\\'")}'` : String(node);
}

const MINE = '* GENERATED from the DTCG token files.'; // what a file it wrote is known by
const header = name => `/**
 * ${name}
 *
 ${MINE} Do not edit — change the variable in the
 * design tool, re-export, and regenerate, or the next run reverts you.
 */
`;

/* ---- a reference becomes an expression into whichever module owns it ---- */
// Three cases, and the third is the one that only appears once this is general.
// A file's own mode indexes the target only when the target HAS that mode. A
// collection whose modes are brands referencing a collection whose modes are
// themes shares no mode name at all, so the reference expands over the target's
// modes instead — the brand token becomes { light, dark } rather than pointing
// at a mode that does not exist. Indexing blindly by the current mode compiles
// and throws at import time, which is how this was found.
function refExpr(target, mode) {
  const [slug, ...rest] = target.split('.');
  const collection = collections.get(slug);
  if (!collection) throw new Error(`reference into an unknown collection: ${target}`);
  // (each segment named as the target's own module names it among its siblings: keyIn)
  let node = rootOf(docOf(slug, collection.modes.has(mode) ? mode : [...collection.modes.keys()][0]), slug);
  const tail = rest.map(seg => { const k = node && typeof node === 'object' ? keyIn(Object.keys(node), seg) : camel(seg); node = node && node[seg]; return access(k); }).join('');
  const name = moduleName(slug);
  if (collection.single) return raw(`${name}${tail}`);
  if (collection.modes.has(mode)) return raw(`${name}.${camel(mode)}${tail}`);
  const over = {};
  for (const targetMode of collection.modes.keys())
    over[camel(targetMode)] = raw(`${name}.${camel(targetMode)}${tail}`);
  return over;
}

/* ---- references that cannot be expressions ---- */
/* A reference that would close an import cycle takes the value it names instead: into its own collection (the
 * module is the object being initialised, so `export const x = { a: x.b }` throws "Cannot access before
 * initialization"), or into a collection that imports this one back (ES modules in a cycle: one reads the other
 * before it is built). Both met in a stored project's semantic and brand collections (2026-11-22). Any other
 * reference stays an expression into its module. */
const docs = new Map();
const docOf = (slug, mode) => {
  const k = `${slug}\0${mode}`;
  if (!docs.has(k)) docs.set(k, load(collections.get(slug).modes.get(mode)));
  return docs.get(k);
};
const rootOf = (doc, slug) => (doc[slug] === undefined ? doc : doc[slug]);
const refsOf = new Map();
for (const [slug, { modes }] of collections) {
  const to = new Set();
  for (const mode of modes.keys()) for (const m of JSON.stringify(docOf(slug, mode)).matchAll(/"\{([^}]+)\}"/g)) to.add(m[1].split('.')[0]);
  refsOf.set(slug, to);
}
const reaches = (from, to, seen = new Set()) => from === to || (!seen.has(from) && (seen.add(from), [...(refsOf.get(from) || [])].some(n => reaches(n, to, seen))));
const inlined = (from, to) => reaches(to, from);

// the value a reference names, every reference in it followed to its end; a mode the target lacks expands over
// the target's modes, as refExpr does
function literal(target, mode, seen) {
  const key = `${target}@${mode}`;
  if (seen.has(key)) throw new Error(`a reference loop: ${[...seen, key].join(' → ')}`);
  const [slug, ...rest] = target.split('.');
  const collection = collections.get(slug);
  if (!collection) throw new Error(`reference into an unknown collection: ${target}`);
  const pick = collection.single ? [...collection.modes.keys()][0] : collection.modes.has(mode) ? mode : null;
  if (pick === null) {
    const over = {};
    for (const m of collection.modes.keys()) over[camel(m)] = literal(target, m, seen);
    return over;
  }
  let node = rootOf(docOf(slug, pick), slug);
  for (const seg of rest) node = node && node[seg];
  if (node && node.$value === undefined && node.$root) node = node.$root;
  if (!node || node.$value === undefined) throw new Error(`reference to a missing token: ${target}`);
  const next = new Set([...seen, key]);
  return value(node.$value, node.$type, (t) => literal(t, pick, next));
}

/* One recursive value walker, because a composite can be an array. A layered
 * shadow's $value is an array of shadow objects, and the earlier version
 * excluded arrays from the composite branch and fell through to returning the
 * raw value — so every reference inside a multi-layer shadow was emitted as the
 * literal string "{semantic.colour.shadow.medium}". It compiled, it read as a
 * token, and a consumer got brace text where a colour belonged. */
function value(v, type, ref) {
  if (typeof v === 'string' && v.startsWith('{')) return ref(v.slice(1, -1));
  if (Array.isArray(v)) return v.map(item => value(item, type, ref));
  if (v && typeof v === 'object') {
    if (v.unit === 's' || v.unit === 'ms') return `${v.value}${v.unit}`;   // duration: seconds or milliseconds, so said
    if (v.unit !== undefined) return v.value;                    // dimension
    if (type === 'color' || v.colorSpace !== undefined) return colorLiteral(v);
    const composite = {};
    for (const [k, sub] of Object.entries(v)) composite[k] = value(sub, undefined, ref);
    return composite;
  }
  return v;
}

// what the token files do not state (toolkit-standard §D 15): said on the console, never in a module
const gaps = [];
// the members DTCG's typography requires, read from its own schema (Format 2025.10 §9.8, schemas/README.md)
const TYPOGRAPHY = JSON.parse(fs.readFileSync(new URL('./schemas/dtcg-2025.10/format.json', import.meta.url), 'utf8'))
  .definitions['https://www.designtokens.org/schemas/2025.10/format/values/typography.json'].required;

// what a value states and the module cannot carry: a number here is pixels and a colour sRGB (verify-ts.mjs holds both)
const lost = (v, into = []) => {
  if (!v || typeof v !== 'object') return into;
  if (typeof v.value === 'number' && typeof v.unit === 'string') { if (!['px', 's', 'ms'].includes(v.unit)) into.push(['unit', `${v.value}${v.unit} is written as the bare number ${v.value}`]); }
  else if (v.colorSpace !== undefined) { if (v.colorSpace !== 'srgb') into.push(['colour-space', `a ${v.colorSpace} colour is written as the sRGB ${colorLiteral(v)}`]); }
  else for (const sub of Object.values(v)) lost(sub, into);
  return into;
};

/* ---- walk one DTCG document ---- */
function tree(doc, slug, mode) {
  const root = rootOf(doc, slug);
  const ref = (target) => (inlined(slug, target.split('.')[0]) ? literal(target, mode, new Set()) : refExpr(target, mode));
  const leaf = token => value(token.$value, token.$type, ref);
  const walk = (node, at) => {
    const out = {};
    for (const [k, v] of Object.entries(node)) {
      if ((k.startsWith('$') && k !== '$root') || !v || typeof v !== 'object') continue;
      const here = [...at, k];
      // a type and nothing under it is a token with no value; a group may carry a type for the tokens it holds
      if (v.$value === undefined && v.$type && Object.keys(v).every(x => x.startsWith('$') && x !== '$root')) {
        gaps.push({ at: here.join('.'), kind: 'no-value', why: `a ${v.$type} token with no $value in ${mode}: left out` });
        continue;
      }
      if (v.$type === 'typography' && v.$value && typeof v.$value === 'object')
        for (const m of TYPOGRAPHY) if (v.$value[m] === undefined) gaps.push({ at: here.join('.'), kind: 'typography-member', why: `no ${m} in ${mode}` });
      for (const [kind, why] of lost(v.$value)) gaps.push({ at: here.join('.'), kind, why: `${why} in ${mode}` });
      out[keyIn(Object.keys(node), k)] = v.$value === undefined ? walk(v, here) : leaf(v);
    }
    return out;
  };
  return walk(root, [slug]);
}

/* ---- build every module ---- */
// Imports are what each document references, less what is taken by value (inlined above).
const modules = new Map();
for (const [slug, { modes, single }] of collections) {
  const built = {};
  for (const mode of modes.keys()) built[camel(mode)] = tree(docOf(slug, mode), slug, mode);
  const imports = new Set([...refsOf.get(slug)].filter(to => !inlined(slug, to)));
  modules.set(slug, { value: single ? built[camel([...modes.keys()][0])] : built, imports });
}

/* ---- write ---- */
// (only what it wrote before goes, known by its own header: the folder may hold a person's files)
const out = (f) => path.join(OUT, f);
fs.mkdirSync(OUT, { recursive: true });
const there = fs.readdirSync(OUT), mine = there.filter((f) => f.endsWith('.ts') && fs.statSync(out(f)).isFile() && fs.readFileSync(out(f), 'utf8').includes(MINE));
// (compared with no regard to case: on a Mac or Windows disk `Index.ts` is the file `index.ts` writes)
const writes = new Set([...modules.keys(), 'index'].map((n) => `${n}.ts`.toLowerCase())), taken = there.filter((f) => writes.has(f.toLowerCase()) && !mine.includes(f));
if (taken.length) { console.error(`${taken.join(', ')} in ${OUT} was not written by this tool: nothing written; give another out-dir or move it`); process.exit(1); }
for (const f of mine) fs.rmSync(out(f));
for (const [slug, { value, imports }] of modules) {
  const importLines = [...imports].sort()
    .map(dep => `import { ${moduleName(dep)} } from './${dep}';`).join('\n');
  const name = moduleName(slug);
  fs.writeFileSync(path.join(OUT, `${slug}.ts`),
    `${header(slug)}${importLines ? importLines + '\n\n' : ''}export const ${name} = ${serialise(value)} as const;

export type ${name[0].toUpperCase()}${name.slice(1)} = typeof ${name};
`);
}
fs.writeFileSync(path.join(OUT, 'index.ts'),
  `${header('Generated token modules, one per collection')}${[...modules.keys()].sort()
    .map(slug => `export * from './${slug}';`).join('\n')}\n`);

console.log(`${modules.size} modules → ${path.relative(process.cwd(), OUT)}`);
for (const [slug, { modes, single }] of collections)
  console.log(`  ${slug}${single ? '' : `  { ${[...modes.keys()].join(', ')} }`}`);
if (gaps.length) console.log(`unstated: ${JSON.stringify({ gaps, assisted: {} })}`);
