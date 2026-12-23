// figma-screens-repair — scripts/relink-book.js (step 2, exact relinks: what the relink steps share)
// Runs inside the Figma plugin context after the screens prelude, as RELINK, before relink.js, relink-text.js,
// relink-foreign.js and relink-detached.js. Every layer the finder names for a step ends as one row, done or offered with a why, whatever
// happens on the way: a miss, a hang, the call's deadline, a throw.
//   account(screen, key, name, named, work) → { id, screen, [name]: [row], offered: [row], ...what `work` returns }
//     `named` the finder's findings; `work(book)` settles each with book.done(finding, row) or book.offer(finding, row, gap) or book.offering(finding, row)(why, gap),
//     the last word standing; one it never settled is offered, with why. `gap`, true where the offer is made because something
//     could not be read or reached, or the words of it where they are not the row's `why`: listed in `unstated`, never in the row.
//     book.unread(at, kind, why): the same for what is no row's why, a row planned all the same
//   importer(load, ms, what) → get(key) → { value } | { why, gap: true, hung? }: each key loaded once, held to `ms` and the call's
//     time; the first that hangs is the last waited for (figma-fact:import-variable-hangs-without-library)
//   finds(find) → the finder's findings, held to the call's time: a layer that never answers throws LATE, so the screen is
//     one row to run again and the rows before it are kept (report 3357aa0a). With no deadline set nothing holds it
//   shown(row) → what an offered row was offered on, as one string; pickOf(picks, rule, row) → { take, name? } the person's
//     pick for that layer (offers.mjs picksOf: rule|layer|field → { take, name, shown }), { stale } where it shows something else now, or null
//   kept(picks, rule, row) → whether the person said to keep that layer: no step relinks one, whatever it shows since. A keep
//     given on a field (a value) holds for that field, any other for the whole layer in every step, save a field given its own
//     pick, the nearer answer; KEPT, why
//   holds(picks, node) → why a layer cannot be swapped away: it or one inside it was answered "keep", else null
//   listed(rule, row) → [layer, what it takes], how a dry run's planned row is known again: by its name and collection, `take` its key
//     and `mark` the value or look it brings, null for a row that says no `take`, never an approval; unlisted(opts, rule, row) → why a
//     write may not make that change: `opts.approved` (session.mjs approvedRelinks, this screen's) lacks it, else null. A
//     dry run, or a step run with no `approved`, is held to nothing here
//   unused(picks, id, rows) → the picks given on this screen's layers that no row of the run speaks for, each with why
//   within(load, ms), held to the call's time too, over(), said(error), LATE, MOVED
//   asked(ask, ms) → { value } | { why }: a read whose miss is said, late or refused in its own words
//   layerOf(screen, id, ms) → { value } | { why }: a finding's layer, by its id or, where Figma does not give it, on the screen
//   late() → whether anything since it was last asked was not read in time, an import the library never answers left out
//     (it is no fault of the call's): the step's row says `late`, and a dry run tries that step once more (session.mjs)
//   held(ask, ms, tidy) → one answer of Figma's, waited for so: one that never comes throws, `late`, in words. `tidy`, a write being
//     put back: it may use the time spared for that too

const SPARE_MS = 10000;
const LATE = "not reached in the call's time: run again";
// (a person edits while a run judges: what was judged is read again right before its write, and offered where it moved)
const MOVED = "not judged: changed while it was being judged, run again";
const said = (e) => String((e && e.message) || e).slice(0, 160);
// (the deadline the service gives a run, less the time to tidy up, as screens-walk.js overTime takes it)
const timeLeft = () => (globalThis.__toolkitDeadline ? globalThis.__toolkitDeadline - SPARE_MS - Date.now() : Infinity);
// (a wait cut to that deadline and run out has reached it: its timer can fire a moment before the clock says so)
let spent = null, missed = false;
const over = () => { const is = timeLeft() <= 0 || (spent !== null && spent === globalThis.__toolkitDeadline); if (is) missed = true; return is; };
const late = () => { const was = missed; missed = false; return was; };

