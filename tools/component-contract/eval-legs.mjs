/* eval.mjs's runs: the self, second and browser legs read, --refresh, --twice, the rounds ledger, and the steps over
   several projects (--projects). Reached through eval.mjs only. */
import fs from 'node:fs';
import path from 'node:path';
import { execFile, execFileSync, spawn as spawnChild, spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { contracts, hashOf } from './official.mjs';
import { ACCOUNT_SPENT } from './cloud-draw.mjs';
import { drawTargetRefusal } from './draw-target.mjs';
import { ADOPT, chooseRoute } from './to-figma.mjs';
import { installedChrome } from '../shared/cdp.mjs';
import { byCodePoint } from '../shared/output.mjs';
import { readTaken, readTimes, noteTimes, outputLines, failureLine, noteTaken, markRepeated, mechanismEntries, mechanisms, withKinds, withReadings, restatedIn, ACCOUNT_RC } from './eval-causes.mjs';
import { measure, LIBRARY, isSameApartFromGaps, NAMED_GAPS, isSame, isStrict, isSameApartFromLibrary, DEFINITION_VERSION, notStrictOf, isSameApartFromForeign, measuredIn } from './eval-compare.mjs';
import { setLines, ledgerSets, librarySets } from './eval-report.mjs';
import { selfKeys, secondKey, readerCode, cacheLine, todayBuilt } from './eval-today.mjs';
import { cacheStatsOf } from './from-code.mjs';
const req = createRequire(import.meta.url);
const HERE = path.dirname(fileURLToPath(import.meta.url));

/* A contract's combinations of its enum and boolean props (each prop's values multiplied, the invalid ones included). */
export const combinationCount = (contract) => Object.values((contract && contract.props) || {}).filter((p) => p && (p.type === 'enum' || p.type === 'boolean')).reduce((n, p) => n * (p.type === 'boolean' ? 2 : Math.max(1, (p.values || []).length)), 1);
/* The seconds a component's last reading took (from-code's report `seconds`), or null where none is kept. */
const lastSeconds = (file) => { try { const s = JSON.parse(fs.readFileSync(file, 'utf8')).seconds; return typeof s === 'number' ? s : null; } catch { return null; } };
/* A leg's queue, in place, longest first: with `jobs` lanes, the component that takes longest never starts last and then
   runs alone (2026-12-17: one of a library's took its legs 25 and 60 minutes past every other, started last as listed).
   How long by its last reading's own `seconds`; one never read goes before every one that was (its time unknown);
   ties by its combination count (combinationCount), then as listed. The count alone ranks poorly (a date picker of 40
   combinations took 303s, a tag of 640 took 103s), so the reading's time leads. Which lane reads a component changes no
   result: each is its own from-code process. Tested by test-eval.mjs. */
export function queueLongestFirst(todo) {
  const time = (x) => (typeof x.seconds === 'number' ? x.seconds : Infinity);
  const at = new Map(todo.map((x, i) => [x, i]));
  return todo.sort((a, b) => (time(b) === time(a) ? 0 : time(b) > time(a) ? 1 : -1) || combinationCount(b.contract) - combinationCount(a.contract) || at.get(a) - at.get(b));
}
/* A leg's queue as readSelf takes it: each { folder, contract, file } with its last reading's seconds, longest first. The
   order had been written and tested and no leg used it (2026-12-22, report 08cc3b82). `took`: { folder: seconds } where the
   last reading's file is gone (readTwice clears each before it reads). Tested by test-eval.mjs. */
export const legQueue = (todo, took = {}) => queueLongestFirst(todo.map((x) => ({ ...x, seconds: lastSeconds(x.file) ?? took[x.folder] ?? null })));

/* How many times its own last whole read a component's read may take before it is stopped: the machine's shares. The lock
   lets `slots` measures run at once (shared/lock.mjs, four cores each), and beside them runs what is no measure, one share
   more; a read last timed with the machine to itself is that many times slower at worst, so past it is not load. */
const sharesOf = (slots) => slots + 1;
/* A stopped read's time to close its browser and say where it was, before it is ended unheard: what a browser is given to
   close (shared/cdp.mjs close). */
const LAST_WORDS_MS = 5000;
/* What a component's read on a leg last took, whole, from the child's start to its exit: kept in the machine's times file
   (eval-causes.mjs noteTimes) as { hash, whole } in seconds, `hash` the contract's it was read for. A read the cache
   answered in part, or one stopped, took at least its time (`floor`): it raises what is kept and never lowers it, nor
   stands where none is. A report's `seconds` is not it: the reader's own count, kept as it was where the cache answered. */
const wholeOf = (home, leg, folder, contract) => { const t = (readTimes(home)[leg] || {})[folder]; return t && t.hash === hashOf(contract) ? t.whole : null; };
function noteWhole(home, leg, folder, contract, seconds, floor) {
  const was = wholeOf(home, leg, folder, contract);
  if (!floor || (was !== null && seconds > was)) noteTimes(home, leg, folder, { hash: hashOf(contract), whole: seconds });
}

/* contract → to-markup and to-code → Chrome → from-code's walk → contract, per component (from-code --self), `jobs` at a
   time (each its own browser), stopping after three failures in a row. Each reading is noted with the hash of what it
   was read from (selfInputs); `changed` reads only the components whose hash moved since their last reading (the second
   trip: since the first reading it goes round from, too). */
export async function readSelf(where, label, only, second = false, { changed = false, jobs = 1, browser = false, outcomes = null, took = {} } = {}) {
  // the browser leg: the project's own code as its host renders it (from-code with no flag, written to parity/from-code),
  // with no inputs of the toolkit's own to key it by: fingerprinted by its contract and Chrome in the reading itself
  const { inputs, own } = browser ? { inputs: {}, own: {} } : await selfKeys(label, where, only);
  const firstOf = (folder) => read1(path.join(where.projectDir, 'round-trip', 'self', 'from-code', `${folder}.json`));
  const read1 = (f) => { try { return fs.readFileSync(f, 'utf8'); } catch { return null; } };
  const keyOf = (folder) => (second ? secondKey(inputs[folder], firstOf(folder)) : inputs[folder]);
  const reader = readerCode(), chrome = installedChrome();
  // (with the project's own inputs alone, `own`, and the toolkit commit it was read on, `toolkit`: what a push holds it to)
  const ownOf = (folder) => (own[folder] && (second ? secondKey(own[folder], firstOf(folder)) : own[folder]));
  const toolkit = toolkitCommit();
  const seen = (folder) => ({ inputs: keyOf(folder), own: ownOf(folder), reader, chrome, toolkit });
  const leg = browser ? 'browser' : second ? 'second' : 'self';
  const taken = readTaken(where.projectDir)[leg] || {};
  const todo = [];
  for (const { folder, contract } of contracts(where)) {
    if (only.length && !only.includes(folder)) continue;
    const file = browser ? path.join(where.projectDir, 'parity', 'from-code', `${folder}.json`) : path.join(where.projectDir, 'round-trip', second ? 'self2' : 'self', 'from-code', `${folder}.json`);
    if (changed && !browser && taken[folder] && taken[folder].inputs === keyOf(folder) && fs.existsSync(file)) { console.log(`${folder}: unchanged since its last reading`); continue; }
    todo.push({ folder, contract, file });
  }
  // (each component's refusal by its kind, from-code's `[refused: kind]`, or null where it was read or broke the run)
  let fails = 0, stopped = false;
  const kinds = [], cached = [], refusals = {};
  const untimed = [];
  const one = ({ folder, contract }) => new Promise((done) => {
    // (its ceiling, of its own last whole time; none kept is no ceiling, said after the run)
    const last = wholeOf(where.projectDir, leg, folder, contract), shares = sharesOf(lock.slots()), start = Date.now(), timers = [];
    let past = null;
    if (last === null) untimed.push(folder);
    const child = execFile('node', [path.join(HERE, 'from-code.mjs'), '--project', label, folder, ...(browser ? [] : [second ? '--second' : '--self'])], { encoding: 'utf8', maxBuffer: 64 << 20 }, (e, stdout, stderr) => {
      for (const t of timers) clearTimeout(t);
      const took = (Date.now() - start) / 1000, kept = cacheStatsOf(stdout);
      // (stopped is not read, whatever the child ended with)
      const ok = !e && !past, out = ok ? stdout : `${stdout || ''}${stderr || ''}`;
      if (ok || past) noteWhole(where.projectDir, leg, folder, contract, took, !!past || !!(kept && kept.hits));
      cached.push(stdout || '');
      // its own summary line, else the last line that is not a stack frame (what went wrong)
      const lines = outputLines(out);
      // (a refusal's kind from whichever line says it, the last first, and that line is the one shown: it need not be the
      // output's last)
      const said = !ok && !past && e.code === 3 ? lines.find((l) => /\[refused: [^\]]+\]\s*$/.test(l)) : null;
      const kind = !ok && !past && e.code === 3 ? (said ? said.match(/\[refused: ([^\]]+)\]\s*$/)[1] : 'no kind said') : null;
      const shown = past ? `${past}: ${lines.find((l) => l.startsWith(`${folder}: stopped while `)) || 'it did not say where it was'}` : said || failureLine(lines, folder);
      console.log(`${folder}: ${ok ? shown.split(' — ')[0] : `not read — ${shown}`}`);
      kinds.push(kind);
      if (kind) refusals[folder] = { kind, message: shown };
      if (ok) {
        fails = 0;
        if (browser) noteTaken(where.projectDir, 'browser', folder, contract, false, { chrome, toolkit });
        else if (!second) noteTaken(where.projectDir, 'self', folder, contract, false, seen(folder));
        // the second trip is fingerprinted with the first reading it went round from
        else { const f = firstOf(folder); if (f) noteTaken(where.projectDir, 'second', folder, JSON.parse(f).asFigma, false, seen(folder)); }
      } else {
        process.exitCode = 1;
        // (said in taken, so measure reports it rather than an older reading's file as current; a refusal's kind as its own
        // field, `refused`, since a long message is cut before the kind it ends in: from-code's noFirstReading reads it)
        noteTaken(where.projectDir, leg, folder, second ? ((() => { try { return JSON.parse(firstOf(folder)).asFigma; } catch { return null; } })() || contract) : contract, false, { failed: shown.slice(0, 300) || 'no output', refused: kind });
        // (on the browser leg a component its code cannot be read for as mapped, from-code's refusal, exit 3, is a finding
        // said beside it, never a broken run: no story named for it, a story that draws none of it)
        // (on any leg: the self leg's text in faces the project does not serve is one too)
        // (and it breaks a row of failures: three in a row means three broken runs one after another)
        if (kind) fails = 0;
        else if (++fails >= 3 && !stopped) { stopped = true; console.log('three failures in a row: stopped'); }
        // (one that cannot open the project, its host or its build, exit 2, counts: that is the run broken)
        // (refusals never stop the run, however many share a reason: each is a finding about its component, fonts
        // included, which are per component; a build that is not the library's is said by from-code as exit 2)
      }
      done();
    });
    if (last !== null) timers.push(setTimeout(() => {
      past = `stopped after ${(shares * last).toFixed(1)} s, ${shares} times its last whole read (${last.toFixed(1)} s)`;
      child.kill('SIGTERM');
      // (one that hears nothing, node inside a loop: ended, its pipes closed, which what it started may still hold)
      timers.push(setTimeout(() => { child.kill('SIGKILL'); child.stdout.destroy(); child.stderr.destroy(); }, LAST_WORDS_MS));
    }, shares * last * 1000));
  });
  // between components, with none running, the measuring lock goes to whoever waits for it and comes back (lock.mjs
  // yieldIfWanted): a run never keeps a slot for hours while a land or another measure queues
  const lock = await import('../shared/lock.mjs');
  const queue = legQueue(todo, took);
  let running = 0, pausing = null;
  const pause = () => pausing || (pausing = (async () => {
    while (running) await new Promise((r) => setTimeout(r, 500));
    await lock.yieldIfWanted(`eval.mjs ${process.argv.slice(2).join(' ')}`, { say: (l) => console.log(l) });
    pausing = null;
  })());
  await Promise.all(Array.from({ length: Math.max(1, Math.min(jobs, queue.length)) }, async () => {
    while (queue.length && !stopped) {
      if (pausing || lock.wanted()) { await pause(); continue; }
      // (a component read is a piece of work: until one is, a slot just taken is not given up, lock.mjs worked)
      running++; try { await one(queue.shift()); } finally { running--; lock.worked(); }
    }
  }));
  if (untimed.length) console.log(`read with no ceiling, no whole read of its contract timed: ${untimed.sort(byCodePoint).join(', ')}`);
  // what the read cache answered over the run, one line (each reading says its own on a stdout no one sees)
  { const l = cacheLine(cached, `${label} ${leg}`); if (l) console.log(l); }
  // the run's refusals, its own line: findings about components, never counted as the run broken
  // (--outcomes <file>: each component's refusal, its kind and message, as JSON, for the land's gate; the one format of them)
  if (outcomes) fs.writeFileSync(outcomes, JSON.stringify(refusals));
  const refused = kinds.filter(Boolean);
  if (refused.length) { const by = {}; for (const k of refused) by[k] = (by[k] || 0) + 1; console.log(`${refused.length} of ${kinds.length} refused as findings (exit 3): ${Object.entries(by).sort((a, b) => b[1] - a[1] || byCodePoint(a[0], b[0])).map(([k, n]) => `${k} ${n}`).join(', ')}`); }
  // (whether three failures in a row stopped it: --refresh reads no leg after one that stopped)
  return { stopped };
}

