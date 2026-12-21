#!/usr/bin/env node
// bin/audit --file (audit-session.mjs), filing a judged payload, against a
// real service over a scratch project: refused when missing or stale; a dry
// run names what it would close and writes nothing; --write files the rows,
// the library's measures and a run. Step one (scanning through /exec) needs a
// file open in Figma and is not run here. Run: node tools/figma-audit/test-session.mjs
import assert from "node:assert/strict";
import fs from "node:fs";
import { onFreePort, freePort } from "../shared/free-port.mjs";
import os from "node:os";
import path from "node:path";
import { spawn, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { isOpen } from "./rows.mjs";
import { runStages } from "./stages.mjs";
import { reachOf, registryFor, targetsOf, unreached } from "./targets.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
let n = 0;
const ok = (name, cond, why = "") => { n++; assert.ok(cond, `${name}${why ? `\n${why}` : ""}`); console.log("ok", name); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// a scratch project: its context document routes one library, and its record holds one open row
const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "audit-session-")));
const ROOT = path.join(dir, "projects"), KEY = "AbCdEf0123456789", TOK = "ToKeNs0123456789", ICO = "IcOnS0123456789a";
const home = path.join(ROOT, "project-a", "figma-design-system"), audit = path.join(home, "audit");
fs.mkdirSync(audit, { recursive: true });
const block = (tag, v) => "```json " + tag + "\n" + JSON.stringify(v, null, 2) + "\n```\n";
fs.writeFileSync(path.join(home, "design-system-context.md"), "# Project A\n\n" + block("snapshot-routing", { files: { library: [{ key: KEY, id: KEY, roles: ["components", "tokens"] }, { key: TOK, id: TOK, roles: ["tokens"] }, { key: ICO, id: ICO, roles: ["icons"] }] } }) + "\n" + block("audit-settings", { libraries: { [KEY]: {}, [ICO]: { pages: { iconPages: "^Glyphs$" } } } }));
const recordFile = path.join(audit, KEY + ".json");
const old = { where: "Card", check: "Card: a layer is named Frame 12", key: "card|naming|frame-12", rule: "naming", owner: "figma-components-audit", bucket: "b2", sev: "warn", fix: ["Card: a layer is named Frame 12"], rec: ["Name it for what it holds."], done: false, firstSeen: "2026-10-01" };
fs.writeFileSync(recordFile, JSON.stringify({ rows: { "r-old": old }, libraries: {}, runs: {} }, null, 2));
for (const k of [TOK, ICO]) fs.writeFileSync(path.join(audit, k + ".json"), JSON.stringify({ rows: {}, libraries: {}, runs: {} }, null, 2));
const env = { ...process.env, ANTHROPIC_API_KEY: "", OPENAI_API_KEY: "", FIGMA_AUDIT_TEST_PORT: "1", TOOLKIT_PROJECTS_ROOT: ROOT };

// the service is given an empty project list, so it builds no docs site for the scratch project (where Astro is
// installed, as in CI, it would); it files rows by its audit folder, which is the one bin/audit finds it by
fs.mkdirSync(path.join(dir, "none"));
let server = null, log = "";
process.on("exit", () => { if (server) server.kill(); fs.rmSync(dir, { recursive: true, force: true }); });
// a port the system picks, outside the bridge's range under the service's test seam: a real Desktop Bridge plugin never
// dials in (it scans 9223–9232, the flake this had), and a machine whose ten bridge ports are all held still runs it
const up = await onFreePort([await freePort()], async (port) => {
  log = "";
  const s = server = spawn("node", [path.join(HERE, "server.mjs"), "--data", audit, "--port", String(port), "--key-file", path.join(dir, "no-key"), "--openai-key-file", path.join(dir, "no-key")], { stdio: ["ignore", "pipe", "pipe"], env: { ...env, TOOLKIT_PROJECTS_ROOT: path.join(dir, "none") } });
  s.stdout.on("data", (c) => { log += c; });
  s.stderr.on("data", (c) => { log += c; });
  for (let i = 0; i < 80 && !log.includes("figma audit") && s.exitCode === null; i++) await sleep(100);
  if (!log.includes("figma audit")) { s.kill(); throw new Error(`the service never started:\n${log}`); }
});
if (!up) throw new Error("the port the system picked was taken before the service bound it: run again");
const PORT = up.port;

const session = (...args) => spawnSync("node", [path.join(HERE, "audit-session.mjs"), ...args], { encoding: "utf8", env });
const payload = (at = new Date().toISOString()) => {
  const f = path.join(dir, `payload-${n}.json`);
  const stage = { owner: "figma-components-audit", fileKey: KEY, origin: "session-audit", full: true, exhaustive: true, language: "en-GB", scope: ["Card", "Button"], ran: ["naming", "binding"],
    findings: [{ where: "Button", node: "1:2", check: "Button: the fill is not bound to a variable", key: "button|binding|fill", rule: "binding", bucket: "b1", sev: "warn", fix: ["Button: the fill is not bound to a variable"], rec: ["Bind it to the fill token."] }],
    dismissed: [] };
  fs.writeFileSync(f, JSON.stringify({ project: "project-a", fileKey: KEY, at, measures: { coverage: 100, sets: 2, variants: 6, variables: 12 }, stages: [stage] }));
  return f;
};
const record = () => JSON.parse(fs.readFileSync(recordFile, "utf8"));

