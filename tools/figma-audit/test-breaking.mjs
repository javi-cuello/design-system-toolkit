#!/usr/bin/env node
// node tools/figma-audit/test-breaking.mjs — breaking changes from the
// change log become audit findings once, through the one row writer.
import assert from "node:assert/strict";
import { breakingFindings, filedKeys, unmatched, upkeep, keyOf, libOfFor, OWNER } from "./breaking.mjs";
import { applyRows } from "./rows.mjs";

let n = 0;
const ok = (name, cond) => { n++; assert.ok(cond, name); console.log("ok", name); };

const change = (rule, figma, code, subject = "button", what = rule) => ({ level: figma === "major" || code === "major" ? "major" : "minor", figma, code, rule, subject, what });
const log = [
  { at: "2026-10-01T10:00:00.000Z", file: "KEY1", grade: { level: "BREAKING", changes: [
    change("prop-removed", "major", "major", "button", "a property removed — Label"),
    change("option-renamed", "patch", "major", "button", "a variant option renamed — Size: md → medium"),
    change("token-removed", "major", "major", "tokens", "variables removed — Semantic: 1 — fg"),
    change("layer-added", "minor", "patch"),
  ] } },
  { at: "2026-09-01T10:00:00.000Z", file: "KEY1", via: "backfill", grade: { level: "BREAKING", changes: [change("component-removed", "major", "major")] } },
  { at: "2026-10-01T11:00:00.000Z", file: "ICONS", grade: { level: "BREAKING", changes: [change("component-removed", "major", "major", "arrow")] } },
  { at: "2026-08-01T10:00:00.000Z", file: "KEY1", tokens: {}, components: {} },
];
const libOf = (f) => (f === "KEY1" ? "KEY1" : null);
const nameOf = (f) => ({ button: "Button" }[f] || f);

const got = breakingFindings(log, { libOf, nameOf });
const f = got.get("KEY1") || [];
ok("only major changes are filed: three of four", f.length === 3);
ok("a minor change is not a row", !f.some((x) => /layer-added/.test(x.key)));
ok("history rebuilt from git is not filed", !f.some((x) => /component-removed/.test(x.key)));
// 2026-10-11: the question read "Snapshot of … (component-removed): breaking for
// Figma files and code." and said nothing of what changed.
const prop = f.find((x) => /prop-removed/.test(x.key));
ok("a breaking row's question says what changed, then who it breaks and when",
  prop.fix[0] === "A property removed — Label." && prop.fix[1] === "Breaking for Figma files and code, in the snapshot of 2026-10-01.");
ok("a file with no audit record files nothing", !got.has(null) && got.size === 1);
ok("an entry from before grades were stored files nothing", f.every((x) => x.key.includes("2026-10-01")));
ok("the component is named as a designer reads it, tokens as Tokens", f[0].where === "Button" && f[2].where === "Tokens");
ok("each says for whom it breaks", /^Breaking for Figma files and code:/.test(f[0].check) && /^Breaking for code:/.test(f[1].check));
ok("losing work in a Figma file is an error; a code break a warning", f[0].sev === "error" && f[1].sev === "warn");
// 2026-11-15: a design-phase project (no code) was asked to decide "Breaking
// for code", and a resize, which loses nobody's work, was filed as an error.
{
  const d = breakingFindings(log, { libOf, nameOf, code: false }).get("KEY1") || [];
  ok("with no code, a code-only break is not filed, and the rest say Figma files alone",
    d.length === 2 && !d.some((x) => /option-renamed/.test(x.key)) && d.every((x) => /^Breaking for Figma files:/.test(x.check)));
  const r = breakingFindings([{ at: "2026-11-15T10:00:00.000Z", file: "KEY1", grade: { level: "BREAKING", changes: [change("size-changed", "major", "minor", "button", "its size changed")] } }], { libOf, nameOf }).get("KEY1");
  ok("a resize is a warning: instances keep their work", r.length === 1 && r[0].sev === "warn");
  const rec = { rows: { "3.1": { owner: OWNER, key: keyOf("2026-10-01T10:00:00.000Z", log[0].grade.changes[1]), done: false } } };
  ok("with no code, an open code-only row is closed by the upkeep", upkeep(log, rec, { libOf, lib: "KEY1", code: false }).close.length === 1 && upkeep(log, rec, { libOf, lib: "KEY1" }).close.length === 0);
}
ok("every one is a decision", f.every((x) => x.bucket === 3 && x.rec.length === 2));

