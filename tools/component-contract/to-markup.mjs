#!/usr/bin/env node
/*
 * A component contract as markup: the component for React, as a web component's markup or as a Kirby snippet, its parity mapping and its
 * stories, generated from the contract the snapshot derived, beside the stylesheet to-code writes (toolkit-standard
 * §D 23: what the source determines is generated). How each is written is knowledge/code/react.md's and
 * knowledge/code/web-components.md's: the native element carries the behaviour (code-standard rule 8), the rest of the
 * native props and the ref reach it, a variant is an attribute, a state the browser's (code-standard rule 9), nothing
 * is parsed as HTML. What the contract cannot say (an element other than a button or a text entry, a role, an icon's
 * drawing, what only a pointer state draws, when an event fires) is written into the file as a marked gap,
 * `frontend-build:`, for that skill to fill; the file is then the project's own (its banner taken out, it is never
 * written over).
 *
 *   node tools/component-contract/to-markup.mjs --project <label> [--framework react|web-components|kirby] [component…]
 *   node tools/component-contract/to-markup.mjs --project <label> --contract <file> [--platform <p>]
 *   node tools/component-contract/to-markup.mjs --repo <dir> [component…]
 *   node tools/component-contract/to-markup.mjs --project <label> --check   writes nothing: fails on a generated file that differs, and on anything left where Figma renamed or deleted a component
 *
 * A folder whose component Figma renamed or deleted (store.cjs goneFolders) generates nothing: a write removes the
 * files there that carry the banner and names each one written by hand with its fix, never touching it.
 *
 * Where: the repo's `paths.components`, one folder per component, beside its spec: `<folder>.tsx` (React) or
 * `<folder>.js` (a function that builds the markup, through the one `dom.js` the folder above holds), `parity.mjs`,
 * and `<folder>.stories.tsx|js`; for Kirby, the snippet `<folder>.php` that frontend-build's scaffold registers as
 * snippet('<prefix>/<folder>'), the same markup as the web component's, its mapping and the gallery's
 * `<folder>.stories.php`. Framework: `--framework`, else the repo's snapshot.config.json `framework`. Names:
 * `styles.naming`, as to-code names the hooks (`namer`): React takes class naming (`.ds-chip`, `.ds-chip__label`),
 * web components and Kirby element naming (`ds-chip`, `[data-part="label"]`), so the generated sheet styles what is
 * written.
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { isDrawing, partsOf, HOUSE, MARKUP_BANNER as BANNER, pickedByPlace, placedSaid, heldOf } from './to-code.mjs';
import { homeIn, officials } from './official.mjs';
import { contractLibrary } from './layers.mjs';
import { foldedDraft, foldedLibrary, unfolded } from './fold-states.mjs';
import { FRAMEWORKS, withProjectIcons, originsOf, ORIGINS, DOM, propsOf } from './to-markup-props.mjs';
import { namingFault, toParity, toSnippet, toGallery, toReact, toElement, toStories, storybookOf, ownIconsFile, ownIconsName } from './to-markup-write.mjs';
// (another library's instance whose insides the contract records is drawn open, its layers this component's own:
// layers.mjs openForeign, asked only of a library the markup is given, as no library holds nothing)
const require = createRequire(import.meta.url);
export { FRAMEWORKS, NAMING, callerNamesOf, requiredIn, ICONS, ORIGINS, originsOf, projectIcons, withProjectIcons, SVG_TAGS, svgTree, ownIconOf, ownIconParts, ownIconFiles, emptyShape, unsaidOf, storyIdOf, titleOf, hiddenSwap, propsOf, swapKeysOf, pointerWords, overrideHost, unexposed, givenOf, DOM } from './to-markup-props.mjs';
export { insideOf, keyOfSwap, unkeyedWhy, keysStated, heldByKey, LOCAL, UNKEYED, swappedIn, redrawnAsShape, detachedHost } from './to-markup-insides.mjs';
export { toReact, ownIconsFile, unsaidIn, unstatedIn, toElement, ringKeys, SLOT_SAID, glyphKeys, toSnippet, toGallery, partSelector, toParity, toStories, namingFault, storybookOf } from './to-markup-write.mjs';
export { MARKUP_BANNER as BANNER } from './to-code.mjs';

/* A main that is a drawing alone (no props, no words, nothing placed: an empty state's ghost, a slot's placeholder): a
   swap of it is drawn by name, as an icon's mark (swapOf), so its own layout and clipping are its drawing's, as a
   component the library does not hold (eval.mjs gapOf). */