/* --refresh: every stale reading on the self, second and browser legs read again, the leg's components at once, and
   each said by what came back: the same rows (the reading current again, stamped with today's inputs and reader), other
   rows (a change for --check and --accept to weigh), or still not current (with why). A reading is stale by its
   fingerprint (the reader's code, its inputs, its contract, Chrome, the build), which says what might have moved, not
   that its rows did: after a toolkit landing that touched the reader, every reading is stale and nearly all read back
   the same. The self and second legs read through the read cache (read-cache.mjs), so a change to how the page's
   answers are interpreted re-reads with no Chrome; the browser leg reads through Chrome. A reading read by an older
   reader's code (olderCode) is taken as stale here, so its rows are held to the new ones. The Figma leg is the draw's
   (--draw), never refreshed here. Returns { measure, still (readings still not current), stopped }; the command exits 1
   where any is still not current or a leg stopped. */
// (the components on a leg whose reading is stale, as measured with { older: true })
export const dueOf = (cs) => Object.entries(cs || {}).filter(([, x]) => x.rows && x.stale).map(([c]) => c);
/* Each read-again component by what came back: { same, changed, still }, `was` and `now` a leg's measure before and
   after; the same only where every field the counts and verdicts read is (COUNTED). Tested by test-eval.mjs. */