// Filed through the one writer, and never twice.
const record = { rows: {}, libraries: {}, runs: {} };
let r = applyRows(record, { owner: OWNER, fileKey: "KEY1", findings: f });
ok("the writer files them under the router's name", r.added === 3 && Object.values(record.rows).every((x) => x.owner === OWNER));
for (const row of Object.values(record.rows)) { row.done = true; row.note = "intended, in the 1 October release note"; }
const again = breakingFindings(log, { libOf, nameOf, filed: filedKeys(record) });
ok("a change already filed is not filed again, so a decided row stays decided", !again.has("KEY1"));
r = applyRows(record, { owner: OWNER, fileKey: "KEY1", findings: [] });
ok("a later log write closes nothing", r.closed === 0 && Object.values(record.rows).every((x) => x.done));

// Day 1, day 2, day 3 — the sequence the review of 2 October 2026 simulated.
// A size change is worded the same every day. Day 1 is filed and decided;
// day 2 resizes the same component again; day 3 is a service start that reads
// the whole log. Each change is its own row, and the decided one is never
// reopened, on that start or any after it.
{
  const size = (at) => ({ at, file: "KEY1", grade: { level: "BREAKING", changes: [change("size-changed", "major", "minor", "chip", "its size changed")] } });
  const rec = { rows: {}, libraries: {}, runs: {} };
  const run = (log) => {
    const out = breakingFindings(log, { libOf, nameOf, filed: filedKeys(rec) }).get("KEY1") || [];
    return applyRows(rec, { owner: OWNER, fileKey: "KEY1", findings: out });
  };
  const day1 = [size("2026-10-01T09:00:00.000Z")], day2 = day1.concat(size("2026-10-02T09:00:00.000Z"));
  run(day1);
  const first = Object.keys(rec.rows)[0];
  rec.rows[first].done = true; rec.rows[first].note = "intended";
  const key1 = rec.rows[first].key;
  const d2 = run(day2);
  ok("day 2: the second resize is a row of its own, and day 1's decision stands", d2.added === 1 && d2.reopened === 0 && rec.rows[first].done && rec.rows[first].key === key1);
  const second = Object.keys(rec.rows).find((k) => k !== first);
  let still = true;
  for (let start = 0; start < 3; start++) { const d3 = run(day2); still = still && d3.added === 0 && d3.reopened === 0 && d3.updated === 0; }
  ok("day 3 and every start after: nothing filed, nothing reopened, no key flips", still && rec.rows[first].done && rec.rows[first].key === key1 && rec.rows[second].key !== key1);
}

// An entry the backfill graded after the fact carries the revisions it was
// graded across, and is history: it files nothing.
{
  const retro = [{ at: "2026-10-01T12:00:00.000Z", file: "KEY1", grade: { level: "BREAKING", from: "abc123", to: "def456", changes: [change("layer-removed", "major", "minor")] } }];
  ok("a live entry graded after the fact by the backfill is not filed", !breakingFindings(retro, { libOf, nameOf }).has("KEY1"));
}