export { isDrawing };


/* A box's children in the one order every variant draws them: to-code's markupOrder, the pass its CSS order is written
   by where no one order keeps every variant's (an icon added before a label, the label's order set after it). */
export { partsOf };

export function filesFor(c, folder, { framework, naming, library = {}, stylesheet = null, platform = null, storybook, settings = HOUSE, settingsOf = null }) {
  const fault = namingFault(framework, naming);
  if (fault) throw new Error(fault);
  const parity = `/* ${BANNER} */\nexport const parity = ${JSON.stringify(toParity(c, folder, { naming, library, platform, framework, settings }), null, 2)};\nexport default parity;\n`;
  if (framework === 'kirby') return { [`${folder}.php`]: toSnippet(c, folder, { naming, library, settings, settingsOf }), 'parity.mjs': parity, [`${folder}.stories.php`]: toGallery(c, { library, settings }) };
  const ext = framework === 'react' ? 'tsx' : 'js';
  return {
    [`${folder}.${ext}`]: framework === 'react' ? toReact(c, folder, { naming, library, stylesheet, settings, settingsOf }) : toElement(c, folder, { naming, library, settings, settingsOf }),
    'parity.mjs': parity,
    [`${folder}.stories.${ext}`]: toStories(c, folder, framework, { library, platform, storybook, settings }),
  };
}

