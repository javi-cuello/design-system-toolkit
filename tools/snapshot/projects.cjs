/*
 * The snapshot contract — one implementation, used by the router, the store
 * and every reader of a project's snapshot.
 *
 * The chain it governs: the Figma plugin posts a payload to a fixed port; the
 * router decides which project owns the file it came from; the store writes it
 * at that project's paths (deliver.cjs). Places that must agree about identity,
 * and when they
 * each had their own answer they disagreed in ways nobody could see — a
 * receiver that guarded by collection names, another that copied the last
 * snapshot's key onto an unidentified payload, and a router that knew neither.
 * A payload from one project could land in another's repo and overwrite its
 * design source.
 *
 * So there is one answer here and everything reads it.
 *
 * CommonJS on purpose: repo scripts with no build step read it, and ESM can
 * import it as it stands. One file, both worlds, no duplicate.
 */
'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');

// `~` and `~/…` only, as tools/shared/real-path.mjs expandHome reads it: `~user/…` is someone else's home, left as written
const expand = (p) => (typeof p === 'string' && /^~(?=$|\/)/.test(p) ? path.join(os.homedir(), p.slice(1)) : p);
/** Whether a reason or a source is written: a string with something in it. */
const says = (s) => typeof s === 'string' && !!s.trim();
const readJson = (file) => { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return null; } };

/*
 * Where a project lives — one rule, no per-project setting.
 *
 * A project is a repo beside the toolkit (`~/Projects/<label>/`) with a
 * `figma-design-system/` folder at its root holding its context document,
 * snapshot, audit records and parity files; the label is the repo's folder
 * name. Discovery is that pattern, so a new project is that folder and nothing
 * else. Named so it is never taken for the coded components.
 *
 * `TOOLKIT_PROJECTS_ROOT` moves the root, for tests.
 */
const TOOLKIT = path.join(__dirname, '..', '..');
const HOME = 'figma-design-system';
/* A linked worktree, wherever it was made, has the main checkout's root: its `.git` file names the main's
   `.git/worktrees/<x>`. bin/review's tree sits under the temp folder, where the old reading (only
   `toolkit/.claude/worktrees/<x>`, still the fallback) found the temp folder's parent and no project, so every check
   there that changed the tree went red on the running dashboards (review of 2026-12-09). */
function mainOf(t) {
  try {
    const at = fs.readFileSync(path.join(t, '.git'), 'utf8').match(/^gitdir:\s*(.+?)\s*$/m);
    const m = at && path.resolve(t, at[1]).match(/^(.*)[\\/]\.git[\\/]worktrees[\\/][^\\/]+$/);
    if (m) return m[1];
  } catch { /* the main checkout: .git is a folder */ }
  return t.replace(/[\\/]\.claude[\\/]worktrees[\\/][^\\/]+$/, '');
}
const MAIN = mainOf(path.resolve(TOOLKIT));
// (the default projects root, in its on-disk spelling: the one owner, trial.cjs and offline-figma.mjs read it here)
const defaultRoot = () => { const d = path.dirname(MAIN); try { return fs.realpathSync.native(d); } catch { return d; } };
const root = () => expand(process.env.TOOLKIT_PROJECTS_ROOT) || defaultRoot();
const CONTEXT = 'design-system-context.md';
/* What a project decided and noted over its life (the rulings log, open items, working notes), beside the context
   document, which keeps only setup and settings (toolkit-standard §D 12). A project not yet split keeps its log in the
   context document's §6: every reader reads both, and a writer writes where decisions.md is, else to the §6 log. */
const DECISIONS = 'decisions.md';
const decisionsOf = (contextDoc) => path.join(path.dirname(contextDoc), DECISIONS);
const readOr = (file) => { try { return fs.readFileSync(file, 'utf8'); } catch { return ''; } };
/** The text every rulings reader walks: the context document's (a §6 not yet moved) and then decisions.md's. */
// (a heading between the two, so a context document that ends inside its §6 never takes decisions.md's opening lines in)
const decisionsText = (contextDoc, md = readOr(contextDoc)) => md + '\n\n## decisions.md\n\n' + readOr(decisionsOf(contextDoc));
/** The file a ruling is written to: decisions.md where it exists, else the context document (its §6). */
const rulingsDocOf = (contextDoc) => (fs.existsSync(decisionsOf(contextDoc)) ? decisionsOf(contextDoc) : contextDoc);
/** The folder holding a project's design-system files: `<label>/figma-design-system`, or a system's folder inside one (`<repo>-<system>`). */
function homeOf(label) {
  const direct = path.join(root(), label, HOME);
  const nested = fs.existsSync(path.join(direct, CONTEXT)) ? null : homes().find((h) => h.name === label);
  const home = nested ? nested.home : direct;
  return homeIn(label, home);
}
/** A home as a worktree that TOOLKIT_WORKTREE names for its label holds it, else the home itself (one owner of the swap). */
function homeIn(label, home) {
  const w = worktreeOf(label), repo = repoDirOf(home);
  return w && repo ? path.join(w, path.relative(repo, home)) : home;
}
/*
 * A git worktree stands in for its project: TOOLKIT_WORKTREE="<label>=<folder>",
 * which tools/project-check sets for the gates it runs from one, so every lookup
 * of that label reads the worktree's home and repo, never the main checkout's.
 * A line each for several (land-projects.mjs rederive).
 */
function worktreeOf(label) {
  const l = (process.env.TOOLKIT_WORKTREE || '').split('\n').find((x) => x.startsWith(`${label}=`));
  return l ? l.slice(label.length + 1) : null;
}
/**
 * The label a home folder belongs to: its repo's name, or `<repo>-<system>` for
 * one of several design systems a repo holds (`figma-design-system/<system>/`).
 * A folder of `<label>/` homes (a test's) names its own.
 */
const labelOf = (home) => (path.basename(home) === HOME ? path.basename(path.dirname(home))
  : path.basename(path.dirname(home)) === HOME ? `${path.basename(path.dirname(path.dirname(home)))}-${path.basename(home)}`
  : path.basename(home));
/** The repo folder a home sits in, or null for a test's loose `<label>/` home. */
const repoDirOf = (home) => (path.basename(home) === HOME ? path.dirname(home)
  : path.basename(path.dirname(home)) === HOME ? path.dirname(path.dirname(home)) : null);
/** What a missing project needs, said the same way by every command that looks one up. */
const notFound = (label) => `no project ${label}: no ${label}/${HOME}/ with a context document under ${root()} (TOOLKIT_PROJECTS_ROOT moves it). \`node tools/snapshot/projects.cjs homes\` lists the projects; the figma-context-capture skill writes a context document.`;

/**
 * Every project home: each `<root>/<label>/figma-design-system` with a context
 * document. A repo holding several design systems has none there, and one home
 * per system instead, `figma-design-system/<system>/`, labelled `<label>-<system>`;
 * `system` names it and `repo` is the folder they share.
 */
/** The main checkout a linked git worktree belongs to (its `.git` a file pointing into `<main>/.git/worktrees/`), or null. */
function worktreeMain(dir) {
  let line;
  try { line = fs.readFileSync(path.join(dir, '.git'), 'utf8').match(/^gitdir: (.+)$/m); } catch { return null; }
  const m = line && path.resolve(dir, line[1].trim()).match(/^(.*)[\\/]\.git[\\/]worktrees[\\/][^\\/]+[\\/]?$/);
  return m ? m[1] : null;
}
function homes(at = root()) {
  let entries = [];
  try { entries = fs.readdirSync(at, { withFileTypes: true }); } catch { return []; }
  const out = [];
  for (const e of entries.filter((x) => x.isDirectory())) {
    // a linked git worktree whose main checkout is a project beside it is a second checkout of that project, never a
    // project of its own (a worktree of a repo kept elsewhere is still listed): two labels claiming one Figma file refused every snapshot
    // of it (2026-12-03). It stands in for its project only through TOOLKIT_WORKTREE.
    const main = worktreeMain(path.join(at, e.name));
    if (main && path.dirname(main) === at && fs.existsSync(path.join(main, HOME))) continue;
    const home = path.join(at, e.name, HOME);
    if (fs.existsSync(path.join(home, CONTEXT))) { out.push({ name: e.name, home }); continue; }
    let systems = [];
    try { systems = fs.readdirSync(home, { withFileTypes: true }); } catch { continue; }
    for (const sys of systems.filter((x) => x.isDirectory() && fs.existsSync(path.join(home, x.name, CONTEXT)))) {
      out.push({ name: `${e.name}-${sys.name}`, home: path.join(home, sys.name), system: sys.name, repo: e.name });
    }
  }
  // a repo named like another repo's system (`a-b` beside `a/…/b/`) is one label for two homes: the first found keeps it
  return out.filter((h, i) => out.findIndex((o) => o.name === h.name) === i);
}
/** Every design system in the same repo as a project, itself included, in folder order: none for a repo with one. */
function siblings(label) {
  const all = homes();
  const me = all.find((h) => h.name === label);
  return me && me.repo ? all.filter((h) => h.repo === me.repo) : [];
}
/** Every git repo a project's work lands in: its code repo, else the repo its home sits in. */
function repos() {
  const out = [];
  for (const p of projects().list) {
    const dir = p.repo ? expand(p.repo) : repoDirOf(p.home);
    if (dir) out.push({ name: p.name, dir: path.resolve(dir) });
  }
  return out;
}

/*
 * What a repo states about itself: `<repo>/snapshot.config.json`.
 *
 *   { "toolkit": "~/Projects/toolkit", "project": "<label>",
 *     "paths": { "tokens": "design/figma.json", "components": "src/design-system", … } }
 *
 * None of it is a fact about Figma. `paths` says where this repo keeps each
 * part of its snapshot, overriding the canonical layout (store.cjs) key by
 * key, because a repo's specs live beside its code. Which files this project
 * owns, and therefore which payloads it accepts, is in the project's context
 * document, because a fact stated twice is a fact that drifts, and the copy
 * that drifts is the one that lets a stranger in.
 */
function locate(repo) {
  // missing and malformed told apart (tools/shared/repo-config.cjs, the one reader of the file)
  const { config, error, file } = require('../shared/repo-config.cjs').readRepoConfig(repo);
  if (error) return { error };
  if (!config.toolkit || !config.project) {
    return { error: `${file} must name a "toolkit" and a "project"` };
  }
  const toolkit = expand(config.toolkit);
  return {
    toolkit,
    project: config.project,
    paths: config.paths || {},
    // The rest of the file, for the callers that need what this function does
    // not name — the project's `after` steps, its `figmaToken` command. They
    // parsed it themselves until 2026-09-20, and swallowed the errors.
    raw: config,
    contextDoc: path.join(homeOf(config.project), CONTEXT),
  };
}

/*
 * The machine-readable block in a project's context document:
 *
 *   ```json snapshot-routing
 *   { "repo": "~/Projects/<repo>",
 *     "files": { "library": { "key": "<Figma fileKey>", "id": "<stamped id>" },
 *                "screens": { "key": "…", "id": "…" } } }
 *   ```
 *
 * A file has two names and the block states both. `key` is Figma's own
 * fileKey — the one name its REST API accepts, sent by the plugin since 0.67.0. `id` is what the plugin stamps into the document once; a
 * duplicated file carries its original's. A payload with a key is routed by it
 * alone; one from a plugin before 0.67.0, by the id. Only `key` can be handed
 * to Figma.
 *
 * `kinds` is open on purpose: a third kind of payload needs an entry here and
 * nothing else, in any project, at any time.
 */
function routing(contextDoc) {
  let md;
  try { md = fs.readFileSync(contextDoc, 'utf8'); } catch { return { error: `cannot read ${contextDoc}` }; }
  const block = md.match(/```json snapshot-routing\s*\n([\s\S]*?)\n```/);
  if (!block) return { error: `${contextDoc} has no \`snapshot-routing\` block`, missing: true };
  let parsed;
  try { parsed = JSON.parse(block[1]); } catch (e) {
    /* A block that does not parse is a finding about the document, never a
       project that quietly claims nothing. */
    return { error: `the snapshot-routing block in ${contextDoc} is not valid JSON: ${e.message}` };
  }
  if (!parsed || !parsed.files) return { error: `the snapshot-routing block in ${contextDoc} names no files` };
  // No repo is a design-only project: the toolkit stores its snapshot itself.
  const repo = parsed.repo ? expand(parsed.repo) : null;
  /* A moved root (a copy of the projects to measure against) whose context document
     still names a project home in the original would read, and write, the original's
     store. A code repo kept outside the root is fine; another root's home is not. */
  const moved = expand(process.env.TOOLKIT_PROJECTS_ROOT);
  const real = (p) => { try { return fs.realpathSync(p); } catch { return path.resolve(p); } };
  const out = repo && moved && path.relative(real(moved), real(repo)).split(path.sep)[0] === '..';
  const homed = (r) => { const h = path.join(r, HOME); if (fs.existsSync(path.join(h, 'design-system-context.md'))) return true;
    try { return fs.readdirSync(h).some((s) => fs.existsSync(path.join(h, s, 'design-system-context.md'))); } catch { return false; } };
  if (out && homed(repo))
    return { error: `${contextDoc} names repo ${repo}, another projects root's home outside TOOLKIT_PROJECTS_ROOT ${moved}: a copied root still points at the original; repoint its snapshot-routing "repo"` };
  return { repo, files: parsed.files, doc: contextDoc };
}

/*
 * The project's own facts, in its context document:
 *
 *   ```json project
 *   { "name": "<Display name>", "phase": "build" }
 *   ```
 *
 * `phase` is one of PHASES and switches outputs on and off: a design-only
 * project gets a handoff spec and a tracker, a project being built gets parity
 * as well, a project in maintenance loses the tracker, and an archived one (no
 * longer designed or built) owes nothing: no gate that reads Figma, a snapshot,
 * a reading or code, and nothing listed as stale. Every output reads the
 * same field, so the phase is stated once. Absent, the name is the folder's
 * and the phase is `design`, the one that assumes nothing about code.
 *
 * `markers` is the page-marker legend, in ladder order, when a project's
 * markers say more than figma-standard rule 11's two (a review ladder with a client,
 * say). A component's status is read from its page name through it, so the
 * designer's own marker is the status and nobody maintains a second one.
 * `done` names the marker, or markers, that mean complete, where that is not
 * simply the last rung (a ladder that ends in "blocked", or two finished states
 * such as "no comments" and "input addressed"). Always returned as a list.
 *
 * `design` is `"none"` for a project with no Figma design (code only); absent,
 * `figma`. Every gate and output that reads a snapshot or a Figma file reports
 * itself not applicable to such a project, never passed and never red, and no
 * docs site is built for it. Its phase is `build`, `maintenance` or `archived`: `design`
 * would be a project with neither design nor code.
 *
 * `publish` is who may read the published docs site: `password` or `public`
 * (bin/deploy's two modes). Set, the dashboard service redeploys the site
 * after every build; absent, nothing is published unless by hand.
 *
 * `port` is where the figma-audit service serves the project's docs site and
 * audit (9223–9232, the range Figma's Desktop Bridge plugin scans). Set, the
 * service started with `--all` serves it; absent, the project is not served.
 * `editorPort` is where the contract editor serves the project's library
 * (tools/contract-editor/serve.mjs --project, which listens there unless given
 * --port); absent, the editor's default, EDITOR_PORT. The docs site links each
 * component to it, and the editor each component back to the docs at `port`.
 */
