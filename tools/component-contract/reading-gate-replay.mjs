#!/usr/bin/env node
/*
 * tools/component-contract/reading-gate-replay.mjs — how often the reading gate (reading-gate.mjs) reads for nothing.
 * It replays the last N lands on main from git alone (no reading, no eval, no Chrome) and says, per land:
 *   ran        whether the gate's own trigger fired: READER's closure at the land against the same paths at its base,
 *              by git blob id (closureAt, keyAt, sameKey: the gate's functions, its READER as this tree defines it);
 *              `browser` the same for BROWSER_READER;
 *   readMoved  whether any function the legs reach changed: each closure file that moved is cut into its top-level
 *              units (functions, classes, declarations, statements), compared with comments and spacing taken out,
 *              and a changed unit counts where the legs reach it. Reached, by name across the closure: the gate's
 *              runner (RUNNER, read from the land's own reading-gate.mjs), every top-level statement and declaration
 *              initializer (they run on import), the CLI block of eval.mjs (the gate spawns it) and of any closure file a
 *              reached unit names as a string or spawns itself, then every function or declaration named by a reached
 *              unit, a property name included. Conservative: a data file, a closure file added or removed, changed
 *              top-level code, or a file the scanner cannot cut (`unsure`) is a move; an import line alone is not.
 *              Not seen: a function reached only by a computed name (`T[name]`), and a declaration's initializer side
 *              effect where its name is reached nowhere.
 * A land is land-gap.mjs's groupLands, as work-metrics.mjs's: first-parent commits on main whose committer times sit within GAP of each other; its
 * base the parent of its first commit (what bin/land merged onto). Deterministic for a given --tip and --n.
 *
 *   node tools/component-contract/reading-gate-replay.mjs [--tip <rev>] [--n 30] [--out <file.json>] [--cross-check]
 *
 * Prints the needless runs (ran and nothing reached moved) out of N. --cross-check says, from the counts cache
 * (~/.toolkit/reading-gate), each land that ran whose reader code no kept reading holds: a hint, not proof (the cache
 * is pruned and also written by checks off a land).
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { TOOLKIT, keyAt, closureAt, sameKey } from './offline-figma.mjs';
import { READER, BROWSER_READER } from './reading-gate.mjs';
import { groupLands } from '../shared/land-gap.mjs';
import { fileURLToPath } from 'node:url';

const git = (repo, ...a) => execFileSync('git', ['-C', repo, ...a], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1 << 28 });

/* The last `n` lands at `tip`, newest first: { commit (the land's last), base (the parent of its first), subject, commits }.
   One more group is read and dropped, so the oldest kept is whole. */
export function landsAt(repo, tip, n) {
  const rows = git(repo, 'log', '--first-parent', `-${n * 40}`, '--format=%H%x09%P%x09%ct%x09%s', tip).split('\n').filter(Boolean)
    .map((l) => { const [h, p, ct, ...s] = l.split('\t'); return { h, parent: p.split(' ')[0], ct: +ct, s: s.join('\t') }; });
  const groups = groupLands(rows.reverse()).reverse().map((g) => ({ tip: g[g.length - 1], first: g[0], commits: g.length }));
  return groups.slice(0, Math.min(n, groups.length - 1)).map((g) => ({ commit: g.tip.h, base: g.first.parent, subject: g.tip.s, commits: g.commits }));
}

