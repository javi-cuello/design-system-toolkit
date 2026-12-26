/*
 * What a phase's gates count, kept with each land and shown beside where the phase began (phases.json's criteria whose
 * `read` is a script's `--count <part>`; toolkit-standard §D 0, which lists the counters).
 *
 *   principles.mjs --check   leaves its numbers under the git tree it counted (`leave`), and is red on a gate a phase
 *                            holds to "none worse" that nothing refuses (`uncounted`)
 *   work-metrics.mjs record  puts them on the landed line of land-history.jsonl (`landedCounts`), null where none were left
 *   bin/status --counts <stage>   (`shown`) each criterion's start, and the toolkit sample's number at the first land that
 *                            logged one and at the newest land; one no land counts, with the command that reads it.
 *                            Exit 1 while one has no start, or the newest land's line lacks its number
 *
 * A number is { <principle's id, or the command where no principle counts it>: [bad, of] }, never an item's name.
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { lockDir } from './lock.mjs';

const KEEP = 40; // chosen (2026-12-24): checked trees kept, for every session's checks between one land's check and its line; under 1 KB each
export const git = (root, ...a) => execFileSync('git', ['-C', root, ...a], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
const fileOf = (tree) => path.join(lockDir(), 'principles', `tree-${tree}.json`);

export const phasesIn = (root) => { const f = path.join(root, 'tools/component-contract/phases.json'); return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : {}; };

/* Each criterion of a phase, and where a script counts it (`--count` in its read), its number's `id` and that script; the
   library it is asked of is left out: the toolkit's own tree is the one a land counts. `listed`: a principle counts it. */
function gates(criteria, list) {
  return (criteria || []).map((criterion) => {
    const [node, script, ...rest] = (criterion.read || '').split(' '), at = rest.indexOf('--root'), args = rest.filter((_, i) => at < 0 || (i !== at && i !== at + 1));
    if (node !== 'node' || !args.includes('--count')) return { criterion };
    const part = list.flatMap((p) => p.parts).find((x) => x.id && x.script === script && x.args.join(' ') === args.join(' '));
    return { criterion, id: part?.id || [script, ...args].join(' '), script, args, listed: !!part };
  });
}

/* Whether suites the land runs prove a criterion's refusal: its read is test suites and nothing else, each one §D 0's list
   names as what checks a part. */
const proved = (read, list) => (read || '').split(' && ').every((c) => list.some((p) => p.parts.some((x) => x.test && c === `node ${x.test}`)));
const byWhat = ({ read }) => (read ? `read by \`${read}\`` : 'no command reads it');

/* The criteria of the phases that opened which no principle counts: `red`, those whose own target is "none worse", which no
   land would refuse; `rest`, those a script counts whose target is another, counted for the land's line alone. */
export function uncounted(phases, list) {
  const out = Object.entries(phases).filter(([, p]) => p.opened).flatMap(([stage, p]) => gates(p.criteria, list).filter((g) => !g.listed).map((g) => ({ ...g, stage })));
  return { red: out.filter((g) => g.criterion.target.worse != null && !proved(g.criterion.read, list)).map((g) => `${g.stage} ${g.criterion.id}: no principle counts ${g.id ? `\`${g.id}\`` : `it (${byWhat(g.criterion)})`}, so no land refuses one made worse: give it a part in toolkit-standard §D 0`),
    rest: out.filter((g) => g.id && g.criterion.target.worse == null) };
}

/* The git tree `root` holds, or null where something is not committed. */
export const cleanTree = (root) => (git(root, 'status', '--porcelain') ? null : git(root, 'rev-parse', 'HEAD^{tree}'));

/* `text` as `file`, written whole or not at all, and only the newest `most` of its folder's files that begin with `prefix`. */
export function keep(file, text, prefix, most) {
  const dir = path.dirname(file), age = (f) => fs.statSync(path.join(dir, f), { throwIfNoEntry: false })?.mtimeMs ?? 0;
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(`${file}.${process.pid}`, text); fs.renameSync(`${file}.${process.pid}`, file);
  for (const f of fs.readdirSync(dir).filter((x) => x.startsWith(prefix)).sort((a, b) => age(b) - age(a)).slice(most)) fs.rmSync(path.join(dir, f), { force: true });
}
/* The numbers counted on `tree`, kept for the land that lands it; one with no number is left out, never a 0. */
export const leave = (tree, got) => keep(fileOf(tree), JSON.stringify(Object.fromEntries(Object.entries(got).filter(([, c]) => Number.isInteger(c.n)).map(([id, c]) => [id, [c.n, c.of]]))), 'tree-', KEEP);
/* The numbers left for the tree of `commit`, the one a land checked and pushed (origin/main may have moved since), or null. */
export function landedCounts(main, commit) { try { return JSON.parse(fs.readFileSync(fileOf(git(main, 'rev-parse', `${commit}^{tree}`)), 'utf8')); } catch { return null; } }

/* → { lines, code } for a stage of `phases`, from the land history in `file`: every criterion above the one this command
   itself reads (all, where none is). A landed line before the first with a `counts` key is older than the counts and is
   passed over; from that line on, each is a land that should have them, and the newest one's own line decides. `then`, where given, says
   the id a counter had when a land wrote its line (principles.mjs calledThen): one moved to another letter keeps its history. */
export function shown(phases, stage, list, file, then) {
  const all = phases[stage]?.criteria || [], own = all.findIndex((c) => (c.read || '').includes(` --counts ${stage}`)), of = gates(own < 0 ? all : all.slice(0, own), list);
  if (!of.length) return { code: 2, lines: [`${stage}: ${phases[stage] ? 'no criterion to show' : 'no record of its criteria'}`] };
  const landed = (fs.existsSync(file) ? fs.readFileSync(file, 'utf8').split('\n') : []).flatMap((l) => { try { const x = JSON.parse(l); return x.outcome === 'landed' ? [x] : []; } catch { return []; } });
  const since = landed.findIndex((x) => 'counts' in x), lands = since < 0 ? [] : landed.slice(since), newest = lands.at(-1);
  const day = (x) => new Date(x.at * 1000).toISOString().slice(0, 10), counted = (x, key) => x?.counts?.[then?.(key, x.at) ?? key], said = (x, key) => `${counted(x, key).join(' of ')} (${day(x)})`;
  const lacks = [], lines = of.map(({ criterion, id: key }) => {
    const { id, start } = criterion, begun = `${id}: start ${start == null ? 'not read' : typeof start === 'object' ? Object.entries(start).map(([l, n]) => `${l} ${n}`).join(', ') : start}`;
    if (start == null) lacks.push(`${id}: its start is not read`);
    if (!key) return `${begun}; no land counts it, ${byWhat(criterion)}`;
    const first = lands.find((x) => counted(x, key));
    if (!first) { lacks.push(`${id}: no land has logged it`); return `${begun}; the sample not logged`; }
    if (!counted(newest, key)) lacks.push(`${id}: the newest land (${day(newest)}, ${newest.branch}) did not log it`);
    return `${begun}; the sample ${said(first, key)} at the first land that logged it, ${counted(newest, key) ? said(newest, key) : 'not logged'} at the newest`;
  });
  return { code: lacks.length ? 1 : 0, lines: [...lines, ...lacks.map((l) => `lacks ${l}`)] };
}
