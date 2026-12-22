// Which project this build documents, found the one way every reader finds a
// project: the toolkit's snapshot contract. The engine names none; DOCS_PROJECT
// is a project's label (the repo under ~/Projects/ holding its figma-design-system/), and where
// that project keeps its snapshot, its name and its phase all come from there.
import { existsSync, readFileSync, readdirSync, lstatSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { resolve, join, dirname, relative } from 'node:path';

const require = createRequire(import.meta.url);

const label = process.env.DOCS_PROJECT;
if (!label) throw new Error('Set DOCS_PROJECT to a project\'s label (its repo beside the toolkit, or under TOOLKIT_PROJECTS_ROOT, holding figma-design-system/), e.g. DOCS_PROJECT=<label> pnpm dev');
// The engine lives in the toolkit (tools/docs-site): found by walking up from where
// it runs to the folder that holds the snapshot router. Not from this file's
// own address, which in a build is a bundled chunk somewhere else.
const findToolkit = (from) => {
  for (let d = resolve(from); ; d = dirname(d)) {
    if (existsSync(join(d, 'tools', 'snapshot', 'projects.cjs'))) return d;
    if (dirname(d) === d) throw new Error(`no toolkit above ${from}: run the docs from inside the toolkit (tools/docs-site)`);
  }
};
export const TOOLKIT = findToolkit(process.cwd());

// A toolkit CommonJS module, by its path from the toolkit root: a path relative to the importing file
// breaks once the build bundles it, and an imported .cjs runs as ESM in the dev server.
export const toolkitRequire = (path) => require(join(TOOLKIT, path));
const tool = (name) => toolkitRequire(join('tools/snapshot', name));
export const contract = tool('projects.cjs');
export const guidance = tool('guidance.cjs');
export const spec = tool('spec.cjs');
// A token's value by name and mode, matched without case: the one reader.
export const tokens = tool('tokens.cjs');

// Token names as the token build writes them (code-standard rules 52 and 54):
// the export's slug per segment, the build's house name over the path. Read
// from the two scripts that do it, so the docs cannot name a property the
// build does not write.
const DTCG = require(join(TOOLKIT, 'tools/tokens/dtcg.js'));
const { faceWeight } = require(join(TOOLKIT, 'tools/parity/values.mjs'));
const build = await import(pathToFileURL(join(TOOLKIT, 'tools/tokens/build-tokens.mjs')).href);
const fromSnapshot = await import(pathToFileURL(join(TOOLKIT, 'tools/tokens/from-snapshot.mjs')).href);
// What the code has and how a name meets it: the toolkit's one reading, which
// the audit's Code parity stage uses too (tools/shared/code-inventory.mjs).
export const inventory = await import(pathToFileURL(join(TOOLKIT, 'tools/shared/code-inventory.mjs')).href);
const pathOf = (collection, name) => DTCG.pathFor(collection, name);
/** The custom property a variable becomes: `--colour-background-ghost`. */
export const { cssName } = await import(pathToFileURL(join(TOOLKIT, 'tools/tokens/names.mjs')).href);
/** The Sass variable a breakpoint becomes (`$md`), or null for any other variable: by its name and its value in each
    mode, as the build decides (an alias is no breakpoint there, so none here). */
// (where the project's breakpoints are, tokens.breakpointGroup: read once, on the first variable asked, as the build reads it)
let breakpointGroup;
const breakpointsAt = () => (breakpointGroup === undefined ? (breakpointGroup = (contract.auditContext(project.doc).tokenLibrary || {}).breakpointGroup || null) : breakpointGroup);
export const sassName = (collection, v) => { const b = build.breakpointOf(pathOf(collection, v.name), (v.modes || Object.keys(v.values)).map((m) => (v.aliases[m] ? NaN : v.values[m])), breakpointsAt()); return b ? '$' + b : null; };
/** The mixin a text style becomes: its path, slugged the same way. */
export const mixinName = (style) => build.nameOf(pathOf('text-style', style));
/** A Figma weight name as the CSS number the export writes ("Heavy" is 900, "Bold Italic" 700). A name
    none knows draws at 400: the specimen's table prints the name itself beside it. */
export const fontWeight = (w) => DTCG.fontWeight(w) ?? faceWeight(w).weight ?? 400;
/** The CSS angle a Figma gradient angle becomes, from the token build — the
    docs drew the same paint styles with plain degrees, so a swatch and the
    shipped CSS disagreed at every diagonal. */
export const gradientAngle = build.gradientAngle;
/** Each effect style's shadow as the token build writes it: snapshot → DTCG
    (the export) → box-shadow (the build), keyed by style name. Drawn from the
    resolved values: a binding is a reference only the build resolves. */
export const shadowsOf = (snapshot) => new Map(fromSnapshot.toDtcgSnapshot(snapshot).effectStyles
  .map((s) => [s.name, DTCG.shadowToken({ ...s, effects: s.effects.map((e) => ({ ...e, bound: {} })) }).token])
  .filter(([, t]) => t).map(([n, t]) => [n, build.shadowCss(t.$value)]));

const where = contract.layout(null, label);
if (where.design === 'none') throw new Error(`${label}: its project block says "design": "none", so no docs site is built for it (snapshot-standard rule 18)`);
if (!where.paths) throw new Error(`${label}: ${where.error}`);

const P = where.paths;
const dir = (x) => (x && existsSync(x) ? x : null);

// the project's layout, for the toolkit's readers that take it (component-contract's official contracts)
export const layout = where;
// The other design systems in this project's repo (figma-design-system/<system>/), itself
// included, each with the port its dashboard serves on: the masthead's switch. Empty for a
// repo with one system, so no switch shows.
export const systems = contract.siblings(label).map((h) => {
  const facts = contract.project(join(h.home, 'design-system-context.md'));
  return { label: h.name, system: h.system[0].toUpperCase() + h.system.slice(1), port: facts.port || null, current: h.name === label };
});

export const project = {
  id: label,
  name: where.name,
  phase: where.phase,
  // the phase as the overview's eyebrow says it, and the Progress page after "This library is"
  phaseLabel: { design: 'In design', build: 'In build', maintenance: 'In maintenance', archived: 'Archived' }[where.phase],
  markers: where.markers,
  done: where.done,
  doc: where.doc,
  audit: where.audit,                       // the folder
  parity: where.parity,
  site: where.site,
  // where the contract editor serves this project's library (its project block's `editorPort`), for each component's Propose a change
  // the project named too: every project's editor defaults to one port, so the editor there may serve another
  editor: `http://localhost:${where.editorPort}/?project=${encodeURIComponent(label)}`,
  // One record per library, in the order the project states them: a library
  // is a Figma file, and two files have two runs (toolkit-standard §D 12 —
  // the project says which libraries it has, and here they each get a record).
  auditRecords: contract.auditRecords(where),
  repo: where.repo,
  files: where.files,
  figmaKey: where.figmaKey,
  paths: P,
  root: where.repo || where.projectDir,
  public: dir(typeof P.public === 'string' ? P.public : null),
  stylesheets: (P.stylesheets || []).filter(existsSync),
  // the project's own Storybook, else the one the code audit builds of a library made elsewhere
  storybook: P.storybook && dir(P.storybook.dir) ? P.storybook : dir(where.storybook) ? { dir: where.storybook } : null,
};

// What this phase shows. Design: a handoff spec and the design progress the
// page markers carry. Build: stories and parity as well. Maintenance: progress
// goes (a library in production is finished by definition), the rest stays.
// Archived: no longer designed or built, so neither progress nor handoff nor
// parity, and its changes are graded for the Figma files alone (contract.coded).
const code = contract.coded(project.phase);
export const shows = {
  // what the code renders, wherever a Storybook exists; the design's image stands in where none does
  stories: Boolean(project.storybook),
  // Parity once code exists, whatever renders it: Storybook or a project's own gallery.
  parity: code,
  // code is worked on (build, maintenance): a change is graded for it, and a component with nothing for development still has the tab
  code,
  progress: project.phase === 'design',
  handoff: project.phase === 'design',
};

export const status = (page) => contract.status(page, project.markers);

// When the Storybook the site serves was built, and whether code it renders
// changed since: the preview says so (documentation.md *Change logs*: date the
// source, not the edit). A project's own Storybook, built by hand, went seven
// weeks behind its components with nothing on the page to tell. "Changed" is
// the project's story-build inputs (parity's `host.build.inputs`) committed or
// edited after the build; with no inputs named, the date alone is said.
export const storybookBuild = (() => {
  if (!project.storybook) return null;
  let at = NaN;
  try { at = new Date(JSON.parse(readFileSync(join(project.storybook.dir, 'project.json'), 'utf8')).generatedAt).getTime(); } catch { /* no readable build record: no date, so nothing is said */ }
  if (!Number.isFinite(at)) return null;
  const repo = project.root;
  const read = repo ? require(join(TOOLKIT, 'tools/shared/repo-config.cjs')).readRepoConfig(repo) : null;
  const inputs = (read?.config?.parity?.host?.build?.inputs || []).map((i) => resolve(repo, i));
  // the last commit touching the inputs, so a checkout or a fresh clone is no change;
  // a file modified after it and after the build counts too, since an edit not yet
  // committed is in what the build would render. No git: modification times alone.
  let last = 0;
  const seen = (f) => { let st; try { st = lstatSync(f); } catch { last = Date.now(); return; } if (!st.isSymbolicLink()) last = Math.max(last, st.mtimeMs); };
  const walk = (f) => {
    if (last > at) return;
    let st; try { st = lstatSync(f); } catch { return; }
    if (st.isSymbolicLink()) return;
    if (st.isDirectory()) { let es = []; try { es = readdirSync(f); } catch { /* an unreadable folder adds no time */ } for (const e of es) if (e !== 'node_modules' && e !== '.git' && !e.startsWith('.DS_')) walk(join(f, e)); return; }
    last = Math.max(last, st.mtimeMs);
  };
  // inside the repo: git's last commit, and each file git calls changed (a
  // deleted one counts as now); outside it, or with no git: modification times
  const inside = inputs.filter((i) => !relative(repo, i).startsWith('..'));
  const log = inside.length ? spawnSync('git', ['log', '-1', '--format=%ct', '--', ...inside], { cwd: repo, encoding: 'utf8' }) : null;
  if (log && log.status === 0) {
    last = Number(log.stdout.trim()) * 1000 || 0;
    const st = spawnSync('git', ['status', '--porcelain', '-z', '--untracked-files=all', '--', ...inside], { cwd: repo, encoding: 'utf8' });
    const top = spawnSync('git', ['rev-parse', '--show-toplevel'], { cwd: repo, encoding: 'utf8' })?.stdout?.trim() || repo;
    // -z: "XY path", a rename's old path as the next entry, which is skipped
    const entries = (st?.stdout || '').split('\0').filter(Boolean);
    for (let k = 0; k < entries.length; k++) {
      seen(join(top, entries[k].slice(3)));
      if (/^(R|C)|^.(R|C)/.test(entries[k])) k++;
    }
  } else inside.forEach(walk);
  inputs.filter((i) => !inside.includes(i)).forEach(walk);
  return { at: new Date(at).toISOString(), stale: last > at };
})();

// The code audit's last report (tools/parity/external.mjs): a library someone
// else built, measured against the design's component contracts. Absent
// until the project maps its code and runs it.
export const codeAudit = (() => {
  const f = join(project.parity, 'report.json');
  return f && existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : null;
})();

// What each library is built AS, per the project's own audit settings — the
// project states it, the toolkit reads it (toolkit-standard §D 7, §D 12).
// Keyed by Figma file key; `null` where the project states none, which the
// caller must treat as "say nothing about code" rather than as a default.
// The Implementation table read `web` for every project before this: a
// single-library iOS or Android project was told, as fact, what the web does.
/*
 * The project's dialect, and the helper that applies it to words THIS SITE
 * writes — a section heading, a column label. Never to the project's own
 * words: its token names, component names and descriptions are its to spell.
 *
 * Set in the project's context document and nowhere else; en-GB when absent.
 */
const dialect = require(join(TOOLKIT, 'tools/shared/dialect.cjs'));
export const language = contract.auditContext(project.doc).language;
// The work-in-progress marker, from the project's settings over the house default (figma-standard rule 13):
// per library, since each library's settings may name its own; `statusMarker` is the first library's,
// for pages that are about the project as a whole.
const libraryTokens = (key) => ((contract.auditContext(project.doc).libraries || {})[key] || {}).tokens || {};
export const statusMarkerOf = (key) => libraryTokens(key).statusMarker || null;
// Collections a library keeps for itself (`tokens.local`): outside the system,
// so the Foundations pages leave them out.
export const localCollections = new Set(Object.keys(contract.auditContext(project.doc).libraries || {}).flatMap((k) => [].concat(libraryTokens(k).local || [])));
export const statusMarker = statusMarkerOf(Object.keys(contract.auditContext(project.doc).libraries || {})[0]);
// How a deprecated component is marked (figma-standard rule 14): its marker, its category and the name prefix the
// settings derive from both (`deprecatedNamePrefix`), the first library's like `statusMarker`; null where absent.
const firstKey = Object.keys(contract.auditContext(project.doc).libraries || {})[0];
// a project with no components library yet reads the house's, as every library does under its own
const firstTokens = firstKey ? libraryTokens(firstKey) : contract.flatSettings(JSON.parse(readFileSync(join(TOOLKIT, 'standards/audit-settings.json'), 'utf8'))['audit-defaults'], {});
// The leading marker a page name drops when it is shown (figma-standard rule 11's `pageMarker`), compiled as Unicode so a
// project's own may name letters of any script; null where the settings give none, and then nothing is dropped.
export const pageMarker = firstTokens.pageMarker ? (() => { try { return new RegExp(firstTokens.pageMarker, 'u'); } catch { return new RegExp(firstTokens.pageMarker); } })() : null;
export const deprecation = { marker: firstTokens.deprecatedMarker || null, category: firstTokens.deprecatedCategory || null, namePrefix: firstTokens.deprecatedNamePrefix || null };
// For format.js, which cannot import this module (see there).
globalThis.__docsLanguage = language;
/** `ours('Behaviour')` → `'Behavior'` on an en-US project. */
export const ours = (text) => dialect.say(text, language);

export const codeTargets = (() => {
  const ctx = contract.auditContext(project.doc);
  const m = new Map();
  for (const [key, lib] of Object.entries(ctx.libraries || {})) m.set(key, lib.codeTarget || null);
  return m;
})();
/*
 * The component library the project BUILDS with, per Figma file, with the map
 * from a Figma component name to its counterpart. The validator's framework
 * layer needs both or it runs none of its rules.
 *
 * Without this the docs build validated for the platform alone while the audit
 * validated for the platform AND the framework, so the framework's findings
 * existed in neither place once the queue stopped filing the code-only ones:
 * 13 MU4 rows left the board for the Implementation tables and were not in
 * them, because the build that writes those tables had never been told the
 * project uses MUI.
 */
export const frameworks = (() => {
  const ctx = contract.auditContext(project.doc);
  const m = new Map();
  for (const [key, lib] of Object.entries(ctx.libraries || {}))
    m.set(key, lib.framework ? { framework: lib.framework, frameworkMap: lib.frameworkComponents || {} } : null);
  return m;
})();
// The validator's state vocabulary per library, from its settings.
export const statesOf = (() => {
  const ctx = contract.auditContext(project.doc);
  return new Map(Object.keys(ctx.libraries || {}).map((key) => [key, contract.validatorStates(ctx, key)]));
})();
// The code each library is compared with on the site's Parity pages, as the
// project states it: `code: { repo, components }` on the library, the folder
// its components live in given from the repo's root. Only the libraries that
// state one: a library with no code named is compared with nothing.
export const codeOf = (() => {
  const ctx = contract.auditContext(project.doc);
  const m = new Map();
  for (const [key, lib] of Object.entries(ctx.libraries || {}))
    if (lib.code && lib.code.repo) m.set(key, { name: lib.name || null, stated: lib.code.repo, repo: contract.expand(lib.code.repo), components: lib.code.components || '' });
  return m;
})();