/* ---- the scanner: JavaScript cut into tokens (comments dropped, a template's `${}` read as code) ---- */
const KW = new Set('break case catch class const continue debugger default delete do else export extends finally for function if import in instanceof let new return super switch this throw try typeof var void while with yield await async of static get set null true false undefined'.split(' '));
const REGEX_AFTER = new Set(['return', 'typeof', 'instanceof', 'in', 'of', 'new', 'delete', 'void', 'throw', 'case', 'do', 'else', 'yield', 'await']);
export function tokens(src) {
  const out = [], n = src.length, braces = []; // braces: 'b' a block/object brace, 't' a template's `${`
  let i = 0, line = 0, lineStart = 0, depth = 0;
  if (src.startsWith('#!')) while (i < n && src[i] !== '\n') i++;
  const push = (t, v, at) => out.push({ t, v, col: at - lineStart, depth, line });
  const prev = () => out[out.length - 1];
  const regexOk = () => { const p = prev(); if (!p || (p.t === 'str' && p.v.endsWith('${'))) return true; if (p.t === 'punc') return !/^[)\]}]$/.test(p.v); return p.t === 'id' && REGEX_AFTER.has(p.v); };
  const template = (from) => { // from: just past the opening ` or a `}` closing a `${`; returns to code at `${` or past the closing `
    let j = from;
    while (j < n) {
      const c = src[j];
      if (c === '\\') { if (src[j + 1] === '\n') { line++; lineStart = j + 2; } j += 2; continue; }
      if (c === '\n') { line++; lineStart = j + 1; }
      if (c === '`') { push('str', src.slice(from - 1, j + 1), from); return { at: j + 1, open: false }; }
      if (c === '$' && src[j + 1] === '{') { push('str', src.slice(from - 1, j + 2), from); return { at: j + 2, open: true }; }
      j++;
    }
    throw new Error('unterminated template');
  };
  while (i < n) {
    const c = src[i];
    if (c === '\n') { line++; lineStart = ++i; continue; }
    if (c === ' ' || c === '\t' || c === '\r') { i++; continue; }
    if (c === '/' && src[i + 1] === '/') { while (i < n && src[i] !== '\n') i++; continue; }
    if (c === '/' && src[i + 1] === '*') { const e = src.indexOf('*/', i + 2); if (e < 0) throw new Error('unterminated comment'); for (let k = i; k < e; k++) if (src[k] === '\n') { line++; lineStart = k + 1; } i = e + 2; continue; }
    if (c === '"' || c === "'") { let j = i + 1; while (j < n && src[j] !== c) { if (src[j] === '\\') j++; if (src[j] === '\n') throw new Error(`unterminated string at line ${line + 1}`); j++; } push('str', src.slice(i, j + 1), i); i = j + 1; continue; }
    if (c === '`') { const r = template(i + 1); if (r.open) { braces.push('t'); depth++; } i = r.at; continue; }
    if (/[A-Za-z_$\u0080-￿]/.test(c)) { let j = i + 1; while (j < n && /[\w$\u0080-￿]/.test(src[j])) j++; push('id', src.slice(i, j), i); i = j; continue; }
    if (/[0-9]/.test(c) || (c === '.' && /[0-9]/.test(src[i + 1]))) { let j = i + 1; while (j < n && /[\w.]/.test(src[j])) j++; push('num', src.slice(i, j), i); i = j; continue; }
    if (c === '/' && regexOk()) {
      let j = i + 1, cls = false;
      while (j < n && (cls || src[j] !== '/')) { if (src[j] === '\\') j++; else if (src[j] === '[') cls = true; else if (src[j] === ']') cls = false; else if (src[j] === '\n') throw new Error(`unterminated regex at line ${line + 1}`); j++; }
      j++; while (j < n && /[a-z]/.test(src[j])) j++;
      push('str', src.slice(i, j), i); i = j; continue;
    }
    if (c === '{' || c === '(' || c === '[') { push('punc', c, i); braces.push(c === '{' ? 'b' : c); depth++; i++; continue; }
    if (c === '}' || c === ')' || c === ']') {
      const top = braces.pop(); depth--;
      if (top === undefined || depth < 0) throw new Error(`unbalanced ${c} at line ${line + 1}`);
      if (c === '}' && top === 't') { const r = template(i + 1); if (r.open) { braces.push('t'); depth++; } i = r.at; continue; }
      if ((c === '}') !== (top === 'b') || (c === ')' && top !== '(') || (c === ']' && top !== '[')) throw new Error(`mismatched ${c} at line ${line + 1}`);
      push('punc', c, i); i++; continue;
    }
    // (an operator: the longest of the usual ones, else one character)
    const op = ['>>>=', '...', '===', '!==', '**=', '<<=', '>>=', '>>>', '&&=', '||=', '??=', '=>', '==', '!=', '<=', '>=', '&&', '||', '??', '?.', '++', '--', '+=', '-=', '*=', '/=', '%=', '&=', '|=', '^=', '**', '<<', '>>'].find((o) => src.startsWith(o, i)) || c;
    push('punc', op, i); i += op.length;
  }
  if (depth !== 0) throw new Error('unbalanced at end of file');
  return out;
}

