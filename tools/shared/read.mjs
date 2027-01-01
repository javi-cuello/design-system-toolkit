// The one reader (plan wow, W1.8): Claude Code on this Mac reads a piece as text before bin/ship asks the door, on the plan
// already paid (ruling C of 2026-12-25: no key and no bill on GitHub). A find on a line the piece wrote is returned once; at the
// one look at the fix a find still there refuses the piece for good; a find on a line it did not write is reported, never refused.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { addedLines, diffFiles } from './added-lines.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));

/* A diff's lines the piece changed: { file: Set(line) | 'all' }, numbered on the new side (a `-U0` diff). An added line is
   addedLines' (added-lines.mjs); a hunk that only takes lines away marks the lines on each side of where they stood, and a file
   the piece deleted is all of it, so a test removed is the piece's own fault. */
export function changedLines(diff) {
  const out = {};
  for (const a of addedLines(diff)) (out[a.file] ||= new Set()).add(a.line);
  for (const { from, to, hunks } of diffFiles(diff)) {
    if (!to) { out[from] = 'all'; continue; }
    for (const { start, count } of hunks) if (count === 0 && out[to] !== 'all') for (const n of [start, start + 1]) (out[to] ||= new Set()).add(n);
  }
  return out;
}

/* A find's file as the tree names it: the reader sees the tree under piece/, and may name it whole (/…/read-x/piece/a.mjs). */
const treePath = (f) => String(f).replace(/^(?:.*\/read-[^/]+\/)?(?:\.\/)?piece\//, '');
/* Whether a find stands on a line the piece wrote. */
export const scopeOf = (fault, changed) => {
  const c = changed[treePath(fault.file)];
  return c === 'all' || c?.has(fault.line) ? 'within' : 'beyond';
};

/* What a read comes to: { end: pass | return | refuse, returned, reports }. `prior` holds the finds returned before: a second read
   is the one look at the fix, and a find within the mark still there refuses the piece, to land mended or cut smaller. */
export function lookOf({ faults, changed, prior = null }) {
  const within = faults.filter((f) => scopeOf(f, changed) === 'within'), reports = faults.filter((f) => scopeOf(f, changed) === 'beyond');
  return { end: within.length ? (prior ? 'refuse' : 'return') : 'pass', returned: within, reports };
}

const text = { type: 'string', minLength: 1 };
const SCHEMA = { type: 'object', additionalProperties: false, required: ['faults'], properties: { faults: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['file', 'line', 'input', 'got', 'expected', 'why'], properties: { file: text, line: { type: 'integer' }, input: text, got: text, expected: text, why: text } } } } };

/* Reads the piece at `head` over `base` in repo `root` → { faults, changed, seconds }, or throws with why it was not read. The
   piece is copied to a folder of its own without its instruction files, settings or links, and read in restricted mode with
   Read, Grep and Glob alone. `prior`, the finds returned before, makes it the look at the fix. */
/* How the reader diffs a piece, for what it reads and for the lines it marks: as text, no textconv (a piece's
   .gitattributes cannot hide a file), and no renames, so a file moved is taken away and added and its lines are the
   piece's (report cdc2936b: a renamed file's finds were dropped as off its lines); its a/ and b/ prefixes set, so a
   repo's diff.noprefix cannot move the headers the marks read. */