const COUNTED = ['rows', 'left', 'lacks', 'predicted', 'cut', 'assisted', 'skippedCombinations'];
export function refreshed(was, now, due) {
  const out = { same: [], changed: [], still: [] };
  for (const c of due) {
    const a = (was || {})[c] || {}, b = (now || {})[c] || {};
    if (b.stale || !b.rows) out.still.push(`${c} (${b.stale || b.skipped || 'not measured'})`);
    else if (a.rows && COUNTED.every((k) => JSON.stringify(a[k]) === JSON.stringify(b[k]))) out.same.push(c);
    else out.changed.push(`${c} (${a.rows ? a.rows.length : 'no'} → ${b.rows.length} rows)`);
  }
  return out;
}
export const REFRESH_LEGS = ['self', 'second', 'browser'];
export async function refresh(where, label, only = [], { legs = REFRESH_LEGS, jobs = 4, read = readSelf, today = todayBuilt, say = console.log } = {}) {
  const now = async () => measure(where, only, await today(label, where, only, () => {}), { legs: REFRESH_LEGS, older: true });
  let m = await now(), still = 0;
  // (in this order: a second reading goes round from the first, so one the self leg reads again is due after it)
  for (const leg of REFRESH_LEGS.filter((l) => legs.includes(l))) {
    const due = dueOf(m.legs[leg]);
    if (!due.length) { say(`${label} ${leg}: nothing stale`); continue; }
    const t0 = Date.now(), was = m.legs[leg];
    const ran = await read(where, label, due, leg === 'second', { jobs, browser: leg === 'browser' });
    m = await now();
    const r = refreshed(was, m.legs[leg], due), s = Math.round((Date.now() - t0) / 1000);
    still += r.still.length;
    say(`${label} ${leg}: ${due.length} stale read again in ${Math.floor(s / 60)}m${String(s % 60).padStart(2, '0')}s: ${r.same.length} the same rows, current again; ${r.changed.length} other rows${r.changed.length ? ` (${r.changed.join(', ')})` : ''}; ${r.still.length} still not current${r.still.length ? ` (${r.still.join('; ')})` : ''}`);
    // (a leg stopped by three failures in a row is the run broken: the legs after it are not read on top of it)
    if (ran && ran.stopped) { say(`${label} ${leg}: stopped after three failures in a row; the legs after it not read`); return { measure: m, still, stopped: true }; }
  }
  return { measure: m, still, stopped: false };
}

/* The self leg read twice: a reading that is not the same both times is a measure that cannot be trusted. Returns the
   exit code: 1 where any differs or was not read. */
export async function readTwice(where, label, only, opts) {
  const dir = path.join(where.projectDir, 'round-trip', 'self', 'from-code');
  // a reading less what every run changes (its date, its seconds; shared/output.mjs writeReport's volatile fields)
  const snap = () => Object.fromEntries(contracts(where).filter(({ folder }) => !only.length || only.includes(folder)).map(({ folder }) => { try { const { at, seconds, ...r } = JSON.parse(fs.readFileSync(path.join(dir, `${folder}.json`), 'utf8')); return [folder, JSON.stringify(r)]; } catch { return [folder, null]; } }));
  // each pass starts with no readings, so one that fails is missing, never the last pass's file compared with itself
  const clear = () => { for (const f of Object.keys(snap())) fs.rmSync(path.join(dir, `${f}.json`), { force: true }); };
  // both passes read through Chrome (no read cache, read-cache.mjs): it is Chrome's readings this holds to each other
  const was = process.env.TOOLKIT_READ_CACHE; process.env.TOOLKIT_READ_CACHE = 'off';
  // (each component's last seconds, taken before the first clear: they order both passes)
  const took = Object.fromEntries(Object.keys(snap()).map((f) => [f, lastSeconds(path.join(dir, `${f}.json`))]));
  let first, second;
  try {
    clear(); await readSelf(where, label, only, false, { ...opts, took }); first = snap();
    clear(); await readSelf(where, label, only, false, { ...opts, took }); second = snap();
  } finally { if (was === undefined) delete process.env.TOOLKIT_READ_CACHE; else process.env.TOOLKIT_READ_CACHE = was; }
  const differ = Object.keys(first).filter((f) => first[f] === null || second[f] === null || first[f] !== second[f]);
  for (const f of differ) console.log(`  ${f}: ${first[f] === null || second[f] === null ? 'not read' : 'read differently the second time'}`);
  // (each reading read the same both times is marked so on its taken.json entry, the one place that already says what a
  // reading was taken from, by its own key: a reading that is not the one marked is not trusted (staleToday), whatever
  // read it since; status.mjs --meets S2 reads it)
  markRepeated(where.projectDir, Object.keys(first).filter((f) => !differ.includes(f)), dir);
  console.log(`${label} self, read twice: ${Object.keys(first).length - differ.length} of ${Object.keys(first).length} the same both times`);
  return differ.length || process.exitCode ? 1 : 0;
}

/* The rounds ledger: each --projects run appends, per library, one line per leg it measured to the projects root's
   <home>/round-trip/rounds.jsonl, beside accepted.json and committed with it, the trend of the Aim across rounds. A line: { commit (the toolkit's), date, library, leg, same, strictly (null where no
   reading is tagged), apartFromGaps and gapsByKind (S2's tier, isSameApartFromGaps, and its gaps by kind; null and none
   where strictly is), measured (not stale), stale, of (components on the leg), definition (the strict rule's version),
   mechanisms (the top five by roundMechanisms: key, strict, same, components), sameSet and setAsideSet (the components
   counted in same and setAside, by folder), strictSet (those counted in strictly) and staleSet (those stale, so not known either way; neither where no reading is tagged) }. Pure: lines from a measure. */