if (process.argv[1] && (() => { try { return fs.realpathSync(process.argv[1]); } catch { return null; } })() === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const flag = (k) => { const i = args.indexOf(`--${k}`); return i < 0 ? null : args.splice(i, 2)[1]; };
  const label = flag('project'), repoFlag = flag('repo'), contractFlag = flag('contract'), platform = flag('platform'), fwFlag = flag('framework');
  const check = args.includes('--check');
  const fail = (why) => { console.error(`to-markup: ${why}`); process.exit(2); };
  if (!label && !repoFlag) fail('--project <label> or --repo <dir>');
  let where;
  if (repoFlag) {
    const repo = path.resolve(repoFlag);
    where = { repo, paths: require('../snapshot/store.cjs').paths(repo, require('../shared/repo-config.cjs').repoConfig(repo, 'to-markup').paths || {}), ...homeIn(repo) };
  } else {
    where = require('../snapshot/projects.cjs').layout(null, label);
    if (where.error) fail(where.error);
    if (!where.repo) fail(`${label} has no code repo to write components into`);
  }
  const config = require('../shared/repo-config.cjs').repoConfig(require('../snapshot/projects.cjs').expand(where.repo), 'to-markup');
  const framework = fwFlag || config.framework;
  if (!FRAMEWORKS.includes(framework)) fail(`name the framework: --framework ${FRAMEWORKS.join('|')}, or "framework" in snapshot.config.json`);
  const naming = config.styles && config.styles.naming;
  const pkg = path.join(require('../snapshot/projects.cjs').expand(where.repo), 'package.json');
  const sbMain = ['ts', 'mts', 'js', 'mjs', 'cjs'].map((x) => path.join(path.dirname(pkg), '.storybook', `main.${x}`)).find((f) => fs.existsSync(f));
  const { name: storybook, notice: storybookNotice } = storybookOf(fs.existsSync(pkg) ? JSON.parse(fs.readFileSync(pkg, 'utf8')) : {}, sbMain ? fs.readFileSync(sbMain, 'utf8') : null);
  const dir = where.paths.components;
  // (settings that cannot be followed are said a line each, exit 2, as to-code says them)
  let settingsOf;
  try { settingsOf = require('../snapshot/projects.cjs').librarySettingsFor(dir); } catch (e) { if (e && e.code === 'STATE_VALUES') fail(e.message.split('\n').join('\nto-markup: ')); throw e; }
  const { of } = officials(where);
  // a folder the store kept for the code beside it, though the library no longer has its component (store.cjs
  // goneFolders): nothing is generated from it, what was generated there goes, and what was written by hand is named
  const STORE = require('../snapshot/store.cjs'), gone = new Map(STORE.goneFolders(where.paths).map((g) => [g.folder, g.to]));
  const stored = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => !gone.has(f) && fs.existsSync(path.join(dir, f, 'contract.json'))).sort() : [];
  const folderOf = {};
  for (const f of stored) { const x = of(JSON.parse(fs.readFileSync(path.join(dir, f, 'contract.json'), 'utf8')), f); x.folder ||= f; folderOf[f] = x; }
  for (const c of Object.values(foldedLibrary(contractLibrary(Object.entries(folderOf)), settingsOf))) folderOf[c.folder] = c;
  // (two of one name, filed apart by key, both held: layers.mjs contractLibrary)
  const library = contractLibrary(Object.entries(folderOf));
  // (the project's own icons, as its store and its icon component state them: projectIcons)
  withProjectIcons(library, where, { framework, naming });
  // (and why Figma says each placed component no library the project reads holds is not in one: originsOf)
  const origins = originsOf(where.paths.tokens && fs.existsSync(where.paths.tokens) ? JSON.parse(fs.readFileSync(where.paths.tokens, 'utf8')) : null);
  if (origins) Object.defineProperty(library, ORIGINS, { value: origins });
  const draft = contractFlag && JSON.parse(fs.readFileSync(path.resolve(contractFlag), 'utf8'));
  const only = args.filter((a) => !a.startsWith('--'));
  // (a draft, read by no loader, under the settings of the folder the store would give it)
  const jobs = draft ? [((f) => [f, foldedDraft(require('../snapshot/projects.cjs').recordSettings(draft, settingsOf(f)), library)])(require('../snapshot/store.cjs').folderOf(draft.component, platform))] : stored.filter((f) => !only.length || only.includes(f)).map((f) => [f, folderOf[f]]);
  for (const [f, c] of jobs) { const left = unfolded(c); if (left) console.error(`to-markup: ${f}: ${left}`); }
  // (the picks the markup rests on, said as to-code says its sheet's: a run's log alone never takes one for a certainty)
  for (const [f, c] of jobs) for (const line of placedSaid(f, { assisted: pickedByPlace(c, library, heldOf(library, settingsOf)) })) console.error(`to-markup: ${line}`);
  // what is in a gone folder besides the store's own record: generated (ours, by the banner) or the project's
  const rel = (f) => path.relative(where.repo, f);
  const generated = (f) => fs.readFileSync(f, 'utf8').includes(BANNER);
  const leftIn = (g) => fs.readdirSync(path.join(dir, g), { recursive: true }).sort().map((f) => path.join(dir, g, f))
    .filter((f) => fs.statSync(f).isFile() && !['figma.json', 'contract.json'].includes(path.relative(path.join(dir, g), f)));
  const fate = (g) => (gone.get(g) ? `its component is renamed, now ${gone.get(g)}` : 'its component is deleted from the library');
  const fix = (g) => (gone.get(g) ? `move it into ${rel(path.join(dir, gone.get(g)))}` : 'delete it');
  // what the components share, beside their folders: the web components' one helper, and the project's own icons where
  // a component takes one by name (ownIconsFile)
  const icons = jobs.some(([, c]) => propsOf(c, library).some((x) => x.stored)) ? ownIconsFile(library, framework) : null;
  const shared = [...(framework === 'web-components' && jobs.length ? [['dom.js', DOM]] : []), ...(icons ? [[icons.file, icons.body]] : [])];
  // (that icons file, generated when a component took one, left once none does; one written by hand is the project's own)
  const iconsLeft = path.join(dir, ownIconsName(framework)), stray = !icons && fs.existsSync(iconsLeft) && generated(iconsLeft);
  const left = only.length || draft ? [] : [...[...gone.keys()].flatMap((g) => leftIn(g).map((f) => ({ f, ours: generated(f), fate: fate(g), fix: fix(g) }))),
    ...(stray ? [{ f: iconsLeft, ours: true, fate: "no component takes one of the project's icons by name" }] : [])];
  const leftSaid = (x) => (x.ours ? `${rel(x.f)} was generated and ${x.fate}: to-markup removes it` : `${rel(x.f)} is hand-written and ${x.fate}: ${x.fix}`);
  // a component's files as this project takes them, `into` its folder: --check compares them, a run writes them
  const filesIn = (into, folder, c) => {
    const sheet = where.paths.componentStyles && path.relative(into, path.join(where.paths.componentStyles, `${folder}.css`));
    return filesFor(c, folder, { framework, naming, library, platform: c.platform || platform, stylesheet: sheet && (sheet.startsWith('.') ? sheet : `./${sheet}`), storybook, settings: draft ? require('../snapshot/projects.cjs').contractSettings(c) : settingsOf(folder), settingsOf });
  };
  // --check reads only: red on a generated file that differs from what its contract generates now, and on anything
  // left over: in a gone folder, or the icons file nothing takes from (code-standard rule 23)
  if (check) {
    const stale = [];
    const differs = (into, files) => { for (const [f, body] of files) { const file = path.join(into, f); if (fs.existsSync(file) && generated(file) && fs.readFileSync(file, 'utf8') !== body) stale.push(`${rel(file)} differs from what the contract generates`); } };
    try {
      for (const [folder, c] of jobs) {
        const into = path.join(dir, folder);
        const files = filesIn(into, folder, c);
        differs(into, Object.entries(files));
      }
      differs(dir, shared);
    } catch (e) { fail(e.message); }
    const problems = [...stale, ...left.map(leftSaid)];
    if (problems.length) { console.error(`to-markup: ${problems.join('; ')} (code-standard rule 23)`); process.exit(1); }
    console.log(`to-markup: ${jobs.length} component(s) match their contracts, ${framework}`);
    process.exit(0);
  }
  // every run writes the project's markup and stories: refused from a toolkit branch (shared/trial.cjs)
  require('../shared/trial.cjs').refuseProjectWrite(where);
  let wrote = 0, kept = 0;
  const write = (file, body) => {
    // the project's own file (one never generated, or one whose banner was taken out) is never written over
    if (fs.existsSync(file) && !generated(file)) { kept++; console.log(`kept  ${rel(file)}: the project's own`); return; }
    fs.writeFileSync(file, body);
    wrote++;
  };
  // a gone folder: what was generated there removed, what was written by hand named and kept; a folder left with only
  // the store's record goes by the store's own rule (pruneSpecs), as the next snapshot would take it
  let removed = 0;
  for (const x of left) {
    if (x.ours) { fs.rmSync(x.f); removed++; console.log(`removed ${rel(x.f)}: ${x.fate}`); } else { kept++; console.log(`kept  ${leftSaid(x)}`); }
  }
  if (gone.size && !only.length && !draft) STORE.pruneSpecs(dir, new Set(fs.readdirSync(dir).filter((d) => !gone.has(d))));
  try {
    for (const [folder, c] of jobs) {
      if (!folder) fail(`${c.component}: its name makes no folder`);
      const into = path.join(dir, folder);
      const files = filesIn(into, folder, c);
      fs.mkdirSync(into, { recursive: true });
      for (const [f, body] of Object.entries(files)) write(path.join(into, f), body);
    }
    for (const [f, body] of shared) write(path.join(dir, f), body);
  } catch (e) { fail(e.message); }
  console.log(`to-markup: ${wrote} file(s) written, ${removed ? `${removed} removed, ` : ''}${kept} kept, ${framework}`);
  if (framework === 'react' && storybookNotice) console.log(`to-markup: ${storybookNotice}`);
}