/* A file's top-level units: { kind: 'import' | 'exports' | 'def' | 'decl' | 'stmt' | 'main', names, text, refs, strs }.
   A unit starts at a column-0 token outside every bracket (a bracket at column 0 only after a `;` or `}`). */
const ids = (ts) => ts.filter((t) => t.t === 'id' && !KW.has(t.v)).map((t) => t.v);
export function units(src) {
  const ts = tokens(src), groups = [];
  for (let k = 0; k < ts.length; k++) {
    const t = ts[k], p = ts[k - 1];
    const starts = !groups.length || (t.depth === 0 && t.col === 0 && t.line !== p.line && !/^[)\]}]$/.test(t.v) && (t.t !== 'punc' || p.v === ';' || p.v === '}'));
    if (starts) groups.push([]);
    groups[groups.length - 1].push(t);
  }
  return groups.map(unitOf);
}
function unitOf(ts) {
  const text = ts.map((t) => t.v).join(' '), refs = ids(ts), strs = ts.filter((t) => t.t === 'str').map((t) => t.v);
  const u = (kind, names = []) => ({ kind, names, text, refs, strs });
  let k = 0;
  if (ts[0].v === 'import' && !['(', '.'].includes((ts[1] || {}).v)) return u('import');
  if (ts[0].v === 'export' && ['{', '*'].includes((ts[1] || {}).v)) return u('exports');
  while (['export', 'default', 'async'].includes(ts[k]?.v)) k++;
  const at = (j) => ts[k + j] || {};
  if (at(0).v === 'function') { const nm = at(1).v === '*' ? at(2) : at(1); return nm.t === 'id' ? u('def', [nm.v]) : u('stmt'); }
  if (at(0).v === 'class' && at(1).t === 'id') return u('def', [at(1).v]);
  if (['const', 'let', 'var'].includes(at(0).v)) return declOf(ts.slice(k + 1), u);
  if (at(0).v === 'if' && (/\bprocess \. argv \[ 1 \]/.test(text) && /\bimport \. meta \. url\b/.test(text) || /\brequire \. main\b/.test(text))) return u('main');
  return u('stmt');
}
/* const/let/var: one name bound to a function is a def (its body read only where reached); anything else a decl, every
   name its patterns bind (an object pattern's keys too: more names, more reached), its initializers run on import. */
function declOf(ts, u) {
  const d0 = ts[0]?.depth ?? 0, names = [];
  let inPattern = true, single = true, fn = false;
  for (let j = 0; j < ts.length; j++) {
    const t = ts[j];
    if (t.depth === d0 && t.v === '=' && inPattern) {
      inPattern = false;
      let q = j + 1; if (ts[q]?.v === 'async') q++;
      if (ts[q]?.v === 'function' || (ts[q]?.t === 'id' && ts[q + 1]?.v === '=>')) fn = true;
      else if (ts[q]?.v === '(') { let e = q + 1; while (e < ts.length && !(ts[e].v === ')' && ts[e].depth === d0)) e++; if (ts[e + 1]?.v === '=>') fn = true; }
      continue;
    }
    if (t.depth === d0 && t.v === ',' && !inPattern) { inPattern = true; single = false; continue; }
    if (inPattern && t.t === 'id' && !KW.has(t.v)) names.push(t.v);
  }
  return single && fn && names.length === 1 ? u('def', names) : u('decl', names);
}