export const roundsFile = (projectDir) => path.join(projectDir, 'round-trip', 'rounds.jsonl');
/* The legs today's inputs could not be checked for, with why: { leg: why }. A line for such a leg says so (`unchecked`). */
export const uncheckedLegs = (today = {}) => ({ ...(today.selfUnchecked && { self: today.selfUnchecked, second: today.selfUnchecked }), ...(today.browserUnchecked && { browser: today.browserUnchecked }), ...(today.figmaUnchecked && { figma: today.figmaUnchecked }) });
export function roundLines(label, { legs }, { commit, date, top = 5, unchecked = {} }) {
  return Object.entries(legs).flatMap(([leg, cs]) => {
    const m = Object.values(cs).filter((x) => x.rows);
    if (!m.length) return [];
    const fresh = m.filter((x) => !x.stale), tagged = m.some((x) => !x.untagged);
    const by = Object.fromEntries(measuredIn(cs).map(([c, x]) => [c, mechanismEntries(x)]).filter(([, e]) => e.length));
    // (and the components the same once what the library itself holds back is set aside, the library tier, with those
    // rows counted by the fact or gap that sets each aside: the strict count stands beside it, never replaced; all three
    // over the same readings, a stale one in none, as isSame and isSameApartFromLibrary count it)
    const aside = {};
    for (const x of fresh) for (const r of x.left || []) if (LIBRARY.has(r.gap)) aside[r.gap] = (aside[r.gap] || 0) + 1;
    // (and which components those are, by folder, so a later round names the one that flipped: roundFlips)
    const named = (test) => Object.entries(cs).filter(([, x]) => x.rows && test(x)).map(([c]) => c).sort(byCodePoint);
    // (and, beside strictly, the components the same apart from named gaps, S2's tier, with those gaps counted by kind
    // over the components it counts: null where strictly is)
    const gaps = {};
    for (const x of m.filter((y) => isSameApartFromGaps(y))) {
      for (const u of x.unsaid || []) gaps[u.kind] = (gaps[u.kind] || 0) + 1;
      // (and the rows of a kind the list sets aside itself, text-width-rounded)
      for (const k of x.kinds || []) if (k && k !== 'generator-unsaid' && Object.hasOwn(NAMED_GAPS, k)) gaps[k] = (gaps[k] || 0) + 1;
    }
    return [{ commit, date, library: label, leg, same: m.filter(isSame).length, strictly: tagged ? m.filter(isStrict).length : null, apartFromGaps: tagged ? m.filter((y) => isSameApartFromGaps(y)).length : null, ...(tagged && { gapsByKind: gaps }), setAside: m.filter(isSameApartFromLibrary).length, setAsideRows: aside, sameSet: named(isSame), setAsideSet: named(isSameApartFromLibrary), measured: fresh.length, stale: m.length - fresh.length, of: Object.keys(cs).length, definition: DEFINITION_VERSION,
      mechanisms: mechanisms(by).slice(0, top).map((g) => ({ key: g.key, strict: g.finishes, same: g.finishesSame, components: g.components })), ...(unchecked[leg] && { unchecked: [unchecked[leg]] }),
      // (a self or second line names each reading it counted by its own key: --meets holds the readings judged today to them)
      // (and those counted strictly, by folder as sameSet is, and those stale, on a held-out line too: measure.mjs holds each unit
      // to the last line that knew it, one stale or not read told from one fallen; and each short of it, by name and why: notStrictOf)
      ...(tagged && { strictSet: named(isStrict), staleSet: named((x) => x.stale), notStrict: notStrictOf(Object.entries(cs)) }),
      // (and how many of those hold a part compared by its share of a parent of another size, and by how much: said beside the
      // share, since nothing states a bound for it)
      ...((leg === 'self' || leg === 'second') && { restated: restatedIn(fresh), read: Object.fromEntries(Object.entries(cs).filter(([, x]) => x.rows).map(([c, x]) => [c, x.reading || null]).sort(([a], [b]) => byCodePoint(a, b))) }) }];
  });
}
/* A report's round lines (--diff --round): one per leg (roundLines), or, given the ledger sets of a run with --held-out
   (ledgerSets), each set its own lines as a draw's are (setLines: `partial` where the set was not measured whole), the
   held-out set's marked `set` and without a Figma line, the held-out Figma reading being the draw's alone. Pure. */
export const reportRoundLines = (label, m, at, sets = null) => (!sets ? roundLines(label, m, at)
  : setLines(sets, (names, set) => roundLines(label, { legs: Object.fromEntries(Object.entries(m.legs).filter(([leg]) => !set || leg !== 'figma').map(([leg, cs]) => [leg, Object.fromEntries(Object.entries(cs).filter(([c]) => names.includes(c)))])) }, at).map(({ notStrict, ...l }) => (set ? { ...l, set } : { ...l, ...(notStrict && { notStrict }) }))));
/* The round a report appends (--diff --round): reportRoundLines over the sets the library's files put the scope in
   (ledgerSets, librarySets) where the run took --held-out (`held`), else one line per leg as before. */
export const reportRound = (where, label, m, at, scope, held, before = null) => reportRoundLines(label, withKinds(where, withReadings(where.projectDir, m, before)), at, held ? ledgerSets(scope, librarySets(where.projectDir, contracts(where).map(({ folder }) => folder), held)) : null);
/* Whether --held-out is refused: it goes beside --panel, and only on a draw, a self or second read, or a round
   (--diff --round); a plain report, a diff with no round, --browser or --refresh would fold the held-out set into the
   panel's headline. Pure. */
