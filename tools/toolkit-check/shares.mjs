/*
 * What a script's code shares with the rest of the machine: Chrome, launchd, the home folder, the repo's tree, the
 * measuring lock's folder. Read from the script, the files it imports and the scripts it starts by path. The one reading
 * of what a run writes: test-check-shares.mjs holds bin/check's step list to it, and run-leaves.mjs counts what a suite
 * writes outside its own folder. Grep-level: a use found where none happens is marked on its line with
 * `not-shared: <why>`, and the line is not read.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { code, stripComments } from '../shared/strip.mjs';
import { moduleNames } from '../shared/module-names.mjs';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const SCRIPT = /\.(?:mjs|cjs|js|sh|py)$/;
// a write: a call that writes a file, or git changing a repo (its worktrees, branches, refs or config)
const WRITES = /\b(?:writeFileSync|appendFileSync|mkdirSync|rmSync|renameSync|symlinkSync|copyFileSync|cpSync|unlinkSync|rmdirSync|createWriteStream|writeFile|appendFile|mkdir|rm|rename|unlink)\s*\(/;
const SH_WRITES = />>?\s*"?\$|(?:^|[;&|{(]\s*)(?:rm|mkdir|cp|mv|ln|touch)\s/m;
/* git changing a repo, read from its subcommand and the words after it; a read (config with only a key, worktree list,
   stash list, branch --list) is not a write */