// The rows match the grades. A row the router closed as no longer raised
// while the stored grade still raises it is the state the review of
// 2 October 2026 found (round 2, R3): the record said "a rename", the change
// log still said five layers removed, and the docs page showed the major.
{
  const entry = (changes, extra = {}) => ({ at: "2026-10-01T13:00:00.000Z", file: "KEY1", grade: { level: "BREAKING", changes, ...extra } });
  const removed = change("layer-removed", "major", "minor", "section", "a layer removed — Item");
  const sized = change("size-changed", "major", "minor", "section", "its size changed");
  const rec = { rows: {}, libraries: {}, runs: {} };
  applyRows(rec, { owner: OWNER, fileKey: "KEY1", findings: breakingFindings([entry([removed, sized])], { libOf }).get("KEY1") });
  const recs = new Map([["KEY1", rec]]);
  ok("filed from the grade, the rows match it", unmatched([entry([removed, sized])], recs, { libOf }).length === 0);
  const id = Object.keys(rec.rows).find((k) => rec.rows[k].key.includes("layer-removed"));
  rec.rows[id] = { ...rec.rows[id], done: true, verified: true, verifyNote: "Cleared by figma-snapshot-router on 2026-10-02 — the change log's grade no longer raises this." };
  const bad = unmatched([entry([removed, sized])], recs, { libOf });
  ok("a row closed as no longer raised, while the stored grade raises it, is a mismatch", bad.length === 1 && /still raises/.test(bad[0]));
  ok("…and regraded, so the grade no longer raises it, it matches", unmatched([entry([sized])], recs, { libOf }).length === 0);
  ok("an open row no grade raises is a mismatch", unmatched([entry([removed])], recs, { libOf }).some((m) => /open/.test(m)));
  ok("a major no row was filed for is a mismatch", unmatched([entry([sized, change("prop-removed", "major", "major", "section", "a property removed — X")])], recs, { libOf }).some((m) => /not filed/.test(m)));
  ok("a regraded router entry is still filed", breakingFindings([entry([sized], { regraded: { on: "2026-10-02", from: "a", to: "b" } })], { libOf }).has("KEY1"));
  const owner = (n) => ({ ...rec.rows[id], owner: "figma-components-audit", key: "x" + n });
  rec.rows.other = owner(1);
  ok("another owner's rows are not the router's to match", unmatched([entry([sized])], recs, { libOf }).length === 0);
}

// Round 3 of the review of 2 October 2026 (S4). A key is what the change is
// about, never the list its wording carries: a regrade that shortened
// "— Content, Button, Label" to "— Content" re-keyed the change and filed it
// again as a new row.
{
  const at = "2026-10-01T09:00:00.000Z";
  const long = { at, file: "KEY1", grade: { level: "BREAKING", changes: [change("layer-removed", "major", "minor", "bar", "a layer removed — Content, Button, Label")] } };
  const short = { at, file: "KEY1", grade: { level: "BREAKING", changes: [change("layer-removed", "major", "minor", "bar", "a layer removed — Content")] } };
  const rec = { rows: {}, libraries: {}, runs: {} };
  applyRows(rec, { owner: OWNER, fileKey: "KEY1", findings: breakingFindings([long], { libOf }).get("KEY1") });
  const again = breakingFindings([short], { libOf, filed: filedKeys(rec) });
  ok("a regrade that shortens a change's list does not file it again", !again.has("KEY1"));
  const props = breakingFindings([{ at, file: "KEY1", grade: { changes: [change("prop-removed", "major", "major", "bar", "a property removed — A"), change("prop-removed", "major", "major", "bar", "a property removed — B")] } }], { libOf }).get("KEY1");
  ok("…while two properties removed from one component are still two rows", props.length === 2 && props[0].key !== props[1].key);
  const tok = (list) => keyOf(at, change("token-removed", "major", "major", "tokens", `variables removed — Semantic: ${list}`));
  ok("a token change is keyed by its collection, not the names it lists", tok("3 — a, b, c") === tok("1 — a"));
}