export const heldOutRefused = ({ heldOut, panel, into, self, second, showDiff, round }) => !!heldOut && !(panel && (into || self || second || (showDiff && round)));
/* The toolkit's commit a round was measured on, or null outside a checkout. */
export const toolkitCommit = () => { try { return execFileSync('git', ['-C', HERE, 'rev-parse', 'HEAD'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch { return null; } };

/* A measuring leg's step and a project's round step, as eval.mjs takes them: the one spelling --projects and
   measure.mjs both run. `how`: --changed (a component whose inputs are its last reading's keeps it) or --twice (the self
   leg read twice, held to repeat). */
export const legArgs = (p, leg, jobs, how) => ['--project', p, `--${leg}`, '--panel', '--held-out', ...(how ? [how] : []), '--jobs', String(jobs)];
export const roundArgs = (p) => ['--project', p, '--panel', '--held-out', '--diff', '--round'];
/* Every project's panel measured in turn (--projects): per project each leg (--self, then --second, each --changed) and then --diff, each
   its own eval.mjs process, so each measuring leg takes the lock and lets it go, and a queued bin/land gets in between. Each
   step is logged `== HH:MM <args>` before and `== rc N` after; three failures in a row (rc 2 or more) stop the run.
   run(args) → its exit code; say(line) logs. Returns 1 when any step returned 2 or more (stopped or not), else 0. */
/* Whether an eval.mjs or write.cjs run failed: at 2 or more (an error, a crash included: eval.mjs's process handlers); its 1
   is findings (eval) or a component or more not derived (write.cjs), never a failure. runAll, drawAll and measure.mjs read it. */
export const stepFailed = (rc) => rc >= 2;
export async function runAll(projects, legs, { run, say, jobs = 4, now = () => new Date() }) {
  const hhmm = () => now().toTimeString().slice(0, 5);
  let fails = 0, failed = false;
  for (const p of projects) {
    // (each leg --changed: a component whose inputs, the reader's code among them, are its last reading's keeps that
    // reading, the same one --twice holds a second read to)
    // (the held-out set read and lined beside the panel, each its own line: a stage's exit holds both; a library with none
    // reads its panel alone, said)
    for (const args of [...legs.map((l) => legArgs(p, l, jobs, '--changed')), roundArgs(p)]) {
      say(`== ${hhmm()} ${args.join(' ')}`);
      const rc = await run(args);
      say(`== rc ${rc}`);
      if (!stepFailed(rc)) { fails = 0; continue; }
      failed = true;
      if (++fails >= 3) { say('== three failures in a row: stopped'); return 1; }
    }
  }
  say(`== done ${hhmm()}`);
  return failed ? 1 : 0;
}

/* Every project's panel drawn into its draw.scratch (--projects … --draw), through one service started for the run: the
   Desktop Bridge plugin in each open file dials every service in 9223–9232, a running one within 10 s of it appearing
   (its /health discovery), and /exec routes a call by its file, so one service on one free port serves every library,
   with no service swapped and no plugin rerun between them. Each draw is its own eval.mjs (--project <p> --draw <scratch>
   --panel), told the service by TOOLKIT_BRIDGE_PORT, holding its file's lock, its probe refusing a file that is not fit;
   up to `jobs` at once through the bridge (each file is its own plugin, its own socket and its own renderer in Figma),
   one at a time in the cloud. The service is stopped at the end, whatever happened, unless borrowed (serviceForDraw),
   which is left running. targets [{ label, scratch }]; start() → { port, stop, borrowed? } or throws; files(port) → the
   file keys connected there; run(args, env, apart) → exit code; apart(label) → a file for a draw's output while others
   run (asyncStepRunner); say(line) logs. 0 when every draw ended 0, 1 otherwise; three failures in a row (rc 2 or more,
   in the order they end) stop the run: no draw is started after, those running end on their own. */
/* drawAll's service: a running one every scratch file is already connected to, borrowed and left running (the plugin
   never dials one started after it), else one started for the run (startService). → { port, stop, borrowed } */
export async function serviceForDraw(keys, { connected, start }) {
  const near = await connected(keys);
  // (a dashboard started on demand, kept alive while the run lives by connectedService, let go at its end)
  if (near) return { port: near.port, stop: async () => { if (near.onDemand) (await import('../figma-audit/services.mjs')).letGo(near); }, borrowed: true };
  return start();
}

/* Every target's file waited for until it is connected to the service or the wait is out, said: → { want, missing }. */
async function connectedFiles(svc, targets, { files, say, wait, poll, sleep }) {
  const want = targets.map((t) => t.scratch);
  let have = svc.cloud ? want : [];
  for (const t0 = Date.now(); !svc.cloud; await sleep(poll)) {
    try { have = await files(svc.port); } catch { have = []; }
    if (want.every((k) => have.includes(k)) || Date.now() - t0 >= wait) break;
  }
  const missing = targets.filter((t) => !have.includes(t.scratch));
  say(missing.length ? `== not connected after ${wait / 1000} s: ${missing.map((t) => `${t.label}'s ${t.scratch}`).join(', ')}: open it in Figma and run the Desktop Bridge plugin in it` : `== every file connected: ${want.join(', ')}`);
  return { want, missing };
}

/* --adopt-legacy: what this tool recorded in the Desktop Bridge plugin's private plugin data copied to shared, in each
   target's scratch file (to-figma's ADOPT), through the same service a draw uses, which is stopped at the end. The
   copy runs through the bridge only: Figma's cloud cannot read private plugin data. targets [{ label, scratch }];
   start() → { port, stop, borrowed? }; files(port); exec(svc, fileKey, code) → ADOPT's answer. 0 when every file was
   adopted, 1 where one was not connected or refused. */
export async function adoptAll(targets, { start, files, exec, say, wait = 60000, poll = 1000, sleep = (ms) => new Promise((ok) => setTimeout(ok, ms)) }) {
  let svc;
  try { svc = await start(); } catch (e) { say(`no service for the run: ${e.message}`); return 1; }
  let failed = false;
  try {
    const { missing } = await connectedFiles(svc, targets, { files, say, wait, poll, sleep });
    for (const t of targets) {
      if (missing.includes(t)) { failed = true; continue; }
      try {
        const r = await exec(svc, t.scratch, ADOPT);
        say(`${t.label}: ${t.scratch}: ${r.pages} page record(s), ${r.nodes} node mark(s)${r.owner ? ' and the owner claim' : ''} copied to shared plugin data${r.pages + r.nodes + r.owner ? '' : ' (nothing left to copy)'}`);
      } catch (e) { failed = true; say(`${t.label}: ${t.scratch}: not adopted: ${e.message}`); }
    }
  } finally { await svc.stop(); }
  return failed ? 1 : 0;
}

export async function drawAll(targets, { start, files, run, say, extra = [], jobs = 3, apart = null, wait = 60000, poll = 1000, now = () => new Date(), sleep = (ms) => new Promise((ok) => setTimeout(ok, ms)) }) {
  const hhmm = () => now().toTimeString().slice(0, 5);
  let svc;
  try { svc = await start(); } catch (e) { say(`== no service for the run: ${e.message}`); return 1; }
  let failed = false, stopped = null;
  try {
    say(svc.cloud ? `== ${hhmm()} drawing through Figma's cloud: no service, no Figma app` : svc.borrowed ? `== ${hhmm()} the service on port ${svc.port}, every file already connected to it, borrowed (left running)` : `== ${hhmm()} a service for the run on port ${svc.port}`);
    // every file waited for until it is connected or the wait is out; one still missing then is its draw's probe's to refuse
    // (in the cloud, none is waited for: each draw asks the cloud's sign-in itself)
    await connectedFiles(svc, targets, { files, say, wait, poll, sleep });
    // up to `jobs` libraries drawn at once through the bridge, each into its own file (drawTargets refuses two on one, and
    // each draw holds its file's lock besides): the service routes each call by its file and each file's plugin answers
    // its own; each draw's output goes to a log of its own (apart(label)) while it runs, whole into the run's when it ends.
    // In the cloud, one at a time: each draw is its own session there, never run side by side
    const width = svc.cloud ? 1 : Math.max(1, Math.min(jobs, targets.length)), queue = [...targets];
    let fails = 0;
    const lane = async () => {
      for (let t; !stopped && (t = queue.shift());) {
        const args = ['--project', t.label, '--draw', t.scratch, '--panel', '--held-out', ...extra];
        const own = width > 1 && apart ? apart(t.label) : null;
        say(`== ${hhmm()} ${args.join(' ')}${own ? ` (its output in ${own} until it ends)` : ''}`);
        const rc = await run(args, svc.cloud ? {} : { TOOLKIT_BRIDGE_PORT: String(svc.port) }, own);
        say(`== rc ${rc}${width > 1 ? ` (${t.label})` : ''}`);
        if (rc !== 0) failed = true;
        // (a stop lets the draws running end on their own: one killed mid-drawing would leave its file held)
        if (rc === ACCOUNT_RC) { if (!stopped) say(`== ${ACCOUNT_SPENT}: stopped`); stopped = true; continue; }
        if (!stepFailed(rc)) { fails = 0; continue; }
        if (++fails >= 3 && !stopped) { stopped = true; say('== three failures in a row: stopped'); }
      }
    };
    await Promise.all(Array.from({ length: width }, lane));
  } finally {
    await svc.stop();
    if (!svc.borrowed && !svc.cloud) say(`== service on port ${svc.port} stopped`);
  }
  if (stopped) return 1;
  say(`== done ${hhmm()}`);
  return failed ? 1 : 0;
}

/* A service started for a run (drawAll's start): this checkout's server.mjs, --transient (the bridge only: no site, no
   filing, nothing watched, every route but the drawing's refused), serving a scratch folder of its own (an empty
   `audit` in the system temp folder, removed when it stops), never a project's records, since a draw needs only the
   bridge; on a port of `ports` (the bridge's range) that no registered project
   claims (`claimed`: one mid-restart has nothing listening for a few seconds) and that is free on every interface. It is
   started over an IPC channel, so it exits when this process does, however it ends (server.mjs's parent-disconnect
   exit), and its output goes to `log`. A port lost in a race is let go and the next tried, as onFreePort does: the
   service exiting before it answers (a console MCP bound it first: EADDRINUSE), or answering with [::1] held by
   another (`loopback6Clash`, where the plugin's `localhost` would reach that one). At most `tries` ports. Resolves with
   { port, stop, data } once it answers /status for its folder; stop() ends it and removes the folder. `free`, `spawn`,
   `status` and `sweepList` (the running services, for the sweep) are the tests'. */
export async function startService({ sweepList = null, log = null, ports = Array.from({ length: 10 }, (_, i) => 9223 + i), claimed = new Set(), free = null, spawn = spawnChild, status = null, tries = 3, timeout = 30000, poll = 250, settle = 500, sleep = (ms) => new Promise((ok) => setTimeout(ok, ms)) } = {}) {
  const isFree = free || (await import('../shared/free-port.mjs')).isFree;
  const { statusOf } = await import('../figma-audit/services.mjs'), { samePath } = await import('../shared/real-path.mjs');
  const ask = status || ((port) => statusOf({ port }));
  const tmp = (await import('node:os')).tmpdir();
  // (scratch folders an earlier run left, killed before its service could remove its own, swept first: any no running
  // service serves from)
  sweepScratch(tmp, sweepList || (await import('../figma-audit/services.mjs')).running);
  const scratch = fs.mkdtempSync(path.join(tmp, 'eval-draw-bridge-')), auditDir = path.join(scratch, 'audit');
  fs.mkdirSync(auditDir);
  // (whose run it is: a sweep by another run leaves it while this one lives)
  fs.writeFileSync(path.join(scratch, 'run.pid'), String(process.pid));
  const tidy = () => fs.rmSync(scratch, { recursive: true, force: true });
  process.on('exit', tidy);
  const done = () => { process.off('exit', tidy); tidy(); };
  const lost = [];
  for (const port of ports.filter((p) => !claimed.has(Number(p)))) {
    if (lost.length >= tries) break;
    if (!(await isFree(port))) continue;
    const out = log ? fs.openSync(log, 'a') : 'ignore';
    const child = spawn(process.execPath, [path.join(HERE, '..', 'figma-audit', 'server.mjs'), '--data', auditDir, '--port', String(port), '--transient'], { stdio: ['ignore', out, out, 'ipc'], env: process.env });
    let exited = null;
    child.on('exit', (code, signal) => { exited = code ?? signal ?? 'gone'; });
    const kill = () => { try { child.kill('SIGTERM'); } catch { /* gone */ } };
    process.on('exit', kill);
    const stop = async () => {
      process.off('exit', kill);
      if (exited == null) { kill(); for (let i = 0; i < 40 && exited == null; i++) await sleep(125); if (exited == null) try { child.kill('SIGKILL'); } catch { /* gone */ } }
      if (typeof out === 'number') try { fs.closeSync(out); } catch { /* closed */ }
    };
    let why = null;
    for (const t0 = Date.now(); ; await sleep(poll)) {
      if (exited != null) { why = `the service on ${port} exited (${exited}) before it answered`; break; }
      let st = null; try { st = await ask(port); } catch { /* not up yet */ }
      if (st && st.data && samePath(st.data, auditDir)) {
        // [::1] is bound just after 127.0.0.1: asked again once that has settled
        await sleep(settle);
        try { st = await ask(port); } catch { /* said below */ }
        if (exited != null) { why = `the service on ${port} exited (${exited})`; break; }
        if (st && st.loopback6Clash) { why = `[::1]:${port} is another's (${st.loopback6Clash})`; break; }
        // (the IPC channel left referenced would keep this process alive after its work: the child ends with it anyway)
        if (child.channel && child.channel.unref) child.channel.unref();
        if (child.unref) child.unref();
        return { port, data: auditDir, stop: async () => { await stop(); done(); } };
      }
      if (Date.now() - t0 >= timeout) { await stop(); done(); throw new Error(`the service on port ${port} did not answer in ${timeout / 1000} s${log ? `: see ${log}` : ''}`); }
    }
    await stop();
    lost.push(why);
  }
  done();
  throw new Error(`${lost.length ? `${lost.join('; ')}; ` : ''}no other port of ${ports[0]}–${ports.at(-1)} is free and unclaimed (a console MCP per Claude session, a service per project): close a session that holds one${log ? ` (the service's log: ${log})` : ''}`);
}

/* The run's scratch folders (`<temp>/eval-draw-bridge-*`) an earlier run left, removed as the next starts. Only what is
   plainly such a folder and plainly left: a real directory (never a symlink, whose target a removal would reach), owned
   by this user, older than `minAge` (one made a moment ago may not be in the process list yet), whose run's pid marker
   (`run.pid`) names no live process, and that no running service serves from. The name in `tmp` is removed, never a
   resolved path, and a removal that fails is passed over: a sweep never fails a run. list() → the running services
   ({ data }); `now`, `alive` and `rm` are the tests'. */
export function sweepScratch(tmp, list, { minAge = 60000, now = Date.now(), alive = (pid) => { try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } }, rm = fs.rmSync } = {}) {
  let names = [];
  try { names = fs.readdirSync(tmp).filter((n) => /^eval-draw-bridge-/.test(n)); } catch { return; }
  if (!names.length) return;
  let used = [];
  try { used = list().map((x) => { try { return fs.realpathSync(x.data); } catch { return x.data; } }); } catch { return; }
  const uid = typeof process.getuid === 'function' ? process.getuid() : null;
  for (const n of names) {
    const at = path.join(tmp, n);
    let st; try { st = fs.lstatSync(at); } catch { continue; }
    if (!st.isDirectory() || st.isSymbolicLink() || (uid != null && st.uid !== uid) || now - st.mtimeMs < minAge) continue;
    let pid = null; try { pid = Number(fs.readFileSync(path.join(at, 'run.pid'), 'utf8').trim()) || null; } catch { /* no marker */ }
    if (pid && alive(pid)) continue;
    let real = at; try { real = fs.realpathSync(at); } catch { /* as named */ }
    if (used.some((d) => d === real || d.startsWith(real + path.sep))) continue;
    try { rm(at, { recursive: true, force: true }); } catch { /* left for the next sweep */ }
  }
}

/* A step of --projects … --draw, run without blocking (drawAll awaits it), so the signal handlers stay live while a
   draw runs, and several run at once. Each step leads a process group of its own (detached), and kill() signals every
   running step's group: a step's own children (to-figma, run by execFileSync) are stopped with it, never left drawing
   with the lock let go. `apart`: a file of the step's own, its output written there as it runs (steps side by side never
   interleave), then appended whole to the run's log (fd, else the terminal) and removed when it ends. */
export const asyncStepRunner = (fd, spawn = spawnChild) => {
  const running = new Set();
  const r = (args, env = null, apart = null) => new Promise((ok) => {
    const own = apart ? fs.openSync(apart, 'a') : null, out = own ?? fd ?? 'inherit';
    const c = spawn(process.execPath, [path.join(HERE, 'eval.mjs'), ...args], { cwd: path.resolve(HERE, '../..'), stdio: ['ignore', out, out], detached: true, ...(env && { env: { ...process.env, ...env } }) });
    running.add(c);
    let ended = false;
    const end = (code) => {
      if (ended) return; ended = true; running.delete(c);
      if (own != null) {
        fs.closeSync(own);
        try { const text = fs.readFileSync(apart); if (fd == null) process.stdout.write(text); else fs.writeSync(fd, text); fs.rmSync(apart, { force: true }); } catch { /* left where it is, named in the run's log */ }
      }
      ok(code);
    };
    c.on('exit', (code) => end(code ?? 2));
    c.on('error', () => end(2));
  });
  r.kill = (sig = 'SIGTERM') => { for (const c of running) { try { process.kill(-c.pid, sig); } catch { try { c.kill(sig); } catch { /* gone */ } } } };
  return r;
};

/* SIGINT, SIGTERM and SIGHUP end the run through process.exit, so its exit handlers stop the service and remove its
   folder (without a handler a signal ends node with no 'exit'), every step running stopped first. */
export function exitOnSignals(run = null, proc = process) {
  for (const [sig, n] of [['SIGINT', 2], ['SIGTERM', 15], ['SIGHUP', 1]]) proc.on(sig, () => { try { if (run && run.kill) run.kill('SIGTERM'); } catch { /* gone */ } proc.exit(128 + n); });
}

/* The ports a run's service must not take: every running service's but a test's, and every always-on project's (one
   whose block says `publish`), under this run's projects root and the default one (the login item serves the default
   root's): an always-on service restarting has nothing listening for a few seconds, and a run that took its port then
   would leave it failing to bind until the run ends. Any other project's dashboard runs on demand (dashboards.mjs), so
   its port is free while it is stopped; opened during the run, it says its port is held. `projects` and `list` are
   the tests'. */
export function claimedPorts(projects = req('../snapshot/projects.cjs'), list = null) {
  const out = new Set();
  const read = () => { for (const h of projects.homes()) { const w = projects.layout(null, h.name); if (w && !w.error && w.port && w.publish) out.add(Number(w.port)); } };
  read();
  const was = process.env.TOOLKIT_PROJECTS_ROOT;
  if (was !== undefined) { delete process.env.TOOLKIT_PROJECTS_ROOT; try { read(); } finally { process.env.TOOLKIT_PROJECTS_ROOT = was; } }
  try { for (const x of (list || (() => []))()) if (x.port && !x.test) out.add(Number(x.port)); } catch { /* no listing: the projects' ports still held */ }
  return out;
}

/* --projects … --draw's libraries: each project's draw.scratch and panel, or why one cannot be drawn. targetOf(label) →
   { panel } and drawFacts' (draw-target.mjs), or { error }. { targets: [{ label, scratch }] } or { error }. */
export function drawTargets(labels, targetOf) {
  const bad = [], targets = [];
  for (const label of labels) {
    const t = targetOf(label);
    const no = t.error || drawTargetRefusal({ into: t.scratch, ...t });
    if (no) { bad.push(no.startsWith(`${label}: `) ? no : `${label}: ${no}`); continue; }
    if (!t.panel) { bad.push(`${label}: no panel to draw: make one with eval.mjs --project ${label} --make-panel 30`); continue; }
    targets.push({ label, scratch: t.scratch });
  }
  const dup = targets.find((t, i) => targets.findIndex((u) => u.scratch === t.scratch) !== i);
  if (dup) bad.push(`${dup.label}: its draw.scratch ${dup.scratch} is another library's in this run too`);
  return bad.length || !labels.length ? { error: bad.join('\n') || PROJECTS_USAGE } : { targets };
}

/* Whether a run takes a measuring slot: every long leg does, but a draw through Figma's cloud alone, which waits on
   Figma and spends next to no CPU here (2.3 CPU-seconds over 44 minutes, 2026-12-06), takes none: it held one of the
   machine's slots for hours while two other draws queued. Its file is guarded in Figma itself (one drawing at a time). */
/* What a draw does once its route is chosen (to-figma.mjs chooseRoute): { say, exit, route, release, queue }. A refusal
   says its line and exits 1, nothing drawn. A fallback to the cloud says its line first and sets the route in `env` for
   the rest of the run and its children, so drawRoute agrees; lets go the measuring slot this process took for the bridge
   (TOOLKIT_LOCK_HELD names this pid; a parent's stays its own) where no leg of the run needs it (`legs`, holdsLock with
   the cloud route); and queues behind any other fallback (`queue`): a --projects draw on the bridge runs its lanes side by
   side, and the cloud draws one at a time (drawAll). */
export const routeTaken = (chosen, { env = process.env, pid = process.pid, legs = false } = {}) => {
  if (chosen.refuse) return { say: chosen.said, exit: 1 };
  if (chosen.route !== 'cloud') return { route: 'bridge' };
  env.TOOLKIT_DRAW_ROUTE = 'cloud';
  return { say: chosen.said, route: 'cloud', release: env.TOOLKIT_LOCK_HELD === String(pid) && !legs, queue: true };
};
/* Whether a component draw on the bridge, the probe having passed it with a warning (an import that never answered),
   can fall to the cloud if a drawing's import goes unanswered on its retry too: { cloud: true } or { why }. The route's
   rule is chooseRoute's, asked of a library check failed for the bridge's own cause (as the probe said it before it
   passed it, report 5977a55f); the cloud reaching the file is its first call answering (`trial`), as a cloud run's is.
   `token`: this machine's Figma token, which the cloud's answers are read over. */
export async function cloudFallBack({ env = process.env, token, trial }) {
  const chosen = chooseRoute(env, [{ check: 'library', ok: false, cause: 'plugin', said: 'an import unanswered on its retry too' }]);
  if (chosen.route !== 'cloud') return { why: 'the bridge is asked for by name (TOOLKIT_DRAW_ROUTE=bridge)' };
  if (!token) return { why: 'this machine has no Figma token, which the cloud reads its answers over (bin/set-key figma)' };
  try { await trial(); return { cloud: true }; } catch (e) { return { why: `the cloud's first call in the file failed (${String(e && e.message || e).split('\n')[0]})` }; }
}
export const holdsLock = ({ into, self, second, browser, refreshing, route }) => !!(self || second || browser || refreshing || (into && route !== 'cloud'));
/* A short read, the self or second leg of one component and nothing else: it takes the lock's short slot, or a measuring
   slot free sooner (lock.mjs hold short), so it starts within seconds beside a land's check and panel reads. */
export const shortRead = ({ self, second, into, browser, refreshing, panel, heldOut, mutate, names = [] }) => !!(self || second) && !into && !browser && !refreshing && !panel && !heldOut && !mutate && names.length === 1;
export const PROJECTS_USAGE = 'usage: eval.mjs --projects <label,label…> [--legs self,second] [--jobs N] [--log <file>]\n       eval.mjs --projects <label,label…> --draw [--redraw] [--jobs N] [--log <file>]   each library\'s panel drawn into its draw.scratch, through one service started for the run, N at once (3 unless said, 4 at most)\n       eval.mjs --projects <label,label…> --adopt-legacy   what the Desktop Bridge kept privately copied to shared, in each draw.scratch\n       eval.mjs --projects <label,label…> --offline-figma [--check]   the Figma leg\'s drawing run in Node; --check, the land\'s gate against the base\'s\n       (--log is read from the folder run in; the steps run from the toolkit\'s root, under a lock holder\'s lock if run under one)\n       exits 2 on a usage error, an unknown label or a --log it cannot write, 1 where a step ended with rc 2 or more';
/* --projects' options checked before any step runs: every label a project (labelError(p) → why not, or nothing), the
   legs known, jobs a whole number, the log made absolute against cwd. { error } or { projects, legs, jobs, log }. */
export function projectsOptions({ projects, legs, jobs, log, rest = [] }, { cwd, labelError }) {
  const ps = (projects || '').split(',').filter(Boolean), ls = (legs || 'self,second').split(',').filter(Boolean);
  if (rest.length || !ps.length || !ls.length || ls.some((l) => !['self', 'second'].includes(l)) || (jobs != null && !/^[1-9]\d*$/.test(jobs))) return { error: (rest.length ? `${rest[0]} is not an option here\n` : '') + PROJECTS_USAGE };
  const bad = ps.map((p) => labelError(p)).filter(Boolean);
  if (bad.length) return { error: bad.join('\n') };
  return { projects: ps, legs: ls, jobs: +(jobs || 4), log: log ? path.resolve(cwd, log) : null };
}
/* A step's run(args) → its exit code: this eval.mjs from the toolkit's root, its output to the log (fd) or the terminal,
   and the caller's environment unchanged, TOOLKIT_LOCK_HELD included: under a holder the steps stay under its lock
   (stripped, the first step would wait on it for ever); a plain run has none, so each measuring leg takes the lock and
   lets it go. `env`: what a step adds to it (drawAll's TOOLKIT_BRIDGE_PORT). spawn is spawnSync but in the tests. */
export const stepRunner = (fd, spawn = spawnSync) => (args, env = null) => spawn(process.execPath, [path.join(HERE, 'eval.mjs'), ...args], { cwd: path.resolve(HERE, '../..'), stdio: ['ignore', fd ?? 'inherit', fd ?? 'inherit'], ...(env && { env: { ...process.env, ...env } }) }).status ?? 2;
/* The log opened to append, or why not: { fd } | { error }. */
/* One project's readings for --mechanisms, measured as the report measures them: against today's inputs (todayBuilt,
   which hashes every drawing: minutes, the price of a ranking that never ranks a reading of other inputs), so a reading
   whose inputs moved since is stale, left out of the ranking and never counted the same. `today` is the tests'. */
export async function rankReadings(label, where, panel, legs, today = todayBuilt) {
  const m = measure(where, panel, await today(label, where, panel, () => {}), { legs });
  const out = { asked: 0, by: {}, stale: [], same: [], strict: [], apart: [], held: [], self: legs.includes('self') ? { by: {}, stale: [] } : null };
  // (every component asked, a reading skipped among them: one whose last read failed is not measured, and said so)
  for (const l of legs) out.asked += Object.keys(m.legs[l] || {}).length;
  for (const l of legs) for (const [c, x] of Object.entries(m.legs[l] || {})) {
    const id = `${label}:${c}`;
    if (x.rows && x.stale) { out.stale.push(id); if (l === 'self') out.self.stale.push(id); continue; }
    if (!x.rows) continue;
    out.by[`${id}${legs.length > 1 ? ` (${l})` : ''}`] = mechanismEntries(x);
    if (l === 'self') out.self.by[id] = out.by[`${id}${legs.length > 1 ? ` (${l})` : ''}`];
    if (isSame(x)) out.same.push(id);
    if (isStrict(x)) out.strict.push(id);
    if (isSameApartFromForeign(x)) out.apart.push(id);
    if (isSameApartFromLibrary(x)) out.held.push(id);
  }
  return out;
}
/* What the mutation run's exit says (mutate.mjs): 0 passed; 1 under --check the floor failed; anything else, 1 without
   --check, 2 (a crash) or no status at all, an error that stops the run. */
export const mutateVerdict = (rc, check) => (rc === 0 ? null : rc === 1 && check ? 'floor' : 'error');
export const openLog = (file) => { try { return { fd: fs.openSync(file, 'a') }; } catch (e) { return { error: `cannot write the log ${file}: ${e.code || e.message}` }; } };