/* ---- one side's closure read: its units by file, what its legs reach ---- */
const blobs = new Map();
const blob = (repo, id) => { if (!blobs.has(id)) blobs.set(id, git(repo, 'cat-file', 'blob', id)); return blobs.get(id); };
const parsed = new Map();
const isJs = (f) => /\.(mjs|cjs|js)$/.test(f);
function unitsOf(repo, id) {
  if (!parsed.has(id)) { try { parsed.set(id, { units: units(blob(repo, id)) }); } catch (e) { parsed.set(id, { error: e.message }); } }
  return parsed.get(id);
}
/* The names the gate's runner calls, from that rev's own reading-gate.mjs: every identifier of its RUNNER text. */
function runnerRefs(repo, rev) {
  let src = ''; try { src = git(repo, 'show', `${rev}:tools/component-contract/reading-gate.mjs`); } catch { return []; }
  const m = /const RUNNER = `([\s\S]*?)\n`;/.exec(src);
  return m ? m[1].match(/[A-Za-z_$][\w$]*/g) || [] : [];
}
/* What the legs reach at one side: { names (Set), mains (Set of files whose CLI block runs) }. */
export function reachOf(repo, rev, key) {
  const files = Object.keys(key).filter((f) => key[f] && isJs(f));
  const defs = new Map(), roots = [...runnerRefs(repo, rev)];
  const mainsOf = new Map(), spawners = [];
  for (const f of files) {
    const p = unitsOf(repo, key[f]);
    if (p.error) continue;
    for (const un of p.units) {
      if (un.kind === 'def' || un.kind === 'decl') for (const nm of un.names) (defs.get(nm) || defs.set(nm, []).get(nm)).push({ f, un });
      if (un.kind === 'stmt') roots.push(...un.refs);
      if (un.kind === 'decl') roots.push(...un.refs.filter((r) => !un.names.includes(r)));
      if (un.kind === 'main') (mainsOf.get(f) || mainsOf.set(f, []).get(f)).push(un);
    }
  }
  const names = new Set(), mains = new Set(), queue = [];
  const reachUnit = (f, un) => {
    queue.push(...un.refs);
    // (a file named as a string, or one spawning itself, has its CLI block run)
    for (const s of un.strs) for (const g of mainsOf.keys()) if (s.slice(1, -1).endsWith(path.basename(g))) runMain(g);
    if (/\bimport \. meta \. url\b/.test(un.text) && /\b(spawn\w*|execFile\w*|fork)\b/.test(un.text)) runMain(f);
  };
  const runMain = (f) => { if (mains.has(f)) return; mains.add(f); for (const un of mainsOf.get(f) || []) reachUnit(f, un); };
  for (const f of files) for (const un of (unitsOf(repo, key[f]).units || [])) if (un.kind === 'stmt' || un.kind === 'decl') reachUnit(f, { ...un, refs: [] });
  queue.push(...roots);
  runMain('tools/component-contract/eval.mjs'); // (the gate runs eval.mjs --project <label> --<leg>: readSide)
  while (queue.length) {
    const nm = queue.pop();
    if (names.has(nm)) continue;
    names.add(nm);
    for (const { f, un } of defs.get(nm) || []) reachUnit(f, un);
  }
  return { names, mains };
}