// Closed rows are matched against every stored grade, and a closure says why
// in its own words: three of six closed router rows said the stored grade no
// longer raised them, while a grade made after the fact still did.
{
  const at = "2026-10-01T09:49:26.475Z";
  const removed = change("layer-removed", "major", "minor", "action-bar", "a layer removed — Content, Button, Label, Icon");
  const live = { at, file: "KEY1", grade: { level: "BREAKING", changes: [removed] } };
  const rec = { rows: {}, libraries: {}, runs: {} };
  applyRows(rec, { owner: OWNER, fileKey: "KEY1", findings: breakingFindings([live], { libOf }).get("KEY1") });
  // as the record held it: an old key, closed by hand as "no longer raised"
  const [id] = Object.keys(rec.rows);
  rec.rows[id] = { ...rec.rows[id], key: ["breaking", removed.rule, at, removed.subject, removed.what].join("|"), done: true, verified: true,
    verifyNote: "Cleared by figma-snapshot-router on 2026-10-02 — the change log's stored grade no longer raises this." };
  const retro = { at, file: "KEY1", grade: { level: "BREAKING", from: "aaa1111", to: "bbb2222", changes: [change("layer-removed", "major", "minor", "action-bar", "a layer removed — Content")] } };
  const recs = new Map([["KEY1", rec]]);
  const before = unmatched([retro], recs, { libOf });
  ok("a closure saying no grade raises it, while one made after the fact does, is a mismatch", before.some((m) => /still raises/.test(m)));
  const u = upkeep([retro], rec, { libOf, lib: "KEY1" });
  ok("the upkeep re-keys the old key to its present form", u.rekey.length === 1 && u.rekey[0][1] === keyOf(at, retro.grade.changes[0]));
  const out = applyRows(rec, { owner: OWNER, fileKey: "KEY1", rekey: u.rekey, close: u.close });
  ok("…through the writer, which re-keys and re-closes without filing anything new", out.rekeyed === 1 && out.closed === 1 && out.added === 0 && Object.keys(rec.rows).length === 1);
  ok("the closure says the change was graded after the fact, across which revisions", /graded after the fact .*aaa1111\.\.bbb2222/.test(rec.rows[id].verifyNote));
  ok("…and the rows now match every stored grade", unmatched([retro], recs, { libOf }).length === 0);
  const twice = upkeep([retro], rec, { libOf, lib: "KEY1" });
  ok("a second upkeep has nothing to do", twice.rekey.length === 0 && twice.close.length === 0);
  ok("a row a person decided is not the router's to reword", upkeep([retro], { rows: { x: { owner: OWNER, key: keyOf(at, removed), done: true, verifyNote: "intended" } } }, { libOf, lib: "KEY1" }).close.length === 0);
  let threw = false;
  try { applyRows({ rows: {} }, { owner: "figma-components-audit", close: [{ key: "k", why: "w" }] }); } catch { threw = true; }
  ok("only an owner with no full run closes by key", threw);
}

// The library a file's majors are filed into: its record, by either id.
{
  const lo = libOfFor([{ key: "KEY1", id: "doc1" }, { key: "ICONS", id: "doc2" }], [{ key: "KEY1" }]);
  ok("a file is its library's record, by key or document id", lo("KEY1") === "KEY1" && lo("doc1") === "KEY1");
  ok("a file with no record files nowhere", lo("doc2") === null && lo("ICONS") === null);
}