const GIT_SUBS = /^(?:worktree|branch|prune|clone|reset|commit|config|stash|checkout|init|merge|rebase|push|tag|update-ref)$/;
function gitWrites(words) {
  const at = words.findIndex((w) => GIT_SUBS.test(w));
  if (at < 0) return false;
  const [sub, ...a] = words.slice(at);
  const plain = a.filter((w) => !w.startsWith('-'));
  if (sub === 'worktree') return /^(?:add|remove|prune|move|repair)$/.test(a[0] || '');
  if (sub === 'stash') return !/^(?:list|show)$/.test(a[0] || '');
  if (sub === 'config') return a.some((w) => /^--(?:unset|add|replace-all|remove-section|rename-section)/.test(w)) || plain.length >= 2;
  if (sub === 'branch') return a.some((w) => /^(?:-[dDfmMcC]|--delete|--force|--move|--copy)$/.test(w)) || plain.length > 0;
  if (sub === 'tag') return plain.length > 0;
  return true;
}
// each git call's words, up to the end of its argument list (the first ] or ) after them)
const jsGit = (l, said = l) => [...l.matchAll(/['"`]git['"`]|\bgit\s*\(/g)].some((m) => {
  if (said[m.index] === ' ') return false; // (git named inside a literal)
  const rest = l.slice(m.index + m[0].length).replace(/^[\s,[]*/, '');
  const args = rest.slice(0, rest.search(/[\])]|$/));
  return gitWrites([...args.matchAll(/(['"`])([^'"`]*)\1/g)].map((x) => x[2]));
});
const shGit = (l) => [...l.matchAll(/\bgit\s+([^;&|)\n]*)/g)].some((m) => gitWrites(m[1].replace(/^(?:-[Cc]\s+\S+\s+)+/, '').split(/\s+/).map((w) => w.replace(/^["']|["']$/g, ''))));
const RUNS_TEXT = /(?<![\w-])(?:-e|--eval|-p|--print|-pe)(?![\w-])|\beval\b|\b(?:Async)?Function\(|\bvm\b|\b_compile\(|data:(?:text|application)\/javascript|\binput\b|\bstdin\b|\bnode\b[^\n]*<</;
/* A script's statements that write, each on its own (a line may hold several), less those on a marked line. A write
   inside a string is another program's, unless the script runs a program it holds as text (node -e, a Worker's eval, vm,
   a data: import, one on stdin): then any of its strings may be that program, and all are read.
   Not seen: a write in a string that another file, handed it, runs. */
function ownWrites(src, marked) {
  const own = code(src), runs = RUNS_TEXT.test(own), all = runs ? own.replace(/\\(['"`])/g, '$1') : own, said = (runs ? all : code(src, { blank: true })).split('\n'), out = [];
  all.split('\n').forEach((line, i) => {
    let at = 0;
    if (!marked.has(i)) for (const part of said[i].split(/(?<=;\s)/)) { const l = line.slice(at, at += part.length); if (WRITES.test(part) || jsGit(l, part)) out.push(l); }
  });
  return out;
}
const TEMP = /mkdtemp|tmpdir\(\)|\$\{?TMPDIR\b|process\.env\.TMPDIR|mktemp/;
const STARTS = /\b(?:spawn|spawnSync|fork|execFile|execFileSync|exec|execSync)\s*\(|new Worker\(|^\s*(?:node|sh|python3)\s/m;
const HOME = /\bhomedir\(\)|process\.env\.HOME\b|\$\{?HOME\b|['"`]~\//;

/* The scripts a file starts by path: a script name in a string on a line that starts a process, or set to a name such
   a line uses (const SERVE = join(HERE, 'serve.mjs') … spawn('node', [SERVE])), resolved from the file's folder (with
   the strings before it, for join(HERE, '..', 'x', 'y.mjs')) or from the repo. A name read as data (a file the test
   reads) or imported is not a process. */
const STARTS_LINE = /\b(?:spawn|spawnSync|fork|execFile|execFileSync|exec|execSync)\s*\(|new Worker\(|^\s*(?:node|sh|python3)\s/;
export function launched(file, src, root = REPO) {
  const out = [];
  if (!STARTS.test(src)) return out;
  const lines = src.split('\n').filter((l) => !l.includes('not-shared:'));
  const starting = lines.filter((l) => STARTS_LINE.test(l)).join('\n');
  for (const line of lines) {
    const name = line.match(/^\s*(?:export\s+)?(?:const|let|var)\s+(\w+)\s*=/);
    if (!STARTS_LINE.test(line) && !(name && new RegExp(`\\b${name[1]}\\b`).test(starting))) continue;
    const lits = [...line.matchAll(/(['"`])([^'"`$\s]+?)\1/g)].map((m) => m[2]);
    lits.forEach((l, i) => {
      if (!SCRIPT.test(l)) return;
      for (let k = 0; k <= i; k++) for (const base of [path.dirname(file), root]) {
        const f = path.resolve(base, ...lits.slice(k, i + 1));
        if (f.startsWith(root + path.sep) && !f.includes('node_modules') && fs.existsSync(f) && fs.statSync(f).isFile()) out.push(f);
      }
    });
  }
  return [...new Set(out)];
}
/* What a started script's environment holds, as text to look a variable up in: the statements that start it (a line
   naming it, or a name set to it, and the three after, for a call spread over lines), the env objects they pass by
   name (`env: base`, `{ ...env, X }`), and what the starter sets for all it starts (process.env.X = at the top level). */
const topEnv = (src) => src.split('\n').filter((l) => /^process\.env\.\w+\s*=(?!=)/.test(l)).join('\n');
function startedBy(src, file) {
  const lines = src.split('\n');
  const keys = [path.basename(file)];
  for (const l of lines) { const m = l.match(/\b(?:const|let|var)\s+(\w+)\s*=[^;]*['"`/]/); if (m && l.includes(keys[0])) keys.push(m[1]); }
  const near = (i) => lines.slice(i, i + 4).join('\n');
  let text = lines.map((l, i) => (keys.some((k) => (k === keys[0] ? l.includes(k) : new RegExp(`\\b${k}\\b`).test(l))) ? near(i) : null)).filter(Boolean).join('\n');
  for (let seen = new Set(), more = true; more;) {
    more = false;
    for (const [, v] of text.matchAll(/\benv:\s*\{?\s*(?:\.\.\.)?(\w+)/g)) {
      if (seen.has(v) || v === 'process') continue;
      seen.add(v); more = true;
      lines.forEach((l, i) => { if (new RegExp(`\\b(?:const|let|var)\\s+${v}\\s*=`).test(l)) text += '\n' + near(i); });
    }
  }
  return text + '\n' + topEnv(src);
}
/* What a step's code is: its entry files and the scripts they start by path (its processes, one level), each read
   whole, and the modules each imports directly, read for a Chrome launch, a launchctl call and a lock folder their import takes only. Deeper imports,
   and a library's writes, are not read: which of a library's functions runs, with which folder, is past what a grep
   can see (a library writing under the home folder takes a folder from its caller or an environment variable). */
const direct = new Map();
function imports(f) {
  if (!direct.has(f)) {
    const out = [];
    for (const { spec } of moduleNames(fs.readFileSync(f, 'utf8')).names) {
      if (!/^\.{1,2}\//.test(spec || '')) continue;
      const to = path.resolve(path.dirname(f), spec);
      const hit = ['', '.js', '.cjs', '.mjs'].map((x) => to + x).find((x) => fs.existsSync(x) && fs.statSync(x).isFile());
      if (hit && !hit.includes('node_modules')) out.push(hit);
    }
    direct.set(f, out);
  }
  return direct.get(f);
}
export function reach(entries, own = '', root = REPO) {
  // a process's environment: for an entry, what the bin/check body sets where it runs it and what the file sets for
  // itself at its top level; for a started script, that and what its start sets
  const env = new Map();
  for (const e of entries.filter((f) => fs.existsSync(f))) env.set(e, startedBy(own, e) + '\n' + topEnv(fs.readFileSync(e, 'utf8')));
  // a started script inherits its starter's environment, and what the start adds
  for (const e of [...env.keys()]) {
    const src = fs.readFileSync(e, 'utf8');
    for (const f of launched(e, src, root)) if (!imports(e).includes(f) && !env.has(f)) env.set(f, env.get(e) + '\n' + startedBy(src, f));
  }
  const libs = new Set();
  for (const p of env.keys()) for (const f of imports(p)) if (!env.has(f)) libs.add(f);
  return [...[...env].map(([file, sets]) => ({ file, whole: true, sets })), ...[...libs].map((file) => ({ file, whole: false, sets: '' }))];
}
/* What a file's code does that another step could disturb: the tags it needs. Calls, not mentions: a message naming
   launchctl, or a home path only printed, is no use. A write is judged by the path on its line: a name set from a temp
   folder (mkdtemp, tmpdir(), mktemp), followed through the names set from it, is the step's own; one set from the home
   folder needs home:<its first folder there> (~/.toolkit/x: home:toolkit; none readable: home:?, which only alone
   covers); anything else, in the step's own code, is the tree it runs in. A use an environment variable moves reads
   `<tag> unless <VAR>`: it is not needed by a process whose start sets VAR. Shell statements continued with \ are one. */
const segOf = (text, from) => { const m = text.slice(from).match(/['"`]~?\/?\.?([A-Za-z0-9_-]+)|\/\.?([A-Za-z0-9_-]+)/); return m ? (m[1] || m[2]).toLowerCase() : '?'; };
const PATHY = /^\s*(?:(?:path\.)?(?:join|resolve|dirname|normalize)\(|[`'"]|\w+\s*(?:$|\+|\|\||\?\?|\?)|process\.env\.\w+\s*(?:\|\||\?\?))/;
function names(c, shell) {
  const tmp = new Set(), home = new Map();
  // every name a line declares, with what it is set to: `const a = x, b = y` (split at the top level, ended by `;`) and
  // `process.env.X = y`, or a shell's `X=y`; a third field marks a function (`const wt = (n) => …`).
  const sets = (l) => {
    if (shell) { const m = l.match(/^\s*(?:local\s+|export\s+)?(\w+)=(.*)$/); return m ? [[m[1], m[2]]] : []; }
    const out = [];
    // (names taken off what a call gives: const { put, git } = scratchRepo(dir) work where that call was told to)
    for (const d of l.matchAll(/\b(?:const|let|var)\s+\{([^{}]*)\}\s*=(?!=)([^;]*)/g)) for (const n of d[1].split(',')) { const v = n.split(':').pop().split('=')[0].trim(); if (/^\w+$/.test(v)) out.push([v, d[2]]); }
    for (const d of l.matchAll(/\b(?:const|let|var)\s+(\w+)\s*=(?!=)|^\s*((?:process\.env\.)?\w+)\s*=(?![=>])/g)) {
      let v = d[1] || d[2], from = d.index + d[0].length, depth = 0, q = null;
      for (let i = from; i <= l.length; i++) {
        const ch = l[i];
        if (q) { if (ch === '\\') i++; else if (ch === q) q = null; continue; }
        if (ch === "'" || ch === '"' || ch === '`') q = ch;
        else if ('([{'.includes(ch)) depth++;
        else if (')]}'.includes(ch) && ch) { if (--depth < 0) { out.push([v, l.slice(from, i)]); break; } }
        else if (i === l.length || (depth === 0 && ch === ';')) { out.push([v, l.slice(from, i)]); break; }
        else if (depth === 0 && ch === ',') {
          out.push([v, l.slice(from, i)]);
          const n = l.slice(i + 1).match(/^\s*(\w+)\s*=(?![=>])/); if (!n) break;
          v = n[1]; from = i + 1 + n[0].length; i = from - 1;
        }
      }
    }
    return out.map(([v, rhs]) => [v, rhs, /^\s*(?:async\b|function\b|\([^)]*\)\s*=>|\w+\s*=>)/.test(rhs)]);
  };
  const named = (v, t) => new RegExp(`(?:^|[^\\w.$]|\\$\\{?)${v.replace(/\./g, '\\.')}\\b`).exec(t);
  const homeIn = (t) => {
    const m = t.match(HOME);
    if (m) { const moved = (t.slice(0, m.index).match(/process\.env\.(\w+)\s*\|\|\s*$/) || t.slice(0, m.index).match(/process\.env\.(\w+)\s*\|\|/) || [])[1]; return { seg: m[0].startsWith("'~") || m[0].startsWith('"~') || m[0].startsWith('`~') ? segOf(t, m.index + 1) : segOf(t, m.index + m[0].length), moved: moved || 'HOME' }; }
    for (const [v, h] of home) { const r = named(v, t); if (r) return { seg: h.seg === '?' ? segOf(t, r.index + v.length) : h.seg, moved: h.moved }; }
    return null;
  };
  const tmpIn = (t) => TEMP.test(t) || [...tmp].some((v) => named(v, t));
  // a function declared over several lines (function repo() { … mkdtemp … }) makes a temp folder too
  const decls = shell ? [] : [...c.matchAll(/^(?:export\s+)?(?:async\s+)?function\s+(\w+)\s*\([\s\S]*?^\}/gm)];
  for (let changed = true; changed;) {
    changed = false;
    for (const [body, v] of decls) if (!tmp.has(v) && tmpIn(body)) { tmp.add(v); changed = true; }
    // a child's environment key set to a temp folder ({ ...process.env, STEP_DIR: steps }): process.env.STEP_DIR is one
    for (const [, k, rhs] of c.matchAll(/\b([A-Z][A-Z0-9_]+):\s*([^,}\n]+)/g)) if (!tmp.has(`process.env.${k}`) && tmpIn(rhs)) { tmp.add(`process.env.${k}`); changed = true; }
    for (const l of c.split('\n')) {
      // a name set from a temp folder is temp, and so is a function making one (its calls return or work in it);
      // a name set from the home folder is home, and passes it on only as a path (join, a template, a concatenation),
      // never through a call: what a function returns from a home path is data, not the path
      for (const [v, rhs, fn] of sets(l)) {
        if (home.has(v) || tmp.has(v)) continue;
        if (TEMP.test(rhs) || (fn && tmpIn(rhs))) { tmp.add(v); changed = true; continue; }
        if (fn) continue;
        const h = HOME.test(rhs) || PATHY.test(rhs) ? homeIn(rhs) : null;
        if (h) { home.set(v, h); changed = true; continue; }
        if (tmpIn(rhs)) { tmp.add(v); changed = true; }
      }
    }
  }
  return { homeIn, tmpIn };
}
/* A module's statements that run on its import: each line at its top level but an import, a function or a class, or a
   name set to one (an arrow). */
const onImport = (c) => c.split('\n').filter((l) => /^[^\s}]/.test(l) && !/^(?:import\b|(?:export\s+)?(?:default\s+)?(?:async\s+)?(?:function|class)\b|(?:export\s+)?(?:const|let|var)\s+\w+\s*=\s*(?:async\s*)?(?:\([^)]*\)|\w+)\s*=>)/.test(l)).join('\n');
export function uses(name, src, { entry: tree = false, whole = true } = {}) {
  let entry = tree;
  const shell = /\.sh$/.test(name) || !path.extname(name) || name === 'bin/check';
  // (a marked line is taken out of a script once its literals are read: one that opens a template would leave the rest inside it)
  const js = /\.(?:mjs|cjs|js)$/.test(name), marked = new Set(src.split('\n').flatMap((l, i) => (l.includes('not-shared:') ? [i] : []))), unmarked = (x) => x.split('\n').filter((l, i) => !marked.has(i)).join('\n');
  const c = js ? unmarked(stripComments(name, src)) : shell ? stripComments(name, unmarked(src)).replace(/\\\n/g, ' ') : stripComments(name, unmarked(src));
  const need = [];
  // Chrome: a launch through cdp.mjs (cdp.mjs itself only defines it), or another driver
  if ((/cdp\.mjs['"`]/.test(c) && /\blaunch\s*\(/.test(c)) || /\bpuppeteer\b|\bplaywright\b/.test(c)) need.push('chrome');
  if (/\b(?:spawn|spawnSync|execFile|execFileSync|exec|execSync)\s*\(\s*['"`]launchctl\b/.test(c)) need.push('launchd');
  // a shell's launchctl is the one on PATH: a step that puts a stand-in there drives no service
  if (shell && /^\s*(?:[^'"#]*(?:&&|\|\||;|\{)\s*)?launchctl\s/m.test(c)) need.push('launchd unless PATH');
  // the lock's folder: the measuring lock taken, or the read cache written; in a library only by a statement its import
  // runs (a fixture that takes a lock folder of its own, or the one its caller gave), its functions being past what a grep sees
  const lockImport = name.startsWith('tools/shared/') ? /['"`]\.\/lock\.mjs['"`]/ : /shared\/lock\.mjs['"`]/;
  const locks = (t) => ((lockImport.test(c) && /\bhold\s*\(/.test(t)) || /\b(?:recorder|cacheDir|lockDir)\s*\(/.test(t)) && !/^tools\/shared\/lock\.mjs$|read-cache\.mjs$/.test(name);
  if (!whole) { if (!shell && locks(onImport(c))) need.push('lockdir unless TOOLKIT_LOCK_DIR'); return need; }
  const { homeIn, tmpIn } = names(c, shell);
  const statements = js ? ownWrites(src, marked) : c.split('\n').flatMap((x) => x.split(/;\s/)).filter((l) => (shell ? SH_WRITES.test(l) || shGit(l) : WRITES.test(l) || jsGit(l)));
  // a shell that moves into a temp folder (cd "$SP/t", a clone) writes there from then on, not in the tree it was in
  if (shell && [...c.matchAll(/\bcd\s+("?[^\s;&|)]+)/g)].some((m) => tmpIn(m[1]))) entry = false;
  // each statement on its own (a line may hold several): one into a temp folder is the step's own
  for (const l of statements) {
    if (tmpIn(l)) continue;
    const h = homeIn(l);
    if (h) need.push(`home:${h.seg} unless ${h.moved}`);
    else if (entry) need.push('tree');
  }
  if (locks(c)) need.push('lockdir unless TOOLKIT_LOCK_DIR');
  return [...new Set(need)];
}
/* What a step needs: each tag its entries, and what they start and import, use → where it is read. `own` is the shell
   text that starts them; `tree` says whether an entry's writes land in the repo's tree (no: it runs in a temp clone).
   A use an environment variable moves is not needed where the start sets it. */
export function needs(entries, { own = '', tree = true, root = REPO, need = new Map() } = {}) {
  const entrySet = new Set(entries);
  for (const { file, whole, sets } of reach(entries, own, root)) {
    const at = path.relative(root, file);
    for (const u of uses(at, fs.readFileSync(file, 'utf8'), { whole, entry: tree && entrySet.has(file) })) {
      const [t, v] = u.split(' unless ');
      if (!need.has(t) && !(v && new RegExp(`\\b${v}\\s*[:=](?!=)`).test(sets))) need.set(t, at);
    }
  }
  return need;
}

/* bin/check's `mac` mark (`src` its text): the steps its MAC_STEPS names, the one owner of "runs only on the Mac". */
export const macSteps = (src) => ((/^MAC_STEPS="([^"]*)"/m.exec(src) || [])[1] || '').split(/\s+/).filter(Boolean);
// (each step bin/check defines: [whole, name, body])
const stepBodies = (src) => [...src.matchAll(/^(s_\w+)\(\) \{\n([\s\S]*?)^\}/gm)];
/* bin/check's steps that skip themselves in CI, a body asking `${CI:-}`, and carry no `mac` mark: each is a check
   nothing runs on main once the door merged a piece, since bin/after-main runs only the marked ones. */
export function unmarkedCiSkips(src) {
  const marked = new Set(macSteps(src));
  return stepBodies(src).filter(([, fn, body]) => /\$\{CI:-\}/.test(body) && !marked.has(fn)).map(([, fn]) => fn);
}
/* The `mac` marks that name no step bin/check defines (one listed only on a condition, s_project_list, is defined all the same). */
export function unknownMacSteps(src) {
  const defined = new Set(stepBodies(src).map(([, fn]) => fn));
  return macSteps(src).filter((fn) => !defined.has(fn));
}