export const DIFF = ['diff', '--no-renames', '--text', '--no-ext-diff', '--no-textconv', '--no-color', '--src-prefix=a/', '--dst-prefix=b/'];
export function readPiece({ root, base, head, ask = '', prior = null, model = 'opus' }) {
  const git = (...a) => { const r = spawnSync('git', ['-C', root, ...a], { encoding: 'utf8', maxBuffer: 1e8 }); if (r.status) throw new Error(`git ${a[0]}: ${r.stderr.trim()}`); return r.stdout; };
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'read-')), piece = path.join(dir, 'piece');
  try {
    const diff = git(...DIFF, base, head);
    fs.writeFileSync(path.join(dir, 'piece.diff'), diff);
    fs.writeFileSync(path.join(dir, 'request.md'), ask);
    if (prior) fs.writeFileSync(path.join(dir, 'returned.json'), JSON.stringify(prior, null, 1));
    fs.mkdirSync(piece);
    // (a private index checked out whole: git archive would honour the piece's own export-ignore and hide a file)
    // (attributes from the empty tree: the piece's own .gitattributes runs no filter or encoding of the user's on the copy)
    const tar = spawnSync('sh', ['-c', 'export GIT_ATTR_SOURCE="$(git -C "$1" hash-object -t tree /dev/null)"; GIT_INDEX_FILE="$4" git -C "$1" read-tree "$2" && GIT_INDEX_FILE="$4" git -C "$1" checkout-index -a --prefix="$3/"', 'sh', root, head, piece, path.join(dir, 'index')], { encoding: 'utf8' });
    if (tar.status) throw new Error(`not copied: ${tar.stderr.trim()}`);
    spawnSync('find', [piece, '(', '-type', 'l', '-o', '-name', '.claude', '-o', '-name', '.mcp.json', '-o', '-iname', 'CLAUDE*.md', '-o', '-iname', 'AGENTS.md', ')', '-prune', '-exec', 'rm', '-rf', '{}', '+']);
    const brief = fs.readFileSync(path.join(HERE, 'read-brief.md'), 'utf8') + (prior ? fs.readFileSync(path.join(HERE, 'read-look.md'), 'utf8') : '');
    const r = spawnSync('claude', ['-p', brief, '--model', model, '--restricted', '--strict-mcp-config', '--tools', 'Read,Grep,Glob', '--allowedTools', 'Read,Grep,Glob', '--no-session-persistence', '--output-format', 'json', '--json-schema', JSON.stringify(SCHEMA)], { cwd: dir, encoding: 'utf8', timeout: 600e3, maxBuffer: 1e8, env: { ...process.env, DISABLE_AUTOUPDATER: '1' } });
    let a = {}; try { a = JSON.parse(r.stdout); } catch { /* said below */ }
    if (r.status || a.is_error || !a.structured_output) throw new Error(`not read: ${String(a.result ?? r.stderr ?? r.error).slice(0, 300)}`);
    return { faults: a.structured_output.faults, changed: changedLines(git(...DIFF, '-U0', base, head)), seconds: Math.round((a.duration_ms || 0) / 1000) };
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}

/* What bin/ship does with a piece at `head`, given its record from the last read (null for none): read it; look at the fix
   (a new head after finds were returned); or refuse with no read, its head unchanged since they were or refused once already. */
export function nextRead(record, head) {
  if (!record) return { act: 'read' };
  if (record.refused) return { act: 'refuse', why: 'refused at its one look: cut it smaller, as a piece of a new name' };
  if (record.head === head) return { act: 'refuse', why: 'unchanged since its finds were returned: mend them, commit, and ship again' };
  return { act: 'look', prior: record.returned };
}

/* The bin/report open arguments for a find beyond a piece's mark: a report, never a refusal and never a commit on the branch. */
// (no --new: bin/report names one open on the same file and stops, so a find read again on the next ship is not filed twice)
/* Of the reports bin/report open lists when some already sit on the file (exit 3, "  <id> · <tool> · <where> · … · <status>"
   a line each on stderr, reports.mjs lines()), the one at `where`, the line named whole (never a.mjs:3 inside a.mjs:30):
   { id, status }, or null. Only open and settled ones are listed, so beside a closed or routed one a new report is filed.
   Its limit: a held note that spans lines, or a path holding " · ", hides the status and files a new one. */
export const filedAt = (listed, where) => {
  for (const l of String(listed || '').split('\n')) {
    const f = l.trim().split(' · ');
    if (f.length > 3 && /^[0-9a-f]{8}$/.test(f[0]) && f[2] === where) return { id: f[0], status: f.at(-1) };
  }
  return null;
};
export const reportArgs = (f, name) => ['open', '--where', `${treePath(f.file)}:${f.line}`, '--impact', 'wrong', '--repro', `${f.input} (read by bin/ship on door/${name})`, '--expected', f.expected, '--actual', f.got];