// The same invariant over every project's records, check-breaking.mjs, run here on a fixture root: a project's live
// records are its own state, and an emptied one never fails this suite (report 915ff0e1). bin/check runs it on the
// real projects as a warning.
{
  const fs = await import("node:fs");
  const os = await import("node:os");
  const path = await import("node:path");
  const { spawnSync } = await import("node:child_process");
  const { fileURLToPath } = await import("node:url");
  const script = path.join(path.dirname(fileURLToPath(import.meta.url)), "check-breaking.mjs");
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "breaking-")); // projects-path: the run's own root
  process.on("exit", () => fs.rmSync(root, { recursive: true, force: true }));
  const run = () => spawnSync(process.execPath, [script], { encoding: "utf8", env: { ...process.env, TOOLKIT_PROJECTS_ROOT: root } });
  const empty = run();
  ok("no project registered: a skip, said, and nothing passed as compared", empty.status === 0 && /^skip: no project is registered/m.test(empty.stdout));
  const home = path.join(root, "sample", "figma-design-system");
  fs.mkdirSync(path.join(home, "snapshot"), { recursive: true });
  const block = (tag, v) => "```json " + tag + "\n" + JSON.stringify(v, null, 2) + "\n```\n";
  fs.writeFileSync(path.join(home, "design-system-context.md"), "# Sample\n\n" + block("snapshot-routing", { files: { library: { key: "KEY1", id: "doc1", roles: ["components"] } } }));
  const at = "2026-10-01T10:00:00.000Z";
  const lg = [{ at, file: "KEY1", grade: { level: "BREAKING", changes: [change("prop-removed", "major", "major", "button", "a property removed — Label")] } }];
  const noLog = run();
  ok("a project with no change log yet is said, not compared", noLog.status === 0 && /^skip: no change log yet in sample/m.test(noLog.stdout));
  fs.writeFileSync(path.join(home, "snapshot", "changes.json"), JSON.stringify(lg));
  const noRec = run();
  ok("a project with no audit folder keeps no record: said, not compared", noRec.status === 0 && /^skip: no audit record on disk in sample/m.test(noRec.stdout));
  fs.mkdirSync(path.join(home, "audit"));
  const unread = run();
  ok("an audit folder with no record it can read is a mismatch", unread.status === 1 && /sample: no audit record read/.test(unread.stdout));
  const rec = { rows: {}, libraries: {}, runs: {} };
  applyRows(rec, { owner: OWNER, fileKey: "KEY1", findings: breakingFindings(lg, { libOf }).get("KEY1") });
  fs.writeFileSync(path.join(home, "audit", "KEY1.json"), JSON.stringify(rec));
  const good = run();
  ok("filed rows that match the live grades pass, and say what was compared", good.status === 0 && /sample: 1 router rows, 1 majors raised by live grades/.test(good.stdout) && /1 logs read, 2 rows and raised majors compared, 0 mismatched/.test(good.stdout));
  fs.writeFileSync(path.join(home, "audit", "KEY1.json"), JSON.stringify({ rows: {}, libraries: {}, runs: {} }));
  const reset = run();
  ok("a record emptied by a reset is a mismatch the check names: the live major is not filed", reset.status === 1 && /sample: .*not filed/.test(reset.stdout));
  // an archived project is no longer designed or built: its rows owe nobody a decision, so it is said and not compared
  const codeOnly = [{ at, file: "KEY1", grade: { level: "BREAKING", changes: [change("option-renamed", "minor", "major", "button", "an option renamed")] } }];
  fs.writeFileSync(path.join(home, "snapshot", "changes.json"), JSON.stringify(codeOnly));
  fs.writeFileSync(path.join(home, "design-system-context.md"), "# Sample\n\n" + block("project", { name: "Sample", phase: "archived" }) + "\n" + block("snapshot-routing", { files: { library: { key: "KEY1", id: "doc1", roles: ["components"] } } }));
  const shelved = run();
  ok("an archived project is said, not compared, its unfiled major owed to nobody", shelved.status === 0 && /^skip: archived, so its rows were not compared: sample/m.test(shelved.stdout) && !/^sample:/m.test(shelved.stdout));
}

// A row the router closed as no longer raised, while a live grade raises it,
// is filed again and so reopened; a row a person closed is not.
{
  const at = "2026-10-25T23:44:52.675Z";
  const lg = [{ at, file: "KEY1", grade: { level: "BREAKING", changes: [change("prop-removed", "major", "major", "drawer", "a property removed — Tabs"), change("prop-removed", "major", "major", "drawer", "a property removed — Footer")] } }];
  const rec = { rows: {}, libraries: {}, runs: {} };
  applyRows(rec, { owner: OWNER, fileKey: "KEY1", findings: breakingFindings(lg, { libOf }).get("KEY1") });
  const [goneId, decidedId] = Object.keys(rec.rows), gone = rec.rows[goneId], decided = rec.rows[decidedId];
  Object.assign(gone, { done: true, verifyNote: "Closed by figma-snapshot-router on 2026-10-25 — the change log's stored grade no longer raises this." });
  Object.assign(decided, { done: true, verifyNote: "Accepted: the drawer never shipped a footer." });
  const again = breakingFindings(lg, { libOf, filed: filedKeys(rec) }).get("KEY1") || [];
  const out = applyRows(rec, { owner: OWNER, fileKey: "KEY1", findings: again });
  ok("a row the router closed as no longer raised, while a live grade raises it, is filed again and reopened; a person's decision stands",
    again.length === 1 && out.reopened === 1 && !rec.rows[goneId].done && rec.rows[decidedId].done && unmatched(lg, new Map([["KEY1", rec]]), { libOf }).length === 0);
}