async function within(load, ms, spare = 0) {
  // (no limit of either kind: a timer takes no Infinity, it fires at once)
  const rest = timeLeft() + spare, by = globalThis.__toolkitDeadline;
  if (Math.min(ms, rest) === Infinity) return load();
  let timer; const late = new Promise((_, no) => { timer = setTimeout(() => { if (rest <= ms && !spare) spent = by; no(Object.assign(new Error("timed out"), { late: true })); }, Math.max(0, Math.min(ms, rest))); });
  try { return await Promise.race([load(), late]); } finally { clearTimeout(timer); }
}

const held = (ask, ms, tidy) => within(ask, ms, tidy ? SPARE_MS : 0).catch((e) => { if (e && e.late) missed = true; throw e && e.late ? Object.assign(new Error(over() ? LATE : "Figma did not answer in time"), { late: true }) : e; });
const asked = (ask, ms) => held(ask, ms).then((value) => (value ? { value } : { why: "Figma gives nothing for its id", none: true }), (e) => ({ why: said(e) }));
async function layerOf(screen, id, ms) {
  const was = missed, got = await asked(() => figma.getNodeByIdAsync(id), ms), here = got.value ? null : screen.findOne((x) => x.id === id);
  if (here) { missed = was; return { value: here }; }   // (found after all: nothing was missed)
  return got.value ? got : { why: got.none ? "its layer can no longer be found" : "not judged: its layer cannot be read: " + got.why };
}

const finds = async (find) => { try { return (await within(find, Infinity)).findings; } catch (e) { if (e && e.late) missed = true; throw e && e.late ? new Error(LATE + "; if it is late again, a component on this screen does not answer") : e; } };

function importer(load, ms, what) {
  const kept = new Map(), HUNG = "the library's " + what + " could not be imported, Figma did not answer: enable the library in this file (Assets → Libraries), or, where it is enabled, wait, then run again";
  let hung = false;
  return async (key) => {
    if (kept.has(key)) return kept.get(key);
    if (hung) return { why: HUNG, gap: true, hung: true };
    const wait = Math.min(ms, timeLeft());
    if (wait <= 0) { missed = true; return { why: LATE, gap: true }; }
    let got;
    try { const value = await within(() => load(key), wait); got = value ? { value } : { why: "could not be imported: nothing came back", gap: true }; }
    catch (e) {
      // (cut short by the call's own time, nothing is known of the library)
      if (e && e.late) { if (wait < ms) { missed = true; return { why: LATE, gap: true }; } hung = true; return { why: HUNG, gap: true, hung: true }; }
      got = { why: "could not be imported: " + said(e), gap: true };
    }
    kept.set(key, got);
    return got;
  };
}

async function account(screen, key, name, named, work) {
  const settled = new Map();
  const book = { done: (f, row) => settled.set(f, { done: true, row }), offer: (f, row, gap) => settled.set(f, { done: false, row, gap }) };
  // (one finding's own offer: each why goes on the row it was made with)
  book.offering = (f, row) => (why, gap = false) => book.offer(f, { ...row, why }, gap);
  // (a thing the step could not read that is no row's why)
  // (once, however many rows of the layer asked)
  const beside = new Map();
  book.unread = (at, kind, why) => beside.set([at, kind, why].join("|"), { at, kind, why });
  let end, why = "not reached: the step ended before it";
  try { end = await work(book); } catch (e) { why = "not judged: " + said(e); end = { left: { key, why } }; }
  const rows = named.map((f) => settled.get(f) || { done: false, gap: true, row: { key, layer: f.path, id: f.id, ...(f.prop && { field: f.prop }), ...(["variable", "text style"].includes(f.what) && { what: f.what }), ...(f.what === "text style" && { field: f.what }), why } });
  const open = rows.filter((r) => !r.done), offered = open.map((r) => r.row);
  // (an offer the person picks from is no gap; one made because something could not be read or reached is)
  const gaps = open.filter((r) => r.gap).map(({ row: r, gap }) => ({ at: r.id, kind: r.field || r.what || "layer", why: gap === true ? r.why : gap })).concat([...beside.values()]);
  return { id: screen.id, screen: screen.name, [name]: rows.filter((r) => r.done).map((r) => r.row), offered, unstated: { gaps, assisted: {} }, ...end };
}