/* One land: the gate's trigger and what moved under it. */
export function replayLand(repo, land) {
  const head = closureAt(repo, land.commit, READER), baseClosure = closureAt(repo, land.base, READER);
  if (!head) return { ...land, ran: false, readMoved: false, files: [], fns: [], why: 'no self legs at the land' };
  // (the gate skips a base with no self legs to read: reading-gate.mjs checkRegistered)
  if (!baseClosure) return { ...land, ran: false, readMoved: false, files: [], fns: [], why: 'no self legs at the base' };
  const baseKey = keyAt(repo, land.base, Object.keys(head));
  const ran = !sameKey(head, baseKey);
  const bHead = closureAt(repo, land.commit, BROWSER_READER);
  const browser = !!bHead && !sameKey(bHead, keyAt(repo, land.base, Object.keys(bHead)));
  const all = [...new Set([...Object.keys(head), ...Object.keys(baseClosure)])].sort();
  const was = { ...baseClosure, ...baseKey }, now = Object.fromEntries(all.map((f) => [f, head[f] ?? null]));
  const files = all.filter((f) => (was[f] ?? null) !== now[f]);
  const why = [], fns = [], unsure = [];
  if (files.length) {
    const reach = [reachOf(repo, land.base, baseClosure), reachOf(repo, land.commit, head)];
    const reached = (nms) => nms.some((nm) => reach.some((r) => r.names.has(nm)));
    for (const f of files) {
      if (!was[f] || !now[f]) { why.push(`${f} ${now[f] ? 'joined' : 'left'} the closure`); continue; }
      if (!isJs(f)) { why.push(`${f}: data the legs read`); continue; }
      const a = unitsOf(repo, was[f]), b = unitsOf(repo, now[f]);
      if (a.error || b.error) { unsure.push(`${f}: ${a.error || b.error}`); continue; }
      const keyed = (us) => { const m = new Map(); let n = 0; for (const un of us) { if (un.kind === 'import' || un.kind === 'exports') continue; const k = un.kind === 'stmt' ? `stmt:${un.text}` : un.kind === 'main' ? `main:${n++}` : `${un.kind}:${un.names.join(',')}`; m.set(k, (m.has(k) ? `${m.get(k)}\n` : '') + un.text); } return m; };
      const ka = keyed(a.units), kb = keyed(b.units);
      const byKey = new Map([...a.units, ...b.units].map((un) => [un.kind === 'stmt' ? `stmt:${un.text}` : `${un.kind}:${un.names.join(',')}`, un]));
      for (const k of [...new Set([...ka.keys(), ...kb.keys()])].sort()) {
        if (ka.get(k) === kb.get(k)) continue;
        if (k.startsWith('stmt:')) { if (!fns.includes(`${f}:top-level`)) fns.push(`${f}:top-level`); continue; }
        if (k.startsWith('main:')) { if (reach.some((r) => r.mains.has(f))) fns.push(`${f}:CLI block`); continue; }
        const un = byKey.get(k), nms = un ? un.names : k.split(':')[1].split(',').filter(Boolean);
        if (!nms.length) { unsure.push(`${f}: a declaration binding no name it can read`); continue; }
        if (reached(nms)) fns.push(`${f}:${nms.join(',')}`);
      }
    }
  }
  const readMoved = !!(why.length || fns.length || unsure.length);
  return { commit: land.commit, base: land.base, subject: land.subject.slice(0, 120), commits: land.commits, ran, browser, readMoved, files, fns, ...(why.length && { why }), ...(unsure.length && { unsure }) };
}

/* The counts cache's reader codes (each kept leg's parts.code), as sameKey compares them. */
function keptCodes(dir = process.env.TOOLKIT_READING_GATE_CACHE || path.join(os.homedir(), '.toolkit', 'reading-gate')) {
  const out = new Set();
  let fs_ = []; try { fs_ = fs.readdirSync(dir).filter((f) => f.endsWith('.json')); } catch { return out; }
  for (const f of fs_) { try { const c = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')).parts?.code; if (c) out.add(JSON.stringify(Object.entries(c).sort())); } catch { /* mid-write */ } }
  return out;
}

if (process.argv[1] && (() => { try { return fs.realpathSync(process.argv[1]); } catch { return null; } })() === fs.realpathSync(fileURLToPath(import.meta.url))) {
  const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
  const tip = git(TOOLKIT, 'rev-parse', arg('--tip', 'origin/main')).trim(), n = Number(arg('--n', '30')), out = arg('--out', null);
  const rows = landsAt(TOOLKIT, tip, n).map((l) => replayLand(TOOLKIT, l));
  if (out) fs.writeFileSync(out, `${JSON.stringify(rows, null, 1)}\n`);
  const needless = rows.filter((r) => r.ran && !r.readMoved);
  console.log(`tip ${tip.slice(0, 9)}: the gate ran on ${rows.filter((r) => r.ran).length} of ${rows.length} lands; needless runs (ran, nothing reached moved): ${needless.length} of ${rows.length}`);
  for (const r of needless) console.log(`  needless: ${r.commit.slice(0, 9)} ${r.files.length} file(s) moved, no reached unit: ${r.files.slice(0, 3).join(', ')}${r.files.length > 3 ? ', …' : ''}`);
  if (process.argv.includes('--cross-check')) {
    const kept = keptCodes();
    for (const r of rows) {
      const k = JSON.stringify(Object.entries(closureAt(TOOLKIT, r.commit, READER) || {}).sort());
      if (r.ran && !kept.has(k)) console.log(`  cross-check: ${r.commit.slice(0, 9)} ran, but no kept reading holds its reader code`);
    }
  }
}