// Dismiss (95970cc0): the page closes a breaking row as a person's decision, and the router leaves it closed
{
  const lg = JSON.parse(JSON.stringify(log));
  const k = keyOf(lg[0].at, lg[0].grade.changes[0]);
  const rec = { rows: {} };
  applyRows(rec, { owner: OWNER, fileKey: "KEY1", origin: "snapshot", findings: breakingFindings(lg, { libOf, nameOf }).get("KEY1") });
  const id = Object.keys(rec.rows).find((x) => rec.rows[x].key === k);
  // the page's write (queue.js dismissRow)
  Object.assign(rec.rows[id], { done: true, verified: true, verifyNote: "Dismissed on 2026-12-04." });
  const kept = upkeep(lg, rec, { libOf, lib: "KEY1" });
  ok("a dismissed row is left as decided: not closed again, not re-filed, not unmatched",
    !kept.close.some((c) => c.key === k) && filedKeys(rec).has(k) && !unmatched(lg, new Map([["KEY1", rec]]), { libOf }).some((l) => l.includes(id)));
  // the router's next filing, as the service runs it (server.mjs: `filed` from the record), leaves it closed
  const again = breakingFindings(lg, { libOf, nameOf, filed: filedKeys(rec) }).get("KEY1") || [];
  const out = applyRows(rec, { owner: OWNER, fileKey: "KEY1", origin: "snapshot", findings: again });
  ok("…and the router's next filing sends it no more, so it stays closed", !again.some((f) => f.key === k) && rec.rows[id].done === true && rec.rows[id].verified === true && !out.reopened);
}

// 915ff0e1: a record emptied by hand gets its breaking rows back. The service files on a change-log write and on a
// write to any audit record, so a pass that writes when nothing changed would answer its own write for ever: upkeep
// and filing each settle to nothing on a second pass, a duplicate under an old key included.
{
  const libOf = libOfFor([{ fileKey: "KEY1" }], [{ key: "KEY1" }]);
  const rec = { rows: {} };
  const first = breakingFindings(log, { libOf, filed: filedKeys(rec) }).get("KEY1") || [];
  ok("an emptied record is filed again in full", applyRows(rec, { owner: OWNER, fileKey: "KEY1", origin: "snapshot", findings: first }).added === 3);
  ok("…and the pass after files nothing", !breakingFindings(log, { libOf, filed: filedKeys(rec) }).has("KEY1"));
  // a row left under the old key form beside the row that holds its new form: the writer keeps one row per key
  rec.rows.dup = { owner: OWNER, key: "breaking|prop-removed|2026-10-01T10:00:00.000Z|button|a property removed \u2014 Label", done: false };
  const u1 = upkeep(log, rec, { libOf, lib: "KEY1" });
  const o1 = applyRows(rec, { owner: OWNER, fileKey: "KEY1", origin: "snapshot", rekey: u1.rekey, close: u1.close });
  const u2 = upkeep(log, rec, { libOf, lib: "KEY1" });
  ok("upkeep sends no re-key the writer cannot make: a duplicate's new key already held asks nothing, pass after pass",
    u1.rekey.length === 0 && u1.close.length === 0 && !o1.rekeyed && !o1.closed && u2.rekey.length === 0 && u2.close.length === 0);
}

console.log(n + "/" + n + " passed");