// (`mark` stands for every difference of a part, those past the eighth too; of several judged options, each by its key)
const judged = (row) => { const all = (row.candidates || []).filter((c) => c && c.key).map((c) => [c.key, c.mark || null, c.lost || null]); return all.length ? all : undefined; };
const shown = (row) => JSON.stringify([row.type, row.value, row.scope, row.modes, row.look, row.from, row.to, row.mark ? undefined : row.differs, row.mark, row.lost, judged(row)].map((x) => (x === undefined ? null : x)));
function pickOf(picks, rule, row) {
  const p = (picks || {})[[rule, row.id, row.field || ""].join("|")];
  return !p ? null : p.shown === shown(row) ? { take: p.take, name: p.name } : { stale: "the layer has changed since the pick was made: rank it again" };
}

const KEPT = "kept as it is, as picked";
// (a pick's key, read back: a layer's id holds no "|")
const keepsOf = (picks) => Object.entries(picks || {}).filter(([, p]) => p.take === "keep").map(([k]) => { const [rule, id, field] = k.split("|"); return { rule, id, field }; });
function kept(picks, rule, row) {
  const own = (picks || {})[[rule, row.id, row.field || ""].join("|")];
  return own ? own.take === "keep" : keepsOf(picks).some((k) => k.id === row.id && !k.field);
}
function holds(picks, node) {
  const ids = new Set(keepsOf(picks).map((k) => k.id));
  const x = ids.size ? [node, ...(node.findAll ? node.findAll(() => true) : [])].find((n) => ids.has(n.id)) : null;
  return !x ? null : x === node ? "a value of it is kept, as picked" : "holds " + x.name + ", kept as picked";
}
// (the go was given on the dry run's list: a match that arose since, or one of the same name that is another or brings
// another value, is offered, never written unseen)
const listed = (rule, row) => [[rule, row.id, row.field || ""].join("|"), row.take ? [row.to, row.collection || "", row.take, row.mark].join("|") : null];
function unlisted(opts, rule, row) {
  if (!opts || !opts.write || !opts.approved) return null;
  const [at, to] = listed(rule, row);
  return to !== null && opts.approved[at] === to ? null : "not in the dry run the go was given on: run it again, dry";
}
function unused(picks, id, rows) {
  const out = [];
  for (const [k, p] of Object.entries(picks || {})) {
    if (p.screen !== id) continue;
    const [rule, layer, field] = k.split("|"), of = rows.filter((r) => r.id === id && r.rule === rule), row = of.find((r) => r.left) || of[0];
    const spoken = of.flatMap((r) => Object.values(r)).some((v) => Array.isArray(v) && v.some((o) => o && o.id === layer && (o.field || "") === field));
    if (spoken) continue;
    // (a variable's row names its field only once its layer is read: one never read answers with its own why)
    const mute = of.flatMap((r) => r.offered || []).find((o) => o.id === layer && o.what === "variable" && !o.field);
    const why = !row ? "its step did not run on this screen" : mute ? mute.why : row.left && !(row.offered || []).length ? String(row.left.why || row.left) : "nothing is open there now: already applied, or the layer was fixed, replaced or deleted since it was offered";
    out.push({ rule, id: layer, ...(field && { field }), pick: p.name, why });
  }
  return out;
}

return { account, importer, finds, shown, pickOf, kept, holds, listed, unlisted, unused, KEPT, within, held, asked, layerOf, late, over, said, LATE, MOVED };