// a run on the components named (report 73db974e): their names out of the arguments, one stage, no fact read for another
{ const got = targetsOf(["project-a", "--target", "_Calendar - Horizontal", KEY, "--target", "Button", "--target", "Button"]);
  ok("--target is taken out of the arguments, once per component, wherever it stands", JSON.stringify(got) === JSON.stringify({ rest: ["project-a", KEY], targets: ["_Calendar - Horizontal", "Button"] }), JSON.stringify(got));
  for (const bad of [["project-a", "--target"], ["project-a", "--target", "--target", "Button"]]) assert.throws(() => targetsOf(bad), /--target takes a component's name/);
  const registry = JSON.parse(fs.readFileSync(path.join(HERE, "../../skills/figma-project-audit/scripts/stages.json"), "utf8"));
  const asked = [], handlers = Object.fromEntries(registry.stages.map((s) => [s.id, async () => undefined]));
  const facts = async (s) => { asked.push(s.id); return { componentSets: true, tokens: true, icons: true }; };
  const ran = await runStages(registryFor(registry, ["Button"]), "session", handlers, { facts, settings: {} });
  ok("a run on named components runs the components stage alone and reads no other stage's facts", ran.length === 1 && ran[0].id === "components" && ran[0].status === "ran" && asked.join() === "components", JSON.stringify({ ran, asked }));
  ok("without a name every stage is walked", registryFor(registry, []) === registry);
  ok("a name the scan did not reach is told apart from a clean component", JSON.stringify(unreached(["Button", "Buton"], { audited: [{ set: "Button", candidates: [] }] })) === JSON.stringify(["Buton"]));
  ok("a run on named components closes nothing by its silence, even where they are every component the file has", reachOf(["Button"], { measures: { sets: 1 } }).full === false && reachOf(["Button"], { measures: { sets: 1 } }).exhaustive === false && reachOf([], { measures: null }).full === false && !("full" in reachOf([], { measures: { sets: 1 } }))); }
const noName = session("project-a", "--target");
ok("bin/audit says what --target takes, not a stack", noName.status === 2 && /--target takes a component's name/.test(noName.stderr) && !/at .*\.mjs:\d+/.test(noName.stderr), noName.stderr);

const missing = session("--file", path.join(dir, "nope.json"));
ok("a payload that is not there is the usage line, not a stack", missing.status === 2 && /usage: bin\/audit --file <payload>/.test(missing.stderr) && !/at .*\.mjs:\d+/.test(missing.stderr), missing.stderr);

const stale = session("--file", payload(new Date(Date.now() - 2 * 3600e3).toISOString()));
ok("a payload scanned over an hour ago is refused: filed late it would close rows a newer audit raised", stale.status === 2 && /over an hour ago; scan again with bin\/audit project-a/.test(stale.stderr), stale.stderr);

const before = fs.readFileSync(recordFile, "utf8");
const dry = session("--file", payload());
ok("a dry run names the row it would close and what each stage would add, and writes nothing",
  dry.status === 0 && /would close: Card \| Card: a layer is named Frame 12/.test(dry.stdout) && /figma-components-audit: would add 1, update 0, reopen 0, close 1/.test(dry.stdout)
  && /dry run: nothing written/.test(dry.stdout) && fs.readFileSync(recordFile, "utf8") === before, dry.stdout + dry.stderr);

const wrote = session("--file", payload(), "--write");
const after = record();
const rows = Object.values(after.rows);
ok("--write files the rows through the service: the new finding open, the row no longer raised closed",
  wrote.status === 0 && /figma-components-audit: added 1, updated 0, reopened 0, closed 1/.test(wrote.stdout)
  && rows.some((r) => r.where === "Button" && isOpen(r)) && after.rows["r-old"] && !isOpen(after.rows["r-old"]), wrote.stdout + wrote.stderr + JSON.stringify(after.rows));
const run = Object.values(after.runs || {})[0];
ok("…and the library's measures and a session run, as the page's audit records them",
  after.libraries[KEY] && after.libraries[KEY].metrics.sets === 2 && after.libraries[KEY].metrics.openFindings === 1
  && run && run.via === "session" && run.found === 1 && run.cleared === 1 && /measures and run .* recorded/.test(wrote.stdout), JSON.stringify({ libraries: after.libraries, runs: after.runs }));

// A tokens-only file has no component set: its payload's measures are what the tokens stage read, and its run is recorded
// with them (report e58c452c: its measures were null, so 4 rows were filed with no run behind them).
const libPayload = (key, measures, stage) => {
  const f = path.join(dir, `payload-${n}-${key}.json`);
  fs.writeFileSync(f, JSON.stringify({ project: "project-a", fileKey: key, at: new Date().toISOString(), measures,
    stages: [Object.assign({ owner: "figma-foundations-audit", fileKey: key, origin: "session-audit", full: true, exhaustive: true, language: "en-GB", dismissed: [] }, stage)] }));
  return f;
};
const tokStage = { target: "tokens", scope: ["Primitives", "Text styles", "Effect styles"], ran: ["tokens-description", "tokens-naming"],
  findings: [{ where: "Primitives", check: "2 variables have no description", key: "tokens-description|Primitives|all", rule: "tokens-description", bucket: "b3", sev: "warn", fix: ["2 variables have no description: Size/4, Size/8."], rec: ["Describe them."] }] };
const tok = session("--file", libPayload(TOK, { collections: 3, variables: 40, textStyles: 2, effectStyles: 1 }, tokStage), "--write");
const tokRec = JSON.parse(fs.readFileSync(path.join(audit, TOK + ".json"), "utf8"));
const tokRun = Object.values(tokRec.runs || {})[0];
ok("a tokens-only file's run is recorded with what the tokens stage read: its collections, variables and styles, never \"undefined components\"",
  tok.status === 0 && tokRun && tokRun.collections === 3 && tokRun.variables === 40 && tokRun.textStyles === 2 && tokRun.found === 1
  && /3 collections \(40 variables\), 2 text and 1 effect styles/.test(tokRun.scope) && !/undefined/.test(tokRun.scope)
  && tokRec.libraries[TOK] && tokRec.libraries[TOK].lastRunAt && tokRec.libraries[TOK].metrics.variables === 40, tok.stdout + tok.stderr + JSON.stringify(tokRec));

// An icons library whose payload read no icon (the components scanner's measures alone: sets 0 off the icon page) is
// refused before anything is filed, never recorded as a clean run; one that read its icons records them.
const icoFile = path.join(audit, ICO + ".json"), icoBefore = fs.readFileSync(icoFile, "utf8");
const icoStage = { target: "icons", scope: ["Icons"], ran: ["icons-sizes", "icons-fill"], findings: [] };
const nothing = session("--file", libPayload(ICO, { sets: 0, variants: 0, nodes: 0, pages: 1, coverage: null, collections: 0, variables: 0 }, icoStage), "--write");
ok("an icons library's payload that read no icon is refused, and nothing is written: a walk of nothing is no clean run",
  nothing.status === 2 && /routes as its icons library/.test(nothing.stderr) && fs.readFileSync(icoFile, "utf8") === icoBefore, nothing.stdout + nothing.stderr);
const none = session("--file", libPayload(ICO, { sets: 0, collections: 0, variables: 0, textStyles: 0, effectStyles: 0, iconSets: 0, icons: 0 }, icoStage), "--write");
ok("…as is one whose icon page held no icon the read reached", none.status === 2 && fs.readFileSync(icoFile, "utf8") === icoBefore, none.stdout + none.stderr);
const icons = session("--file", libPayload(ICO, { sets: 0, collections: 0, variables: 0, textStyles: 0, effectStyles: 0, iconSets: 2, icons: 6 }, icoStage), "--write");
const icoRun = Object.values(JSON.parse(fs.readFileSync(icoFile, "utf8")).runs || {})[0];
ok("…and one that read its icons records a run that says how many it walked",
  icons.status === 0 && icoRun && icoRun.icons === 6 && icoRun.iconSets === 2 && /2 icon sets \(6 icons\)/.test(icoRun.scope) && !/0 components/.test(icoRun.scope), icons.stdout + icons.stderr + JSON.stringify(icoRun));

// The page's facts read (dashboard audit.js readLibrary) runs the snapshot script /scripts serves: with ?file= it carries
// that file's settings, so an icon page named only in pages.iconPages is found, and the file's routed roles, so a read
// that finds no icon page in the icons library stops the stage (review of e58c452c's fix: the page had neither).
const scripts = async (file) => (await fetch(`http://127.0.0.1:${PORT}/scripts${file ? "?file=" + file : ""}`)).json();
const settingsIn = (code) => { const m = /^let fileSettings = JSON\.parse\(decodeURIComponent\("([^"]*)"\)\);$/m.exec(code || ""); return m ? JSON.parse(decodeURIComponent(m[1])) : null; };
{ const ico = await scripts(ICO), plain = await scripts(), lib = await scripts(KEY);
  ok("/scripts?file= serves the snapshot script with that file's settings and its routed roles; without it, neither",
    JSON.stringify(settingsIn(ico.snapshot)) === JSON.stringify({ iconPages: "^Glyphs$" }) && JSON.stringify(ico.fileRoles) === JSON.stringify(["icons"])
    && settingsIn(plain.snapshot) === null && !("fileRoles" in plain) && JSON.stringify(lib.fileRoles) === JSON.stringify(["components", "tokens"]),
    JSON.stringify({ ico: settingsIn(ico.snapshot), roles: ico.fileRoles, plain: settingsIn(plain.snapshot), lib: lib.fileRoles })); }

console.log(`${n}/${n} passed`);
// the service is a child with open pipes, which keep this process alive: exit, and the handler above stops it
process.exit(0);
