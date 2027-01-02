#!/usr/bin/env node
// The local service a project's design-system work runs through: it serves
// the audit dashboard, drives Figma through the Desktop Bridge plugin,
// records each run into the project's audit file, and builds and serves that
// project's docs site beside it. One service per project, no dependencies.
// (It said "local dashboard service for figma-components-audit" while doing
// all four; the first line is what a reader of the wrong file gets.)
//
// Why this exists at all: a Claude artifact is sandboxed — it cannot reach
// localhost, so it can only touch Figma through a cloud relay whose pairing
// code is single-use, while Figma terminates the plugin runtime every one to
// three minutes. That combination means constant re-pairing and it cannot be
// fixed from the client. Served from localhost instead, the same page has no
// sandbox: the plugin dials in on its own and reconnects itself forever.
//
// No dependencies, deliberately: nothing to install, nothing to keep current,
// and it can run as a login agent with no terminal. (The docs site it builds
// has packages of its own: pnpm install in tools/docs-site.)
//
//   node server.mjs --all                                   every project with a port, each started on demand (dashboards.mjs)
//   node server.mjs --data <project home>/audit [--port 9231]
//   node server.mjs --data <a>/audit --port 9231 --data <b>/audit --port 9232
//
// Also: --transient, a service a run starts and stops (eval.mjs --projects … --draw): the bridge only (TRANSIENT
// below); --context <doc> (default: beside the audit folder), --key-file <path>
// (default ~/.figma-dashboard-key; ANTHROPIC_API_KEY wins), --openai-key-file <path> (default
// ~/.figma-dashboard-openai-key; OPENAI_API_KEY wins; read only with no Anthropic key), --ai-settings <path> and
// --ai-key-file <path> (defaults ~/.figma-dashboard-ai.json and ~/.figma-dashboard-ai-key; read only with neither; the
// settings file names a Chat Completions service, GitHub Copilot or OpenAI Codex), and --scanner,
// --foundations, --validator, --links, --pairing for a skill installed outside
// this repo (README, Reference).
//
// One record per library inside that folder, named for its Figma file key.
//
// Each serves that project's docs site (<project home>/site, built here by
// tools/docs-site) with the dashboard as its Audits page.
//
// The second form runs several projects from one process — one login item in
// System Settings instead of one per project — by forking one copy of this
// file per --data/--port pair and restarting any that exits. Each child is the
// single-project service exactly as before, on its own port, so the plugin's
// one-port-per-project protocol does not change.
//
// The port must sit in 9223–9232, which is the range the Desktop Bridge plugin
// scans and the only range its manifest permits. 9231 is near the top so it
// does not collide with the MCP servers Claude Code spawns from 9223 up.