const PHASES = ['design', 'build', 'maintenance', 'archived'];
// A phase in which the project's code is worked on: what reads code (parity, a code grade, a Development tab with
// nothing in it) is owed to it. Design has none yet; archived has none worked on any more, whatever it once had.
const coded = (phase) => phase === 'build' || phase === 'maintenance';
// A project archived (snapshot-standard 18): no check reads it, nothing is owed it. `facts` is anything carrying the
// context document's phase (project(), layout(), a projects() row); a missing block reads as design, never archived.
const archived = (facts) => !!facts && facts.phase === 'archived';
const archivedHome = (home) => archived(project(path.join(home, CONTEXT)));
const EDITOR_PORT = 9250; // the contract editor's default port: chosen, no source recorded (found 2026-12-05)
const PUBLISH = ['password', 'public'];
// The default legend is the settings' (figma-standard rule 11): the in-progress
// and finished markers, never literals here. MARKERS is the house's; a
// project's is built from its own merged settings (`legendOf`), so a library
// whose `pages.statusMarker` differs is read by its own marker.
const legend = (tokens) => {
  const out = {};
  for (const t of tokens) if (t.statusMarker) out[t.statusMarker] = 'In progress';
  for (const t of tokens) if (t.finishedMarker) out[t.finishedMarker] = 'Finished';
  return out;
};
const MARKERS = (() => {
  try { return legend([JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', 'standards', 'audit-settings.json'), 'utf8'))['audit-defaults'].pages]); } catch { return {}; }
})();
function legendOf(contextDoc) {
  const libs = Object.values(auditContext(contextDoc).libraries || {});
  return libs.length ? legend(libs.map((l) => l.tokens || {})) : MARKERS;
}

function project(contextDoc) {
  let md;
  try { md = fs.readFileSync(contextDoc, 'utf8'); } catch { return { error: `cannot read ${contextDoc}` }; }
  const block = md.match(/```json project\s*\n([\s\S]*?)\n```/);
  const finished = (m) => Object.keys(m).filter((k) => m[k] === 'Finished');
  if (!block) { const markers = legendOf(contextDoc); return { name: null, phase: 'design', phaseStated: null, design: 'figma', markers, done: finished(markers), editorPort: EDITOR_PORT }; }
  let parsed;
  try { parsed = JSON.parse(block[1]); } catch (e) {
    return { error: `the project block in ${contextDoc} is not valid JSON: ${e.message}` };
  }
  if (parsed.phase && !PHASES.includes(parsed.phase)) {
    return { error: `the project block in ${contextDoc} names phase ${JSON.stringify(parsed.phase)}; expected ${PHASES.join(', ')}` };
  }
  if (parsed.design !== undefined && parsed.design !== 'none') {
    return { error: `the project block in ${contextDoc} names design ${JSON.stringify(parsed.design)}; the one value is "none" (a project with no Figma design), and absent is a Figma project` };
  }
  if (parsed.design === 'none' && (parsed.phase || 'design') === 'design') {
    return { error: `the project block in ${contextDoc} names design "none" with phase design: a project with no design is built from code, so its phase is build, maintenance or archived` };
  }
  if (parsed.port !== undefined && !(Number.isInteger(parsed.port) && parsed.port >= 9223 && parsed.port <= 9232)) {
    return { error: `the project block in ${contextDoc} names port ${JSON.stringify(parsed.port)}; expected a whole number in 9223–9232 (the range the Desktop Bridge plugin scans)` };
  }
  if (parsed.editorPort !== undefined && !(Number.isInteger(parsed.editorPort) && parsed.editorPort >= 1024 && parsed.editorPort <= 65535 && !(parsed.editorPort >= 9223 && parsed.editorPort <= 9232))) {
    return { error: `the project block in ${contextDoc} names editorPort ${JSON.stringify(parsed.editorPort)}; expected a whole number in 1024–65535 outside 9223–9232, where the docs sites and the audit service serve` };
  }
  if (parsed.publish && !PUBLISH.includes(parsed.publish)) {
    return { error: `the project block in ${contextDoc} names publish ${JSON.stringify(parsed.publish)}; expected ${PUBLISH.join(', ')}` };
  }
  const markers = parsed.markers || legendOf(contextDoc);
  const done = [].concat(parsed.done || (parsed.markers ? Object.keys(markers).at(-1) : finished(markers)));
  return { name: parsed.name || null, phase: parsed.phase || 'design', phaseStated: parsed.phase || null, design: parsed.design || 'figma', markers, done, publish: parsed.publish || null, port: parsed.port || null, editorPort: parsed.editorPort || EDITOR_PORT };
}

/** Every name a file answers to. */
const names = (entry) => (entry ? [entry.key, entry.id].filter(Boolean) : []);

/*
 * A kind may name one file or several: a design system spread over a Core
 * file and a components file snapshots both as `library`. Every lookup goes
 * through this, so one entry and a list read the same everywhere.
 */
const entries = (value) => (Array.isArray(value) ? value : value ? [value] : []);

/** Every name a kind's files answer to. */
const namesOf = (value) => entries(value).flatMap(names);

/** The Figma fileKey — the one name Figma's own API accepts. */
const figmaKey = (value) => (entries(value).find((e) => e.key) || {}).key || null;

/*
 * ONE FILE, ONE IDENTITY.
 *
 * A file answers to a key and an id — `identify` above takes whichever the run
 * that wrote a payload carried — and to a display name that changes the day
 * someone renames it in Figma. A record keyed by the name splits its own
 * history on that rename: one project's change log held "02. Web library" from its
 * live writes and "03. Web library" from a backfill run minutes earlier,
 * two chips for one file. A record keyed by one identity and the other joins
 * to nothing, which is how 61 of 62 components landed under "Other" on the
 * components index the same afternoon.
 *
 * So anything stored per file is stored by identity and named at the point it
 * is read. `fileIdent` folds a key, an id or a name a route still carries onto
 * one identity; `fileLabel` turns any of them into what the file is called
 * now. A name nothing recognises is returned as it stands — a log written
 * before this and never rebuilt still reads, under whatever the file was
 * called then.
 */
const fileIdent = (list, f, sources = {}) => {
  const e = entries(list).find((x) => x.key === f || x.id === f || (x.name && x.name === f));
  if (e) return e.key || e.id;
  // A record written before this: its `file` is a display name. Where the
  // store still records that name for exactly ONE of its sources, it is that
  // file. Two files may carry one name — a core and a components file both
  // called "UI library" is what the router's own fixtures do — and there a
  // name identifies nothing, so it stands as it is rather than being folded
  // onto whichever source was read first.
  const under = Object.keys(sources).filter((id) => sources[id] && sources[id].file === f);
  return under.length === 1 ? fileIdent(list, under[0]) : f;
};

/**
 * What to call a file: the store's own record of its name (`_meta.sources`),
 * the audit settings' display name, or the route's, and failing all three the
 * identity itself.
 */
const fileLabel = ({ routes, sources = {}, audit = {} } = {}, f) => {
  const e = entries(routes).find((x) => x.key === f || x.id === f || (x.name && x.name === f));
  const src = sources[f] || (e && (sources[e.id] || sources[e.key]));
  return (e && audit[e.key] && audit[e.key].name) || (src && src.file) || (e && (e.name || e.key || e.id)) || f;
};

/**
 * What addresses a payload.
 *
 * `figma.fileKey` was undefined for a plugin run from Development until its
 * manifest asked for it (v0.67.0), so for a long time every payload arrived
 * anonymous and the plugin stamped its own `fileId` (v0.17.0). The key is
 * preferred, because it is Figma's own name for the file, survives the
 * plugin's data being cleared, and differs in a duplicate.
 *
 * A library payload nests its meta under `tokens`; a screens payload does not.
 */
function identify(payload) {
  const meta = ((payload && payload.tokens) || payload || {})._meta || {};
  return meta.fileKey || meta.fileId || null;
}

/**
 * Every project the toolkit knows, read fresh.
 *
 * Discovery is the projects directory: a context document with a routing block
 * IS a project, so adding one is adding its document and there is no registry
 * to remember. A document without a block claims nothing and is skipped rather
 * than treated as a catch-all — a project part-way through setup must never
 * become the place every unrecognised snapshot lands.
 */
// `projectsDir` names one folder of `<label>/` homes (a test's scratch
// folder); left out, every project the rule above finds.
function projects(projectsDir) {
  let found;
  if (projectsDir) {
    const dir = expand(projectsDir);
    let entries;
    try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch {
      return { list: [], errors: [`no projects directory at ${dir}`] };
    }
    found = entries.filter((e) => e.isDirectory()).map((e) => ({ name: e.name, home: path.join(dir, e.name) }));
  } else found = homes();
  const list = [];
  const errors = [];
  for (const entry of found) {
    const doc = path.join(entry.home, CONTEXT);
    if (!fs.existsSync(doc)) continue;
    const route = routing(doc);
    if (route.error) {
      /* Only complain about a document that TRIES and fails. One with no block
         at all is a project that has not joined yet. */
      if (!/has no `snapshot-routing` block/.test(route.error)) errors.push(route.error);
      continue;
    }
    if (!route.repo) {
      // Design-only: stored in its own folder here, at the canonical layout.
      list.push({ name: entry.name, home: entry.home, repo: null, doc, files: route.files, design: project(doc).design || 'figma', phase: project(doc).phase, store: path.join(entry.home, 'snapshot') });
      continue;
    }
    // `design` "none": a code-only project, listed like any other; its routing block claims no file
    const w = worktreeOf(entry.name), home = w ? homeOf(entry.name) : entry.home;
    list.push({ name: entry.name, home, repo: w || route.repo, doc: path.join(home, CONTEXT), files: route.files, design: project(doc).design || 'figma', phase: project(doc).phase });
  }
  return { list, errors };
}

/**
 * Which project a payload belongs to.
 *
 * Two projects claiming one id is a misconfiguration, and choosing either is
 * the wrong answer to it: one repo would be written from the other's file with
 * nothing said. It refuses and names both.
 */
/*
 * Which kind a file is, as its project's routing block records it: library,
 * screens, or null for a file no project claims. The plugin asks before it
 * collects, because its own guess from the file's contents cannot tell a
 * components file from a screens file whose frames are not marked yet.
 */
/* Whether a project lists this file as an asset library: the "icons" role without "components", the files the docs
   site shows as assets, each variant a render of its own. Never guessed from a page name: a components library with an
   icon page rendered all 4 778 of its variants at 2x and ran Figma out of memory (2026-11-26). */
function assetOf(list, ids) {
  return list.some((p) => entries(p.files.library).some((e) => names(e).some((n) => ids.includes(n)) && Array.isArray(e.roles) && e.roles.includes('icons') && !e.roles.includes('components')));
}

/* The roles a project's routing block gives this library file, for the snapshot plugin's window: what it says it takes
   and whether it offers "Export icons" (a Foundations file offered icons it has none of). null where no project lists
   the file as a library with roles: the plugin keeps its general sentence. The first project listing it wins, as a
   file two projects list is refused at routing (route). */
function rolesOfFile(list, ids) {
  for (const p of list) for (const e of entries(p.files.library)) {
    if (names(e).some((n) => ids.includes(n)) && Array.isArray(e.roles) && e.roles.length) return e.roles.filter((r) => ROLES.includes(r));
  }
  return null;
}

/*
 * What the snapshot plugin reads of a routed file's settings, sent with the router's answer to its kind question: the
 * page-name patterns its icons and graphics sit on (pages.iconPages, graphicPages), each collection's dark mode
 * (tokens.modes colorScheme.dark, as the token build reads it), and how a screens file's pages make sections
 * (pages.dividerPage, screenSectionMember: only where the project says them, the plugin's own rule otherwise). A
 * screens file's are its project's, the tokens library's. Only what the document or the house says; the plugin reads
 * the rest from names, and says so. {} for a file no project routes; a pattern that is no regular expression refused.
 */
function fileSettings(list, ids) {
  const p = list.find((x) => KINDS.some((k) => namesOf(x.files[k]).some((n) => ids.includes(n))));
  if (!p) return {};
  const ctx = auditContext(p.doc);
  const at = (kind) => { const e = entries(p.files[kind]).find((x) => names(x).some((n) => ids.includes(n))); return e && (e.key || e.id); };
  const key = at('library'), screens = !key && at('screens');
  // (a screens file holds no components library: its project's settings are the tokens library's, the naming with them)
  const own = (key && ((ctx.libraries[key] || ctx.files[key] || {}).tokens)) || (screens && (ctx.tokenLibrary || (ctx.files[screens] || {}).tokens)) || flatSettings(readHouse(), {});
  const darkModes = {};
  for (const t of [ctx.tokenLibrary, own]) for (const [c, m] of Object.entries((t && t.modes) || {})) if (m && m.colorScheme && m.colorScheme.dark) darkModes[c] = m.colorScheme.dark;
  // (each a pattern the plugin compiles: one that is no regular expression is refused here, by its setting's name)
  // (a screens file's sections only where the project's block says them, its library's or, for a screens file, its
  // tokens library's: unsaid, the plugin keeps its own rule, which the house's audit pattern for a divider differs from)
  const said = ((ctx.ownSettings[key || ctx.tokensKey] || {}).pages) || {};
  const pick = (k, saidOnly = false) => {
    if (!own[k] || (saidOnly && !(k in said))) return {};
    try { new RegExp(own[k], 'u'); } catch (e) { throw new Error(`audit-settings pages.${k} in ${ctx.file} is no regular expression the plugin can read (${e.message}): correct it, then snapshot again`); }
    return { [k]: own[k] };
  };
  return { ...pick('iconPages'), ...pick('graphicPages'), ...pick('dividerPage', true), ...pick('screenSectionMember', true), ...(Object.keys(darkModes).length && { darkModes }) };
}
const readHouse = () => { try { return JSON.parse(fs.readFileSync(SETTINGS, 'utf8'))['audit-defaults'] || {}; } catch { return {}; } };

/* Whether the file's project has an audit service to update: its project block names a `port` (project()), where the
   figma-audit service serves its audit. The snapshot plugin shows its "Update audit" box only then. */
function auditOf(list, ids) {
  return list.some((p) => KINDS.some((k) => namesOf(p.files[k]).some((n) => ids.includes(n))) && Boolean(project(p.doc).port));
}

function kindOf(list, ids) {
  for (const kind of ['library', 'screens']) {
    if (list.some((p) => namesOf(p.files[kind]).some((n) => ids.includes(n)))) return kind;
  }
  return null;
}

/* A copy carries its original's id: an id an entry lists beside ANOTHER key is that file's, never this one's. An entry
   with no key is no evidence: it is this file's own, routed by id before the plugin sent keys. */
const copied = (list, key, id) => Boolean(id && key && list.some((p) => KINDS.some((k) => entries(p.files[k]).some((e) => e.id === id && e.key && e.key !== key))));

function route(list, kind, id, stamped = null) {
  if (!id) return { error: 'this copy of the plugin is too old (before 0.17.0) to say which file it is. Reload it (Plugins › Development › Reload), then snapshot again.' };
  const claims = list.filter((p) => namesOf(p.files[kind]).includes(id));
  if (claims.length === 1) return { project: claims[0] };
  if (claims.length > 1) {
    return { error: `${claims.map((c) => c.name).join(' and ')} both list this file (${id}) as their ${kind}, so nothing was written. Remove it from one of their context documents.` };
  }
  // what identify chose is the key unless the run sent only its stamped id (a plugin before 0.67.0)
  const keyed = id !== stamped;
  if (keyed && copied(list, id, stamped)) stamped = null;
  // an entry routed by id alone cannot tell its file from a duplicate, which sends the same id
  const bare = keyed && stamped && list.some((p) => KINDS.some((k) => entries(p.files[k]).some((e) => e.id === stamped && !e.key)));
  const known = list.filter((p) => namesOf(p.files[kind]).length)
    .map((p) => `${p.name} ${namesOf(p.files[kind]).join(' / ')}`).join(', ');
  // The plugin is shown the cause and the fix; the projects known are for the
  // router's log, not for a sandboxed window on somebody's canvas.
  return {
    error: `no project lists this file as its ${kind}, so nothing was written. If it belongs to one, add ${JSON.stringify(keyed ? { key: id, ...(stamped && { id: stamped }) } : { id })} as the ${kind} entry in that project's snapshot-routing block, then snapshot again.${bare ? ' A project lists that id with no key: add the key there only if this is that file, not a duplicate of it (a duplicate carries the same id).' : ''}`,
    detail: `known: ${known || '(none)'}`,
  };
}

/*
 * What a run says, in one shape, in every project.
 *
 * Two receivers once reported differently and neither read well: one printed
 * `tokens:` twice meaning two different things, the other mixed flush-left
 * lines into an indented block, and in both the labels were prose of varying
 * length so nothing lined up. A snapshot's output is read in two seconds or
 * not at all — a label column you can run your eye down is the difference.
 *
 * The same two-column form `bin/check` uses, for the same reason.
 *
 *   say('grade', 'patch — newsletter-block')
 *   →   grade          patch — newsletter-block
 *
 * A value that is empty prints nothing: a run should not announce what did not
 * happen.
 */
/* Wide enough for the longest label any project uses — `no longer ready` —
   so one run's lines and the next project's line up in the same terminal. */
const LABEL = 15;

const say = (label, value) => {
  if (value === undefined || value === null || value === '') return;
  console.log(`  ${String(label).padEnd(LABEL)} ${value}`);
};

/** The same, indented under a `say` — a list that belongs to the line above. */
const under = (value) => {
  if (value === undefined || value === null || value === '') return;
  console.log(`  ${' '.repeat(LABEL)} ${value}`);
};

/** The kinds a payload can be. Adding one is adding it here and in a block. */
const KINDS = ['library', 'screens'];

/*
 * What a replay's exit code means (deliver.cjs run by hand).
 *
 * It has to mean something, because a snapshot's outcome is what the person in
 * Figma is told. A writer that exited 0 having refused — which one receiver
 * did — makes the plugin say "done" over a write that never happened, and the
 * only truth is in a terminal nobody is looking at.
 *
 * REFUSED is separated from FAILED on purpose: a payload from the wrong file
 * is the guard working, not a crash, and reporting it as a crash would train
 * everyone to ignore crashes.
 */
const EXIT = {
  WRITTEN: 0,
  FAILED: 1,   // an exception, a bad argument, a write that did not finish
  REFUSED: 4,  // handled cleanly and deliberately wrote nothing
};

/*
 * A new project's home, for a library no project claims yet: the smallest context document the tools read, the
 * library routed by both its names (snapshot-standard 2: its Figma key, from its address, and the id it stamps, both
 * of which a first snapshot's refusal prints; a copy's key alone, which then stands for both) and an empty audit-settings entry for
 * it, so a project made from the contract editor runs every tool as any other does. Refuses a label that has a home
 * or names the toolkit's own folder, a file another project claims, and, while a project's routing cannot be read,
 * everything (snapshot-standard rule 9: it may claim the file). A refusal about one of the values given names it (`field`:
 * project, library or id), so a form can say it there.
 */
function create(label, { library, id, toolkit = null } = {}) {
  if (!/^[a-z0-9][a-z0-9-]*$/.test(label || '')) return { field: 'project', error: 'A project label is lower case, digits and hyphens: acme, design-system.' };
  // by the folder on disk, so a root typed in another case, or through a link, is still the toolkit's
  if (require('../shared/real-path.mjs').samePath(path.join(root(), label), MAIN)) return { field: 'project', error: `${label} is the toolkit's own folder.` };
  if (!/^[A-Za-z0-9]{10,64}$/.test(library || '')) return { field: 'library', error: "That is not a Figma file key: copy the library's address (figma.com/design/<key>/…)." };
  // a copy's refusal prints its key alone, the id it carries being its original's: the key then serves as both
  id = id || library;
  if (!/^[\w:-]{1,80}$/.test(id)) return { field: 'id', error: "That is not a file id: snapshot the library once, and the refusal prints it beside the key." };
  const home = homeOf(label), doc = path.join(home, CONTEXT);
  // a repo already holding design systems in subfolders: a document at its top would hide them from discovery
  if (homes().some((h) => h.repo === label)) return { field: 'project', error: `${label} holds design systems in figma-design-system/<system>/: create each as ${label}-<system> in its own folder.` };
  const all = projects();
  if (all.errors.length) return { error: `A project's routing cannot be read, so whether it claims this file is unknown:\n${all.errors.join('\n')}` };
  const claim = all.list.find((p) => KINDS.some((k) => namesOf(p.files[k]).some((n) => n === library || n === id)));
  if (claim) return { field: KINDS.some((k) => namesOf(claim.files[k]).includes(library)) ? 'library' : 'id', error: `${claim.name} already claims this file` };
  // a label the toolkit's own files already use would turn its no-project-named check red for every session's land
  // (project separation PS1, 2026-12-14): matched as project-names.sh matches, joined and five letters or more
  // anywhere, shorter only as a word
  // (a root under the system's temp folder is a test's or a scratch run's, which no land reads: `toolkit` holds a test to it)
  const tmp = realOf(os.tmpdir()), scratchRoot = ((r) => r === tmp || r.startsWith(tmp + path.sep))(realOf(root()));
  const word = label.replace(/-/g, ''), against = toolkit || (scratchRoot ? null : TOOLKIT);
  const used = !against ? { status: 1 } : require('child_process').spawnSync('git', ['-C', against, 'grep', '-qi', ...(word.length >= 5 ? ['-F', word] : ['-w', '-F', word]), '--', '.'], { stdio: 'ignore' });
  if (used.status === 0) return { field: 'project', error: `${label} is a word the toolkit's own files use, so its no-project-named check would refuse every change: choose a label of its own (the project's name, say).` };
  // a new project's home is a real project's tree: refused from a toolkit branch (shared/trial.cjs), after every check above
  const no = require('../shared/trial.cjs').projectWriteRefusal(home, { newProject: true });
  if (no) return { error: no, refused: true };
  fs.mkdirSync(home, { recursive: true });
  const block = (tag, v) => '```json ' + tag + '\n' + JSON.stringify(v, null, 2) + '\n```\n';
  // never over a document there, though another process made it a moment ago
  try { fs.writeFileSync(doc, `# ${label}\n\nThis project's context document, made by the contract editor: its library and the settings the editor keeps.\n\n`
    + block('snapshot-routing', { files: { library: { key: library, id, roles: ['components', 'tokens'] } } }) + '\n' + block('audit-settings', { libraries: { [library]: {} } }), { flag: 'wx' }); }
  catch (e) { if (e.code === 'EEXIST') return { field: 'project', error: `${label} has a home already, at ${home}` }; throw e; }
  // and its decisions file, from the template, so the dashboard's first ruling has a log to go to
  const tpl = path.join(TOOLKIT, 'skills', 'figma-context-capture', 'assets', 'decisions-template.md');
  try { fs.writeFileSync(decisionsOf(doc), fs.readFileSync(tpl, 'utf8').replace('{PROJECT NAME}', label), { flag: 'wx' }); } catch (e) { if (e.code !== 'EEXIST') throw e; }
  return { home, doc };
}

/* A library snapshot no project claims yet, kept so a project can be made of it (router.mjs keeps it; the contract
   editor's Create a project takes it by its code and has it delivered): one per post, never in a project, the newest
   first. A page that floods the router can push the person's out of the five (they run the plugin again); it cannot
   make a project of its own. */
// TOOLKIT_UNCLAIMED moves it, for a test. Under the home folder, not the temp folder: the login agent's temp folder is
// not the one a terminal has, and a shared /tmp is anyone's
const UNCLAIMED = process.env.TOOLKIT_UNCLAIMED || path.join(os.homedir(), '.toolkit', 'snapshot-unclaimed');
// the five newest, none older than a day, so a page that posts to the router cannot fill the disk; none larger than the
// router takes (LARGEST, well past the largest library snapshot met, about 50 MB)
const KEEP = 5, DAY = 24 * 60 * 60 * 1000, LARGEST = 256 * 1024 * 1024;
// a code without the letters and digits read as one another (0 and O, 1 and I)
const CODE = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
/* A library snapshot no project claims, kept under a one-time code the router answers with and the plugin shows: any
   page can post to the router, so a project is made only of the snapshot whose code the person types, and a page that
   posts learns only its own snapshot's code. */
function keepUnclaimed(payload, list = projects().list) {
  const meta = (payload && payload.tokens && payload.tokens._meta) || {};
  if (!meta.fileId && !meta.fileKey) throw new Error('the snapshot names no file');
  /* An id another project already claims, on a file whose key none does, is a copy's: a duplicated file carries its
     original's id (snapshot-standard 2). It is kept under its key alone, or the project
     made of it would be refused as already claimed. */
  if (copied(list, meta.fileKey, meta.fileId)) meta.fileId = null;
  const text = JSON.stringify(payload);
  if (Buffer.byteLength(text) > LARGEST) throw new Error(`a snapshot over ${LARGEST >> 20} MB is not kept`);
  fs.mkdirSync(UNCLAIMED, { recursive: true, mode: 0o700 }); // not-shared: only the router keeps one (router.mjs), and its tests set TOOLKIT_UNCLAIMED
  if (!owned()) throw new Error(`${UNCLAIMED} is not this user's alone (another owner, or others may read it)`);
  // a code another kept snapshot has is drawn again, never written over it
  for (;;) {
    const code = Array.from({ length: 6 }, () => CODE[require('node:crypto').randomInt(CODE.length)]).join('');
    const file = path.join(UNCLAIMED, `${code}.json`);
    // what the list reads, beside it, so listing never parses a snapshot: written first, so it holds the code, and the
    // snapshot never lies there unlisted (and so unpruned) when its own write fails
    try { fs.writeFileSync(file.replace(/\.json$/, '.meta.json'), JSON.stringify({ id: meta.fileId || meta.fileKey, key: meta.fileKey || null, name: meta.file || null }), { mode: 0o600, flag: 'wx' }); } catch (e) { if (e.code === 'EEXIST') continue; throw e; }
    try { fs.writeFileSync(file, text, { mode: 0o600, flag: 'wx' }); } catch (e) { fs.rmSync(file.replace(/\.json$/, '.meta.json'), { force: true }); if (e.code === 'EEXIST') continue; throw e; }
    // newer than every one kept before it, even within one tick of the file system's clock: the list orders by it, and two
    // written in one tick tied, so the prune could take a newer one (CI, 2026-11-30)
    const others = unclaimed().filter((u) => u.file !== file), newest = Math.max(0, ...others.map((u) => u.at));
    if (fs.statSync(file).mtimeMs <= newest) { const t = (newest + 1) / 1000; fs.utimesSync(file, t, t); }
    // the one just written is never the one pruned, whatever the clock's resolution
    for (const old of others.slice(KEEP - 1)) drop(old.file);
    return code;
  }
}
// this user's alone: a folder another made first is neither written into nor read
function owned() {
  const st = fs.lstatSync(UNCLAIMED);
  return st.isDirectory() && !(process.getuid && st.uid !== process.getuid()) && !(st.mode & 0o077);
}
// a kept snapshot and what the list reads of it, gone together
const drop = (file) => { fs.rmSync(file, { force: true }); fs.rmSync(file.replace(/\.json$/, '.meta.json'), { force: true }); };
// newest first; one older than a day is removed as it is met, one without what the list reads is not offered
function unclaimed() {
  let names;
  try { if (!owned()) return []; names = fs.readdirSync(UNCLAIMED); } catch { return []; }
  // what a write that failed left: a sidecar with no snapshot, a minute after it was written
  for (const f of names.filter((x) => /^[A-Z0-9]{6}\.meta\.json$/.test(x) && !names.includes(x.replace('.meta', '')))) {
    const meta = path.join(UNCLAIMED, f);
    try { if (Date.now() - fs.statSync(meta).mtimeMs > 60 * 1000) fs.rmSync(meta, { force: true }); } catch { /* gone */ }
  }
  return names.filter((f) => /^[A-Z0-9]{6}\.json$/.test(f)).map((f) => {
    const file = path.join(UNCLAIMED, f);
    try {
      const at = fs.statSync(file).mtimeMs;
      if (Date.now() - at > DAY) { drop(file); return null; }
      const meta = JSON.parse(fs.readFileSync(file.replace(/\.json$/, '.meta.json'), 'utf8'));
      return { code: f.slice(0, 6), id: meta.id, key: meta.key, name: meta.name, at, file };
    } catch { return null; }
  }).filter(Boolean).sort((a, b) => b.at - a.at);
}

/*
 * The context document's own readers. Moved here from the dashboard service
 * so the service, the docs site and the tracker read the rulings log and the
 * fenced JSON blocks with one parser: the service's, which respects escaped
 * pipes and backtick spans and skips struck rows, and replaced a naive one
 * written for the tracker that did neither.
 */
// Tolerant of spacing and CRLF: a block written ```json  audit-settings must not vanish.
const fenced = (md, tag) => { const m = md.match(new RegExp('```json[ \\t]+' + tag + '[ \\t]*\\r?\\n([\\s\\S]*?)\\r?\\n```')); return m ? m[1] : null; };
// The block `fenced` reads, written: a context document made for a run or a test
const jsonBlock = (tag, value) => `\`\`\`json ${tag}\n${JSON.stringify(value)}\n\`\`\`\n`;
/* One library's entry in the context document's audit-settings block changed by `edit` and written back: the one
   writer of a setting the tools set themselves (a source switch, the contract editor's scratch file). */
function setLibrary(doc, libKey, edit) {
  const md = fs.readFileSync(doc, 'utf8');
  const raw = fenced(md, 'audit-settings');
  if (raw == null) throw new Error(`${doc} has no audit-settings block`);
  const settings = JSON.parse(raw);
  settings.libraries = settings.libraries || {};
  edit(settings.libraries[libKey] = settings.libraries[libKey] || {});
  fs.writeFileSync(doc, md.replace(raw, () => JSON.stringify(settings, null, 2)));
}
/* A repo's snapshot.config.json changed by `edit` and written back: the one writer of what the tools set in it after
   init.mjs made it (the contract editor's component styles folder and class naming). */
function setRepoConfig(repo, edit) {
  const file = path.join(expand(repo), 'snapshot.config.json');
  const config = JSON.parse(fs.readFileSync(file, 'utf8'));
  edit(config);
  fs.writeFileSync(file, JSON.stringify(config, null, 2) + '\n');
}
// A table row split on pipes outside backtick spans; an escaped \| stays text. Outside a span a backslash escape is
// taken whole: an escaped backtick (cellEsc's) opened a span that swallowed the rest of the row, and an escaped
// backslash before a pipe hid the pipe's own escape.
function cells(line) {
  const s = line.trim().replace(/^\|/, "").replace(/\|$/, "");
  const out = []; let cur = "", tick = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === "\\" && !tick && /[\\|`]/.test(s[i + 1] || "")) { cur += c + s[++i]; continue; }
    if (c === "`") tick = !tick;
    if (c === "|" && !tick) { out.push(cur.trim()); cur = ""; continue; }
    cur += c;
  }
  out.push(cur.trim());
  return out;
}
// Walk the rulings log (decisions.md's, or a context document's §6) and hand back every table row under a header with
// a Ruling column.
// `each(lineIndex, cells, header)` is called per data row; the header maps names.
function walkRulings(lines, each) {
  let inSix = false, header = null;
  lines.forEach((l, i) => {
    if (/^## /.test(l)) { inSix = /^## 6\b/.test(l) || /rulings log/i.test(l); header = null; return; }
    if (!inSix || !/^\s*\|/.test(l)) return;
    const c = cells(l);
    // A row followed by a separator is a table's HEADER, and a new table ends
    // the previous one — with a Ruling column it is the rulings table, without
    // one it is some other table in §6 and none of its rows are rulings. This
    // only tested for a Ruling column, so any later table in §6 inherited the
    // rulings header and every row of it was served to the dashboard and to
    // the audit judge as a project ruling. One project's routing table put
    // three of them in the record, `{date: "Route", scope: "Accepts only"}`
    // among them.
    // (a separator row is a pipe row of dashes: a `---` divider under a table's last row is not one, and read as one it
    // made that row a header and dropped it, a real ruling unread on one project until its log was moved)
    if (/^\s*\|[\s|:-]*-[\s|:-]*$/.test(lines[i + 1] || '')) { header = c.some((x) => /^ruling$/i.test(x)) ? c.map((x) => x.toLowerCase()) : null; return; }
    if (!header || /^[\s|:-]+$/.test(l)) return;
    // the context template's sample row ({date}, {decision, one line}) is a placeholder, never a ruling
    if (c.every((x) => !x || /^\{.*\}$/.test(x))) return;
    each(i, c, header);
  });
}
// One ruling, one form: bold and the table's escapes (\| \` \\) stripped, whitespace
// collapsed. The duplicate test compares whole keys — a substring test refused
// any new ruling that happened to sit inside an older one, and a ruling past
// the 400-character display cut could be recorded twice. It reads a CELL: text
// typed on the page is keyed as the cell it would be written as (textKey).
const rulingKey = (s) => String(s || "").replace(/\*\*/g, "").replace(/\\([\\|`])/g, "$1").replace(/\s+/g, " ").trim();
// A cell's text: one line, and every backslash, pipe and backtick escaped, so cells() splits the row where
// appendRuling meant and rulingKey reads back what was typed. An odd backtick left bare opened a span to the row's
// end, and the duplicate check and the take-back then read the wrong cells.
const cellEsc = (s) => String(s).replace(/\s+/g, " ").trim().replace(/[\\|`]/g, "\\$&");
const textKey = (s) => rulingKey(cellEsc(s));
// The audit dashboard's writer for §6 (its POST /ruling): a row under the last ruling, its cells by the
// header, a day's second ruling lettered (2026-11-11b), every cell one line. Beside the parser so the
// two read the same table.
// `held`: date cells a row of the audit still carries (its ruledOn) though the line is gone, a take-back whose row did
// not reopen: never given to another ruling, whose row that row's retry would then take back
function appendRuling(md, text, where, today = new Date().toISOString().slice(0, 10), held = []) {
  const lines = md.split("\n"); let at = -1, header = null;
  walkRulings(lines, (i, c, h) => { at = i; header = h; });
  // a log with no ruling yet (only the template's placeholder row, which no reader counts): the row goes under the table
  if (at < 0) {
    let inSix = false;
    for (let i = 0; i < lines.length && at < 0; i++) {
      if (/^## /.test(lines[i])) { inSix = /^## 6\b/.test(lines[i]) || /rulings log/i.test(lines[i]); continue; }
      const c = cells(lines[i]);
      if (inSix && /^\s*\|/.test(lines[i]) && /^\s*\|[\s|:-]*-[\s|:-]*$/.test(lines[i + 1] || "") && c.some((x) => /^ruling$/i.test(x))) {
        header = c.map((x) => x.toLowerCase()); at = i + 1;
        while (/^\s*\|/.test(lines[at + 1] || "")) at++;
      }
    }
  }
  if (at < 0) return null;
  // a day's second decision takes a letter (the context template's §6): 2026-11-11, then 2026-11-11b
  const taken = new Set(held); walkRulings(lines, (i, c, h) => taken.add(c[h.indexOf("date")] || ""));
  let date = today;
  // one letter, as every reader of §6 dates expects: past z it refuses rather than write `undefined`
  for (let k = 0; taken.has(date); k++) {
    if (k >= 25) throw new Error(`26 date cells already taken or held on ${today}: record this one by hand`);
    date = today + "bcdefghijklmnopqrstuvwxyz"[k];
  }
  const row = header.map((h) => h === "date" ? date
    : h === "scope" ? "Audit" : h === "ruling" ? cellEsc(text)
    : h === "why" ? cellEsc("Recorded from the audit dashboard, on " + where + ".")
    : /decided/.test(h) ? "Maintainer" : "");
  lines.splice(at + 1, 0, "| " + row.join(" | ") + " |");
  return lines.join("\n");
}
// Takes back a ruling the dashboard recorded (its POST /ruling with remove): the rows whose ruling is `text`, compared
// as rulingsOf compares, and whose Why says appendRuling wrote them; null when none is. A ruling written by hand is
// never touched (retiring one is striking it, §6's own convention), nor a struck row. Given `where` (the component
// the record call named), only the row recorded on it goes: the same ruling recorded on two components was taken
// back from both, and the other component's finding lost the ruling that closed it.
const DASHBOARD_WHY = /^Recorded from the audit dashboard, on .+\.$/; // the exact form appendRuling writes
function removeRuling(md, text, where, date) {
  const key = textKey(text), lines = md.split("\n"), drop = new Set();
  const on = where == null || String(where).trim() === "" ? null : textKey("Recorded from the audit dashboard, on " + where);
  walkRulings(lines, (i, c, h) => {
    const cell = c[h.indexOf("ruling")] || "", why = c[h.indexOf("why")] || "";
    // the Why read as rulingsOf reads it (bold and escapes off), so what it counts as the dashboard's is what goes
    if (/^~~/.test(cell) || rulingKey(cell) !== key || !DASHBOARD_WHY.test(rulingKey(why))) return;
    // the record call's `about` follows the component in the Why: "…, on Alert, about: …."
    if (on && rulingKey(why) !== on + "." && !rulingKey(why).startsWith(on + ", about: ")) return;
    // given the row's date cell (the one POST /ruling wrote), that row and no other of the same component
    if (date && (c[h.indexOf("date")] || "") !== date) return;
    drop.add(i);
  });
  return drop.size ? lines.filter((l, i) => !drop.has(i)).join("\n") : null;
}
function rulingsOf(md) {
  const out = [];
  walkRulings(md.split("\n"), (i, c, header) => {
    const cell = c[header.indexOf("ruling")] || "";
    if (!cell || /^~~/.test(cell)) return;              // a struck row is superseded, kept as a pointer
    // Unescape the table's \| so a ruling reads, and compares, as it was written:
    // left escaped, a ruling with a pipe never matched itself and was recorded twice.
    const full = rulingKey(cell);
    // The Why column carries where the ruling was made — "Recorded from the
    // audit dashboard, on Progress bar." — which is the component it is
    // about. Dropped here, the judge saw the sentence with no subject and
    // raised the finding the ruling had closed, on the next audit after a
    // reset; the maintainer then could not record it again, being a duplicate.
    out.push({ date: c[header.indexOf("date")] || "", scope: c[header.indexOf("scope")] || "",
               text: full.slice(0, 400), key: full, why: rulingKey(c[header.indexOf("why")] || "") });
  });
  return out;
}

/**
 * What the audit dashboard reads from a project: its `audit-settings` block
 * merged over the house defaults in `standards/audit-settings.json`, and its rulings. Moved
 * here from the dashboard service so its published read-only copy reads the
 * same thing the live service does.
 */
/** The toolkit's settings file: the house defaults and the registry of keys (toolkit-standard §C clause F). */
const SETTINGS = path.join(__dirname, '..', '..', 'standards', 'audit-settings.json');

/*
 * The settings are grouped by the figma-standard section they serve, and each
 * fact is stated once; every tool reads one flat object per library. This is
 * where the two meet: each section merged house-then-library, and the values
 * that repeat a fact derived from it (audit-keys.derived), so a project that
 * changes its category marker changes its header pattern and pinned headers
 * with it.
 */
const SECTIONS = ['variants', 'pages', 'tokens', 'components'];
/*
 * Naming is not an audit setting: the house's naming preferences are their
 * own standards file, which every tool reads and the audit only checks
 * against, and a project overrides them in its `naming-preferences` block
 * (one for the project, read by auditContext). flatSettings folds them in
 * itself, so a caller holding only the house defaults still has them.
 */
const NAMING = path.join(__dirname, '..', '..', 'standards', 'naming-preferences.json');
const housePreferences = () => { try { return JSON.parse(fs.readFileSync(NAMING, 'utf8')).preferences || {}; } catch { return {}; } };
const esc = (x) => String(x).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/*
 * What the code audit knows of a library's code props: the house's
 * (audit-defaults `codeProps`: the platform's, and the words code libraries
 * share), then its framework's own on top. A library on no framework still
 * knows an onClick is not a design prop.
 */
function codeProfile(house, fw) {
  const own = house.codeProps || {};
  const sameJob = { ...(own.sameJob || {}) };
  for (const [words, props] of Object.entries(fw.sameJob || {})) sameJob[words] = [...new Set([...(sameJob[words] || []), ...props])];
  return {
    ...fw,
    inherited: [...new Set([...(own.inherited || []), ...(fw.inherited || [])])],
    sameJob,
    notDesign: [own.notDesign, fw.notDesign].filter(Boolean).join('|') || null,
    // a slot prop's docgen types: the framework's, else the house's every framework's
    slotTypes: fw.slotTypes || own.slotTypes || null,
  };
}

// The WCAG level an accessibility target names (`WCAG 2.2 AA`, `wcag 2.1 aaa`), as a word of its own; null for none
function a11yLevelOf(target) { const m = String(target || '').match(/(?<![\w])(a{1,3})(?![\w])/i); return m ? m[1].toUpperCase() : null; }
/* The pointer states a library's flat settings list with no pseudo-class to draw them: the product's to set, drawn as the
   state attribute (to-markup propsOf), never mapped to one by its name (toolkit-standard §D 15). flatSettings says
   nothing (it runs on every settings load, and is copied into plugin code); the audit (audit-session.mjs) says each in
   its report, once, for the person to rule (undrawnPointerSaid). Matched as slugs (stateKey). */
function undrawnPointerStates(t) {
  if (!t || !Array.isArray(t.pointerStates) || !t.pseudoClasses) return [];
  const drawn = new Set(Object.keys(t.pseudoClasses).map(stateKey));
  return t.pointerStates.filter((s) => !drawn.has(stateKey(s)));
}
const undrawnPointerSaid = (s) => (`settings: pointer state ${s} has no pseudoClasses entry, so it is drawn as the state attribute the product sets, never a pseudo-class taken by its name; rule it in the context document's audit-settings pseudoClasses`);
/* A components library's source by its audit settings (toolkit-standard §D 27): 'figma' where the project rules it so,
   else 'contract'. The one reading of `source`: official.mjs sourceOf, and the settings a contract carries. */
const sourceIn = (lib) => (lib && lib.source === 'figma' ? 'figma' : 'contract');
function flatSettings(house, lib, naming = {}, a11yTarget = null, kinds = null) {
  const t = Object.assign({}, housePreferences(), naming);
  for (const sec of SECTIONS) Object.assign(t, house[sec] || {}, lib[sec] || {});
  // The project's WCAG target, stated once at the top of its audit-settings, over the house's; its level picks the row
  // of wcagLevels that sets the target size (unless the library states its own minTarget) and the text contrast minimums
  if (typeof a11yTarget === 'string' && a11yTarget.trim()) t.a11yTarget = a11yTarget.trim();
  // the project's Component kinds table (tools/shared/kb-facts.mjs componentKinds), so the audit gives a set the kind
  // figma-component-descriptions gives it
  if (kinds && typeof kinds === 'object' && Object.keys(kinds).length) t.componentKinds = kinds;
  // (a library ruled Figma's says so with its settings, so a contract alone tells whose its names are: to-markup namedByCode)
  if (sourceIn(lib) === 'figma') t.source = 'figma';
  // which keys the library states itself, so a minimum it states is held as its own, not as the house's reference, and a
  // word it states is its own though it is the house's too (to-code unsaidSettings)
  t.stated = SECTIONS.flatMap((sec) => Object.keys(lib[sec] || {}));
  if (typeof t.a11yTarget === 'string') {
    t.a11yLevel = a11yLevelOf(t.a11yTarget) || 'AA';
    const row = (t.wcagLevels || {})[t.a11yLevel];
    if (row) {
      if (t.minTarget == null && row.minTarget != null) t.minTarget = row.minTarget;
      if (row.textContrast != null) t.textContrast = row.textContrast;
      if (row.largeTextContrast != null) t.largeTextContrast = row.largeTextContrast;
    }
  }
  // pseudoClasses is the one owner of the pointer states: unset, pointerStates are its keys and focusState the key drawn by :focus-visible, or by :focus where none is
  const ps = t.pseudoClasses && Object.entries(t.pseudoClasses);
  if (ps && !t.pointerStates) t.pointerStates = ps.map(([k]) => k);
  // (a project whose pseudo-classes draw none by either keeps the house's focus state: figma-standard rule 39 reads it, so it is never lost)
  const focusKey = (m) => [':focus-visible', ':focus'].map((ps) => (Object.entries(m || {}).find(([, v]) => v === ps) || [])[0]).find(Boolean);
  if (!t.focusState) { const f = focusKey(t.pseudoClasses) || focusKey((house.variants || {}).pseudoClasses); if (f) t.focusState = f; }
  const header = (c) => (t.categoryMarker ? t.categoryMarker + ' ' : '') + c;
  if (t.categoryMarker) t.sectionHeader = '^' + esc(t.categoryMarker) + ' [A-Z][A-Z &]*$';
  // which pages an audit reads: a project may say (one reads every page but its drafts); else the marked ones
  if (!t.componentPages && (t.finishedMarker || t.statusMarker)) t.componentPages = '^(?:' + [t.finishedMarker, t.statusMarker].filter(Boolean).map(esc).join('|') + ')';
  t.pinnedLast = [...(t.pinnedCategories || []), ...(t.deprecatedCategory ? [t.deprecatedCategory] : [])].map(header);
  // the order a component's axes take (figma-standard rule 1): size, the emphasis axes, disabled, state
  const order = [t.sizeAxis, ...(t.emphasisAxes || []), t.disabledAxis, t.stateAxis].filter(Boolean);
  if (order.length) t.axisOrder = order;
  if (t.excludeCategories) t.excludeSections = t.excludeCategories.map(header);
  if (t.deprecatedMarker) {
    t.deprecatedPagePrefix = t.deprecatedMarker;
    if (t.deprecatedCategory) t.deprecatedNamePrefix = '[' + t.deprecatedMarker + ' ' + t.deprecatedCategory + '] - ';
  }
  return t;
}

/*
 * The roles of a project's library files, from its routing block:
 * `"roles": ["tokens"]`, `["components"]`, `["icons"]`, or two where one file
 * is both (a library that is its own variable source). `icons` is the library
 * of icons, illustrations and other assets: its icon page's glyphs and every
 * component on its other pages, which the docs site shows as that library's
 * own section rather than as components. A file with no roles is
 * routed for the snapshot and audited by nothing. At most one file holds the
 * tokens: it is the source every components library's variables link to.
 */
const ROLES = ['tokens', 'components', 'icons'];
function libraryRoles(contextDoc) {
  const r = routing(contextDoc);
  const out = { errors: [], all: [], components: [], tokens: null, icons: [], names: {}, rolesOf: {} };
  if (r.error) return out;
  const tokens = [];
  for (const e of entries(r.files.library)) {
    const key = e.key || e.id;
    const roles = e.roles === undefined ? [] : e.roles;
    if (!Array.isArray(roles) || roles.some((x) => !ROLES.includes(x))) { out.errors.push(`library ${key}: roles must be a list of ${ROLES.join(', ')}`); continue; }
    if (!roles.length) continue;
    if (e.name) out.names[key] = e.name;
    out.rolesOf[key] = roles;
    out.all.push(key);
    if (roles.includes('components')) out.components.push(key);
    if (roles.includes('icons')) out.icons.push(key);
    if (roles.includes('tokens')) tokens.push(key);
  }
  if (tokens.length > 1) out.errors.push(`${tokens.join(' and ')} both have the role "tokens"; one file holds a project's tokens`);
  out.tokens = tokens[0] || null;
  return out;
}

function auditContext(contextDoc, settingsPath = SETTINGS) {
  const errors = [];
  let house = {};
  try {
    if (!fs.existsSync(settingsPath)) errors.push('no settings file at ' + settingsPath);
    else house = JSON.parse(fs.readFileSync(settingsPath, 'utf8'))['audit-defaults'] || {};
    if (fs.existsSync(settingsPath) && !Object.keys(house).length) errors.push('the settings file carries no audit-defaults');
  } catch (e) { errors.push('the settings file is not valid JSON: ' + e.message); }
  if (!fs.existsSync(contextDoc)) return { ok: false, file: contextDoc, errors: errors.concat('no context document at ' + contextDoc), libraries: {}, rulings: [] };
  const md = fs.readFileSync(contextDoc, 'utf8');
  let settings = null;
  const raw = fenced(md, 'audit-settings');
  if (!raw) errors.push('the context document has no audit-settings block');
  else { try { settings = JSON.parse(raw); } catch (e) { errors.push('the audit-settings block is not valid JSON: ' + e.message); } }
  // the project's naming preferences, over the house's: optional, one block for the project
  let naming = {};
  const rawNaming = fenced(md, 'naming-preferences');
  if (rawNaming) { try { naming = JSON.parse(rawNaming); } catch (e) { errors.push('the naming-preferences block is not valid JSON: ' + e.message); } }
  // Which libraries the audit runs against, and which one holds the tokens,
  // is the routing block's to say (`roles`, snapshot-standard rule 17): the
  // settings only override the house defaults for a library already routed.
  const routed = libraryRoles(contextDoc);
  errors.push(...routed.errors);
  const own = (settings && settings.libraries) || {};
  // the project's Component kinds rows (a set → its KB kind), read by kb-facts.mjs, the one reader
  let kinds = null;
  try { kinds = require('../shared/kb-facts.mjs').componentKinds(md); } catch (e) { errors.push(e.message); }
  // the project's WCAG target, one for the project (audit-keys project.a11yTarget); absent or empty, the house's
  const target = settings && settings.a11yTarget;
  if (target != null && typeof target !== 'string') errors.push('audit-settings a11yTarget is not text ("WCAG 2.2 AA")');
  else if (typeof target === 'string' && target.trim() && !a11yLevelOf(target)) errors.push(`audit-settings a11yTarget "${target}" names no WCAG level (A, AA or AAA), so its minimums cannot be read`);
  for (const key of Object.keys(own)) {
    if (!routed.all.includes(key)) errors.push(`audit-settings names ${key}, which the snapshot-routing block routes with no role`);
  }
  const libraries = {};
  for (const key of routed.components) {
    const lib = own[key] || {};
    libraries[key] = Object.assign({}, lib, {
      name: lib.name || routed.names[key] || key,
      sourceLibrary: routed.tokens,
      optionOrder: Object.assign({}, house.optionOrder || {}, lib.optionOrder || {}),
      tokens: flatSettings(house, lib, naming, target, kinds),
      // what the house knows of the framework the library's code is built on (audit-defaults
      // `frameworks`, keyed by `framework`): a fact of the framework, stated once for every project on it
      frameworkProfile: (lib.framework && (house.frameworks || {})[lib.framework]) || {},
    });
    libraries[key].codeProfile = codeProfile(house, libraries[key].frameworkProfile);
  }
  /*
   * The project's dialect, for the words the TOOLKIT writes.
   *
   * A section heading the docs site draws, a table header the doc generator
   * writes into Figma — ours, not the file's, and they were British because
   * this repo is. A library whose own convention is en-US then got "Colour"
   * written into it by its own documentation run.
   *
   * It lives in the project's context document and nowhere else, by the
   * maintainer's instruction: not in the house defaults, because it is a
   * project's own choice and a house default is a place for it to be set
   * from twice. Absent means en-GB, which is what the toolkit writes when
   * nobody has said otherwise.
   *
   * It never touches the file's own words. Token names, component names and
   * descriptions are the project's to spell, and `guidance.cjs` already
   * reads either spelling of a description heading.
   */
  const language = (settings && typeof settings.language === 'string' && settings.language.trim()) || 'en-GB';
  // An icon library's settings: the icon set its names follow, if any.
  const icons = Object.fromEntries(routed.icons.map((key) => [key, (own[key] || {}).icons || {}]));
  // A routed tokens or icons file is audited too (its file structure, its
  // tokens, its icons), with the house defaults and the project's naming
  // under it: never with no settings, which skipped every check that reads one.
  const files = Object.fromEntries(routed.all.filter((key) => !libraries[key]).map((key) => {
    const lib = own[key] || {};
    return [key, { name: lib.name || routed.names[key] || null, roles: routed.rolesOf[key],
                   optionOrder: Object.assign({}, house.optionOrder || {}, lib.optionOrder || {}), tokens: flatSettings(house, lib, naming, target, kinds) }];
  }));
  // (and the tokens library's own settings over the house's, routed with that role whether or not it holds components:
  // what the token build reads, tokenSettings)
  const tokenLibrary = routed.tokens ? flatSettings(house, own[routed.tokens] || {}, naming, target) : null;
  // (and the block as the project wrote it, `ownSettings` by library key, for what is sent only where the project says it)
  return { ok: errors.length === 0, file: contextDoc, errors, libraries, files, icons, rulings: rulingsOf(decisionsText(contextDoc, md)), language, tokenLibrary, tokensKey: routed.tokens || null, ownSettings: own };
}

/*
 * A project's interface limits (design-standard; audit-settings `interface`): the house's, under the project's own
 * `interface` in its context document. One reader for every tool that measures a page or a component in a window
 * (tools/ui-check, the parity engine, the docs site's structure check). No project, or none of its own: the house's.
 */
function interfaceLimits(label, settingsPath = SETTINGS) {
  const house = (JSON.parse(fs.readFileSync(settingsPath, 'utf8'))['audit-defaults'] || {}).interface || {};
  if (!label) return { ...house };
  const doc = path.join(homeOf(label), CONTEXT);
  const raw = fs.existsSync(doc) ? fenced(fs.readFileSync(doc, 'utf8'), 'audit-settings') : null;
  let own = {};
  if (raw) { try { own = JSON.parse(raw).interface || {}; } catch (e) { throw Object.assign(new Error(`the audit-settings block in ${doc} is not valid JSON: ${e.message}`), { usage: true }); } }
  return Object.assign({}, house, own);
}

/**
 * The validator's state vocabulary for one library: the axis named by
 * `variants.stateAxis` and that axis's recorded options. With no file key, the
 * one every library agrees on, or null where they differ. Null means the
 * validator's state checks stay silent, which is the rule for a setting that
 * is absent; every caller of the validator reads it here. A component the
 * settings give its own state axis (`variants.stateAxes`) has its own entry in
 * `own`, by name, null for none.
 */
function validatorStates(ctx, fileKey) {
  const of = (lib) => {
    const t = (lib && lib.tokens) || {}, at = (axis) => (axis ? { axis, options: (lib.optionOrder || {})[axis] || null } : null);
    const own = Object.keys(t.stateAxes || {}).map((n) => [n, at(stateAxisIn(t, n))]);
    return own.length ? { ...(at(t.stateAxis) || { axis: null, options: null }), own: Object.fromEntries(own) } : at(t.stateAxis);
  };
  const libs = (ctx && ctx.libraries) || {};
  if (fileKey) return of(libs[fileKey]);
  const all = Object.values(libs).map(of);
  return all.length && all.every((x) => JSON.stringify(x) === JSON.stringify(all[0])) ? all[0] : null;
}

/**
 * What a component's contract is derived under (tools/component-contract/derive.cjs):
 * its library's state axis and the pointer states on it, from the merged
 * settings. `{}` for a library the settings do not name, which derives under
 * the house defaults. Every writer of a contract reads it here: the snapshot
 * router (deliver.cjs), tools/component-contract/write.cjs and check-specs.cjs.
 */
/* Where a tool finds no library's settings for what it was handed, the house's stand in: said once a run on stderr,
   naming what was missing, so the house's choice is never a quiet one (a library's settings are its context
   document's audit-settings, §D 12). */
const SAID = new Set();
/* A line said once a run on stderr: a house fallback, or a convention a tool read from a name (a guess), never silent. */
function saidOnce(line) { if (!SAID.has(line)) { SAID.add(line); console.warn(line); } }
const houseSaid = (what) => saidOnce(`settings: ${what}, so the house's settings are taken; route it in the context document's snapshot-routing and audit-settings`);
/** A layout's stored DTCG files, the token build's input (`dtcg/` beside its tokens.json), or null. */
const dtcgOf = (paths) => (paths && paths.tokens ? path.join(path.dirname(paths.tokens), 'dtcg') : null);
/** The names the token build writes per collection, from a layout's stored DTCG files (`dtcg`, dtcgOf): the build's own
 *  keys (tools/tokens/names.mjs prefixedIn), sorted; empty with no files. Read here alone, for every reader. */
const prefixedOf = (dtcg) => (dtcg && fs.existsSync(dtcg) ? [...require('../tokens/names.mjs').prefixedIn(dtcg)].sort() : []);
/* The release of the walk that took a file, as the stored tokens record it for that file; for a file they record none of,
   the oldest of the store's: null where none is recorded, and derive then says that no absence can be told (its FACTS, `walk-release`). */
const releaseIn = (tokens, file) => { const { releaseOf, oldestRelease } = require('./spec.cjs'), kept = (((tokens || {})._meta || {}).sources || {})[file]; return kept ? releaseOf(tokens, file) : oldestRelease(tokens); };
/* The release of the walk that read each folder (its file's; for another library's component, the file that placed it),
   null where the store records none for it: for one that states what a walk never read, where releaseIn's oldest would be a guess. A store no project registers with one file
   walked is that file's. */
function walkedAt(componentsDir, projectsDir) {
  const of = storeLibraries(componentsDir, projectsDir), tokens = of ? of.tokens : tokensOf({ tokens: path.join(componentsDir, '..', 'tokens.json') });
  const meta = (tokens && tokens._meta) || {}, files = meta.sources ? Object.keys(meta.sources) : null;
  return (folder) => { const file = of ? of.readBy(folder) : files && files.length === 1 ? files[0] : undefined;
    return (files ? ((meta.sources[file] || {}).plugin) : meta.plugin) || null; };
}
function deriveOptions(ctx, fileKey, tokens, dtcg = null) {
  const lib = (((ctx && ctx.libraries) || {})[fileKey]);
  if (ctx && !lib) houseSaid(`${fileKey ? `library ${fileKey}` : 'a component the store index names no library of'} has no components library in ${ctx.file}`);
  const t = (lib || {}).tokens || {};
  // the variable collections' mode axes, from the snapshot's tokens file, so a layer's mode is keyed as the token
  // build writes it (tools/tokens/modes.cjs)
  const axes = tokens ? require('../tokens/modes.cjs').axesOfTokens(tokens) : [];
  // (and the library's settings whole, `settings`, which derive records for its contract: recordSettings)
  // (and the names the token build writes per collection, `prefixedTokens` (tools/tokens/names.mjs prefixedIn): only
  // there is a placed instance's binding from another collection than its component's an override code carries)
  const prefixed = prefixedOf(dtcg);
  // (and the release of the walk that took the file, so what an older walk never read is said unread: derive's FACTS)
  const release = releaseIn(tokens, fileKey);
  return Object.fromEntries([['stateAxis', t.stateAxis], ['pointerStates', t.pointerStates], ['modeAxes', axes.length ? axes : undefined], ['settings', lib ? t : undefined], ['prefixedTokens', prefixed.length ? prefixed : undefined], ['release', tokens === undefined ? undefined : release ?? null]].filter(([, v]) => v !== undefined));
}
/** A layout's stored tokens file, or null. */
function tokensOf(paths) {
  try { return JSON.parse(fs.readFileSync(paths.tokens, 'utf8')); } catch { return null; }
}

/**
 * The same for a tool handed only a components folder: the project whose
 * store it is, and each folder's library from the store's index. A folder no
 * project stores derives under the house defaults.
 */
function deriveOptionsFor(componentsDir, projectsDir) {
  const of = storeLibraries(componentsDir, projectsDir);
  const own = of ? (folder) => deriveOptions(of.ctx, of.libraryOf(folder), of.tokens, of.dtcg) : () => ({});
  // a store no project registers (one unpacked to try a library) is one library: its instances held to what it holds,
  // its layers' modes keyed by the tokens beside it, as the store derived it when it wrote it (store.cjs writeLibrary)
  if (!of) {
    houseSaid(`no project's context document stores ${path.resolve(componentsDir)}`);
    let tokens = null;
    try { tokens = JSON.parse(fs.readFileSync(path.join(componentsDir, '..', 'tokens.json'), 'utf8')); } catch { /* none */ }
    const axes = tokens ? require('../tokens/modes.cjs').axesOfTokens(tokens) : [];
    const prefixed = prefixedOf(dtcgOf({ tokens: path.join(componentsDir, '..', 'tokens.json') }));
    const release = releaseIn(tokens, null);
    const base = { ...(axes.length && { modeAxes: axes }), ...(prefixed.length && { prefixedTokens: prefixed }), release: release ?? null };
    let mains = null;
    return () => ({ ...base, mains: (mains = mains || mainsIn(componentsDir, () => base)) });
  }
  // a component's instances held to every component the store holds, another routed file's and another library's it
  // keeps included, as the self leg places them (to-code, to-markup over the whole store): an icon of another file held,
  // never drawn open at a point no code draws (2026-12-17). The store writes another file's placers again when a file
  // is delivered (store.cjs writeLibrary), so none goes stale
  // (a name or key two files share is the placer's own file's first: mainsFrom's prefer, one view per file, one derive each)
  let mains = null;
  const views = new Map();
  const mainsOf = (file) => {
    mains = mains || mainsIn(componentsDir, own);
    if (!views.has(file)) views.set(file, mains.prefer((d) => of.fileOf(d) === file));
    return views.get(file);
  };
  // (fileOf, not libraryOf, on purpose: mains prefer the placer's own file's components, a key lookup that comes first)
  return (folder) => ({ ...own(folder), mains: mainsOf(of.fileOf(folder)) });
}
/* The same mains for a delivery being written (store.cjs writeLibrary), before the store holds it: `fresh`, its specs by
   folder as walked now, derived under `freshOptions`; every other stored folder as deriveOptionsFor derives it, under the
   delivery's mode axes and token names (the tokens it leaves), save `gone`, the folders the delivery's file held and no
   longer does (pruned once it is written); `known`, every name an instance resolves against. */
function storeMains(componentsDir, { fresh = {}, freshOptions = {}, known = [], gone = new Set() } = {}) {
  const specs = {};
  let dirs = [];
  try { dirs = fs.readdirSync(componentsDir, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name); } catch { /* no store */ }
  for (const d of dirs) {
    if (d in fresh || gone.has(d)) continue;
    try { const sp = JSON.parse(fs.readFileSync(path.join(componentsDir, d, 'figma.json'), 'utf8')); if (sp && sp.name) specs[d] = sp; } catch { /* no spec */ }
  }
  const stored = Object.keys(specs).length ? deriveOptionsFor(componentsDir) : () => ({});
  const build = Object.fromEntries(['modeAxes', 'prefixedTokens'].map((k) => [k, freshOptions[k]]));
  const optionsOf = (d) => {
    if (d in fresh) return freshOptions;
    const { mains: _, modeAxes: _a, prefixedTokens: _p, ...o } = stored(d);
    return Object.fromEntries(Object.entries({ ...o, ...build }).filter(([, v]) => v !== undefined));
  };
  const { mainsFrom } = require('../component-contract/derive.cjs');
  return mainsFrom({ ...specs, ...fresh }, known, optionsOf);
}
/* The components a store holds, by folder, for derive's `mains` (an instance's insides held to its own component):
   each stored spec derived once, when an instance of it is first met. `optionsOf` gives a folder's own options. Two
   folders of one name (a web and a mobile Button, or two sets of one file, store.cjs foldersOf) are each found by the
   key an instance records, never by the name. */
function mainsIn(componentsDir, optionsOf = () => ({}), keep = () => true) {
  const specs = {};
  let dirs = [];
  try { dirs = fs.readdirSync(componentsDir, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name); } catch { /* no store */ }
  // every name the store holds, as the writers resolve an instance against it (write.cjs, check-specs, the snapshot's index)
  const known = [];
  for (const d of dirs) {
    let sp = null;
    try { sp = JSON.parse(fs.readFileSync(path.join(componentsDir, d, 'figma.json'), 'utf8')); } catch { /* no spec */ }
    if (!sp || !sp.name) continue;
    known.push(sp.name);
    if (!keep(d)) continue;
    specs[d] = sp;
  }
  // (required here, not above: derive.cjs reads this file's house settings as it loads)
  const { mainsFrom } = require('../component-contract/derive.cjs');
  return mainsFrom(specs, known, (folder) => optionsOf(folder));
}
/* The project whose store a components folder is, and each folder's library file key from the store's index. */
function storeLibraries(componentsDir, projectsDir) {
  const dir = path.resolve(componentsDir);
  // the project whose layout names this very path, else one whose store is this folder on disk (a store reached
  // through a link, or a root spelled in another case, is still its project's): every exact match is asked first, so a
  // project listed earlier that links to another's store never takes it
  const { samePath } = require('../shared/real-path.mjs');
  const ws = projects(projectsDir).list.map((p) => layout(projectsDir, p.name)).filter((w) => w && !w.error && w.paths && typeof w.paths.components === 'string');
  const w = ws.find((x) => path.resolve(x.paths.components) === dir) || ws.find((x) => samePath(x.paths.components, dir));
  if (w) {
    const ctx = auditContext(w.doc);
    let index = {};
    try { index = JSON.parse(fs.readFileSync(w.paths.index, 'utf8')).components || {}; } catch { /* no index: every folder under the defaults */ }
    // (`readBy`, the file whose walk read a folder; `libraryOf`, the library whose settings a folder is read under: its file; another library's component the store
    // keeps (`remote`), the file that placed and read it (`via`); one naming neither (unindexed, or an entry with no file
    // or via), the project's one components library where it has one alone, as librarySettingsFor takes a draft)
    const libs = Object.keys(ctx.libraries || {});
    const readBy = (folder) => { const e = index[folder] || {}; return e.file || e.via; };
    const libraryOf = (folder) => readBy(folder) || (libs.length === 1 ? libs[0] : undefined);
    return { ctx, nameOf: (folder) => (index[folder] || {}).name, tokens: tokensOf(w.paths), fileOf: (folder) => (index[folder] || {}).file, readBy, libraryOf, styles: w.paths.styles, dtcg: dtcgOf(w.paths), snapshotTokens: w.paths.tokens || null, paths: w.paths, index: w.paths.index || null, doc: w.doc };
  }
  return null;
}
/**
 * Each folder's merged settings (the flat object every tool reads), for a tool handed a components folder that
 * writes code from its contracts (to-code, to-markup): its library's, else the house's.
 */
/*
 * Each contract's library settings, recorded once where it is read (official.mjs officials(where).of, the one reader
 * every loader uses, under its folder's librarySettingsFor; derive, under deriveOptions' settings), and read by what
 * decides a convention from a contract alone (to-code's entryOf, controlOf, controlsOf): a placed component's are its
 * own library's. Carried on the contract under a symbol, so every copy spread from it (a loader's
 * `{ ...contract, folder }`, layers.mjs openForeign's) keeps them, and no JSON of it shows them. One with nothing
 * recorded (a fixture, a hand-fed contract) takes the house's, said.
 */
// (one symbol for every copy of this module: the router reloads it, and a contract read by one is read by the next)
const CARRIED = Symbol.for('toolkit.librarySettings');
function recordSettings(c, settings) {
  if (!c || typeof c !== 'object' || !settings) return c;
  const t = c[CARRIED] = componentSettings(settings, c.component, c);
  // (a component whose state values are ruled one by one: its pointer values are those its own settings draw)
  if (statesRuled(settings, c.component)) {
    const drawn = new Set((t.pointerStates || []).map(stateKey));
    for (const p of Object.values(c.props || {})) if (p && p.role === 'interaction') p.pointer = (p.values || []).filter((v) => drawn.has(stateKey(v)));
  }
  return c;
}
/* What a state value means in one component, where the library's one map cannot say it (audit-settings
 * `variants.stateValues`: `{ "<component>": { "<property>=<value>": { "pseudo": ":active" | null, "source": "…" } } }`,
 * Figma's own spelling): one word is a press in a button and the current item in a menu. A value that states two things
 * (a tile's "Hover (expanded)") gives its held half as `attribute`, the selector of what the product sets there
 * (`[aria-expanded="true"]`), and a source for each half. The library's settings with that component's rulings over its
 * `pseudoClasses` and `pointerStates`, the attributes as `stateAttributes`; the settings themselves where it has none.
 * `"*"` in a component's place is every component of the library, a component's own ruling of the value winning.
 * A ruling reaches a value spelled exactly as Figma spells it, and only there: `c`, the component's contract, says which
 * it has, for what draws a value and what says it is ruled alike (stateRulings); with no contract to ask, every ruling. */
const { slug: stateKey } = require('./spec.cjs');
const statesRuled = (t, component) => {
  const all = (t && t.stateValues) || {}, of = (n) => (Object.prototype.hasOwnProperty.call(all, n) ? all[n] : null), own = of(component), every = of('*');
  if (!isObject(every) || (own !== null && !isObject(own))) return own;
  const said = new Set(Object.keys(own || {}).map(stateKey));
  return { ...Object.fromEntries(Object.entries(every).filter(([k]) => !said.has(stateKey(k)))), ...own };
};
/* The state axis of one component: the library's `variants.stateAxis`, or the property `variants.stateAxes` names for that
   component, which spells it otherwise (null, it has none). By that setting alone: State beside a library's state may be
   another thing, so no case or plural is folded here. */
const stateAxisIn = (t, component) => { const own = forComponent((t && t.stateAxes) || undefined, component); return own === undefined ? (t && t.stateAxis) ?? null : own; };
const valueRuled = (t, key, component) => { const axis = stateAxisIn(t, component); return axis && key.startsWith(`${axis}=`) ? key.slice(axis.length + 1) : null; };
/* The values of a contract's state axis as Figma spells them: its own `figmaValues`, else the word a library drawn from the
   contract writes (layers.mjs figmaWord). */
const spelled = (p) => (p.values || []).map((v, i) => (p.figmaValues || [])[i] ?? require('../component-contract/layers.mjs').figmaWord(v));
const stateSpellings = (c) => new Set(Object.values((c && c.props) || {}).filter((p) => p && p.role === 'interaction').flatMap(spelled));
/* A component's rulings by the value each reaches: [value, ruling]. */
function stateRulings(t, component, c) {
  const has = c && stateSpellings(c);
  return Object.entries(statesRuled(t, component) || {}).map(([k, x]) => [valueRuled(t, k, component), x]).filter(([v]) => v !== null && (!has || has.has(v)));
}
/* A boolean ruled beside the states: `"Show focus indicator=True": { "pseudo": ":focus-visible", "source": "…" }` says the
 * boolean draws the narrower half of the state ruled the wider pseudo-class (NARROWER). [prop key, the side ruled] for a
 * contract that has such a boolean, null elsewhere. */
// (https://www.w3.org/TR/selectors-4/#the-focus-visible-pseudo: whatever matches :focus-visible matches :focus)
const NARROWER = { ':focus-visible': ':focus' };
/* Which pseudo-class gives way where CSS holds two at once and the design draws one state: the key wins, its value yields.
 * Every narrower one over its wider, and a press over the hover it is made under: no part of it, so no fold reads this. */
// (CSS 2 §5.11.3, https://www.w3.org/TR/CSS2/selector.html: an element may match several at once)
const YIELDS = { ...NARROWER, ':active': ':hover' };
/* And which is drawn where neither gives way: focus is a look of its own beside hover's and a press's (knowledge/ui/design/visual.md,
 * Visual states of controls: a ring, seen on every surface, separate from hover), so each keeps what it alone sets, and what
 * two of them set is the later one's here. CSS names no winner (CSS 2 §5.11, https://www.w3.org/TR/CSS2/selector.html: "the
 * normal cascading order determines the outcome"); the order is the one Carbon's button mixin and Material's button sheet
 * both write, hover, focus, active (@carbon/styles scss/components/button/_mixins.scss; @material/web button/internal/_shared.scss). */
const STACKED = [[':hover'], [':focus', ':focus-visible'], [':active']];
function booleanRuled(c, key) {
  const m = /^(.+)=(True|False)$/.exec(key), at = m && Object.entries((c && c.props) || {}).find(([, p]) => p && p.type === 'boolean' && p.figma === m[1]);
  return at ? [at[0], m[2] === 'True'] : null;
}
/* A component's folds (fold-states.mjs reads them): the boolean, the side ruled, the state it narrows and the value it adds
 * to the state prop, the pseudo-class's own name, and `drawn` where the boolean stands at that side by default. `pseudoOf` is the state's pseudo-class under the component's rulings;
 * one that narrows no state of the design is `why`, for the refusal. */
function stateFolds(t, component, c, pseudoOf) {
  const p = Object.values((c && c.props) || {}).find((q) => q && q.role === 'interaction');
  const taken = new Set();
  return Object.entries(statesRuled(t, component) || {}).flatMap(([key, x]) => {
    const at = booleanRuled(c, key);
    if (!at || !x || valueRuled(t, key, component) !== null) return [];
    const wider = NARROWER[x.pseudo], state = wider && p && (p.values || []).find((v) => pseudoOf(v) === wider);
    if (state === undefined || !state) return [{ key, why: wider ? `${key}: no state of the design is ruled ${wider}, which ${x.pseudo} narrows` : `${key}: a boolean's pseudo narrows a state's (${Object.keys(NARROWER).join(', ')})` }];
    // (a state is narrowed once: a second boolean ruled the same has no value left to be)
    if (taken.has(state)) return [{ key, twice: true, why: `${key}: ${component} has another boolean ruled ${x.pseudo} at ${state}, and one alone narrows it` }];
    taken.add(state);
    return [{ key, prop: at[0], on: at[1], state, value: x.pseudo.slice(1), pseudo: x.pseudo, ...(c.props[at[0]].default === at[1] && { drawn: true }) }];
  });
}
const pseudoIn = (pseudo) => (v) => { const k = Object.keys(pseudo || {}).find((n) => stateKey(n) === stateKey(v)); return k === undefined ? undefined : pseudo[k]; };
// (the settings each component's were made from, so a contract is read under its library's, never over another reading)
const RULED = new WeakMap(), MADE_FROM = new WeakMap(), AXED = new WeakMap();
/* The settings with the component's own state axis in the library's place, wherever they name it; themselves where it has none of its own. */
function underItsAxis(t, component) {
  const axis = stateAxisIn(t, component);
  if (axis === ((t && t.stateAxis) ?? null)) return t;
  const memo = AXED.get(t) || AXED.set(t, new Map()).get(t);
  if (!memo.has(axis)) {
    const made = { ...t, stateAxis: axis, ...(t.axisOrder && { axisOrder: t.axisOrder.map((a) => (a === t.stateAxis ? axis : a)).filter(Boolean) }) };
    MADE_FROM.set(made, t);
    memo.set(axis, made);
  }
  return memo.get(axis);
}
function componentSettings(given, component, c = null) {
  const from = MADE_FROM.get(given) || given, t = underItsAxis(from, component), own = statesRuled(t, component);
  if (own === null) return t;
  const wrong = rulingsRefused(component, own);
  if (wrong.length) throw stateValuesError(wrong);
  const memo = RULED.get(t) || RULED.set(t, new Map()).get(t), reached = stateRulings(t, component, c), key = JSON.stringify([component, reached.map(([v]) => v), Object.keys(own).map((k) => { const at = booleanRuled(c, k); return at && [...at, c.props[at[0]].default]; })]);
  if (!memo.has(key)) {
    const pseudo = { ...(t.pseudoClasses || {}) };
    let pointer = [...(t.pointerStates || [])];
    const attributes = {};
    for (const [v, { pseudo: ps, attribute }] of reached) {
      for (const k of Object.keys(pseudo)) if (stateKey(k) === stateKey(v)) delete pseudo[k];
      pointer = pointer.filter((k) => stateKey(k) !== stateKey(v));
      if (ps) { pseudo[v] = ps; pointer.push(v); }
      if (attribute) attributes[v] = attribute;
    }
    const folds = stateFolds(t, component, c, pseudoIn(pseudo)).filter((f) => !f.why).map(({ key: _, ...f }) => f);
    for (const f of folds) { pseudo[f.value] = f.pseudo; pointer.push(f.value); }
    const made = { ...t, pseudoClasses: pseudo, pointerStates: pointer, ...(folds.length && { stateFolds: folds }), ...(Object.keys(attributes).length && { stateAttributes: attributes }) };
    MADE_FROM.set(made, from);
    memo.set(key, made);
  }
  return memo.get(key);
}
/* The state values a component's settings rule, as its contract spells them, each to its ruling (stateRulings). */
function ruledStates(c, t = c && c[CARRIED]) {
  return Object.fromEntries(stateRulings(t, c && c.component, c || {}).map(([v, x]) => [stateKey(v), x]));
}
/* …and those of them ruled held, not pointed at (`pseudo` null): an attribute is their right spelling (css-lint
   stateAsAttribute). */
const heldStates = (c) => Object.entries(ruledStates(c)).filter(([, x]) => x.pseudo === null).map(([k]) => k);
/* Why a component's rulings cannot be read, whatever its design holds, a line each: one that is no object, a field
   nothing reads, no pseudo-class of CSS's (css-values.json, mdn-data's list; one that takes no argument), no source. */
const isObject = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
let PSEUDO = null;
const isPseudoClass = (x) => typeof x === 'string' && (PSEUDO ||= new Set(require('../component-contract/css-values.json').selectors.filter((s) => /^:[^:()]+$/.test(s)))).has(x);
function rulingsRefused(component, own) {
  if (!isObject(own)) return [`${component}: its rulings are an object, "<property>=<value>" to each ruling`];
  const out = [];
  for (const [key, x] of Object.entries(own)) {
    const at = `${component}, ${key}`;
    if (!isObject(x)) { out.push(`${at}: a ruling is an object, { "pseudo", "source" }`); continue; }
    for (const k of Object.keys(x)) if (!['pseudo', 'attribute', 'source'].includes(k)) out.push(`${at}: ${k}: no field of a ruling (pseudo, attribute, source)`);
    if (!(x.pseudo === null || isPseudoClass(x.pseudo))) out.push(`${at}: pseudo is one pseudo-class CSS has and that takes no argument (":active"), or null for a state the product holds`);
    if (x.attribute !== undefined && !(typeof x.attribute === 'string' && /^\[[a-z][a-z-]*(="[^"\\\]]*")?\]$/.test(x.attribute))) out.push(`${at}: attribute is one attribute selector ('[aria-expanded="true"]')`);
    const two = !!(x.pseudo && x.attribute !== undefined);
    const lacks = two ? ['pseudo', 'attribute'].filter((h) => !says((x.source || {})[h])) : [];
    if (two ? lacks.length : !says(x.source)) out.push(`${at}: says no source${lacks.map((h) => ` for its ${h}`).join(',')}`);
  }
  return out;
}
/* Why `variants.stateValues` cannot be followed, a line each: what rulingsRefused says, or a component, property or
   value the design has not. `held` is every contract of the store, each with its library's settings: [contract, settings]. */
// (a contract's folds as its settings give them, none where a ruling of its own is refused already)
const foldsOf = (t, c) => (rulingsRefused(c.component, statesRuled(t, c.component) || {}).length ? [] : stateFolds(t, c.component, c, pseudoIn(componentSettings(t, c.component, c).pseudoClasses)));
function stateValuesRefused(held) {
  const out = new Set(), names = new Set(held.map(([c]) => c.component));
  for (const [c, settings] of held) {
    const t = settings || {}, all = t.stateValues;
    if (all === undefined || all === null) continue;
    if (!isObject(all)) { out.add('not an object, "<component>" to its rulings'); continue; }
    for (const [n, own] of Object.entries(all)) { if (n !== '*' && !names.has(n)) out.add(`${n}: the design has no such component`); for (const line of rulingsRefused(n, own)) out.add(line); }
    for (const key of isObject(all['*']) ? Object.keys(all['*']) : []) {
      // (a value of the library's axis, or of one a component names its own)
      const reach = held.filter(([d, s]) => s && s.stateValues === all && valueRuled(s, key, d.component) !== null), v = valueRuled(t, key) ?? (reach.length ? valueRuled(t, key, reach[0][0].component) : null);
      // (a boolean's: a component that has it and no such state keeps it a prop, refused only where it folds in none)
      const folds = v === null ? held.flatMap(([d, s]) => (s && s.stateValues === all && booleanRuled(d, key) ? foldsOf(t, d).filter((f) => f.key === key) : [])) : [];
      if (folds.length) { if (folds.every((f) => f.why)) out.add(`*, ${folds[0].why}`); else for (const f of folds) if (f.twice) out.add(`*, ${f.why}`); continue; }
      if (v === null) out.add(`*, ${key}: names no value of the state axis${t.stateAxis ? `, ${t.stateAxis}` : ''}`);
      else if (!reach.some(([d]) => stateSpellings(d).has(v))) out.add(`*, ${key}: no component of the design has such a value`);
    }
    const own = Object.prototype.hasOwnProperty.call(all, c.component) ? all[c.component] : null;
    if (isObject(own)) for (const f of foldsOf(t, c)) if (f.why && Object.prototype.hasOwnProperty.call(own, f.key)) out.add(`${c.component}, ${f.why}`);
    for (const key of isObject(own) ? Object.keys(own) : []) {
      const at = `${c.component}, ${key}`, axis = stateAxisIn(t, c.component), v = valueRuled(t, key, c.component), p = Object.values(c.props || {}).find((q) => q && q.role === 'interaction');
      if (v === null && booleanRuled(c, key)) continue;
      if (v === null || !p) out.add(`${at}: names no value of its state axis${axis ? `, ${axis}` : ''}`);
      else if (!spelled(p).includes(v)) out.add(`${at}: the design has no such value (${spelled(p).join(', ')})`);
    }
  }
  return [...out].sort();
}
/* Why `variants.stateAxes` cannot be followed, a line each: an entry of no component of the design, or naming a property that
   component has not (one with options: a state is one of them). */
function stateAxesRefused(held) {
  const out = new Set(), names = new Set(held.map(([c]) => c.component));
  for (const [c, settings] of held) {
    const all = (settings || {}).stateAxes;
    if (all === undefined || all === null) continue;
    if (!isObject(all)) { out.add('not an object, "<component>" to its state axis'); continue; }
    for (const n of Object.keys(all)) if (!names.has(n)) out.add(`${n}: the design has no such component`);
    const axis = forComponent(all, c.component), axes = Object.values(c.props || {}).filter((p) => p && p.type === 'enum').map((p) => p.figma);
    if (axis !== undefined && axis !== null && c.props && !axes.includes(axis)) out.add(`${c.component}: the design gives it no property ${JSON.stringify(axis)} with options (${axes.join(', ') || 'none'})`);
  }
  return [...out].sort();
}
const stateValuesError = (lines, field = 'stateValues') => Object.assign(new Error(lines.map((l) => `audit-settings variants.${field}: ${l}`).join('\n')), { code: 'STATE_VALUES' });
/* A store's stateValues held to its design, once, where its settings load (librarySettingsFor), so every reader is
   refused alike: each component's official contract (official.mjs: its own file where its library takes the contract as
   its source, else Figma's reading). A folder whose component the library no longer has is none (store.cjs goneFolders);
   one whose contract does not read is its reader's to refuse, so only its name is known here. The contracts read, by
   folder, are returned: the values each folder's rulings reach (componentSettings). */
function holdStateValues(componentsDir, of, settingsOf) {
  // (the library's one map too: a word that is no pseudo-class makes a rule no browser matches, and the state is lost)
  const wrong = new Set(Object.values(of.ctx.libraries || {}).flatMap((l) => { const m = l.tokens && l.tokens.pseudoClasses; return m == null ? [] : !isObject(m) ? ['not an object, "<state>" to its pseudo-class'] : Object.entries(m).filter(([, x]) => !isPseudoClass(x)).map(([k, x]) => `${k}: ${JSON.stringify(x)} is not one pseudo-class CSS has and that takes no argument (":active")`); }));
  if (wrong.size) throw stateValuesError([...wrong].sort(), 'pseudoClasses');
  if (!Object.values(of.ctx.libraries || {}).some((l) => l.tokens && (l.tokens.stateValues != null || l.tokens.stateAxes != null))) return new Map();
  const read = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };
  const gone = new Set(require('./store.cjs').goneFolders(of.paths).map((g) => g.folder)), held = [], byFolder = new Map();
  for (const d of fs.existsSync(componentsDir) ? fs.readdirSync(componentsDir).sort() : []) {
    const file = path.join(componentsDir, d, 'contract.json');
    if (gone.has(d) || !fs.existsSync(file)) continue;
    const c = read(file), t = settingsOf(d), key = c && c.figma && c.figma.key;
    const own = c && sourceIn(t) === 'contract' && /^[0-9a-f]{20,64}$/.test(key || '') ? read(path.join(path.dirname(of.doc), 'contracts', `${key}.json`)) : null;
    if (c) byFolder.set(d, own || c);
    held.push(c ? [own || c, t] : [{ component: of.nameOf(d) }, { ...t, stateValues: undefined }]);
  }
  const axes = stateAxesRefused(held);
  if (axes.length) throw stateValuesError(axes, 'stateAxes');
  const lines = stateValuesRefused(held);
  if (lines.length) throw stateValuesError(lines);
  return byFolder;
}
let HOUSE_FLAT = null;
function contractSettings(c) {
  const t = c && c[CARRIED];
  if (t) return t;
  houseSaid(`${(c && c.component) || 'a contract'} was handed in with no library's settings recorded`);
  return (HOUSE_FLAT = HOUSE_FLAT || flatSettings(readHouse(), {}));
}
/* A library setting's value for one component (audit-settings): where the library states it by component name, a map
 * `{ "<component>": <value> | null }`, that component's entry (null, none, said; a component left out, undefined,
 * unsaid); else the one value the library gives every component. `byName(map)` tells such a map from the setting's own
 * value where that is an object too (variants.textEntry's `{ placeholder, value }`). The one reading of every setting
 * that may differ by component (variants.stateAxes, variants.checkedAxis, variants.textEntry, variants.imageVariant, components.rootWidth;
 * components.elements is a map only).
 */
function forComponent(value, component, byName = () => true) {
  if (!value || typeof value !== 'object' || Array.isArray(value) || !byName(value)) return value ?? undefined;
  return Object.prototype.hasOwnProperty.call(value, component) ? value[component] : undefined;
}
/* Each number token of a snapshot's tokens (its collections' values by mode) with the least and the most it takes across
   modes, of its own collection and of any it points into, name → [least, most]: what a size or gap bound to it can be.
   One the snapshot does not settle in every mode has none: its range is not known. One with a known value below 0 is
   below 0 whatever the rest is (`belowZero`). */
const tokenRangeOf = (t) => rangesOf(t).tokenRange;
function rangesOf(t) {
  const { everyValue, told } = require('./tokens.cjs'), out = {}, unknown = new Set();
  for (const [col, c] of Object.entries((t && t.collections) || {})) for (const k of new Set(Object.values(c.values || {}).flatMap((vs) => Object.keys(vs || {})))) {
    const got = everyValue(t, col, k), { values, unread } = got;
    if (values.some((v) => typeof v === 'number')) told(got); // (a colour has no range to doubt)
    if (unread) unknown.add(k);
    for (const v of values) if (typeof v === 'number') out[k] = out[k] ? [Math.min(out[k][0], v), Math.max(out[k][1], v)] : [v, v];
  }
  const belowZero = Object.keys(out).filter((k) => out[k][0] < 0).sort();
  for (const k of unknown) delete out[k];
  return { tokenRange: out, belowZero };
}
/* The library's own variable named as CSS's currentColor keyword (a snapshot's tokens, any collection), or null: the
   settings' `currentColorToken`. A design that binds it names that variable, with its value per mode, never the keyword:
   written as the keyword, a white chevron on a filled button drew black (report 205c4d61). */
const currentColorTokenOf = (t) => Object.values((t && t.collections) || {}).flatMap((c) => Object.values(c.values || {})).flatMap((vs) => Object.keys(vs || {})).find((k) => /^currentcolor$/i.test(k)) || null;
/* The number tokens a snapshot's tokens give a value below 0 in some mode, sorted: the settings' `belowZero`
   (rules.mjs belowZero). */
const belowZeroOf = (t) => rangesOf(t).belowZero;
/* Each colour token's least alpha across the modes a snapshot's tokens give it, by name: the settings' `tokenAlpha`. One
   with a mode that does not resolve or that gives it no value, or opaque in one collection and not in another that holds its name, is left out:
   whether it may be seen through is not known. */
function tokenAlphaOf(t) {
  const { figmaRgba, isComposed, composedColour } = require('../tokens/from-snapshot.mjs'), { everyValue, valueUnder } = require('./tokens.cjs'), out = {}, lost = new Set();
  for (const [col, c] of Object.entries((t && t.collections) || {})) {
    const own = {}, modes = new Set([...(c.modes || []), ...Object.keys(c.values || {})]);
    for (const k of new Set(Object.values(c.values || {}).flatMap((vs) => Object.keys(vs || {})))) for (const mode of modes) {
      // (a part of a composed colour that is several by another collection's modes is not one value: not known either)
      const part = (name, home) => { const r = valueUnder(t, home, name, [col, mode]), why = r.unread || r.unsaid || (r.byName && `${name}, which is several`); return why ? { unread: why } : r; };
      const { values, unread, unsaid } = everyValue(t, col, k, mode);
      if (unread || unsaid) lost.add(k);
      for (const v of values) {
        const rgba = isComposed(v) ? composedColour(t, v, part) : typeof v === 'string' ? figmaRgba(v) : null;
        if (rgba && rgba.a !== undefined) own[k] = Math.min(own[k] ?? 1, rgba.a); else lost.add(k);
      }
    }
    for (const [k, a] of Object.entries(own)) { if (k in out && (out[k] === 1) !== (a === 1)) lost.add(k); out[k] = Math.min(out[k] ?? 1, a); }
  }
  return Object.fromEntries(Object.entries(out).filter(([k]) => !lost.has(k)).sort(([x], [y]) => (x < y ? -1 : 1)));
}
function librarySettingsFor(componentsDir, projectsDir) {
  const house = flatSettings(JSON.parse(fs.readFileSync(SETTINGS, 'utf8'))['audit-defaults'] || {}, {});
  const of = storeLibraries(componentsDir, projectsDir);
  // a folder the index does not hold yet (a draft) takes the project's library where it has only one
  const only = of && Object.keys(of.ctx.libraries || {}).length === 1 ? Object.values(of.ctx.libraries)[0].tokens : null;
  // (and what the project's token build declares under each mode's attribute, `modeTokens` (tokens/sheet.cjs blocksOf):
  // what a sheet re-declares where a pointer state sets a mode, which no attribute can; one object per settings)
  let css = '';
  try { css = of && of.styles ? fs.readFileSync(path.join(of.styles, '_tokens.scss'), 'utf8') : ''; } catch { /* no token build: no modes to re-declare */ }
  const modeTokens = require('../tokens/sheet.cjs').blocksOf(css), memo = new Map();
  // (and the names the token build writes with their collection, `prefixedTokens` (tools/tokens/names.mjs prefixedIn):
  // a binding to one is named by the collection its contract records; only where there are any, so no other
  // project's settings move)
  const prefixedTokens = of ? prefixedOf(of.dtcg) : [];
  // (with each collection the build numbered, `collectionSlugs` (names.mjs slugsOf), so a binding's recorded collection
  // is named as the build named it)
  let collectionSlugs = {};
  if (prefixedTokens.length) try { collectionSlugs = require('../tokens/names.mjs').slugsOf(JSON.parse(fs.readFileSync(of.snapshotTokens, 'utf8')), true); } catch { /* no snapshot: none numbered */ }
  // (and the number tokens the snapshot gives a value below 0 in some mode, `belowZero` (rules.mjs belowZero): a gap bound
  // to one can overlap the children it spaces, which a token's name does not say; only where there are any)
  // (and the least and the most each number token takes in any mode, `tokenRange` (tokenRangeOf): where a part spaced or
  // stroked by one can reach, to-code ringCovered; only where there are any)
  let belowZero = [], tokenRange = {};
  try { const ranges = rangesOf(JSON.parse(fs.readFileSync(of.snapshotTokens, 'utf8'))); belowZero = ranges.belowZero; tokenRange = Object.fromEntries(Object.entries(ranges.tokenRange).sort(([x], [y]) => (x < y ? -1 : x > y ? 1 : 0))); } catch { /* no snapshot: none known */ }
  // (and each colour token's least alpha in any mode, `tokenAlpha` (tokenAlphaOf): whether a fill bound to one hides what is
  // behind it, css.mjs; only where there are any)
  let tokenAlpha = {};
  try { tokenAlpha = tokenAlphaOf(JSON.parse(fs.readFileSync(of.snapshotTokens, 'utf8'))); } catch { /* no snapshot: none known */ }
  // (and the boolean variables a mode axis moves, `booleanModes` (tokens/modes.cjs): a part one shows or hides per mode
  // is shown or hidden by the sheet under each mode's attribute, the build writing no boolean; only where there are any)
  // (and why each other boolean is left out of them, `booleansLeftOut`, the one reason a reading without it is excused by)
  let booleanModes = {}, booleansLeftOut = {};
  try { const M = require('../tokens/modes.cjs'), args = [JSON.parse(fs.readFileSync(of.snapshotTokens, 'utf8')), (of.ctx.tokenLibrary || {}).modes]; booleanModes = M.booleanModes(...args); booleansLeftOut = M.booleansLeftOut(...args); } catch { /* no snapshot: none known */ }
  // (and the library's own variable named currentColor, `currentColorToken`, which no name alone tells from the keyword)
  let currentColorToken = null;
  try { currentColorToken = currentColorTokenOf(JSON.parse(fs.readFileSync(of.snapshotTokens, 'utf8'))); } catch { /* no snapshot: none known */ }
  const extra = { ...(currentColorToken && { currentColorToken }), ...(Object.keys(modeTokens).length && { modeTokens }), ...(Object.keys(booleanModes).length && { booleanModes }), ...(Object.keys(booleansLeftOut).length && { booleansLeftOut }), ...(belowZero.length && { belowZero }), ...(Object.keys(tokenRange).length && { tokenRange }), ...(Object.keys(tokenAlpha).length && { tokenAlpha }), ...(prefixedTokens.length && { prefixedTokens }), ...(Object.keys(collectionSlugs).length && { collectionSlugs }) };
  const withModes = (x) => (!Object.keys(extra).length ? x : memo.get(x) || memo.set(x, { ...x, ...extra }).get(x));
  if (!of) houseSaid(`no project's context document stores ${path.resolve(componentsDir)}`);
  const ownOf = (folder) => ((of.ctx.libraries || {})[of.libraryOf(folder)] || {}).tokens || only;
  const held = of ? holdStateValues(componentsDir, of, (folder) => ownOf(folder) || house) : new Map();
  return (folder) => {
    const own = of && ownOf(folder);
    if (of && !own) houseSaid(`${folder} is in no components library of ${of.ctx.file}`);
    return componentSettings(withModes(own || house), of ? of.nameOf(folder) : undefined, held.get(folder));
  };
}

/**
 * The token build's settings for the project a repo's snapshot.config.json names: its tokens library's entry in the
 * context document's audit-settings, merged over the house's (flatSettings), as { variableOverStyle, modes, breakpointGroup, doc }; {} with no
 * context document or no tokens library. variableOverStyle is the project's ruling that a variable wins over a colour
 * style of its name whose value disagrees (tools/tokens/build.mjs drops the style and lists it); modes how each
 * collection's modes switch on a page (build-tokens.mjs switchesOf); breakpointGroup where its breakpoints are (bpAt).
 */
function tokenSettings(label, projectsDir) {
  const w = label ? layout(projectsDir || null, label) : null;
  if (!w || w.error || !w.doc || !fs.existsSync(w.doc)) return {};
  // (read as every audit reads the document, auditContext: one parse of the settings, the house's under them)
  const lib = auditContext(w.doc).tokenLibrary;
  return lib ? { variableOverStyle: lib.variableOverStyle === true, ...(lib.modes && { modes: lib.modes }), ...(lib.breakpointGroup && { breakpointGroup: lib.breakpointGroup }), doc: w.doc } : {};
}

/** A project's rulings, newest last: its context document's §6, if not yet moved, then decisions.md beside it. */
function rulings(contextDoc) {
  return contextDoc ? rulingsOf(decisionsText(contextDoc)) : [];
}

/**
 * A component's status from its page name: the leftmost marker in the legend
 * found before the name itself. `null` when the page carries no known marker.
 */
function status(pageName, markers = MARKERS) {
  // The marker is looked for in everything before the page's name, not only
  // at its start: `↘︎  ❖ Logos` carries ❖ behind a designer's own arrow.
  const prefix = String(pageName).trim().match(/^[^\p{L}\p{N}_]*/u)[0];
  // The leftmost wins, as it did when only the start was read; at one
  // position, the longest.
  const hit = Object.keys(markers).filter((m) => prefix.includes(m))
    .sort((a, b) => prefix.indexOf(a) - prefix.indexOf(b) || b.length - a.length)[0];
  return hit ? { marker: hit, label: markers[hit], rank: Object.keys(markers).indexOf(hit) } : null;
}

/**
 * Where a project's snapshot is, for anything that reads one.
 *
 * The docs site, the tracker, the dashboard and the validator all ask this and
 * nothing else, so none of them knows how a particular project lays out its
 * files, and a project that moves a folder changes one config line.
 */
// `projectsDir` as for projects(): a scratch folder of `<label>/` homes, or
// left out (null) for the project's own home.
function layout(projectsDir, label) {
  const home = projectsDir ? path.join(expand(projectsDir), label) : homeOf(label);
  const doc = path.join(home, CONTEXT);
  if (!fs.existsSync(doc)) return { error: `no context document for ${label} at ${doc}` };
  const facts = project(doc);
  if (facts.error) return { error: facts.error };
  const route = routing(doc);
  const base = {
    label, name: facts.name || label, phase: facts.phase, phaseStated: facts.phaseStated, design: facts.design, markers: facts.markers, done: facts.done, publish: facts.publish, port: facts.port, editorPort: facts.editorPort, doc,
    projectDir: home,
    // Audit records live with the project in the toolkit whatever the
    // project's layout: the dashboard and the audit skills write them there.
    // ONE PER LIBRARY, named for its Figma file key — a project's libraries
    // are different files with different runs, and a single record could not
    // say that web had been audited and mobile had not. `audit` is the folder;
    // `auditRecords()` below names the file for each library.
    audit: path.join(home, 'audit'),
    // The code audit's map and report, and what is built from the project
    // and never committed: its docs site and the code's Storybook.
    parity: path.join(home, 'parity'),
    site: path.join(home, 'site'),
    storybook: path.join(home, 'storybook'),
  };
  const { paths } = require('./store.cjs');
  // No routing yet is a project with no snapshot yet, not a broken one: its
  // audit record and dashboard still stand, where its store would be. A block
  // that is there and malformed stays an error.
  if (route.missing) return { ...base, repo: null, files: {}, figmaKey: null, paths: paths(path.join(home, 'snapshot')) };
  if (route.error) return { ...base, error: route.error };
  if (!route.repo) {
    return { ...base, repo: null, files: route.files, figmaKey: figmaKey(route.files.library), paths: paths(path.join(home, 'snapshot')) };
  }
  const repo = worktreeOf(label) || route.repo;
  const where = locate(repo);
  if (where.error) return { ...base, error: where.error };
  return { ...base, repo, files: route.files, figmaKey: figmaKey(route.files.library), paths: paths(repo, where.paths) };
}

/**
 * One audit record per library: `{ key, platform, path }` for every library
 * the project's routing block names, in its order, whether or not the file
 * exists yet.
 *
 * The record was `audit/audit.json`, one per project, while a project's
 * libraries are different Figma files with different runs — so a two-library
 * project could not say that its web library had been audited and its mobile
 * one had not, and the page showed whichever library the record happened to
 * name first. The record's own shape is unchanged; there is simply one of
 * them per file, named for the key.
 */
function auditRecords(where) {
  if (!where || !where.audit) return [];
  // Every library the routing block gives a role (snapshot-standard rule 17):
  // the components libraries the audit scans in Figma, and the tokens and
  // icon libraries whose checks read the stored snapshot. A file with no role
  // has no record.
  const roles = libraryRoles(where.doc);
  const routed = entries(where.files && where.files.library);
  const entryOf = (key) => routed.find((e) => e.key === key || e.id === key) || {};
  const ctx = auditContext(where.doc);
  const list = roles.all.map((key) => ({ key, roles: roles.rolesOf[key], platform: entryOf(key).platform || null,
    name: ((ctx.libraries || {})[key] || {}).name || roles.names[key] || null }));
  // A project whose record has not been renamed yet reads the old
  // `audit/audit.json`. The shim is for the migration only: one project's
  // record was being written by another session when the rest were renamed,
  // and moving a file out from under a running service is how a day's work
  // disappears. Rename it and delete this — `auditRecords` is the one place
  // that knows both names.
  const legacy = path.join(where.audit, 'audit.json');
  const single = list.length === 1 && !fs.existsSync(path.join(where.audit, `${list[0].key}.json`)) && fs.existsSync(legacy);
  return list.map((l, i) => ({ ...l, path: single && i === 0 ? legacy : path.join(where.audit, `${l.key}.json`) }));
}

/* Which projects roots are private: the one owner of the rule the land's gate names libraries by and the name scans
   read labels from. A root is public where it is registered in round-trip-roots (rootsFile, this machine's
   ~/.toolkit/round-trip-roots; TOOLKIT_ROUND_TRIP_ROOTS names another file) and holds PUBLIC_MARK, written there by hand
   for a root of public design systems only, compared by real path. The private roots are the default projects root
   (defaultRoot: TOOLKIT_PROJECTS_ROOT pointed elsewhere, a public root's gate run among them, never hides its labels;
   only a test's sandbox under the machine's temp folder stands in for it), the projects root (root()) unless it is
   public, and every registered root that is not. */
const PUBLIC_MARK = '.round-trip-public';
const realOf = (p) => { try { return fs.realpathSync.native(p); } catch { return path.resolve(p); } };
const rootsFile = () => process.env.TOOLKIT_ROUND_TRIP_ROOTS || path.join(os.homedir(), '.toolkit', 'round-trip-roots');
const registeredRoots = (file = rootsFile()) => { try { return [...new Set(fs.readFileSync(file, 'utf8').split('\n').map((x) => x.trim()).filter(Boolean))]; } catch { return []; } };
function publicRoot(at) {
  const r = realOf(at);
  return fs.existsSync(path.join(r, PUBLIC_MARK)) && registeredRoots().some((x) => realOf(x) === r);
}
function privateRoots() {
  const tmp = realOf(os.tmpdir()), sandbox = (r) => r === tmp || r.startsWith(tmp + path.sep);
  const all = [...(sandbox(realOf(root())) ? [] : [defaultRoot()]), ...[root(), ...registeredRoots()].filter((r) => !publicRoot(r))].map(realOf);
  return all.filter((r, i) => all.indexOf(r) === i);
}

/* What a toolkit land judges: round-trip's reference copies alone, each label once. A label a registered private root
   holds (~/Projects/temp/round-trip-products) is judged in that copy, the first root to hold it; a label only the
   projects root holds is not judged by a land at all: the real project is its own, kept to the standard by its own gates
   at the toolkit it pins, so its state never gates a toolkit land (the person's ruling of 2026-12-11: one project's state
   impacts nothing outside it; project-separation PS2). The projects root and the default one are never a copy root, nor
   is a public root (its libraries are the toolkit's own, read where they are). [{ name, home, root }], each label once,
   in the roots file's order. trial.cjs freeze() takes these at their commits into the one root a land reads. */
function judgedHomes() {
  const live = new Set([root(), defaultRoot()].map(realOf)), seen = new Map();
  for (const r of registeredRoots().map(realOf)) {
    if (live.has(r) || publicRoot(r) || !fs.existsSync(r)) continue;
    for (const h of homes(r)) if (!seen.has(h.name)) seen.set(h.name, { ...h, root: r });
  }
  return [...seen.values()];
}

/* The settings whose house value is a word, never an answer: a library that leaves one unsaid is asked for it (to-code
 * unsaidSettings), so one that says it, in the house's word too, answers, and restates nothing (check-standards). */
const ASKED = ['disabledAxis', 'busyStates', 'pseudoClasses'];
module.exports = { jsonBlock, ASKED, realOf, readOr, NARROWER, YIELDS, walkedAt, releaseIn, says, componentSettings, heldStates, stateValuesRefused, sourceIn, currentColorTokenOf, undrawnPointerStates, undrawnPointerSaid, archived, judgedHomes, homeIn, a11yLevelOf, DECISIONS, decisionsOf, decisionsText, rulingsDocOf, CONTEXT, root, defaultRoot, MAIN, mainOf, PUBLIC_MARK, rootsFile, registeredRoots, publicRoot, privateRoots, dtcgOf, prefixedOf, saidOnce, fileSettings, recordSettings, contractSettings, forComponent, tokenSettings, DASHBOARD_WHY, textKey, siblings, repoDirOf, storeLibraries, tokensOf, mainsIn, storeMains, appendRuling, removeRuling, SECTIONS, esc, cells, EDITOR_PORT, HOME, notFound, homeOf, interfaceLimits, librarySettingsFor, create, homes, labelOf, repos, flatSettings, codeProfile, auditRecords, libraryRoles, ROLES, EXIT, KINDS, MARKERS, PHASES, coded, archivedHome, auditContext, deriveOptions, deriveOptionsFor, validatorStates, fenced, setLibrary, setRepoConfig, keepUnclaimed, unclaimed, dropUnclaimed: drop, LARGEST, fileIdent, fileLabel, rulings, rulingKey, rulingsOf, walkRulings, status, entries, expand, figmaKey, identify, kindOf, assetOf, rolesOfFile, auditOf, layout, locate, names, namesOf, project, projects, route, routing, say, under, belowZeroOf, tokenRangeOf, ruledStates, tokenAlphaOf, stateAxisIn, stateKey, stateAxesRefused, isObject, STACKED };

// Every project and its home, one per line, for the shell scripts:
//   node tools/snapshot/projects.cjs homes [--judged]    → <label><TAB><home>
// --judged (either list): what a land would judge, judgedHomes, each read in the copy root that holds it, nothing frozen:
// bin/check --list names its per-project steps by it, never freezing the copies to list them.
const judgedOnly = process.argv[3] === '--judged';
/* Each project of the list, `f` run under the root that holds it: the judged copies' roots, else this projects root. */
function listed(f) {
  if (!judgedOnly) { for (const h of homes()) f(h); return; }
  const was = process.env.TOOLKIT_PROJECTS_ROOT;
  try { for (const h of judgedHomes()) { process.env.TOOLKIT_PROJECTS_ROOT = h.root; f(h); } } finally { if (was === undefined) delete process.env.TOOLKIT_PROJECTS_ROOT; else process.env.TOOLKIT_PROJECTS_ROOT = was; }
}
if (require.main === module && process.argv[2] === 'homes') {
  // a root that is not there is said, so a mistyped TOOLKIT_PROJECTS_ROOT does not read as "no projects" (the list stays on stdout)
  if (!fs.existsSync(root())) console.error(`no folder ${root()}: set TOOLKIT_PROJECTS_ROOT to the folder that holds the projects`);
  listed((h) => console.log(`${h.name}\t${h.home}`));
}
// Every project's components store, one per line, where its layout puts it (a repo's snapshot.config.json `paths`,
// else the canonical one: the resolver the store and check-specs read), for bin/check's stored-specs steps and bin/land's
// re-derive. A project whose store cannot be checked is a line too, never left out (2026-12-01: one with a malformed
// routing dropped out, said on stderr alone, and the check went green): its second field is then a note, never a path,
// "layout not read: <why>" (bin/check's step fails), "no store at <dir>" (its step skips) or, for a project its
// context document says is archived (rule 18: no longer designed or built, so nothing owed to it), "archived (…): not
// checked or re-derived" (its step skips, and bin/land's re-derive passes it over as it passes over every note):
//   node tools/snapshot/projects.cjs stores [--judged]   → <label><TAB><components dir | note>
if (require.main === module && process.argv[2] === 'stores') {
  listed((h) => {
    const w = layout(null, h.name);
    const dir = w && !w.error && w.paths && typeof w.paths.components === 'string' ? w.paths.components : null;
    const note = archived(w) ? 'archived (its context document\'s phase): not checked or re-derived' : !dir ? `layout not read: ${String((w && w.error) || 'no components path').replace(/\s+/g, ' ')}` : fs.existsSync(dir) ? null : `no store at ${dir}`;
    console.log(`${h.name}\t${note || dir}`);
  });
}
// Every public root registered here that is there (round-trip's outside libraries: registeredRoots holding PUBLIC_MARK),
// one per line, for bin/land's re-derive, which lists each one's stores under it (`stores` with TOOLKIT_PROJECTS_ROOT):
//   node tools/snapshot/projects.cjs roots --public    → <root>
if (require.main === module && process.argv[2] === 'roots' && process.argv[3] === '--public') {
  for (const r of registeredRoots()) if (fs.existsSync(r) && publicRoot(r)) console.log(r);
}
// Every name that identifies a project, one per line, for the check that no
// toolkit file names one (bin/check): each label, the Figma file keys and ids
// its routing names, and the name, organisation and host of each project
// repo's origin, the toolkit's own organisation aside.
//   node tools/snapshot/projects.cjs names
// A root that is not there is a misspelt TOOLKIT_PROJECTS_ROOT or a moved folder, never a machine with no projects:
// it fails, so the names check never passes by searching for nothing. An empty root (CI's) prints nothing.
if (require.main === module && process.argv[2] === 'names') {
  if (!fs.statSync(root(), { throwIfNoEntry: false })?.isDirectory()) { console.error(`the projects root ${root()} is not a folder (TOOLKIT_PROJECTS_ROOT, else the toolkit's parent)`); process.exit(1); }
  const { execFileSync } = require('child_process');
  const originOf = (dir) => { try { return execFileSync('git', ['-C', dir, 'remote', 'get-url', 'origin'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch { return ''; } };
  const parts = (url) => { const m = /^(?:https?:\/\/|git@)([^/:]+)[/:]([^/]+)\/([^/]+?)(?:\.git)?$/.exec(url); return m ? { host: m[1], org: m[2], repo: m[3] } : null; };
  const own = parts(originOf(TOOLKIT));
  const out = new Set();
  // (every private root's projects: a registered root not marked public holds private libraries too)
  for (const h of privateRoots().flatMap((r) => homes(r))) {
    out.add(h.name);
    // a repo of several systems: its own name is a name too; a system's word alone (`cosmos`) is too common to ban
    if (h.repo) out.add(h.repo);
    const route = routing(path.join(h.home, CONTEXT));
    for (const f of Object.values(route.files || {})) for (const e of entries(f)) for (const k of [e.key, e.id]) if (k && k.length >= 10) out.add(k);
    for (const dir of [repoDirOf(h.home) || path.dirname(h.home), h.home]) {
      const p = parts(originOf(dir));
      if (!p) continue;
      out.add(p.repo);
      if (!own || p.org !== own.org) out.add(p.org);
      if (!/^(github|gitlab|bitbucket)\.(com|org)$/.test(p.host)) out.add(p.host.split('.')[0]);
    }
  }
  for (const n of out) console.log(n);
}

// A library's settings as every tool reads them, for a session that pastes them
// into a script (`const TOKENS = …`, `const SCALES = …`):
//   node tools/snapshot/projects.cjs settings <project> [fileKey]
if (require.main === module && process.argv[2] === 'settings') {
  const [label, key] = process.argv.slice(3);
  if (!label) { console.error('usage: projects.cjs settings <project> [fileKey]'); process.exit(2); }
  const where = layout(null, label);
  // a project that is not there, or whose routing is broken, says which, rather than the usage line
  if (where.error || !where.doc) { console.error(`projects.cjs settings: ${where.error ? `${where.error}. \`node tools/snapshot/projects.cjs homes\` lists the projects; the figma-context-capture skill writes a context document.` : notFound(label)}`); process.exit(2); }
  const ctx = auditContext(where.doc);
  if (!ctx.ok) { console.error(ctx.errors.join('\n')); process.exit(1); }
  const libs = key ? { [key]: ctx.libraries[key] } : ctx.libraries;
  if (key && !libs[key]) { console.error(`no library ${key} in ${where.doc}`); process.exit(1); }
  console.log(JSON.stringify(Object.fromEntries(Object.entries(libs).map(([k, l]) => [k, { name: l.name, TOKENS: l.tokens, SCALES: l.optionOrder }])), null, 2));
}

// No subcommand, or one this file does not know: the usage, never a silent exit 0.
if (require.main === module && !['homes', 'stores', 'names', 'settings', 'roots'].includes(process.argv[2])) {
  console.error('usage: node tools/snapshot/projects.cjs homes [--judged] | stores [--judged] | roots --public | names | settings <project> [fileKey]');
  process.exitCode = 2;
}