import { alreadyRead, selfName } from "../shared/fs-events.mjs";
import { pickProvider, spendOf } from "./providers.mjs";
import { createServer } from "node:http";
import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { readFile, writeFile, mkdir, rename, rm, copyFile } from "node:fs/promises";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { basename, dirname, join, resolve, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
/* The context document's readers (its fenced JSON blocks, its rulings log)
   are the snapshot contract's, shared with the docs site and the tracker, so
   there is one parser of the log and not one per reader. */
import contract from "../snapshot/projects.cjs";
import { createRequire } from "node:module";
import { isFigmaOrigin } from "../shared/origin.mjs";
import { kbConstant } from "../shared/kb-facts.mjs";
import { askIdle, hold, held, inProgress, restartWhenStale } from "../shared/stale-self.mjs";
import { onDemand, IDLE_CODE, LABEL_HEADER } from "./dashboards.mjs";
import { boundBy } from "./bound.mjs";
import { PING_MS } from "./services.mjs";
import { readNotice, sendRefusal } from "../shared/draw-target.mjs";
import { decoder, MAX_MESSAGE } from "./frames.mjs";
// The store's own resolver, so a stored spec becomes a tree here exactly as
// it does in the docs build. Two resolvers would be two answers.
import specTool from "../snapshot/spec.cjs";
import { lucideVersion } from "./lucide.mjs";
import { withSettings } from "../snapshot/mcp.mjs";
import store from "../snapshot/store.cjs";
import payload from "../snapshot/payload.cjs";
import { notBeside } from "./rows.mjs";
const { walkRulings, rulingsOf, textKey, appendRuling, removeRuling, DASHBOARD_WHY } = contract;

const HERE = dirname(fileURLToPath(import.meta.url));

/*
 * THE ROW WRITER IS RE-READ FROM DISK, like the scanners `/scripts` serves.
 *
 * A static import binds the module once, for the life of the process — and
 * these services run for days. Every change to `rows.mjs` was therefore on
 * disk and not in the running process: a service started at 00:21 was still
 * closing rows with a writer that had never heard of `exhaustive`, hours
 * after it shipped, while the page it served carried the flag. The run
 * reported "0 candidates, nothing filed" and the maintainer reasonably read
 * that as the rename being the problem. Nothing anywhere said the writer was
 * stale, and the same payload replayed against the file on disk closed the
 * row immediately.
 *
 * Re-imported when the file's mtime moves, with the mtime in the URL so the
 * module cache misses. The scanners already work this way; this was the one
 * live-editable file the service pinned.
 */
const ROWS = join(HERE, "rows.mjs");
let rowsMod = null, rowsAt = 0;
async function applyRows(record, payload) {
  let m = 0;
  try { m = statSync(ROWS).mtimeMs; } catch { m = 0; }
  if (!rowsMod || m !== rowsAt) {
    rowsMod = await import(pathToFileURL(ROWS).href + "?m=" + m);
    rowsAt = m;
  }
  return rowsMod.applyRows(record, payload);
}
const args = process.argv.slice(2);
const arg = (n, d) => { const i = args.indexOf(n); return i > -1 ? args[i + 1] : d; };

// Several --data flags: supervise, do not serve. Pairs are read in order, a
// --port belonging to the --data before it; a missing port takes the next one
// after the last given, so `--data a --port 9231 --data b` puts b on 9232.
const pairs = [];
for (let i = 0; i < args.length; i++) {
  if (args[i] === "--data") pairs.push({ data: args[i + 1], port: null });
  else if (args[i] === "--port" && pairs.length) pairs[pairs.length - 1].port = Number(args[i + 1]);
}
// forked (by the supervisor, or by --all), it ends with its parent: an orphan keeps its port from the next one
if (process.send) process.on("disconnect", () => process.exit(0));
/*
 * `--all`: every project that states a `port` in its project block, found the
 * way every tool finds a project (contract.homes), so a new project is served
 * by adding its folder and its port — nothing here or in the launch agent
 * names one. Two projects on one port is a refusal for the second, by name.
 * The list is read again every minute, so a project added later is picked up
 * without a restart.
 */
const ALL = args.includes("--all");
/*
 * `--transient`: a service a run starts for its drawing and stops after (eval.mjs --projects … --draw), possibly from a
 * worktree's unlanded code. It is the bridge and nothing else: no docs site built or published, no record written by
 * the breaking-change, consistency or library filing, no code audit or Storybook kept current, nothing watched. The
 * dashboards check leaves it out while its parent lives (services.mjs, check-services.mjs).
 */
const TRANSIENT = args.includes("--transient");
const discover = () => {
  const found = [], taken = new Map();
  for (const h of contract.homes()) {
    const w = contract.layout(null, h.name);
    // a code-only project ("design": "none") has no docs site or audit to serve
    if (w.error || !w.port || w.design === 'none') { if (w.error) console.error(`figma audit    ${h.name}: ${w.error}`); continue; }
    if (taken.has(w.port)) { console.error(`figma audit    ${h.name}: port ${w.port} is already ${taken.get(w.port)}'s; give it another in its project block`); continue; }
    taken.set(w.port, h.name);
    found.push({ data: w.audit, port: w.port, label: h.name, publish: !!w.publish });
  }
  return found;
};
// --all: each project's dashboard on demand (dashboards.mjs), started when opened or needed and stopped when idle,
// so the Desktop Bridge's ports are free for a run's drawing otherwise
if (ALL) {
  const { fork } = await import("node:child_process");
  const passthrough = args.filter((a) => a !== "--all");
  const { running } = await import("./services.mjs");
  const { samePath } = await import("../shared/real-path.mjs");
  const service = onDemand({ discover, root: resolve(HERE, "../.."), serving: (d) => running().find((x) => x.port && x.data && !x.onDemand && !x.transient && !x.test && (samePath(x.data, d) || (basename(x.data) === "audit.json" && samePath(dirname(x.data), d)))) || null, fork: (p, extra) => fork(fileURLToPath(import.meta.url), ["--data", p.data, "--port", String(p.port), ...passthrough, ...extra], { stdio: "inherit" }) });
  if (!discover().length) console.error("figma audit    no project states a port in its project block: nothing to serve yet");
  restartWhenStale(boundBy(HERE), { busy: askIdle(service.kids), exit: (code) => process.exit(code) });
  process.on("exit", () => service.stop());
  for (const sig of ["SIGTERM", "SIGINT", "SIGHUP"]) process.on(sig, () => process.exit(0));
  await new Promise(() => {});
}
if (pairs.length > 1) {
  const { fork } = await import("node:child_process");
  let next = 9231;
  for (const p of pairs) { if (!p.port) p.port = next; next = p.port + 1; }
  // Everything that is not a --data/--port pair applies to every child. Only
  // --key-file used to be passed on, so a --scanner given in multi-project
  // mode was silently dropped and every child fell back to the default.
  const perChild = new Set(["--data", "--port"]);
  const passthrough = args.filter((a, i) => !(perChild.has(a) || perChild.has(args[i - 1])));
  const kids = new Set();
  const run = (p) => {
    const child = fork(fileURLToPath(import.meta.url), ["--data", p.data, "--port", String(p.port), ...passthrough], { stdio: "inherit" });
    kids.add(child);
    // a child that dies — a port clash it reports itself, a crash, a restart onto changed files — comes back
    // after a pause, the way the launch agent would bring the whole service back
    child.on("exit", (code) => { kids.delete(child); console.error(`dashboard on ${p.port} exited (${code}); restarting in 5s`); setTimeout(() => run(p), 5000); });
  };
  // this parent binds the same files (discover, the ports, the re-fork): stale, it keeps serving and re-forking
  // until every child says nothing is in progress (askIdle), then stops them and exits, the supervisor
  // (tools/service) starting it again on the files on disk; meanwhile each child restarts itself on its own once idle
  restartWhenStale(boundBy(HERE), { busy: askIdle(kids),
    exit: (code) => process.exit(code) });
  // a dashboard outliving this parent keeps its port, and the next parent's dashboards fail on it for ever
  process.on("exit", () => { for (const c of kids) c.kill(); });
  for (const sig of ["SIGTERM", "SIGINT", "SIGHUP"]) process.on(sig, () => process.exit(0));
  for (const p of pairs) run(p);
  await new Promise(() => {});
}

const PORT = Number(arg("--port", 9231));
/*
 * `--idle-exit <ms>`: a dashboard started on demand (dashboards.mjs) exits once that long has passed with no request
 * but the plugin's /health, no plugin call waiting and no work in progress, saying so to its parent first, so its port
 * is free for a run's drawing. A connected plugin does not keep it up: the plugin dials every service in its range,
 * and an open Figma file would hold every dashboard. A page of its site asks /alive while it is shown (Base.astro).
 */
const IDLE_EXIT = Number(arg("--idle-exit", 0));
let lastAsked = Date.now();
/*
 * `--data` is the project's audit folder, and there is one record in it per
 * library, named for its Figma file key. A project's libraries are different
 * files with different runs, and a single record could not say that web had
 * been audited and mobile had not; the page's library switch chooses which
 * record every route reads and writes, through `?lib=` on a GET and `lib` in
 * a POST body.
 *
 * A path ending in `.json` is still accepted: that is the old one-record
 * layout, and one project's record was still being written by another session
 * when the rest were renamed. The folder is then its parent, and the file
 * stands as the only library's record.
 */
const DATA_ARG = resolve(arg("--data", join(HERE, "audit.json")));
const LEGACY = DATA_ARG.endsWith(".json") && basename(DATA_ARG) === "audit.json";
const AUDIT_DIR = LEGACY || DATA_ARG.endsWith(".json") ? dirname(DATA_ARG) : DATA_ARG;
/*
 * A run's service (--transient) ends however it is ended (its run's IPC channel closing, SIGTERM, SIGINT, SIGHUP) through
 * process.exit, and on exit removes the scratch folder its run made for it, so a run that died by a signal, or was
 * killed outright, leaves none behind. Only a folder that is plainly such a scratch, `<temp>/eval-draw-bridge-<random>/audit`
 * by its real path, is ever removed: never a folder a project's records are in.
 */
if (TRANSIENT) {
  const { tmpdir } = await import("node:os");
  const { realpathSync, rmSync } = await import("node:fs");
  let real = null, tmp = null;
  try { real = realpathSync(AUDIT_DIR); tmp = realpathSync(tmpdir()); } catch { /* not there: nothing to remove */ }
  const ours = real && tmp && dirname(dirname(real)) === tmp && /^eval-draw-bridge-[^/\\]+$/.test(basename(dirname(real))) && basename(real) === "audit";
  if (ours) process.on("exit", () => { try { rmSync(dirname(real), { recursive: true, force: true }); } catch { /* gone */ } });
  for (const sig of ["SIGTERM", "SIGINT", "SIGHUP"]) process.on(sig, () => process.exit(0));
}
// a project's dashboard stopped by a signal ends through process.exit, so what it started (a docs build) is stopped with
// it; the code a signal's own death gives (128 + its number), so its parent reads it as stopped, never as a restart (0)
else for (const [sig, code] of [["SIGTERM", 143], ["SIGINT", 130], ["SIGHUP", 129]]) process.on(sig, () => process.exit(code));
/** The record file for a library key, or the legacy single record. */
const recordFor = (lib) => {
  if (LEGACY) return DATA_ARG;
  const here = () => (existsSync(AUDIT_DIR) ? readdirSync(AUDIT_DIR).filter((f) => f.endsWith(".json") && !f.endsWith(".tmp")) : []);
  if (lib) {
    const named = join(AUDIT_DIR, `${basename(String(lib))}.json`);
    if (existsSync(named)) return named;
    /*
     * The migration shim `contract.auditRecords` carries: a project whose
     * record has not been renamed yet is still addressed by its library key
     * by the page, and answering "no record" would empty a live dashboard.
     *
     * ONLY a record still called `audit.json`, though. This used to accept
     * the one record in the folder WHATEVER it was called, which is a
     * different rule from the one `contract.auditRecords` applies — and it
     * meant that a project with one library, say `A.json`, that gains a
     * second library B answered `recordFor("B")` with A's record. B's first
     * audit would then have written its rows over A's queue: both are
     * plausible files, nothing errors, and the comment on `writeData` calls
     * exactly that outcome unrecoverable by inspection.
     *
     * `audit.json` is what the un-migrated name IS, so naming it is both the
     * whole of the shim and the end of the hole. A folder holding one
     * key-named record has already been migrated; that record belongs to its
     * own key and to nothing else.
     */
    const only = here();
    return only.length === 1 && only[0] === "audit.json" ? join(AUDIT_DIR, only[0]) : named;
  }
  // No library named: the only one there, or say so. Guessing between two
  // records is how a run against mobile files into web's queue.
  const found = here();
  if (found.length === 1) return join(AUDIT_DIR, found[0]);
  if (!found.length) return join(AUDIT_DIR, "unaudited.json");
  // Several records and no library named: the caller's question has no single
  // answer. Guessing is how a mobile run files into web's queue, so the first
  // record answers a READ and nothing is written — the page always names its
  // library, and a caller that does not is told which to pick.
  return join(AUDIT_DIR, found[0]);
};
// The key comes from the environment, or from a file. The file is what lets a
// launch agent run this with no secret in its plist — a plist is world-readable
// and gets committed by accident; a 600 file in the home directory does not.
// A placeholder or truncated key is worse than none: /status reports the AI as
// available, the page offers the judgement pass, and the run fails at the end
// with an API error the reader can do nothing about. So each provider shape-checks
// its key, and the page takes its honest scanner-only branch instead.
// The provider is Anthropic when its key is set, else OpenAI, else the OpenAI-compatible service its settings file
// names (providers.mjs, toolkit-standard §D 26). That one may have no key (a local server), so the AI is on when a
// provider is picked, not when a key is.
const PROVIDER = pickProvider({ keyFiles: { anthropic: arg("--key-file", ""), openai: arg("--openai-key-file", ""), compatible: arg("--ai-key-file", "") },
  settingsFile: arg("--ai-settings", ""), sealed: process.env.FIGMA_AUDIT_TEST_PORT === "1",
  // a fake Copilot SDK, for the tests: honoured only under the test seam, so no environment swaps the SDK in production
  copilotSdk: process.env.FIGMA_AUDIT_TEST_PORT === "1" && process.env.FIGMA_AUDIT_TEST_COPILOT_SDK || undefined,
  codexSdk: process.env.FIGMA_AUDIT_TEST_PORT === "1" && process.env.FIGMA_AUDIT_TEST_CODEX_SDK || undefined });
const AI_KEY = PROVIDER ? PROVIDER.key : "";
// Fix this and Ask. The audit's judgement takes its model and effort from the
// skill (scanner/judge.json), read per call so an edit there needs no restart.
const MODEL = PROVIDER ? PROVIDER.model : "";
// where the model is called. FIGMA_AUDIT_TEST_API is a test seam (a fake API that records what the proxy sends), honoured
// only beside FIGMA_AUDIT_TEST_PORT=1 and only on this machine, so no environment set for anything else sends the key away
const TEST_API = process.env.FIGMA_AUDIT_TEST_PORT === "1" && /^http:\/\/127\.0\.0\.1:\d+$/.test(process.env.FIGMA_AUDIT_TEST_API || "") ? process.env.FIGMA_AUDIT_TEST_API : "";
const API = TEST_API || (PROVIDER ? PROVIDER.api : "");
// the most one call may ask for: the page's largest is the judge's 16000, so no page spends past it
const MAX_TOKENS = 16000;
// how long one model call may take before the page is told it did not answer; the tests' own bound under the test seam
const AI_TIMEOUT_MS = process.env.FIGMA_AUDIT_TEST_PORT === "1" && Number(process.env.FIGMA_AUDIT_TEST_AI_TIMEOUT_MS) || 180000;

// Where the skill's scanner lives. Default resolves to the skill in this repo;
// --scanner points elsewhere when the skill is installed somewhere else.
const SCANNER = arg("--scanner", join(HERE, "..", "..", "skills", "figma-components-audit", "scanner"));
if (!existsSync(join(SCANNER, "audit.js"))) {
  console.error("no scanner at " + SCANNER + " — pass --scanner <dir> pointing at the skill's scanner/.");
  process.exit(1);
}
// The other stages the page's Audit runs, each read from its own skill the
// same way: the foundations audit's scanner (file-level checks) and the
// component validator's live reader. Either may be absent — an install
// without that skill — and the page then says the stage did not run. The
// validator's engine is a tool (tools/component-validator), always beside this one, so
// its absence is a broken install and an error, never a stage that did not run.
const FOUNDATIONS = arg("--foundations", join(HERE, "..", "..", "skills", "figma-foundations-audit", "scripts", "foundations.js"));
const VALIDATOR = arg("--validator", join(HERE, "..", "..", "skills", "component-validator", "scripts"));
const VALIDATE = join(HERE, "..", "component-validator", "validate.mjs");
if (!existsSync(VALIDATE)) { console.error(`validator      no engine at ${VALIDATE}: the toolkit checkout is incomplete`); process.exit(1); }
const LINKS = arg("--links", join(HERE, "..", "..", "skills", "figma-variable-audit", "scripts", "links.js"));
// The descriptions skill's own check, run after a fix writes a description: a row is never verified on the
// components audit's "has a description" alone (report 957cace5).
const DESCRIPTIONS = arg("--descriptions", join(HERE, "..", "..", "skills", "figma-component-descriptions", "scripts", "verify.js"));
// The audit's one list of stages (figma-project-audit), served to the page so it runs them in that order.
const STAGES = join(HERE, "..", "..", "skills", "figma-project-audit", "scripts", "stages.json");
// The tokens and icons checks (figma-foundations-audit), run on the live file's facts (/library-checks) and on the
// stored snapshot when its tokens settle (below): one module, imported at call time so an edit reaches the next run.
const LIBRARY = join(HERE, "..", "..", "skills", "figma-foundations-audit", "scripts", "library.mjs");
const libraryChecks = () => import(pathToFileURL(LIBRARY).href + "?m=" + statSync(LIBRARY).mtimeMs);
// The names a library's icons must keep, where its settings name an icon set (`icons.names`), at the importer's release.
const iconNamesFor = async (L, ctx, key) => { const set = (((ctx && ctx.icons) || {})[key] || {}).names; return set ? await L.iconSetNames(set, lucideVersion()) : null; };
// The instruction that asks which unpaired Figma and code components are one
// component under two names: design-code-parity's, as the judge's is the
// components audit's. And the one reading of "what the code has" (shared with
// the docs site's Parity page, which draws the same comparison).
const PAIRING = arg("--pairing", join(HERE, "..", "..", "skills", "design-code-parity", "scripts", "pairing.txt"));
const INVENTORY = join(HERE, "..", "shared", "code-inventory.mjs");
// The snapshot plugin's own file, served as a bridge body: run with no UI it
// walks the live library into the very shape the store records, and that is
// what the validator stage reads (toolkit-standard §D 5 — an audit reads the
// file, never a snapshot of it).
const SNAPSHOT = join(HERE, "..", "..", "plugins", "design-system-snapshot", "code.js");
const readIf = (f) => existsSync(f) ? readFile(f, "utf8") : Promise.resolve(null);

// ------------------------------------------------------------------ context
// A project's preferences live in its design-system context document and
// nowhere else. The record beside it holds results; it used to hold a copy of
// the settings and rulings too, and the copy drifted: on one project only
// 8 of 25 copied rulings still matched the document's wording, and rulings
// recorded from this page reached the copy and never the document.
//
// The document carries one fenced `json audit-settings` block (per library,
// keyed by file key); its rulings log is decisions.md beside it (or, in a project
// not yet split, the document's own §6). `standards/audit-settings.json`
// carries the `audit-defaults` beneath them; a project key overrides a house
// key per axis. Both are read on every request, so an edit reaches the next
// run with nothing to sync.
const CONTEXT = resolve(arg("--context", join(AUDIT_DIR, "..", "design-system-context.md")));
/*
 * The project's docs site, served beside the API on this same origin. The
 * dashboard lives only in that site, as its Audits page, with the live API
 * behind it. The site is built by the toolkit's docs engine (tools/docs-site) into
 * the project's own folder (<home>/site), the project named by the home its
 * audit records sit in (contract.homeOf, contract.labelOf).
 */
const LABEL = contract.labelOf(dirname(AUDIT_DIR));
const SITE = join(dirname(AUDIT_DIR), "site");
/*
 * The project's stored component specs, resolved into the trees the validator
 * takes. This is the SAME reading the docs build does for each component's
 * Implementation table (tools/docs-site/src/lib/snapshot.js), through the same two
 * functions — the store's own resolver and the engine's `fromSnapshot` — so
 * the queue and the page cannot disagree about what a component contains.
 *
 * A spec that will not resolve is skipped rather than failing the stage: one
 * malformed folder must not take a whole audit down, and the count returned
 * to the page says how many were read, so a short read is visible instead of
 * looking like a clean library.
 */
// Where this project's specs and index live, from the contract — a repo
// project keeps its specs beside its code (`snapshot.config.json` `paths`),
// and two lines here that spelled out the canonical layout read the wrong
// folder for one (snapshot-standard 16).
const LAYOUT = (() => {
  try {
    const w = contract.layout(null, LABEL);
    // said, not swallowed: the fallback below is the canonical layout, which is the wrong folder for a repo project
    if (w.error) console.error(`specs          ${LABEL}: ${w.error}; reading the canonical layout instead`);
    return w;
  } catch (e) { console.error(`specs          ${LABEL}: ${e.message}`); return null; }
})();
// the canonical layout, as the store states it (store.cjs DEFAULT_PATHS)
const CANONICAL = store.paths(join(dirname(AUDIT_DIR), "snapshot"));
const SPECS = (LAYOUT && LAYOUT.paths && LAYOUT.paths.components) || CANONICAL.components;
const INDEX = (LAYOUT && LAYOUT.paths && LAYOUT.paths.index) || CANONICAL.index;
/*
 * ONE library's components, not the project's.
 *
 * A project may snapshot several Figma files into one store — one project
 * merges a web library, a mobile library and an assets file into 197 specs —
 * and the store records which file each component came from. Reading the
 * folder whole validated all 197 against the WEB target and filed the result
 * in the web queue, so rows titled `Mobile app/Label/sm` arrived on the Web
 * build board. An audit is per library; so is this.
 *
 * The index records a file ID; the caller has a file KEY. The routing block
 * in the project's context document is what pairs them, and it is the same
 * pairing the router itself uses.
 */
/*
 * ONE reading of a spec, whether it came from the store or from the live
 * file. A stored spec is `compact` (default plus deltas) and was written as
 * JSON; a live one arrives whole from the plugin's walk. Both go through the
 * same compact → text → resolve, so the two describe a component in one
 * shape — measured: without the compact step the live tree carried four
 * empty `children` arrays the stored one had dropped, the kind of key that
 * turns a rule silent on one source and not the other.
 */
const resolveSpec = (spec) => {
  const c = JSON.parse(JSON.stringify(specTool.compact(spec)));
  return { name: c.name, props: c.props, slots: c.slots, variants: specTool.resolve(c).variants };
};
/** `{ components, scoped }` — `scoped` false when this could not be narrowed
    to the one library, which is a fact the caller has to act on. */
function storedComponents(fileKey) {
  if (!existsSync(SPECS)) throw new Error("no snapshot at " + SPECS);
  let keep = null, scoped = !fileKey;
  if (fileKey) {
    try {
      const where = contract.layout(null, LABEL);
      const entries = contract.entries(where.files && where.files.library);
      const entry = entries.find((e) => e.key === fileKey || e.id === fileKey);
      const index = existsSync(INDEX) ? JSON.parse(readFileSync(INDEX, "utf8")) : null;
      /*
       * ONE library needs no filtering — reading the store whole IS reading
       * that library, so the read is scoped by construction.
       *
       * Without this, a single-library project whose snapshot predates the
       * index (or never had one) reported `scoped: false`, and the page then
       * refused the stage outright: a setup that worked yesterday failing on
       * a guard written for a hazard it does not have. The hazard is a store
       * holding SEVERAL libraries and a key that resolves to none of them.
       */
      if (entries.length === 1) scoped = true;
      // Only filter where BOTH halves are known. A store with no index, or a
      // file this project's routing does not name, is read whole rather than
      // silently emptied — a validator that returns nothing looks like a clean
      // library.
      if (entry && index && index.components) {
        keep = new Set(Object.entries(index.components)
          .filter(([, v]) => v.file === entry.id || v.file === entry.key)
          .map(([folder]) => folder));
        /*
         * An EMPTY match is not a reason to read everything.
         *
         * `keep = null` here meant a key the routing names but the store has
         * not snapshotted yet — or a key that is simply wrong — read all 197
         * specs of every library in the project. Measured: an unknown key and
         * a real-but-unsnapshotted one both returned 197 components and 62
         * findings, which the caller then filed with `full: true`, raising
         * AND closing component-validator rows for every component in the
         * store. That is the defect the comment above records as fixed,
         * reintroduced by the guard written to prevent an empty result.
         *
         * Failing open was meant to stop "nothing found" reading as a clean
         * library. The answer to that is to fail LOUD, not wide: the scope is
         * reported alongside the components, and a caller that could not be
         * scoped must not make a claim about a whole library.
         */
        scoped = keep.size > 0;
        if (!keep.size) keep = new Set();
      }
    } catch (e) { keep = null; scoped = false; }
  }
  const out = [];
  const unreadable = [];
  for (const folder of readdirSync(SPECS)) {
    if (keep && !keep.has(folder)) continue;
    try {
      // the store's one reader, as stored: resolveSpec below resolves it
      const spec = store.readSpec(SPECS, folder, { compact: true });
      if (!spec) continue;
      // `slots` too, and it is not optional: W12's slot half is
      // `if (!c.slots) return`, so leaving it off turned 29 real slot
      // findings into 4 — and worse than silence, because with no slot
      // names the node pass stopped recognising a declared slot's
      // container and filed "… and is not a slot" about a node that is
      // one. The comment above promised both consumers read alike; only
      // the docs build did.
      out.push(resolveSpec(spec));
    } catch (e) {
      // One bad folder is not the library — but it is not nothing either.
      // A half-written spec made `/validate` answer `components: 2` of 3,
      // `ok: true`, no error and no count, so nothing downstream could tell
      // "Chip is clean" from "Chip was never read". A half-written snapshot
      // is most likely in exactly this stage.
      unreadable.push(folder);
    }
  }
  return { components: out, scoped, unreadable };
}
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2", ".woff": "font/woff", ".ico": "image/x-icon", ".md": "text/markdown; charset=utf-8", ".txt": "text/plain; charset=utf-8" };

// The project's audit settings merged over the house defaults, and its
// rulings: the contract's reader, shared with the docs site's read-only copy.
const require_ = createRequire(import.meta.url);
let freshAt = 0, freshLast = null, freshAsking = null;
function freshness() {
  if (freshLast && Date.now() - freshAt < 300000) return Promise.resolve(freshLast);
  return freshAsking || (freshAsking = askFreshness().finally(() => { freshAsking = null; }));
}
async function askFreshness() {
  const version = require_("../snapshot/version.cjs");
  const { runs } = require_("../snapshot/deliver.cjs");
  const where = contract.layout(null, LABEL);
  const token = version.tokenFor(null, null);
  if (!token) return (freshAt = Date.now(), freshLast = { files: {}, note: "no Figma token (bin/set-key figma), so no file is marked \u201csnapshot again\u201d" });
  const last = runs(), files = {};
  for (const r of contract.auditRecords(where)) {
    try {
      const edited = await version.lastEdit(r.key, token);
      const snapped = last[r.key] || null;
      // No delivery here (the snapshot was taken on another machine): unknown, not stale.
      files[r.key] = { edited, snapped, stale: !!(edited && snapped && Date.parse(edited) > Date.parse(snapped)) };
    } catch (e) { files[r.key] = { error: e.message }; }
  }
  freshAt = Date.now();
  return (freshLast = { files });
}
// The stored-snapshot checks for the tokens and icons libraries, set by the watch below once it knows the layout.
let fileStored = null;
const readContext = async () => contract.auditContext(CONTEXT);

// A `--data` that can never hold a record is a misconfiguration, and it must
// fail here rather than serve an empty page forever. The launch agents kept
// pointing at `audit/audit.json` after the records were renamed one-per-
// library: the file was simply absent, `readData` returned a blank record as
// it does for a library nobody has audited, and the dashboard showed a
// project with two audited libraries as never audited — with a green "Figma
// connected" beside it. Nothing in the page could tell the two apart, because
// from the page they are the same answer.
if (LEGACY && !existsSync(DATA_ARG)) {
  const others = existsSync(AUDIT_DIR) ? readdirSync(AUDIT_DIR).filter((f) => f.endsWith(".json")) : [];
  if (others.length) {
    console.error(`--data names ${DATA_ARG}, which does not exist, while ${AUDIT_DIR} holds ${others.join(", ")}.`);
    console.error("Records are one per library now. Point --data at the folder; the page chooses the library.");
    process.exit(2);
  }
}

// Number.isInteger first: NaN passes BOTH of the range comparisons, so a
// `--port` with nothing after it sailed through this guard and reached
// listen() as NaN, where the error names the wrong problem.
// FIGMA_AUDIT_TEST_PORT=1 is a test seam: a test's fake plugin needs no scanned port, so a machine whose ten bridge
// ports are all held (one figma-console per open session, a service per project) still runs the service's tests
if (!Number.isInteger(PORT) || ((PORT < 9223 || PORT > 9232) && !(process.env.FIGMA_AUDIT_TEST_PORT === "1" && PORT > 1024))) {
  console.error("--port must be a whole number in 9223–9232 (the range the Desktop Bridge plugin scans).");
  // Echo only what identifies the mistake. A mistyped command line can carry a
  // pasted API key into the wrong argument, and an error that prints the value
  // back puts the secret on screen and into scrollback.
  const got = String(arg("--port", "(not given)"));
  console.error("Got: " + (got.length > 12 ? got.slice(0, 6) + "… (" + got.length + " chars — did an API key run into it?)" : got));
  process.exit(1);
}
if (!arg("--data")) {
  console.error("--data <project home>/audit is required (the folder holding one record per library).");
  process.exit(1);
}

// ---------------------------------------------------------------- websocket
// Hand-rolled RFC6455, because a dependency here would defeat the point.
const GUID = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11";
// One socket PER FIGMA FILE. The plugin runs per file, so two open libraries
// means two instances dialling in — and keeping only the newest made /exec hit
// whichever file connected last. That is a wrong-file write waiting to happen,
// and a guard downstream is a safety net, not a design.
const plugins = new Map();         // fileKey -> { socket, fileName, at }
const closedNames = new Map();     // fileKey -> fileName, of a file whose plugin closed
let nextId = 1;
const pending = new Map();         // id -> {res, rej, timer, socket}: the socket the call went down

const liveFor = (fileKey) => {
  if (fileKey) {
    const e = plugins.get(fileKey);
    if (e && !e.socket.destroyed) return e.socket;
    return null;                   // asked for a file that is not open: never fall back
  }
  // no file named: only when exactly one file is open, and never a socket that
  // has not said which file it is — a page posing as the bridge could be that one
  const live = [...plugins.values()].filter((e) => !e.socket.destroyed);
  return live.length === 1 ? live[0].socket : null;
};

function frame(str) {
  const p = Buffer.from(str, "utf8"), len = p.length;
  let head;
  if (len < 126) head = Buffer.from([0x81, len]);
  else if (len < 65536) { head = Buffer.alloc(4); head[0] = 0x81; head[1] = 126; head.writeUInt16BE(len, 2); }
  else { head = Buffer.alloc(10); head[0] = 0x81; head[1] = 127; head.writeBigUInt64BE(BigInt(len), 2); }
  return Buffer.concat([head, p]);
}

/* What to do when the file asked for has no live plugin, by name. Figma runs
   one plugin at a time in a file, so running another there (the snapshot)
   closes this one: on one day the bridge "dropped" five times, each right
   after a snapshot, and every time it needed asking which file to reopen. */
/* A file's name is the socket's word, read by whoever reads the hint: quoted
   whole, one line, short; and few kept, so a page cycling keys holds little. */
const named = (n) => JSON.stringify(String(n).replace(/[\u0000-\u001f\u007f]/g, " ").slice(0, 200));
function remember(key, name) {
  closedNames.delete(key);
  closedNames.set(key, name);
  if (closedNames.size > 50) closedNames.delete(closedNames.keys().next().value);
}
function notOpen(fileKey) {
  const had = closedNames.get(fileKey);
  const live = [...plugins.values()].filter((e) => !e.socket.destroyed).map((e) => e.fileName).filter(Boolean);
  return (had ? `Run the bridge plugin in ${named(had)} again. It is no longer connected; running another plugin in that file, such as the snapshot, closes it.` : `Run the bridge plugin in the file ${fileKey}.`)
    + (live.length ? ` Open now: ${live.map(named).join(", ")}.` : "");
}

/* One code run at a time per file, held in the service itself, so every caller is in turn: the tools through
   services.mjs figmaExec, the dashboard page's own /exec, and this service's /table-rows. Two large calls through one
   plugin at once dropped it (2026-12-12). A call is held until the plugin answers, and past a timeout until the code
   itself has finished: a timeout is the bridge giving up, not Figma stopping, so the file is held while the run's mark
   (RUNS, set as it starts and cleared as it ends) is still there, asked every WATCH_MS, up to HOLD_MAX_MS, and let go
   at once when the file's plugin closes (its code went with it). A later call waits, and the log says whom it waits
   for. A call allowed PING_MS or less is never held (the drawing's no-op that keeps a long run going, a claim's beat). */
const flights = new Map();         // fileKey -> the tail of its calls in turn
const holding = new Map();         // fileKey -> { n, head, since, by } of the call holding it, `by` the id its caller gave
let runs = 1;
const RUNS = "globalThis.__toolkitRuns";
// chosen 2026-12-12: a held run is asked after every 2 s (its mark is one property read, the plugin answers it at once), and
// let go after 15 min, past the longest call a caller may ask for (an audit gather, 1,200 s), so a lost mark never holds a file for good
const WATCH_MS = 2000, HOLD_MAX_MS = 15 * 60000;
// a call slower than this has its time told apart in the log: before Figma started it, running, and coming back
// (report 27864c80: "answered in 362s" for a scan of 2.3 s, and no line said where the rest went); chosen, an ordinary scan is under it
const SLOW_MS = 10000;
const RAN = "globalThis.__toolkitRan";
// (and its deadline, globalThis.__toolkitDeadline, the time it was allowed from its start: code that checks it in its
// loops stops itself instead of running on in Figma past its caller (tools/shared/screens-walk.js overTime); 2026-12-13, a screen
// judged for over 15 min after its caller gave up at 120 s)
const DEADLINE = "globalThis.__toolkitDeadline";
// (cleared as the run ends, where it is still this run's, so no later code, a ping or another tool's, reads a deadline
// already past)
const marked = (n, code, timeout) => `${RUNS} = ${RUNS} || {}; ${RUNS}[${n}] = 1; const __at${n} = Date.now(); const __dl${n} = ${DEADLINE} = Date.now() + ${Number(timeout) || 30000};\ntry {\n${code}\n} finally { ${RAN} = { n: ${n}, at: __at${n}, end: Date.now() }; delete ${RUNS}[${n}]; if (${DEADLINE} === __dl${n}) delete ${DEADLINE}; }`;
const headOf = (code) => (String(code).match(/const MODE = "([a-z]+)"/) ? `MODE ${String(code).match(/const MODE = "([a-z]+)"/)[1]}` : `${String(code).length} chars`);
const liveKey = () => { const live = [...plugins.entries()].filter(([, e]) => !e.socket.destroyed); return live.length === 1 ? live[0][0] : null; };
/* The one way code reaches a file's plugin, so what the call says it does is asked here (draw-target.mjs sendRefusal):
   `say` is { does, asked, leaves }, asked of the file it will reach, the one open where it names none, and sent to that file by
   its key, so one opened while the call waits never takes it. With none open, or several, send says so and sends nothing. */
async function exec(code, timeout, fileKey, say, by = null) {
  const key = fileKey || liveKey(), no = sendRefusal(key, { ...say, code });
  if (no && (key || say.does !== "writes")) throw new Error(no);
  const told = readNotice({ ...say, code });
  if (told) console.log(`plugin … ${key || "no file"}: ${told}`);
  if (timeout <= PING_MS || !key || !liveFor(key)) return send(code, timeout, key);
  const before = flights.get(key) || Promise.resolve();
  let free;
  const mine = new Promise((ok) => { free = ok; }), tail = before.then(() => mine);
  flights.set(key, tail);
  const h = holding.get(key);
  if (h) console.log(`plugin … a ${headOf(code)} call to ${key} waits for run ${h.n} (${h.head}, since ${h.since})`);
  // (a wait is bounded by the call's own time: past it the call fails, naming the run it waited for, and its turn is
  // passed on when that run ends; never a caller waiting in silence, 2026-12-13)
  let waited = null;
  const t0 = Date.now();
  const turn = await Promise.race([before.then(() => true), new Promise((ok) => { waited = setTimeout(() => ok(false), timeout); })]);
  clearTimeout(waited);
  // (sent with what is left of its time, so a call ends within it, waiting included)
  const left = Math.max(PING_MS + 1000, timeout - (Date.now() - t0));
  if (!turn) {
    before.then(() => { free(); if (flights.get(key) === tail) flights.delete(key); });
    const w = holding.get(key);
    throw new Error(`held: the file is busy with run ${w ? `${w.n} (${w.head}, since ${w.since})` : "before this one"}, not yet finished; this call waited ${Math.round(timeout / 1000)} s and was not sent`);
  }
  const n = runs++;
  const sent = Date.now();
  holding.set(key, { n, head: headOf(code), since: new Date().toTimeString().slice(0, 8), by });
  let held = false;
  const done = () => { holding.delete(key); free(); if (flights.get(key) === tail) flights.delete(key); };
  try {
    const r = await send(marked(n, code, left), left, key);
    if (r && r.success === false && /timed out/i.test(r.error || "")) held = true;
    // (asked before the file is let go, so no later run has written over it; the answer itself is not kept waiting)
    else if (Date.now() - sent >= SLOW_MS) whereItWent(key, n, sent, Date.now());
    return r;
  } catch (e) {
    if (e.message === "plugin_timeout") held = true;
    throw e;
  } finally {
    // (a run that outlasted its caller is the one whose time most needs telling apart: asked once it ends, before the file goes)
    if (held) { const gaveUp = Date.now(); watch(key, n).then((ended) => ended && whereItWent(key, n, sent, gaveUp, true)).then(done); } else done();
  }
}
async function whereItWent(key, n, sent, back, gaveUp = false) {
  const s = (ms) => `${Math.round(Math.max(0, ms) / 1000)} s`;
  try {
    const r = await send(`return ${RAN} || null;`, 5000, key);
    const t = r && typeof r === "object" && "result" in r ? r.result : r;
    if (!t || t.n !== n) throw new Error("no times kept");
    const tail = gaveUp ? `its caller gave up after ${s(back - sent)}` : `${s(back - t.end)} for the answer to come back`;
    console.log(`plugin … run ${n} in ${key} took ${s((gaveUp ? t.end : back) - sent)}: ${s(t.at - sent)} before Figma started it, ${s(t.end - t.at)} running, ${tail}`);
  } catch (e) { console.log(`plugin … run ${n} in ${key} took ${gaveUp ? "over " : ""}${s(back - sent)}; where the time went is not known (${e.message})`); }
}
async function watch(key, n) {
  console.log(`plugin … run ${n} in ${key} outlasted its time: the file is held until it finishes`);
  for (const end = Date.now() + HOLD_MAX_MS; Date.now() < end; await new Promise((ok) => setTimeout(ok, WATCH_MS))) {
    if (!liveFor(key)) return console.log(`plugin … run ${n} in ${key}: the file's plugin closed, the file let go`);
    try {
      const r = await send(`return !!(${RUNS} && ${RUNS}[${n}]);`, 5000, key);
      if ((r && typeof r === "object" && "result" in r ? r.result : r) === false) { console.log(`plugin … run ${n} in ${key} finished: the file let go`); return true; }
    } catch { /* Figma busy: asked again */ }
  }
  console.log(`plugin … run ${n} in ${key} still marked running after ${HOLD_MAX_MS / 60000} min: the file let go`);
}
function send(code, timeout = 30000, fileKey = null) {
  return new Promise((res, rej) => {
    const plugin = liveFor(fileKey);
    if (!plugin) return rej(new Error(fileKey ? "wrong_file_not_open" : [...plugins.values()].some((e) => !e.socket.destroyed) ? "several_files_open_name_one" : "plugin_not_connected"));
    const id = nextId++;
    // Every command is logged as it leaves and as it comes back, with the
    // connection it went down: a "listing the sets" call sat 240 s in silence
    // on half of one day's runs, and nothing said whether the plugin ever saw
    // it. `plugins` is keyed by file, so the socket is named by its file.
    const conn = [...plugins.entries()].find(([, e]) => e.socket === plugin);
    const who = conn ? `${conn[1].fileName || conn[0]} (since ${conn[1].at.slice(11, 19)})` : "unnamed socket";
    const t0 = Date.now();
    const head = headOf(code);
    console.log(`plugin → #${id} ${head} to ${who}, ${Math.round(timeout / 1000)}s allowed`);
    const timer = setTimeout(() => { pending.delete(id); console.log(`plugin ✗ #${id} no answer from ${who} after ${Math.round((Date.now() - t0) / 1000)}s`); rej(new Error("plugin_timeout")); }, timeout + 5000);
    pending.set(id, { res: (v) => { console.log(`plugin ← #${id} answered by ${who} in ${Math.round((Date.now() - t0) / 1000)}s`); res(v); }, rej, timer, socket: plugin });
    plugin.write(frame(JSON.stringify({ id, method: "EXECUTE_CODE", params: { code, timeout } })));
  });
}

/*
 * Is a file's socket still there? Asked when another socket claims the file.
 *
 * The bridge cannot carry a token (it is the third-party Desktop Bridge,
 * which sends `Origin: null` and nothing else), so a page that opens a socket
 * and says FILE_INFO for an open file looks exactly like the plugin
 * reconnecting. Taking the slot on the claim alone let such a page replace
 * the real plugin and answer `/exec` for that file (toolkit review,
 * 2026-10-31). A live socket answers a ping on loopback within milliseconds;
 * a runtime Figma tore down does not, or is already closed. So the claim wins
 * only over a socket that is gone or silent.
 */
const ALIVE_MS = 3000;
function alive(socket) {
  if (socket.destroyed) return Promise.resolve(false);
  return new Promise((done) => {
    const timer = setTimeout(() => { socket.off("pong", onPong); done(false); }, ALIVE_MS);
    const onPong = () => { clearTimeout(timer); done(true); };
    socket.once("pong", onPong);
    try { socket.write(Buffer.from([0x89, 0])); } catch { clearTimeout(timer); done(false); }
  });
}

function attach(socket) {
  socket.setNoDelay(true);
  const feed = decoder();

  socket.on("data", (d) => {
    for (const ev of feed(d)) {
      if (ev.type === "close") { socket.end(); return; }
      if (ev.type === "too_large") { console.error(`refused a socket message over ${MAX_MESSAGE} bytes — the socket is closed`); socket.destroy(); return; }
      if (ev.type === "ping") { socket.write(Buffer.concat([Buffer.from([0x8a, ev.data.length]), ev.data])); continue; }
      if (ev.type === "pong") { socket.emit("pong"); continue; }

      let msg; try { msg = JSON.parse(ev.data.toString("utf8")); } catch { continue; }
      if (msg.id && pending.has(msg.id)) {
        // an answer counts only from the socket the call was sent down: ids are
        // sequential, so any other socket could guess one and answer for Figma
        if (pending.get(msg.id).socket !== socket) { console.error(`refused an answer to #${msg.id} from a socket it was not sent to`); continue; }
        const { res, rej, timer } = pending.get(msg.id);
        pending.delete(msg.id); clearTimeout(timer);
        msg.error ? rej(new Error(String(msg.error))) : res(msg.result);
        continue;
      }
      if (msg.type === "FILE_INFO" && msg.data && msg.data.fileKey) {
        const key = msg.data.fileKey, fileName = msg.data.fileName || null;
        const take = () => {
          if (socket.destroyed) return;
          plugins.set(key, { socket, fileName, at: new Date().toISOString() });
          console.log(`bridge: ${named(fileName || key)} (${key}) connected; open now: ${[...plugins.values()].filter((e) => !e.socket.destroyed).length}`);
        };
        // A reconnect from the same file replaces that file's socket only when
        // the old one is gone: Figma restarts plugin runtimes constantly, and
        // a dead one is closed or silent. One that still answers keeps the file.
        // Asked again of whoever holds the file once the ping is settled: two
        // claims racing must not let the second take the first's new slot unasked.
        const claim = () => {
          const prev = plugins.get(key);
          if (!prev || prev.socket === socket) return take();
          alive(prev.socket).then((up) => {
            if (plugins.get(key) !== prev) return claim();   // settled meanwhile: ask the new holder
            if (up) { console.error(`refused a second socket for ${fileName || key}: the one it has still answers`); return socket.destroy(); }
            prev.socket.destroy();
            take();
          });
        };
        claim();
      }
    }
  });
  // Each file's plugin coming and going is logged, with what it took down: a file dropped mid-run (2026-12-04: the
  // scratch's when the library's was run, the library's at a restart) left no line to say when, or which.
  const gone = () => {
    const lost = [...pending.values()].filter((e) => e.socket === socket).length;
    for (const [k, e] of plugins) if (e.socket === socket) {
      plugins.delete(k); if (e.fileName) remember(k, e.fileName);
      console.log(`bridge: ${named(e.fileName || k)} (${k}) closed; ${lost} call${lost === 1 ? "" : "s"} lost; open now: ${[...plugins.values()].filter((x) => !x.socket.destroyed).length}`);
    }
    // Figma tears the plugin runtime down mid-call routinely. Fail the calls
    // sent down this socket now rather than making the page sit out a
    // 35-second timeout for an answer that can no longer arrive: no other
    // socket may answer them.
    for (const [id, e] of pending) if (e.socket === socket) { clearTimeout(e.timer); e.rej(new Error("plugin_not_connected")); pending.delete(id); }
  };
  socket.on("close", gone);
  socket.on("error", gone);
  // The HTTP server keeps an upgraded socket half-open when its peer goes
  // (allowHalfOpen), so a runtime torn down without a close frame never
  // reached `close`: its file stayed held and its calls waited out their timeout.
  socket.on("end", () => socket.destroy());
}

// ------------------------------------------------------------------- record
// Written atomically: the file is the record, and a half-written record is
// worse than a stale one.
async function readData(lib) {
  const file = recordFor(lib);
  if (!existsSync(file)) return { rows: {}, libraries: {}, runs: {}, meta: {} };
  try { return JSON.parse(await readFile(file, "utf8")); }
  catch (e) { throw new Error(basename(file) + " is not valid JSON: " + e.message); }
}
async function writeData(obj, lib) {
  // A read may fall back to the first record; a write may not. Filing a mobile
  // run into web's queue is unrecoverable by inspection — both are plausible.
  if (!LEGACY && !lib) {
    const found = existsSync(AUDIT_DIR) ? readdirSync(AUDIT_DIR).filter((f) => f.endsWith(".json") && !f.endsWith(".tmp")) : [];
    if (found.length > 1) throw new Error(`this project has ${found.length} library records; name the one to write with ?lib=<file key>`);
  }
  const file = recordFor(lib);
  await mkdir(dirname(file), { recursive: true });
  /*
   * A tmp name only this write uses.
   *
   * `file + ".tmp"` is the same path for every writer, and there are several:
   * this route, `POST /patch`, and `rows.mjs`'s CLI, which the README offers
   * as interchangeable with the route and four skills tell sessions to use.
   * Two overlapping writes then share one tmp file — one renames it away
   * under the other, which fails with ENOENT, and the file left on disk is
   * whatever the interleaving produced. Eleven of thirty concurrent trials
   * left the record UNPARSEABLE, and an unparseable record is a dead
   * dashboard for that library and a committed one, since records are in git.
   *
   * A unique name makes each write atomic against the others: every writer
   * renames its own complete file over the record, so the loser of a race
   * loses its update — which is recoverable by re-running — rather than
   * leaving a broken file, which is not.
   */
  const tmp = file + "." + process.pid + "." + (writeData.n = (writeData.n || 0) + 1) + ".tmp";
  try {
    await writeFile(tmp, JSON.stringify(obj, null, 2) + "\n", "utf8");
    // The record as it was, kept beside it as `<key>.json.prev`: one file,
    // overwritten on every write, outside the `.json` glob every reader of
    // records uses. Git holds the record at run boundaries — about four
    // commits a day, with up to twelve hours and a hundred rows between
    // them — and this covers the one class git cannot: a write that was
    // wrong the moment it landed.
    // Copied, not renamed: a rename leaves a moment with no record at all.
    try { await copyFile(file, file + ".prev"); } catch (e) { if (e.code !== "ENOENT") throw e; }
    await rename(tmp, file);
  } catch (e) {
    // Never leave the scratch file behind to be served or globbed as a record.
    try { await rm(tmp, { force: true }); } catch { /* the write's own error, rethrown below, is the one to report */ }
    throw e;
  }
}

/*
 * ONE WRITER AT A TIME, PER RECORD.
 *
 * `/patch` and `/rows` both read the whole record, change it in memory and
 * write the whole record back. `readData` awaits an 870KB `readFile`, and
 * that await is the window: four concurrent patches on four DIFFERENT rows
 * lost three of them, and all four answered `{"ok":true}`. Nothing errors,
 * nothing re-reads, and the next GET shows the row untouched — which reads,
 * to the person it happens to, as "I must not have clicked it".
 *
 * A promise chain per record file serialises the read-modify-write so each
 * one sees the previous one's result: the page's own ticks, and a page
 * ticking while a run files rows. A session running `rows.mjs --data` is
 * another process, so each turn also holds the record's lock (rows.mjs
 * `oneWriter`), which that CLI takes too: of four sessions filing at once,
 * one to three were lost (report 44e53d63).
 */
const writeChain = new Map();
const inOrder = (lib, fn) => { const file = recordFor(lib); return chained(file, async () => (await import("./rows.mjs")).oneWriter(file, "the audit service", fn)); };
// The context document is a file like a record and takes its writes through the same chain, keyed by its path.
function chained(key, fn) {
  const prev = writeChain.get(key) || Promise.resolve();
  const next = prev.then(fn, fn);
  // Keep the chain alive but never let it reject: a failed write must not
  // poison every later one.
  writeChain.set(key, next.then(() => {}, () => {}));
  return next;
}

// The last docs-site build failure, or null. Surfaced on /status because a
// site that has silently stopped rebuilding looks exactly like a site with
// nothing to say — one real log held 127 build failures that nothing reported.
let lastBuildError = null;
// what holds this port on [::1] in this service's place, or null: said on /status (the listen below); only another
// process holding it (EADDRINUSE), set the moment the bind fails and named once lsof says who. [::1] not served for any
// other reason (no IPv6 loopback on this machine) is `loopback6Off`: no other process answers the plugin there
let loopback6Clash = null, loopback6Off = null;

// --------------------------------------------------------------------- http
// Buffers, not string concatenation: a multi-byte character split across two
// TCP chunks decodes to U+FFFD when each chunk is stringified on its own, so a
// note with an accent or an em dash arrived silently corrupted.
const body = (req) => new Promise((resolve, reject) => {
  const chunks = []; let size = 0;
  req.on("data", (c) => {
    size += c.length;
    if (size > 8e6) { reject(new Error("too_large")); req.destroy(); return; }
    chunks.push(c);
  });
  req.on("error", reject);
  req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
});
const json = (res, code, obj) => {
  res.writeHead(code, { "Content-Type": "application/json", "Cache-Control": "no-store" });
  res.end(JSON.stringify(obj));
};

// Only this page may drive the service. A cross-site POST with a text/plain
// body is a CORS *simple* request: no preflight, no consent, and the attacker
// never needs to read the reply because running the code is the whole attack.
// Same-origin fetches send no Origin on GET and send this origin on POST.
const ALLOWED = new Set([`http://localhost:${PORT}`, `http://127.0.0.1:${PORT}`]);
// The names this machine is addressed by, with this port: the HTTP routes and the socket both take only these.
const LOCAL_HOST = (h) => [`localhost:${PORT}`, `127.0.0.1:${PORT}`, `[::1]:${PORT}`].includes(String(h || ""));
const sameOrigin = (req) => {
  const o = req.headers.origin;
  if (o === undefined) return req.method === "GET";   // a form post always sends one
  return ALLOWED.has(o);
};

// Why `lib` names no record of this project, or null: /rows's guard (its comment says why), and PUT /data's and
// /patch's, which took any key and created `<key>.json` beside the project's records.
function unknownLib(lib) {
  if (!lib || LEGACY) return null;
  const known = new Set((existsSync(AUDIT_DIR) ? readdirSync(AUDIT_DIR) : [])
    .filter((f) => f.endsWith(".json") && !f.endsWith(".tmp")).map((f) => f.replace(/\.json$/, "")));
  const routed = contract.layout(null, LABEL).files || {};
  // a role routes one file as an object or several as a list (contract.entries reads both)
  for (const list of Object.values(routed)) for (const f of contract.entries(list)) if (f && f.key) known.add(f.key);
  return known.size && !known.has(String(lib)) ? "this project does not know the file key " + lib +
    " \u2014 name it in the project's context document, or file against the service for the project that owns it" : null;
}
// held(): a request is work until its handler settles, so a stale dashboard restarts only between requests
// The context document written whole: through a tmp name only this write uses, as `CONTEXT + ".tmp"` was one path
// for every writer. Six concurrent rulings: three failed with ENOENT renaming a tmp another had already moved, and
// of the three that answered ok only two reached the document, the project's source of truth. The tmp name stops
// only the crash: two rulings that both read the document before either wrote still lose one, so every caller
// reads, changes and writes it inside chained(CONTEXT), and this is its one writer.
// (`file`: the document the ruling lives in, decisions.md beside CONTEXT where it exists; still chained on CONTEXT)
async function writeContext(next, file = CONTEXT) {
  const tmp = file + "." + process.pid + "." + (globalThis.__rulingN = (globalThis.__rulingN || 0) + 1) + ".tmp";
  try {
    await writeFile(tmp, next, "utf8");
    await rename(tmp, file);
  } catch (e) {
    try { await rm(tmp, { force: true }); } catch { /* the write's own error, rethrown below, is the one to report */ }
    throw e;
  }
}
const server = createServer(held(async (req, res) => {
  const url = new URL(req.url, "http://localhost");
  try {
    // Only requests addressed to this machine: a page on another site that
    // rebinds its own name to 127.0.0.1 sends its own Host, and without this
    // could read the record, since a same-origin GET carries no Origin.
    if (!LOCAL_HOST(req.headers.host)) return json(res, 421, { error: "wrong_host" });
    // relayed from a project's address (dashboards.mjs): meant for another project, refused, never acted on these records
    { const meant = req.headers[LABEL_HEADER]; if (meant && meant !== LABEL) return json(res, 421, { error: "wrong_project", hint: `this dashboard is ${LABEL}'s, and the request was meant for ${meant}'s: open it again` }); }
    if (!sameOrigin(req)) {
      // /health is the exception: the Figma plugin probes it from its own
      // sandbox origin before opening the socket.
      if (url.pathname !== "/health") return json(res, 403, { error: "cross_origin" });
    }
    // The plugin's discovery loop probes /health before opening a socket, every 10 s while it holds a connection and
    // every 3 s while it holds none, and dials only a port whose answer has the console MCP's shape: `status` "ok", a
    // `version` string and `clients`, read by a fetch from its sandbox's null origin, so only with
    // Access-Control-Allow-Origin (the console MCP sends `*`; this says only status, port, pid and a count). Without
    // them a plugin already running never dialled a service started or restarted after it, only its launch scan did,
    // so every restart meant rerunning the plugin in each file (2026-11-30: four files stranded all evening).
    if (url.pathname !== "/health") lastAsked = Date.now();
    // (which project, and whether it runs on demand: a page shown again checks it is still its own dashboard, Base.astro)
    // (busy: work in progress besides this request, a plugin call or a build: a restart asked from the address waits for it)
    if (url.pathname === "/alive") return json(res, 200, { ok: true, label: LABEL, onDemand: IDLE_EXIT > 0, busy: pending.size > 0 || inProgress() > 1 });
    if (url.pathname === "/health") {
      res.setHeader("Access-Control-Allow-Origin", "*");
      return json(res, 200, { status: "ok", service: "figma-console-mcp", version: "dashboard-1", serverVersion: "dashboard-1", clients: [...plugins.values()].filter((e) => !e.socket.destroyed).length, port: PORT, pid: process.pid });
    }

    // Which checkout this service runs and which folder it serves: a client finds a service by its --data, then
    // asks this before anything else, and refuses one running another checkout's code (services.mjs, call).
    if (url.pathname === "/checkout" && req.method === "GET")
      return json(res, 200, { root: resolve(HERE, "../.."), data: AUDIT_DIR });

    // the dashboards check (check-services.mjs), finding this process older than a file it binds, asks it to restart
    // once idle now rather than at its next minute's look; it answers whether it is stale, supervised, and holds a plugin
    // (which keeps it from restarting for as long as the plugin is open)
    if (url.pathname === "/restart-when-idle" && req.method === "POST") return json(res, 200, { ...selfRestart.now(), plugin: plugged() });

    if (url.pathname === "/status") {
      const files = [...plugins.entries()]
        .filter(([, e]) => !e.socket.destroyed)
        .map(([fileKey, e]) => {
          // the run holding the file, and the id its caller gave: the page says whom a slow check waits for
          const h = holding.get(fileKey);
          return { fileKey, fileName: e.fileName, at: e.at, busy: h ? { run: h.n, by: h.by } : null };
        });
      return json(res, 200, {
        plugin: files.length > 0,
        files,                                   // every library currently open
        file: files[0] || null,                  // kept for the page's simple case
        data: AUDIT_DIR, claude: !!PROVIDER, ai: PROVIDER ? PROVIDER.name : null, buildError: lastBuildError, loopback6Clash, loopback6Off, transient: TRANSIENT,
        // whether a supervisor brings it back when it restarts itself (check-services' judge, a plugin-held stale service)
        supervised: selfRestart.supervised()
      });
    }

    // The scanner belongs to the SKILL, and this serves that same file.
    //
    // This is the whole point. An audit must produce the same result whether a
    // session runs it or someone presses Audit here — so there is exactly one
    // implementation of the deterministic layer, and the skill owns it. When
    // this directory had its own copy, the page's audit checked seven rule
    // families while the skill defined about twenty-five: two different tools
    // wearing the same button, and no error anywhere to say which one you got.
    // a run's service (--transient) is the bridge and nothing else: what a draw asks (above, and /exec) is answered, and
    // every other route refused, so nothing found by its folder can read or file a project's records through it
    if (TRANSIENT && url.pathname !== "/exec") return json(res, 403, { error: "transient", hint: "this is a run's service, the bridge only (eval.mjs --projects … --draw): ask the project's own service" });

    if (url.pathname === "/scripts") {
      const [sweep, audit, judge, fix, buckets, checks, scoring, measures, foundations, walker, links, snapshot, pairing, stages, descriptions] = await Promise.all([
        readFile(join(SCANNER, "sweep.js"), "utf8"),
        readFile(join(SCANNER, "audit.js"), "utf8"),
        readFile(join(SCANNER, "judge.txt"), "utf8"),
        readFile(join(SCANNER, "fix.txt"), "utf8"),
        readFile(join(SCANNER, "buckets.json"), "utf8"),
        readFile(join(SCANNER, "checks.json"), "utf8"),
        readFile(join(SCANNER, "scoring.json"), "utf8"),
        readFile(join(SCANNER, "measures.json"), "utf8"),
        readIf(FOUNDATIONS),
        readIf(join(VALIDATOR, "walk-figma.js")),
        readIf(LINKS),
        // Served for headless use, where the bridge evaluates it as a function body: the return the plugin file itself cannot carry (see its tail).
        readIf(SNAPSHOT).then((t) => (t ? t + "\nreturn __headless();\n" : t)),
        readIf(PAIRING),
        readIf(STAGES),
        readIf(DESCRIPTIONS)
      ]);
      // Everything the audit DECIDES ships from the skill: what to check
      // (audit), what survives (judge), how a fix is written (fix), and which
      // bucket a finding lands in (buckets). The page decides only how to draw
      // the result.
      // `?file=<key>`: the snapshot script carries that file's settings, as the router sends the plugin them
      // (projects.cjs fileSettings: pages.iconPages among them), and the roles the routing block gives it. Headless,
      // the plugin is sent none otherwise, so an icon page named only in the settings read as no icon page.
      const file = url.searchParams.get("file");
      const forFile = {};
      let served = snapshot;
      if (file) {
        const files = (existsSync(CONTEXT) && contract.routing(CONTEXT).files) || {};
        forFile.fileRoles = ((contract.entries(files.library) || []).find((e) => e.key === file || e.id === file) || {}).roles || [];
        try { if (snapshot) served = withSettings(snapshot, contract.fileSettings([{ doc: CONTEXT, files }], [file])); }
        catch (e) { forFile.fileSettingsError = e.message; served = null; }
      }
      // the knowledge base's component pages travel ahead of the scanner (`const KBLOCKS`), so a live scan checks what a
      // component's kind asks (a form control's border, its Accessibility section) as a stored one does
      const auditServed = kbConstant(join(HERE, "..", "..")) + audit;
      return json(res, 200, { sweep, audit: auditServed, judge, fix, buckets: JSON.parse(buckets), checks: JSON.parse(checks), scoring: JSON.parse(scoring), measures: JSON.parse(measures),
                              foundations, walker, validator: true, links, snapshot: served, pairing, stages: stages ? JSON.parse(stages) : null, descriptions, ...forFile });
    }

    // The tokens and icons stages on the LIVE file: the page gathers the facts through the snapshot plugin's
    // facts mode and hands them here, because the checks are node modules and the page is not (as /validate).
    // The same liveChecks bin/audit and Audit lite call, so the three runners file one answer. Who uses the tokens is
    // the project record's to say: the file's own bindings decide what is unused only where it is its tokens' only user
    // (selfUsedOf: tokens and components, and no other components library); otherwise the unused check is left to the snapshot watch below, which reads every components
    // library. `applies` (liveApplies) is what the page's appliesTo reads for the two stages.
    // A tokens or icons library's checks, from its stored snapshot, now: the
    // watch's own filing (fileStored below) for one file, so a file that is not
    // open in Figma is still audited from what was last stored, and the run
    // says which it read. A components library is audited live, never here.
    // Whether each file's stored snapshot is older than its last save in Figma:
    // the dashboard marks such a file "snapshot again". Figma's newest version
    // (autosaves included) against the file's last delivery here. Asked of
    // Figma at most every five minutes; with no token, said once, no marks.
    if (url.pathname === "/freshness" && req.method === "GET") {
      try { return json(res, 200, Object.assign({ ok: true }, await freshness())); }
      catch (e) { return json(res, 200, { ok: false, error: e.message }); }
    }

    if (url.pathname === "/audit-stored" && req.method === "POST") {
      const { fileKey } = JSON.parse(await body(req));
      if (!fileKey) return json(res, 400, { ok: false, error: "fileKey required" });
      if (!fileStored) return json(res, 200, { ok: false, error: "this project stores no tokens snapshot yet" });
      try {
        const out = await fileStored(fileKey);
        // nothing read is a refusal, never an empty clean run: an empty full run would close every row
        if (!out.snapshotAt) return json(res, 200, { ok: false, error: "no tokens snapshot is stored for this project yet: snapshot the file first" });
        if (!out.filed.length) return json(res, 200, { ok: false, error: "the stored snapshot holds nothing from this file to check: snapshot it first" });
        return json(res, 200, Object.assign({ ok: true }, out));
      }
      catch (e) { return json(res, 200, { ok: false, error: e.message }); }
    }

    if (url.pathname === "/library-checks" && req.method === "POST") {
      const { facts, fileKey } = JSON.parse(await body(req));
      if (!facts || !facts.tokens || !fileKey) return json(res, 400, { ok: false, error: "facts and fileKey required" });
      if (facts.fileKey && facts.fileKey !== fileKey) return json(res, 200, { ok: false, error: `those facts are ${facts.fileName || "another file"}'s, not ${fileKey}'s` });
      try {
        const L = await libraryChecks();
        const { slug } = await import(pathToFileURL(join(HERE, "..", "snapshot", "spec.cjs")).href);
        const out = L.liveChecks(facts, fileKey, { names: await iconNamesFor(L, await readContext(), fileKey), slug, selfUsed: L.selfUsedOf(contract.auditRecords(contract.layout(null, LABEL)), fileKey) });
        return json(res, 200, Object.assign({ ok: true, applies: L.liveApplies(facts), measures: L.liveMeasures(facts) }, out));
      } catch (e) { return json(res, 200, { ok: false, error: e.message }); }
    }

    // The validator's engine, run here because it is node code and the page
    // is not: the page walks the trees through the plugin and hands them over.
    // The engine is the skill's file, imported at call time so an edit to it
    // reaches the next run with no restart.
    if (url.pathname === "/validate" && req.method === "POST") {
      // `framework` and its component map come from the project's audit
      // settings and are passed straight through: the engine decides what a
      // framework layer means, this only carries it. Without them the MUI
      // rules existed and only a session could run them, which is the shape
      // of a check that is documented and not executable.
      const payload = JSON.parse(await body(req));
      const { target, framework, frameworkMap } = payload;
      // THREE sources, one shape. `specs` are the plugin's own records of the
      // LIVE file — the dashboard's audit reads the library this way, because
      // an audit is about the present and a snapshot is about a stored state
      // (toolkit-standard §D 5): a loose shadow removed from a dialog stayed
      // in the Web build queue all afternoon while the Broken tokens tab,
      // which reads Figma, had cleared. `components` are trees a caller has
      // already read and normalised, left alone. Neither given, the STORED
      // snapshot is read — the docs build's input, which the Implementation
      // tables must stay reproducible from. Specs and stored specs pass
      // through the same `resolveSpec`, so the live audit and the stored
      // docs describe a component in one shape.
      let components = payload.components;
      // Given trees are the caller's own reading, and are scoped by
      // construction; a snapshot read has to say whether it could be narrowed.
      let scoped = true, unreadable = [];
      let read = payload.components ? "given" : Array.isArray(payload.specs) ? "figma" : "snapshot";
      if (Array.isArray(payload.specs)) components = payload.specs.map(resolveSpec);
      if (!Array.isArray(components)) {
        let read;
        try { read = storedComponents(payload.fileKey || null); }
        catch (e) { return json(res, 200, { ok: false, error: "no stored components to validate: " + e.message }); }
        components = read.components; scoped = read.scoped; unreadable = read.unreadable || [];
        if (!components.length) return json(res, 200, { ok: false, scoped,
          error: payload.fileKey && !scoped
            ? "no stored components for " + payload.fileKey + " \u2014 this project's routing does not name that file, or it has never been snapshotted"
            : "the snapshot holds no component specs \u2014 take a snapshot first" });
      }
      if (!target || !Array.isArray(components)) return json(res, 400, { ok: false, error: "target and components required" });
      const engine = VALIDATE;
      try {
        const m = await import(pathToFileURL(engine).href + "?t=" + Date.now());
        const opts = framework ? { framework, frameworkMap } : {};
        // The state axis and its options are the library's own vocabulary,
        // from its settings; without them the state checks stay silent.
        const states = contract.validatorStates(await readContext(), payload.fileKey || null);
        if (states) opts.states = states;
        // `fromSnapshot` is the engine's own normalisation of a stored spec —
        // it is what the docs build applies (lib/snapshot.js) and what the
        // header above says BOTH consumers go through. This one did not, so
        // the two readers of one file disagreed: a rule reading a field
        // `fromSnapshot` adds fires on the page and not in the queue. Given
        // trees are already the caller's own reading and are left alone.
        if (!payload.components && m.fromSnapshot) components = m.fromSnapshot(components);
        // Run first, then ask what stayed silent: a class that raised a
        // finding ran, and saying otherwise beside its own rows is the one
        // answer a trust question must never get.
        const found = m.validate(components, target, opts);
        return json(res, 200, { ok: true, target, framework: framework || null,
          read, components: components.length,
          // Whether this IS one library's components or everything the store
          // holds. A caller filing `full: true` on an unscoped read closes
          // rows for libraries it never looked at.
          scoped,
          // Component names AND the shared causes a finding may be filed
          // against instead — a text style is not a component, and a row
          // filed on one could never be closed by a full run that listed
          // only components.
          scope: [...new Set(components.map((c) => c.name).concat(found.filter((f) => f.shared).map((f) => f.component)))],
          // Specs the store holds but this run could not parse. A half-written
          // one used to vanish from the count with `ok: true` and nothing
          // said, so "clean" and "never read" looked the same.
          unreadable,
          silent: m.silentClasses(components, target, found),
          unmapped: framework && m.unmappedFor ? m.unmappedFor(components, frameworkMap || {}) : [],
          findings: found });
      } catch (e) { return json(res, 200, { ok: false, error: e.message }); }
    }

    // A library's components against its code's, by name: which are in both,
    // which only one side has. The page hands over the names it read from the
    // LIVE file; the code is the folder the library's settings name. The same
    // comparison the docs site's Parity page draws from the stored snapshot,
    // through the same module, so the two cannot disagree about what a name
    // match is. Reads only: nothing is written here.
    if (url.pathname === "/parity" && req.method === "POST") {
      const { lib, figma } = JSON.parse(await body(req));
      const c = await readContext();
      const settings = (c.libraries || {})[lib];
      if (!settings) return json(res, 200, { ok: false, error: "the context document has no audit-settings entry for this library" });
      // No code named is a fact about the project, not a failure of the run.
      if (!settings.code || !settings.code.repo) return json(res, 200, { ok: true, stated: null });
      try {
        const m = await import(pathToFileURL(INVENTORY).href + "?t=" + Date.now());
        const found = m.codeComponents(join(contract.expand(settings.code.repo), settings.code.components || ""));
        if (!found) return json(res, 200, { ok: false, error: "the code is stated as " + (settings.code.components || ".") + " in " + settings.code.repo + ", and that folder is not there" });
        const built = settings.framework ? settings.frameworkComponents || {} : {};
        const r = m.compare((figma || []).map((title) => ({ title })), found, (name) => built[name]);
        return json(res, 200, { ok: true, stated: settings.code.repo, components: found.length,
          both: r.both.map((b) => ({ figma: b.page.title, code: b.code.name, sameName: b.sameName })),
          figmaOnly: r.figmaOnly.map((p) => p.title),
          codeOnly: r.codeOnly.map((k) => ({ name: k.name, path: k.path })) });
      } catch (e) { return json(res, 200, { ok: false, error: e.message }); }
    }

    // The project's preferences, read from its context document on every call.
    if (url.pathname === "/context" && req.method === "GET") return json(res, 200, await readContext());

    // A ruling goes to the project's rulings log, the one place it lives: decisions.md beside the context document, or
    // the document's own §6 in a project not yet split (contract.rulingsDocOf). Whether a ruling is already recorded is
    // asked of both, so a half-moved log is never written twice.
    if (url.pathname === "/ruling" && req.method === "POST") {
      const { text, where, about, dryRun, remove, ruledAt, ruledOn } = JSON.parse(await body(req)) || {};
      const clean = String(text || "").replace(/\s+/g, " ").trim();
      if (!clean) return json(res, 400, { error: "text required" });
      // read, checked and written in one turn of the chain: two rulings at once both land
      const [code, out] = await chained(CONTEXT, async () => {
      if (!existsSync(CONTEXT)) return [200, { ok: false, error: "no context document at " + CONTEXT }];
      const FILE = contract.rulingsDocOf(CONTEXT);
      const md = await readFile(FILE, "utf8");
      const both = contract.decisionsText(CONTEXT);
      // Taken back (the note's ruling box unticked): the row the dashboard wrote goes; one no longer there is said, not refused.
      if (remove === true) {
        // the component the record call named, when the page sends it: only that row goes, the same ruling made
        // on another component stays; without one (the page before it sent it) every row the dashboard wrote goes
        const under = typeof where === "string" ? where.replace(/\s+/g, " ").trim() : null;
        // its own date cell, so the same component's row of another day stays
        // by name alone only for a row from before `ruledOn`: given one, a renamed component is the block below's to find
        // Tried in the file a ruling is written to, then, in a half-moved project, in the context document's §6 where
        // the row may still stand: { back } the file's text without it, or { reply } an answer to give as it is.
        const takeBack = (md, FILE) => {
          let back = typeof ruledOn === "string" && ruledOn ? removeRuling(md, clean, under, ruledOn) : removeRuling(md, clean, under);
          // none under that component. The row this one recorded, found by its date cell (`ruledOn`, which the record
          // call answered; from an older page, the day of its `ruledAt`), is this row's own under the name it had then
          // (the component renamed, or recorded before it had a name): that row goes, and no other. Otherwise the row
          // stands under another component, whose finding it still closes (a row closed by it before rulingAlready
          // marked such rows), and it stays; several of that day cannot be told apart, so nothing is removed.
          if (!back && where) {
            const mine = rulingsOf(md).filter((r) => r.key === textKey(clean) && DASHBOARD_WHY.test(r.why));
            const day = typeof ruledAt === "string" ? ruledAt.slice(0, 10) : null;
            const thatDay = mine.filter((r) => typeof ruledOn === "string" && ruledOn ? r.date === ruledOn : day && r.date.slice(0, 10) === day); // a day's second row is "2026-11-26b"
            if (thatDay.length > 1) return { reply: [200, { ok: false, error: "that ruling has " + thatDay.length + " rows recorded that day, none under this component: strike the one to take back in " + basename(FILE) }] };
            if (thatDay.length === 1) back = removeRuling(md, clean, thatDay[0].why.replace(/^Recorded from the audit dashboard, on /, "").replace(/(, about: .*)?\.$/, ""), thatDay[0].date);
            // a row under this very component whose date cell is not the one recorded (re-dated by hand): not taken by name
            // (the same component's row of another day would go with it), and not called another's
            else if (under && removeRuling(md, clean, under)) return { reply: [200, { ok: false, error: "no row of this ruling is dated " + ruledOn + ", but one under " + under + " of another date stands: strike the one to take back in " + basename(FILE) }] };
            else if (mine.length) return { reply: [200, { ok: true, absent: true, elsewhere: true }] };
          }
          return { back };
        };
        let back = null, from = FILE;
        for (const [file, text] of FILE === CONTEXT ? [[FILE, md]] : [[FILE, md], [CONTEXT, await readFile(CONTEXT, "utf8")]]) {
          const t = takeBack(text, file);
          if (t.reply) return t.reply;
          if (t.back) { back = t.back; from = file; break; }
        }
        // one written by hand stays: it is the maintainer's to strike in the document
        if (!back && rulingsOf(both).some((r) => r.key === textKey(clean))) return [200, { ok: false, byHand: true, error: "that ruling was written in " + basename(FILE) + " by hand, not recorded here: strike it there" }];
        if (!back) return [200, { ok: true, absent: true }];
        if (dryRun) return [200, { ok: true, dryRun: true, file: from }];
        await writeContext(back, from);
        return [200, { ok: true, removed: true, file: from }];
      }
      // Said as a fact the page can act on: a ruling already recorded still closes the row it is written under.
      if (rulingsOf(both).some((r) => r.key === textKey(clean))) return [200, { ok: false, already: true, error: "that ruling is already in " + basename(FILE) }];
      // The Why column names the component the ruling was made on and the
      // finding it answered: that is what lets the judge apply it to that
      // component and to the same finding on any other.
      // one line, always: a newline in `where` would split the log's row and write lines of its own into the document
      const on = String(where || "the queue").replace(/\s+/g, " ").trim() + (about ? ", about: " + String(about).replace(/\s+/g, " ").trim().slice(0, 140) : "");
      // the date cells a row still holds after its line went (a take-back whose reopen failed) are not handed out again
      // (the project's records: the one file a legacy --data names, else the folder's; one unread is said, and its dates
      // are simply not held)
      // (and, in a half-moved log, the dates the context document's §6 still holds)
      const heldDates = FILE === CONTEXT ? [] : rulingsOf(await readFile(CONTEXT, "utf8")).map((r) => r.date);
      const records = LEGACY ? [DATA_ARG] : (existsSync(AUDIT_DIR) ? readdirSync(AUDIT_DIR).filter((n) => n.endsWith(".json") && !n.endsWith(".tmp")) : []).map((f) => join(AUDIT_DIR, f));
      for (const f of records) {
        try { for (const r of Object.values(JSON.parse(await readFile(f, "utf8")).rows || {})) if (r && typeof r.ruledOn === "string") heldDates.push(r.ruledOn); }
        catch (e) { if (e.code !== "ENOENT") console.warn("ruling: could not read " + f + " for the dates its rows hold \u2014 " + e.message); } // (none yet: nothing held)
      }
      const next = appendRuling(md, clean, on, undefined, heldDates);
      if (!next) return [200, { ok: false, error: FILE === CONTEXT ? "the context document has no rulings table in §6, and there is no decisions.md beside it" : basename(FILE) + " has no rulings table" }];
      // A dry run answers every check above and writes nothing — the way to
      // probe a live service, after a probe appended a row to a real document.
      if (dryRun) return [200, { ok: true, dryRun: true, file: FILE, wouldAppend: next.split("\n").find((l, i) => l !== md.split("\n")[i]) || "" }];
      await writeContext(next, FILE);
      // the date cell written (a day's second row is "…b"): the page keeps it, so a take-back finds this row exactly
      const had = new Set(rulingsOf(md).map((r) => r.date));
      const wrote = rulingsOf(next).find((r) => r.key === textKey(clean) && !had.has(r.date));
      return [200, { ok: true, file: FILE, date: wrote ? wrote.date : null }];
      });
      return json(res, code, out);
    }

    // Rows are filed here, by every writer — the page and every skill that owns
    // rows — so there is one row key, one match, one owner rule and one close.
    // The payload and the result are described at the top of rows.mjs.
    if (url.pathname === "/rows" && req.method === "POST") {
      const payload = JSON.parse(await body(req));
      /*
       * A key this project does not own is a mistake, not a new library.
       * `recordFor` just joins the key onto the audit folder, so posting a
       * finding with a foreign key created a whole new record answering
       * `{"ok":true}` — and since the plugin dials into whichever service
       * answers first, a run driven at the wrong port filed a real audit into
       * a foreign project's folder, indistinguishable from a second library.
       *
       * Checked against the records that exist AND the project's routing, so
       * a genuinely new library is still accepted the first time it is
       * snapshotted; only a key nothing knows about is refused.
       */
      const foreign = unknownLib(payload.fileKey);
      if (foreign) return json(res, 400, { ok: false, error: foreign });
      // A payload already names the library it audited: that is the record it
      // belongs in, so a run against mobile cannot file into web's queue.
      let out, failed = null;
      await inOrder(payload.fileKey, async () => {
        const data = await readData(payload.fileKey);
        // AWAITED: the writer is loaded from disk now, so this is async. Without
        // the await `out` is a Promise, which serialises to `{}` — every stage
        // would then read `added`/`closed` as undefined and report "nothing
        // filed" however much it had just done.
        try { out = await applyRows(data, payload); }
        catch (e) { failed = e.message; return; }
        if (!payload.dryRun) await writeData(data, payload.fileKey);   // applyRows worked on a copy
      });
      if (failed) return json(res, 400, { ok: false, error: failed });
      return json(res, 200, out);
    }

    if (url.pathname === "/data" && req.method === "GET") return json(res, 200, await readData(url.searchParams.get("lib")));

    if (url.pathname === "/data" && req.method === "PUT") {
      const next = JSON.parse(await body(req));
      /*
       * A record is a shape, and this route took anything. `{"oops":1}`
       * replaced an 870KB, 706-row record with sixteen bytes and answered
       * `{"ok":true}`; there is no backup, so git is the only floor and every
       * tick since the last commit is gone. The page does not use this route,
       * which made it a loaded gun rather than a daily one.
       *
       * The guard is the minimum that distinguishes a record from a mistake:
       * an object with a `rows` object, and no finding's own words but
       * those the record holds (below). It does not validate the rest of a
       * row — that is `applyRows`'s job, and a stricter check here would
       * reject the migrations this route exists to allow.
       */
      if (!next || typeof next !== "object" || Array.isArray(next) || !next.rows || typeof next.rows !== "object" || Array.isArray(next.rows))
        return json(res, 400, { ok: false, error: "that is not a record: a record is an object with a `rows` object" });
      const foreign = unknownLib(url.searchParams.get("lib"));
      if (foreign) return json(res, 400, { ok: false, error: foreign });
      const lib = url.searchParams.get("lib");
      // a finding's own words are shown as markup, and only /rows escapes them: a record sent whole keeps those it holds
      const changed = await inOrder(lib, async () => {
        const held = (await readData(lib).catch(() => null))?.rows || {}, words = (r) => JSON.stringify([r?.fix, r?.rec]);
        const bad = Object.keys(next.rows).find((k) => words(next.rows[k]) !== words(undefined) && words(next.rows[k]) !== words(held[k]));
        if (!bad) await writeData(next, lib);
        return bad;
      });
      if (changed) return json(res, 400, { ok: false, error: `${changed}: a finding's own words (\`fix\`, \`rec\`) are filed by POST /rows, which escapes them` });
      return json(res, 200, { ok: true });
    }

    // Merge one path — how a tick or a note is saved without racing the rest
    // of the record. { path: "rows.n22-661", value: {...} }
    if (url.pathname === "/patch" && req.method === "POST") {
      const { path, value, lib } = JSON.parse(await body(req));
      if (!path) return json(res, 400, { error: "path required" });
      const keys = String(path).split(".");
      // `__proto__.x` would write onto Object.prototype for the life of the
      // process and then be serialised into the record.
      if (keys.some((k) => k === "__proto__" || k === "constructor" || k === "prototype" || k === ""))
        return json(res, 400, { error: "bad_path" });
      // null clears an entry (readers take it as none), but a top-level key is the record's own: `rows` set to null
      // was every row gone; a nested null is stored as sent
      if (keys.length === 1 && value == null) return json(res, 400, { error: "a top-level key is never cleared: patch inside it" });
      // the page shows `fix` and `rec` as markup, and only /rows escapes them (rows.mjs)
      if (keys[0] === "rows") {
        const rows = keys.length === 1 ? Object.values(value) : [keys.length === 2 ? value : { [keys[2]]: true }];
        if (rows.some((r) => r && typeof r === "object" && ("fix" in r || "rec" in r))) return json(res, 400, { error: "a finding's own words (`fix`, `rec`) are filed by POST /rows, which escapes them" });
      }
      const foreign = unknownLib(lib);
      if (foreign) return json(res, 400, { ok: false, error: foreign });
      await inOrder(lib, async () => {
        const data = await readData(lib);
        let node = data;
        for (const k of keys.slice(0, -1)) node = (node[k] = node[k] || {});
        const last = keys[keys.length - 1];
        node[last] = (value && typeof value === "object" && !Array.isArray(value) && node[last] && typeof node[last] === "object")
          ? Object.assign({}, node[last], value) : value;
        await writeData(data, lib);
      });
      return json(res, 200, { ok: true });
    }

    if (url.pathname === "/exec" && req.method === "POST") {
      const { code, timeout, fileKey, by, does, asked, leaves } = JSON.parse(await body(req));
      if (!code) return json(res, 400, { error: "code required" });
      // fileKey is how the page says WHICH library it means. Without it any
      // open file will do, which is only safe when exactly one is open.
      // A timeout is the bridge giving up, not Figma stopping: the code runs
      // on inside the plugin and its writes still land. A rebind reported
      // "Execution timed out" twice and was taken for a failure, then found
      // applied; a retry would have started a second run beside the first.
      const STILL = " The code may still be running in Figma and its writes may still land: read what it changed before running it again.";
      try {
        const result = await exec(code, timeout || 30000, fileKey || null, { does, asked, leaves }, typeof by === "string" ? by.slice(0, 40) : null);
        if (result && result.success === false && /timed out/i.test(result.error || "")) result.error += STILL;
        return json(res, 200, { ok: true, result });
      }
      catch (e) {
        if (e.message === "wrong_file_not_open") return json(res, 200, { ok: false, error: e.message, hint: notOpen(fileKey) });
        return json(res, 200, { ok: false, error: e.message === "plugin_timeout" ? "plugin_timeout:" + STILL : e.message });
      }
    }

    // A Properties table's rows, read from the OPEN file by the snapshot plugin's own walk and recorded as the
    // store records it (store.cjs recordOf), then read as the docs site reads a stored contract
    // (contract-rows.mjs rowsOf): figma-properties-table draws them, so the table and the docs site share one
    // reader and one set of rules, and differ only in when the file was read (toolkit-standard §D 5).
    if (url.pathname === "/table-rows" && req.method === "POST") {
      const { fileKey, pages } = JSON.parse(await body(req));
      if (!Array.isArray(pages) || !pages.length) return json(res, 400, { error: "pages required" });
      const text = await readIf(SNAPSHOT);
      if (!text) return json(res, 200, { ok: false, error: "the service has no snapshot plugin to read the file with" });
      const only = "^(?:" + pages.map((p) => String(p).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|") + ")$";
      let walk;
      // under node fetch's 300 s wait for headers, so a slow walk is said here rather than as "fetch failed" in the client
      try {
        const r = await exec("const PAGES = " + JSON.stringify(only) + ";\n" + text + "\nreturn __headless();\n", 280000, fileKey || null, { does: "reads", leaves: "snapshot" });
        if (r && r.success === false) return json(res, 200, { ok: false, error: r.error || "the Figma call failed and gave no reason" });
        walk = r && typeof r === "object" && "result" in r ? r.result : r;
      } catch (e) {
        if (e.message === "wrong_file_not_open") return json(res, 200, { ok: false, error: e.message, hint: notOpen(fileKey) });
        return json(res, 200, { ok: false, error: e.message });
      }
      if (!walk || !Array.isArray(walk.components)) return json(res, 200, { ok: false, error: "the bridge answered, but not with the file's components" });
      if (fileKey && walk.fileKey && walk.fileKey !== fileKey) return json(res, 200, { ok: false, error: `that read ${walk.fileName || "another file"}, not ${fileKey}` });
      // the routing entry of the file that was read, as deliver.cjs finds it: by the key the walk names
      const read = fileKey || walk.fileKey || null;
      const entry = LAYOUT && LAYOUT.files && read ? contract.entries(LAYOUT.files.library).find((e) => e.key === read || e.id === read) || {} : {};
      const index = existsSync(INDEX) ? JSON.parse(readFileSync(INDEX, "utf8")) : { components: {} };
      const ROWS_OF = join(HERE, "..", "component-contract", "contract-rows.mjs");
      const { rowsFromWalk } = await import(pathToFileURL(ROWS_OF).href + "?m=" + statSync(ROWS_OF).mtimeMs);
      const out = rowsFromWalk(walk.components, {
        known: Object.values(index.components || {}).map((x) => x.name),
        // (read just now, so by the snapshot plugin's own release, never the stored snapshot's)
        deriveWith: { ...(LAYOUT && LAYOUT.doc ? contract.deriveOptions(contract.auditContext(LAYOUT.doc), entry.key, contract.tokensOf(LAYOUT.paths), contract.dtcgOf(LAYOUT.paths)) : {}), release: (/^const VERSION = '([\d.]+)'/m.exec(text) || [])[1] },
        platform: entry.platform || null,
      });
      // (a layer the walk could not read may be a row this table lacks)
      const gaps = ((payload.unstatedOf(walk) || {}).gaps || []).filter((g) => g.kind === "unreadable");
      return json(res, 200, { ok: true, ...out, gaps, fileName: walk.fileName || null });
    }

    // The model, proxied so the key never reaches the page. The route keeps its old name: the page calls it.
    if (url.pathname === "/claude" && req.method === "POST") {
      if (!PROVIDER) return json(res, 200, { ok: false, error: "no_api_key" });
      const { prompt, system, max_tokens, use } = JSON.parse(await body(req));
      // the judge's model and effort, per provider: judge.json's own for Anthropic, its `openai` block for OpenAI; the
      // compatible service and Copilot have no block, so they judge with the model and effort their settings file names
      const judgeAll = use === "judge" ? JSON.parse(await readFile(join(SCANNER, "judge.json"), "utf8")) : null;
      const judge = judgeAll && (PROVIDER.id === "anthropic" ? judgeAll : judgeAll[PROVIDER.id]) || null;
      // logged like a plugin call: a page's Fix this that sat on "Working…" left nothing here to say where (2026-11-26)
      const c0 = Date.now();
      console.log(`${PROVIDER.id} → ${String(prompt || "").length} chars${use ? ` (${use})` : ""}, ${max_tokens || 2000} tokens allowed`);
      const model = (judge && judge.model) || MODEL;
      // Copilot and Codex are no web API but their SDKs (providers.mjs, copilot and codex): the same answer
      // shape back, its failure said as an answer the page reads. Copilot sets its own output limit, so max_tokens is not
      // sent; its first call also starts the runtime, which the time it logs includes.
      if (PROVIDER.call) {
        let got;
        // the tests' bound on a call (FIGMA_AUDIT_TEST_AI_TIMEOUT_MS), honoured only under the test seam
        const timeoutMs = process.env.FIGMA_AUDIT_TEST_PORT === "1" && Number(process.env.FIGMA_AUDIT_TEST_AI_TIMEOUT_MS) || undefined;
        try { got = await PROVIDER.call({ model, key: AI_KEY, system, prompt, timeoutMs }); } catch (e) {
          console.log(`${PROVIDER.id} ← failed: ${e.message}`);
          return json(res, 200, { ok: false, error: e.code === "no_sdk" ? e.message : PROVIDER.name + " did not answer (" + e.message + ")",
            ...(e.spend && { spend: spendOf(PROVIDER, e.spend) }) });
        }
        console.log(`${PROVIDER.id} ← answered in ${Math.round((Date.now() - c0) / 1000)}s${got.premium != null ? `, ${got.premium} premium request(s)` : ""}${got.stop ? ` (${got.stop})` : ""}`);
        if (got.failed) return json(res, 200, { ok: false, error: got.refused ? "refused" : "the model did not answer (" + (got.stop || "no text") + ")", spend: spendOf(PROVIDER, got) });
        return json(res, 200, { ok: true, text: got.text, truncated: got.truncated, spend: spendOf(PROVIDER, got) });
      }
      // NO SAMPLING PARAMETERS. `temperature: 0` was added here on
      // 2026-09-22 to make the judge repeatable — the same 12 candidates
      // survived as 12, 9, 11, 12, 12, 8, 12, 8, 12, 11 over ten runs of
      // one unchanged file — and it was never exercised against the
      // running service. Sonnet 5, like every current model except
      // Haiku 4.5, rejects `temperature`, `top_p` and `top_k` with a 400
      // ("`temperature` is deprecated for this model"), so from the
      // moment the service restarted every judgement call failed and
      // every audit ended at "Audit did not run". Found by pressing the
      // page's Audit button rather than reading this route. Repeatability
      // has to come from the prompt and the rulings, not the sampler.
      // no redirect followed: fetch would carry a custom key header (x-api-key) to whatever host a 30x names, and from
      // https to http; an API that moved is an error to read, never a place to send the key
      let r;
      // bounded: a call that never answers left the page on "Asking the AI…" for good (b5d8b9a3). 180 s is five times
      // the slowest call this service's log holds (35 s, at the default effort fixes then ran at; the judge's at most 14 s)
      try { r = await fetch(API + PROVIDER.path, {
        method: "POST", redirect: "error", signal: AbortSignal.timeout(AI_TIMEOUT_MS),
        headers: PROVIDER.headers(AI_KEY),
        body: JSON.stringify(PROVIDER.body({ model, maxTokens: Math.max(1, Math.floor(Math.min(Number(max_tokens) || 2000, MAX_TOKENS))),
          effort: judge && judge.effort, system, prompt })),
      }); } catch (e) {
        // unreachable, or a redirect refused: said, as an answer the page reads, not a 500
        if (e && e.name === "TimeoutError") { console.log(`${PROVIDER.id} ← no answer in ${AI_TIMEOUT_MS / 1000}s`);
          return json(res, 200, { ok: false, error: PROVIDER.name + " did not answer within " + AI_TIMEOUT_MS / 1000 + " s" }); }
        console.log(`${PROVIDER.id} ← no answer: ${(e.cause && e.cause.message) || e.message}`);
        return json(res, 200, { ok: false, error: "the AI service could not be reached (" + ((e.cause && e.cause.message) || e.message) + ")" });
      }
      // a proxy's HTML error page is not JSON: say its status rather than throw
      const out = await r.json().catch(() => ({}));
      const got = r.ok ? PROVIDER.read(out) : null;
      console.log(`${PROVIDER.id} ← ${r.ok ? "answered" : "http " + r.status} in ${Math.round((Date.now() - c0) / 1000)}s${got && got.stop ? ` (${got.stop})` : ""}`);
      // A rejected key is the one failure the reader can act on, so it gets a
      // stable code rather than whatever prose the API happened to return.
      if (!r.ok) {
        // OpenAI also answers 429 when the account is out of credit (error.type insufficient_quota): its own message
        // says so, where "rate limited" would send the reader to wait for nothing
        const quota = out.error && out.error.type === "insufficient_quota";
        const code = (r.status === 401 || r.status === 403) ? "bad_api_key"
                   : r.status === 429 && !quota ? "rate_limited" : null;
        return json(res, 200, { ok: false,
          error: code || ((out.error && out.error.message) || ("http " + r.status)) });
      }
      // The stop reason is the only reliable way to know the answer was cut off.
      // Inferring it from a failed parse cannot distinguish "ran out of budget"
      // from "answered in prose", and those need different responses.
      // no answer, but billed: the spend goes back with the error so a run's cost counts it. A refusal has its own
      // code, since trying again does not help it
      if (got.failed) return json(res, 200, { ok: false, error: got.refused ? "refused" : "the model did not answer (" + got.stop + ")", spend: spendOf(PROVIDER, got) });
      return json(res, 200, { ok: true, text: got.text, truncated: got.truncated, spend: spendOf(PROVIDER, got) });
    }

    if (req.method === "GET" || req.method === "HEAD") {
      // Before the site's first build there is nothing to serve; say so rather
      // than a bare 404 (the build starts with the service).
      if (!existsSync(join(SITE, "index.html"))) {
        res.writeHead(503, { "Content-Type": "text/plain; charset=utf-8", "Retry-After": "30" });
        return res.end(`The docs site for this project is being built (${SITE}); reload in a minute.`);
      }
      // Never outside the site folder, whatever the path says.
      let file = resolve(SITE, "." + decodeURIComponent(url.pathname));
      if (file === SITE || file.startsWith(SITE + sep)) {
        if (existsSync(file) && !/\.[a-z0-9]+$/i.test(file)) file = join(file, "index.html");
        if (existsSync(file)) {
          const ext = (file.match(/\.[a-z0-9]+$/i) || [""])[0].toLowerCase();
          res.writeHead(200, { "Content-Type": TYPES[ext] || "application/octet-stream", "Cache-Control": "no-store" });
          return res.end(await readFile(file));
        }
      }
      // A page that is not there gets the site's own 404 page, in its shell.
      const missing = join(SITE, "404.html");
      if (req.headers.accept?.includes("text/html") && existsSync(missing)) {
        res.writeHead(404, { "Content-Type": TYPES[".html"], "Cache-Control": "no-store" });
        return res.end(await readFile(missing));
      }
    }
    res.writeHead(404); res.end("not found");
  } catch (e) {
    json(res, 500, { error: e.message });
  }
}));

// The socket needs the same Origin discipline as the HTTP routes, and did not
// have it. A WebSocket is exempt from the same-origin policy but still SENDS an
// Origin, so any page the user visits could open one here, be handed a plugin
// slot, and answer `/exec` with results of its own choosing — which the record
// then stores as if Figma had said them. Binding to 127.0.0.1 does not help:
// the attacker's code runs in the victim's browser.
//
// The plugin is not same-origin — it dials in from Figma's sandbox — so this
// cannot simply require our own origin. It admits the sandbox (absent or the
// literal "null") and figma.com, and refuses ordinary web origins, which is
// exactly the drive-by case. A refusal is LOGGED rather than silent, because
// the one way this can be wrong is by turning the real plugin away.
const socketOriginOk = (o) => {
  if (o === undefined || o === "null") return true;      // Figma's sandboxed iframe
  if (ALLOWED.has(o)) return true;                       // this page
  return isFigmaOrigin(o);
};

server.on("upgrade", (req, socket) => {
  const key = req.headers["sec-websocket-key"];
  if (!key) return socket.destroy();
  // the HTTP routes' Host rule: a name rebound to 127.0.0.1 sends its own Host
  if (!LOCAL_HOST(req.headers.host)) {
    console.error("refused a socket for host " + req.headers.host);
    return socket.destroy();
  }
  if (!socketOriginOk(req.headers.origin)) {
    console.error("refused a socket from origin " + req.headers.origin +
                  " — if this was the Desktop Bridge plugin, add its origin to socketOriginOk.");
    return socket.destroy();
  }
  socket.write("HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n" +
    "Sec-WebSocket-Accept: " + createHash("sha1").update(key + GUID).digest("base64") + "\r\n\r\n");
  attach(socket);
});

// Bind to loopback only. This speaks to a design file and writes a repo file;
// it has no business being reachable from the network.
// A port clash here almost always means an older copy of this service is still
// running — say that, rather than emitting an unhandled 'error' and a stack.
server.on("error", (e) => {
  if (e.code === "EADDRINUSE") {
    console.error("Port " + PORT + " is already in use — most likely an earlier copy of this service.");
    // a login agent killed by hand is started again by launchd at once: it is stopped through launchctl
    console.error("What holds it:  lsof -nP -iTCP:" + PORT + " -sTCP:LISTEN");
    console.error("The login agent (install.sh):  launchctl bootout gui/$(id -u)/com.toolkit    (the snapshot router too; ./install.sh loads it again)");
    console.error("A copy started by hand:  pkill -f 'figma-audit/server.mjs'    (then run this again)");
  } else console.error(e.message);
  process.exit(1);
});

// A plugin call may run for ten minutes (the live read of a 120-set library
// is allowed 600 s) and Node closes any request after 300 s by default, so
// the page saw "Failed to fetch" with nothing in this log. No request limit:
// every route that waits on the plugin carries its own timeout.
server.requestTimeout = 0;
server.headersTimeout = 60000;
// a file this binds that changes (bound.mjs) makes it restart itself once no request, build or upload is in
// progress and no plugin is connected (a dropped plugin is reopened in Figma by hand: REFERENCE.md), the parent
// bringing it back with what is on disk; check-services.mjs names one still waiting
const plugged = () => [...plugins.values()].some((e) => !e.socket.destroyed);
/*
 * Both loopback stacks, as the snapshot router does (tools/snapshot/router.mjs). `localhost` resolves to [::1] first,
 * and the Desktop Bridge dials it: a figma-console MCP that took [::1] on a project's port, free while this held
 * only 127.0.0.1, answered the plugin in this service's place and every audit stage timed out (2026-11-26;
 * three projects' ports held so that day). Held here, the MCP moves to a port of its own. Found held at start, this
 * still serves 127.0.0.1, says the holder in the log and on /status, and takes [::1] when it comes free.
 */
// FIGMA_AUDIT_TEST_HOST6=100::1, beside FIGMA_AUDIT_TEST_PORT only and no other value: an address no machine has (the
// discard prefix), so a test sees what a
// machine with no IPv6 loopback does (EADDRNOTAVAIL: loopback6Off, never a clash)
const HOST6 = process.env.FIGMA_AUDIT_TEST_PORT === "1" && process.env.FIGMA_AUDIT_TEST_HOST6 === "100::1" ? "100::1" : "::1";
const server6 = createServer();
for (const ev of ["request", "upgrade"]) for (const fn of server.listeners(ev)) server6.on(ev, fn);
server6.requestTimeout = 0;
server6.headersTimeout = 60000;
server6.on("error", (e) => {
  // no IPv6 loopback on this machine, or no right to it: said on /status and in the log, not tried again
  if (e.code !== "EADDRINUSE") { loopback6Off = `[::1]:${PORT} is not served (${e.code || e.message}); 127.0.0.1 only`; return console.error(loopback6Off); }
  // said at once, before lsof answers: a /status asked meanwhile (a run's startService) must already see the clash
  if (!loopback6Clash) loopback6Clash = `[::1]:${PORT} is held by another process (naming it), and the Desktop Bridge dials it first`;
  // the holder read each time, without blocking (lsof can take seconds), and said in the log when it changes
  execFile("lsof", ["-nP", `-iTCP@[::1]:${PORT}`, "-sTCP:LISTEN"], { encoding: "utf8", timeout: 3000 }, (_, out) => {
    const who = String(out || "").trim().split("\n").slice(1).map((l) => l.split(/\s+/).slice(0, 2).join(" ")).join(", ");
    const said = `[::1]:${PORT} is held by ${who || "another process"}, and the Desktop Bridge dials it first: stop it (a figma-console MCP: end that session's MCP) or move it off ${PORT}`;
    if (said !== loopback6Clash) console.error(said);
    loopback6Clash = said;
  });
  // not once the service has closed for a restart (stale-self closes both): it would take requests while it waits to exit
  setTimeout(() => { if (server.listening) server6.listen(PORT, HOST6); }, 30000).unref();
});
server6.on("listening", () => {
  // a retry that bound as the service closed for a restart lets go again
  if (!server.listening) return server6.close();
  if (loopback6Clash) console.log(`[::1]:${PORT} came free and is held now`);
  loopback6Clash = null;
});
// (a transient service is never restarted onto new files: nothing would start it again, and its run would lose its bridge)
const selfRestart = restartWhenStale(boundBy(HERE), { servers: [server, server6], busy: () => pending.size > 0 || plugged(), ...(TRANSIENT && { supervised: false }) });
if (IDLE_EXIT > 0) setInterval(() => {
  // work in progress (a held request, a plugin call, a build) moves the idle clock on, so the wait counts from its end,
  // never from its start: a 12-minute audit stage is followed by a full idle wait before the port is let go
  if (pending.size > 0 || inProgress() > 0) { lastAsked = Date.now(); return; }
  if (Date.now() - lastAsked < IDLE_EXIT) return;
  console.log(`figma audit      idle ${Math.round(IDLE_EXIT / 60000)} min: stopping, port ${PORT} free until the dashboard is opened again`);
  // its own exit code (IDLE_CODE), which the parent reads as stopped, never as a restart onto changed files (0); the
  // message first marks it as going, so a start meanwhile waits for the exit rather than take a dying dashboard
  const bye = () => process.exit(IDLE_CODE);
  try { if (process.send && process.connected) return process.send({ idleExit: true }, bye); } catch { /* parent gone */ }
  bye();
}, Math.min(IDLE_EXIT, 30000)).unref();
server.listen(PORT, "127.0.0.1", () => {
  // [::1] once 127.0.0.1 is held: an older copy of this service holding both is 127.0.0.1's clash, said there
  server6.listen(PORT, HOST6);
  console.log("figma audit      http://127.0.0.1:" + PORT + (TRANSIENT ? " (transient: the bridge only, no site, no filing, nothing watched)" : ""));
  console.log("records          " + AUDIT_DIR + (LEGACY ? " (single record: audit.json)" : "/<library>.json"));
  console.log("ai               " + (PROVIDER ? PROVIDER.name + ", " + PROVIDER.model
    : process.env.FIGMA_AUDIT_TEST_PORT === "1" ? "disabled — test seam: keys are read only from --key-file, --openai-key-file, --ai-settings and --ai-key-file"
    : "disabled — bin/set-key audit (Anthropic) or bin/set-key audit-openai (OpenAI), set ANTHROPIC_API_KEY or OPENAI_API_KEY, or name GitHub Copilot, Codex or another service in ~/.figma-dashboard-ai.json (tools/figma-audit/REFERENCE.md)"));
});

/*
 * Breaking changes, from the change log into the audit queue (breaking.mjs).
 *
 * The store grades every snapshot it records; a change that is major for the
 * designers' files or for the code is filed here as a row to decide, once,
 * into the record of the library it came from. Here because this service is
 * the record's writer that is always running. Run when the
 * service starts and a moment after the change log settles.
 */
if (!TRANSIENT) {
  const { watch } = await import("node:fs");
  const breaking = await import("./breaking.mjs");
  const where = contract.layout(null, LABEL);
  const P = (where && !where.error && where.paths) || {};
  const fileBreaking = async () => {
    try {
      if (!P.changes || !existsSync(P.changes)) return;
      const log = JSON.parse(await readFile(P.changes, "utf8"));
      const records = contract.auditRecords(where);
      const routes = contract.entries(where.files && where.files.library);
      // An entry names its file by key or id (snapshot-standard 19); the
      // record is named by the library's key, and only a library the
      // project audits has one.
      const libOf = breaking.libOfFor(routes, records);
      let index = {};
      try { index = JSON.parse(await readFile(P.index, "utf8")).components || {}; } catch { index = {}; }
      const nameOf = (folder) => (index[folder] && index[folder].name) || folder;
      // A project with no code worked on (design, archived) has none to break (breaking.mjs `asRead`, contract.coded).
      const code = contract.coded(where.phase);
      // First the upkeep (breaking.mjs `upkeep`): rows filed under an old key
      // take the key's present form, and rows no live grade raises are
      // closed saying why, so the filing below finds what is already there.
      for (const r of records) {
        if (!existsSync(r.path)) continue;
        await inOrder(r.key, async () => {
          const data = await readData(r.key);
          const { rekey, close } = breaking.upkeep(log, data, { libOf, lib: r.key, code });
          if (!rekey.length && !close.length) return;
          const out = await applyRows(data, { owner: breaking.OWNER, fileKey: r.key, origin: "snapshot", rekey, close });
          // nothing changed, nothing written, as for the filing below
          if (!out.rekeyed && !out.closed) return;
          await writeData(data, r.key);
          console.log(`breaking       ${LABEL}: ${out.rekeyed || 0} re-keyed, ${out.closed} closed for ${r.key}`);
        });
      }
      const filed = new Set();
      for (const r of records) {
        try { for (const k of breaking.filedKeys(JSON.parse(await readFile(r.path, "utf8")))) filed.add(k); } catch { /* no record yet */ }
      }
      for (const [lib, findings] of breaking.breakingFindings(log, { libOf, nameOf, filed, code })) {
        await inOrder(lib, async () => {
          const data = await readData(lib);
          const out = await applyRows(data, { owner: breaking.OWNER, fileKey: lib, origin: "snapshot", findings });
          // nothing changed, nothing written: the record watch above would otherwise answer its own write
          if (!out.added && !out.reopened && !out.closed && !out.rekeyed && !out.updated) return;
          await writeData(data, lib);
          console.log(`breaking       ${LABEL}: ${out.added} filed from the change log for ${lib}`);
        });
      }
    } catch (e) { console.error(`breaking       ${LABEL}: ${e.message}`); }
  };
  if (P.changes) {
    let t = null;
    const soon = () => { clearTimeout(t); t = setTimeout(fileBreaking, 2000); };
    if (existsSync(dirname(P.changes))) watch(dirname(P.changes), (_, name) => { if (String(name) === basename(P.changes)) soon(); });
    // and each audit record: one emptied by hand (a reset) gets its breaking rows back without a change-log write
    // (report 915ff0e1). Filing writes only what is missing, so its own write settles after one more pass.
    const { watchStore } = await import(pathToFileURL(join(HERE, "stored-components.mjs")).href);
    const recordPaths = contract.auditRecords(where).map((r) => r.path);
    if (recordPaths.length) watchStore(dirname(recordPaths[0]), recordPaths, soon);
    fileBreaking();
  }
}

/*
 * Consistency, from the stored contracts into the audit queue
 * (tools/component-contract/analyze.mjs): is each library consistent with itself — one
 * prop in two forms, two spellings, two scales. The audit's
 * scanner checks one component set at a time, live; these compare components
 * with each other, which needs the whole library at once, so they read what
 * the snapshot stored. Filed as figma-components-audit's rows under the
 * target `consistency`, so a scanner run and these never close each other's
 * rows, as a full run over the library's public components: a finding no
 * longer raised closes. Run when the service starts and a moment after the
 * snapshot index settles, which every library snapshot rewrites.
 */
if (!TRANSIENT) {
  const { watch } = await import("node:fs");
  const where = contract.layout(null, LABEL);
  const P = (where && !where.error && where.paths) || {};
  const fileConsistency = async () => {
    try {
      if (!P.index || !existsSync(P.index)) return;
      const { consistency, RAN } = await import(pathToFileURL(join(HERE, "..", "component-contract", "analyze.mjs")).href + "?m=" + statSync(join(HERE, "..", "component-contract", "analyze.mjs")).mtimeMs);
      const index = JSON.parse(await readFile(P.index, "utf8")).components || {};
      for (const r of contract.auditRecords(where)) {
        if (!existsSync(r.path)) continue;
        // a library's public components: a part (`_Name`) is its parent's business
        const mine = Object.entries(index).filter(([, e]) => e.file === r.key && !/^\s*_|\/\s*_/.test(e.name));
        const components = [];
        for (const [folder, e] of mine) {
          try {
            const spec = JSON.parse(await readFile(join(P.components, folder, "figma.json"), "utf8"));
            // (its id, so a renamed component keeps its rows)
            components.push({ name: e.name, id: spec.id, contract: JSON.parse(await readFile(join(P.components, folder, "contract.json"), "utf8")), raw: spec.props });
          } catch { /* a component with no contract yet is not compared */ }
        }
        if (!components.length) continue;
        const findings = consistency(components);
        await inOrder(r.key, async () => {
          const data = await readData(r.key);
          const out = await applyRows(data, { owner: "figma-components-audit", target: "consistency", fileKey: r.key, origin: "snapshot",
            full: true, scope: components.map((c) => c.name), ran: RAN, findings });
          await writeData(data, r.key);
          console.log(`consistency    ${LABEL}: ${findings.length} raised, ${out.added} new, ${out.closed} closed for ${r.key}`);
        });
      }
    } catch (e) { console.error(`consistency    ${LABEL}: ${e.message}`); }
  };
  if (P.index) {
    let t = null;
    const soon = () => { clearTimeout(t); t = setTimeout(fileConsistency, 3000); };
    if (existsSync(dirname(P.index))) watch(dirname(P.index), (_, name) => { if (String(name) === basename(P.index)) soon(); });
    fileConsistency();
  }
}

/*
 * The tokens library and the icon library, from the stored snapshot
 * (figma-foundations-audit, scripts/library.mjs): descriptions, unused
 * tokens, styles' bindings, names and shape; icon sizes, bound paints and
 * names. The audit runs the same checks on the live file (its tokens and
 * icons stages, through /library-checks); this keeps the record current
 * between audits, from the store. Filed into each library's own record, under
 * the target `tokens` or `icons`, as a full run: a finding no longer raised
 * closes. Run when the service starts and a moment after the tokens settle.
 */
if (!TRANSIENT) {
  const { watch } = await import("node:fs");
  const where = contract.layout(null, LABEL);
  const P = (where && !where.error && where.paths) || {};
  // `only`: one file's key, for /audit-stored; none, every routed file (the watch).
  // Answers what it filed per target, and when the snapshot it read was taken.
  const fileLibrary = async (only = null) => {
    const filed = [];
    let snapshotAt = null;
    try {
      if (!P.tokens || !existsSync(P.tokens)) return { filed, snapshotAt };
      const L = await libraryChecks();
      const { slug } = await import(pathToFileURL(join(HERE, "..", "snapshot", "spec.cjs")).href);
      const tokens = JSON.parse(await readFile(P.tokens, "utf8"));
      const records = contract.auditRecords(where);
      const ctx = contract.auditContext(where.doc);
      // What the components libraries bind: every string their specs hold.
      const index = existsSync(P.index) ? JSON.parse(await readFile(P.index, "utf8")).components || {} : {};
      const scanned = new Set(records.filter((r) => r.roles.includes("components")).map((r) => r.key));
      const specs = [];
      for (const [folder, e] of Object.entries(index)) {
        if (!scanned.has(e.file)) continue;
        const spec = store.readSpec(P.components, folder, { compact: true });
        if (spec) specs.push(spec);
      }
      const used = L.namesUsed(specs);
      // each file's own date where the store keeps one (sources[key].at); the last delivery's otherwise
      const M = tokens._meta || {};
      snapshotAt = (only && M.sources && M.sources[only] && M.sources[only].at) || M.snapshotAt || null;
      // asked for one file: refused before anything is filed, never after
      if (only && !snapshotAt) throw new Error("no tokens snapshot is stored for this project yet: snapshot the file first");
      if (only && !records.some((r) => r.key === only)) throw new Error("that file is not one of this project's routed libraries");
      for (const r of records) {
        if (only && r.key !== only) continue;
        const runs = [];
        // L.watchTargets: the tokens checks for every library whose stored source owns tokens or styles, any role
        const targets = L.watchTargets(r, tokens);
        if (targets.includes("tokens")) runs.push(["tokens", L.tokenChecks({ tokens, source: r.key, used })]);
        if (targets.includes("icons")) runs.push(["icons", L.iconChecks({ tokens, source: r.key, names: await iconNamesFor(L, ctx, r.key), slug })]);
        for (const [target, { findings, ran, scope, unstated }] of runs) {
          if (!ran.length) { console.log(`${target.padEnd(15)}${LABEL}: nothing stored from ${r.key} yet`); continue; }
          await inOrder(r.key, async () => {
            const data = await readData(r.key);
            const out = await applyRows(data, { owner: "figma-foundations-audit", target, fileKey: r.key, origin: "snapshot",
              full: true, exhaustive: true, scope, ran, findings, ...(unstated && { unstated }) });
            await writeData(data, r.key);
            console.log(`${target.padEnd(15)}${LABEL}: ${findings.length} raised, ${out.added} new, ${out.closed} closed for ${r.key}`);
            filed.push({ target, raised: findings.length, added: out.added, closed: out.closed });
          });
        }
      }
    } catch (e) { console.error(`library        ${LABEL}: ${e.message}`); if (only) throw e; }
    return { filed, snapshotAt };
  };
  fileStored = fileLibrary;
  if (P.tokens) {
    let t = null;
    const soon = () => { clearTimeout(t); t = setTimeout(fileLibrary, 3000); };
    if (existsSync(dirname(P.tokens))) watch(dirname(P.tokens), (_, name) => { if (String(name) === basename(P.tokens)) soon(); });
    fileLibrary();
  }
}

/*
 * A components library, from the stored snapshot: the components audit's
 * deterministic checks (figma-components-audit, scripts/from-snapshot.mjs)
 * re-run on what the last delivery stored, so the record follows the file
 * between audits. Filed as that skill's own rows, no target, so the live
 * audit and this one keep and close the same rows. RAW CANDIDATES, NO JUDGE
 * (`unjudged`): it creates no row, a new finding waits for a judged run, and
 * it closes nothing under the families the store cannot see (`unseen`) or on a
 * layer the store does not hold (`held`); it writes no measures
 * (stored-components.mjs). Run when the service starts and a moment after a
 * delivery settles: every delivery rewrites tokens.json, the index only when a
 * component is added or removed. A delivery that asked for no audit is skipped.
 */
if (!TRANSIENT) {
  const where = contract.layout(null, LABEL);
  const P = (where && !where.error && where.paths) || {};
  const fileComponents = async () => {
    try {
      const { fileStoredComponents } = await import(pathToFileURL(join(HERE, "stored-components.mjs")).href);
      const ctx = contract.auditContext(where.doc);
      await fileStoredComponents(P, { records: contract.auditRecords(where), settings: (key) => (ctx.libraries || {})[key] || {}, language: ctx.language,
        readSpec: store.readSpec, inOrder, readData, writeData, applyRows,
        log: (line, bad) => (bad ? console.error : console.log)(`components     ${LABEL}: ${line}`) });
    } catch (e) { console.error(`components     ${LABEL}: ${e.message}`); }
  };
  if (P.tokens) {
    const { watchStore } = await import(pathToFileURL(join(HERE, "stored-components.mjs")).href);
    let t = null;
    const soon = () => { clearTimeout(t); t = setTimeout(fileComponents, 3000); };
    // the folder may not exist yet: its parent is watched until a first delivery makes it
    watchStore(dirname(P.tokens), [P.tokens, P.index].filter(Boolean), soon);
    fileComponents();
  }
}

/*
 * The code audit keeps itself current: re-run when the snapshot, the parity
 * map or the code it builds from changes (tools/parity/watch.mjs).
 */
if (!TRANSIENT) {
  const { watchCodeAudit } = await import(pathToFileURL(join(HERE, "..", "parity", "watch.mjs")).href);
  try { watchCodeAudit(LABEL, await readContext(), (line) => console.log(`code audit     ${LABEL}: ${line}`)); }
  catch (e) { console.error(`code audit     ${LABEL}: ${e.message}`); }
}

/*
 * The project's own Storybook, which the docs site serves, keeps itself
 * current: rebuilt when its build inputs change (tools/parity/watch.mjs
 * watchStories); the site below rebuilds when the Storybook's index moves.
 */
if (!TRANSIENT) {
  const { watchStories } = await import(pathToFileURL(join(HERE, "..", "parity", "watch.mjs")).href);
  try { watchStories(LABEL, (line) => console.log(`storybook      ${LABEL}: ${line}`)); }
  catch (e) { console.error(`storybook      ${LABEL}: ${e.message}`); }
}

/*
 * The docs site keeps itself current.
 *
 * Its pages are static, and "rebuild after every snapshot" is a step nobody
 * should have to remember. This builds the site when the service starts, and
 * again a few seconds after anything it is built from settles: the project's
 * snapshot (wherever its layout puts it), this audit record, the context
 * document, the parity report, the built Storybook's index, and the engine
 * itself (tools/docs-site/src, the dashboard page, the shared stylesheet).
 *
 * Three things a naive rebuild got wrong, each seen in the logs:
 *  - Astro empties its output folder first, so the site vanished for the
 *    length of every build: it now builds beside the site and swaps it in.
 *  - Every project's service builds in the one engine folder, and two at once
 *    trampled each other's working files: a lock (a directory, which mkdir
 *    creates atomically) lets one build run at a time across processes.
 *  - A failed build was never retried: it is, once, after a pause.
 */
if (!TRANSIENT) {
  const { watch } = await import("node:fs");
  const { spawn } = await import("node:child_process");
  const label = LABEL;
  const docs = join(HERE, "..", "docs-site");
  // Astro installed, asked at each build: a service started while `pnpm install` had the engine's node_modules out
  // gave up on its site for good, watching nothing and saying nothing on /status (seven sites frozen from 09:26 to
  // 16:09, 2026-11-26)
  const astroPkg = join(docs, "node_modules", "astro", "package.json");
  const where = contract.layout(null, label);
  if (where.error) console.error(`docs site      ${label}: ${where.error}; only the record and the context document are watched`);
  const P = where.paths || {};
  // AUDIT_DIR is a DIRECTORY, and `files` watches each entry's PARENT while
  // filtering on its basename — so this watched `projects/<label>/` for a
  // change named `audit`, and a write to `audit/<fileKey>.json` is a
  // grandchild that a non-recursive fs.watch on macOS never reports.
  // Confirmed by replicating the exact setup: the record write produced no
  // event at all. An audit alone therefore never rebuilt the site, so the
  // Tracker page and the baked offline copy refreshed only when something
  // else on the list happened to change.
  // the Storybook twice: as the folder, seen from its parent, since a build swaps the whole folder in
  // (tools/parity/session.mjs buildStories) and a watch inside it stays on the one removed; and its
  // index, for a build by hand into the folder in place
  const files = [CONTEXT, contract.decisionsOf(CONTEXT), P.tokens, P.changes, P.index, P.parity, P.storybook && P.storybook.dir, P.storybook && join(P.storybook.dir, "index.json")].filter((f) => typeof f === "string");
  // The engine's source holds the dashboard too (src/dashboard), so one tree covers both.
  // the project's parity folder: the code audit's report, which the Parity pages read
  // DOCS_WATCH_ENGINE=0 leaves the engine out: a test serving a site of its own, which another session's edit to the
  // engine would rebuild and swap mid-run (tools/ui-check/test-own-pages.mjs, 2026-11-01)
  const trees = [AUDIT_DIR, where.parity, P.components, P.previews, P.icons, process.env.DOCS_WATCH_ENGINE !== "0" && join(docs, "src")].filter((d) => typeof d === "string");

  // The engine's own build (tools/docs-site/build.mjs) holds the lock that keeps two builds of any project
  // apart, hand builds included, and swaps the finished site in; this only says when to build.
  // `since`: when the last build began; an event for a path no newer than that is already in it (fs-events.mjs)
  let timer = null, building = false, again = false, retried = 0, since = Date.now();
  const build = () => {
    if (building) { again = true; return; }
    // The build reads this same layout: a project that does not resolve crashed every build, retried
    // forever (test-routes, 2026-10-31). Said on /status, and tried again on the next change.
    let now; try { now = contract.layout(null, label); } catch (e) { now = { error: e.message }; }
    if (now.error) { lastBuildError = `not built: ${now.error}`; return; }
    if (!existsSync(astroPkg)) {
      const why = `not built: no Astro install in ${docs} (run pnpm install there); looked for again every 30 s`;
      if (lastBuildError !== why) console.error(`docs site      ${label}: ${why}`);
      lastBuildError = why;
      clearTimeout(timer); timer = setTimeout(build, 30000); timer.unref();
      return;
    }
    building = true;
    const releaseBuild = hold();
    const started = since = Date.now();
    const env = { ...process.env, DOCS_PROJECT: label };
    delete env.DOCS_OUT;
    const child = spawn(process.execPath, [join(docs, "build.mjs")], { cwd: docs, env, stdio: ["ignore", "ignore", "pipe"] });
    // a dashboard stopped (a restart from its address, ?now) stops its build too: left, it raced the next one's
    const stopBuild = () => { try { child.kill(); } catch { /* gone */ } };
    process.on("exit", stopBuild);
    child.on("exit", () => process.off("exit", stopBuild));
    let err = "";
    child.stderr.on("data", (d) => { err += d; });
    let finished = false;
    const done = (ok, why) => {
      // BOTH `exit` and `error` can fire for one child. The second call used
      // to release the lock a DIFFERENT project's build already held, so two
      // Astro builds ran at once in the one shared engine folder — which is
      // what the lock exists to prevent, and what a missing `.prerender`
      // chunk in the logs actually was.
      if (finished) return;
      finished = true;
      building = false;
      releaseBuild();
      if (ok) {
        retried = 0; lastBuildError = null;
        console.log(`docs site      ${label} built in ${((Date.now() - started) / 1000).toFixed(1)}s`);
        deploy();
      } else {
        // Backoff, not surrender. `retried` was set on the first failure and
        // cleared only on success, so after two failures every later one was
        // logged and never retried — 127 failures and 57 silent give-ups in
        // one real log. A build that cannot succeed now may well succeed in a
        // minute, and the alternative is a site frozen until someone notices.
        retried = Math.min((retried || 0) + 1, 6);
        const wait = 10000 * Math.pow(2, retried - 1);
        lastBuildError = why;
        console.error(`docs site      ${label} build failed (${retried}); retrying in ${wait / 1000}s: ${why}`);
        clearTimeout(timer); timer = setTimeout(build, wait);
      }
      if (again) { again = false; build(); }
    };
    // code is null when a signal ended it: the service restarting under a build is the usual one
    child.on("exit", (code, signal) => done(code === 0, `${code === null ? "stopped by " + signal : "exit " + code}\n${err.split("\n").slice(-12).join("\n")}`));
    child.on("error", (e) => done(false, e.message));
  };
  const soon = () => { clearTimeout(timer); timer = setTimeout(build, 3000); };

  // A project whose block says `publish` gets the site it just built
  // published (bin/deploy), one upload at a time; a build that lands during an
  // upload is published after it. Read per build, so editing the block takes
  // effect without a restart.
  let deploying = false, redeploy = false;
  const deploy = () => {
    const mode = contract.layout(null, label).publish;
    if (!mode) return;
    if (deploying) { redeploy = true; return; }
    deploying = true;
    const releaseDeploy = hold();
    // launchd's PATH may not hold node, and bin/deploy runs npx.
    const env = { ...process.env, PATH: `${dirname(process.execPath)}:${process.env.PATH || ""}` };
    const child = spawn("sh", [join(HERE, "..", "..", "bin", "deploy"), label, `--${mode}`], { env, stdio: ["ignore", "ignore", "pipe"] });
    let err = "";
    child.stderr.on("data", (d) => { err += d; });
    let over = false;
    const end = (ok, why) => {
      if (over) return;
      over = true; deploying = false; releaseDeploy();
      if (ok) console.log(`docs site      ${label} published (${mode})`);
      else console.error(`docs site      ${label} publish failed; the published site keeps the last good upload: ${why}`);
      if (redeploy) { redeploy = false; deploy(); }
    };
    child.on("exit", (code, signal) => end(code === 0, `${code === null ? "stopped by " + signal : "exit " + code}\n${err.split("\n").slice(-8).join("\n")}`));
    child.on("error", (e) => end(false, e.message));
  };

  {
    // Files are watched through their folders: a file replaced by a rename
    // (this service writes the record that way) would drop a watch on the file.
    const byDir = new Map();
    for (const f of files) {
      const d = dirname(f);
      if (!byDir.has(d)) byDir.set(d, new Set());
      byDir.get(d).add(basename(f));
    }
    // a folder not there yet (a Storybook first built after the service starts) is looked for every 30 s and
    // watched once it appears, with a build then, rather than missed until a restart
    // fn(d) makes the listener when the watch is made, so what it reads of the folder (its real name) is read then
    const attach = (d, opts, make) => {
      const fn = () => make(d);
      if (existsSync(d)) { try { watch(d, opts, fn()).on("error", (e) => console.error(`docs site      stopped watching ${d}: ${e.message}`)); } catch (e) { console.error(`docs site      could not watch ${d}: ${e.message}`); } return; }
      const t = setInterval(() => { if (!existsSync(d)) return; clearInterval(t); try { watch(d, opts, fn()).on("error", (e) => console.error(`docs site      stopped watching ${d}: ${e.message}`)); } catch (e) { console.error(`docs site      could not watch ${d}: ${e.message}`); } soon(); }, 30000);
      t.unref();
    };
    // macOS delivers events late, for files written before the watch and for a watched folder itself: one already in
    // the last build starts none (2026-12-02: the sample site built twice, and every land went red on test-own-pages)
    for (const [d, names] of byDir) attach(d, {}, () => (_, name) => { if (name && names.has(String(name)) && !alreadyRead(d, name, since)) soon(); });
    for (const d of trees) attach(d, { recursive: true }, () => { const me = selfName(d); return (_, name) => { if (notBeside(name) && !alreadyRead(d, name, since, me)) soon(); }; });
    // its official contracts, where it takes the contract as its source (component-contract's official.mjs): watched
    // from the home, so a folder a switch makes while the service runs is seen without a restart
    if (where.projectDir && existsSync(where.projectDir)) watch(where.projectDir, { recursive: true }, (_, name) => { if (/^contracts([\\/]|$)/.test(String(name || "")) && !alreadyRead(where.projectDir, name, since)) soon(); }).on("error", (e) => console.error(`docs site      stopped watching ${where.projectDir}: ${e.message}`));
    console.log(`docs site      ${label}: built now, and again on change to ${files.length} files and ${trees.length} folders`);
    if (process.env.DOCS_WATCH_ENGINE === "0") console.log(`docs site      ${label}: DOCS_WATCH_ENGINE=0, so a change to the docs engine (tools/docs-site/src) does not rebuild it`);
    build();
  }
}
