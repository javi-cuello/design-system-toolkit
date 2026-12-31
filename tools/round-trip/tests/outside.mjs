/* The toolkit's files the tests read by path, outside their import graph, each named once here: capabilities.mjs reads
   Figma's node types, the button's ARIA role (aria-roles.json, through kb-facts.mjs) and aria-query's version (the vendor's
   package.json), rules.mjs the project list's reader and the stores of Figma's and the browser's facts, m2-button.mjs CSS's properties and their syntax. exit.mjs hashes each into tests.sha,
   so a change to one turns every milestone red as a change to a test does. No side effects, so exit.mjs may import it.
   Written by the test's hand; the builder never edits it. */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const TOOLS = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const FIGMA_NODES = path.join(TOOLS, 'component-contract', 'figma-nodes.json');
export const PROJECTS = path.join(TOOLS, 'snapshot', 'projects.cjs');
const ARIA_ROLES = path.join(TOOLS, 'ui-check', 'vendor', 'aria-roles.json');
export const VENDOR_PACKAGE = path.join(TOOLS, 'ui-check', 'vendor', 'package.json');
/* CSS's properties, from mdn-data (its `source` field): m2-button.mjs's 2b asks of it which of an svg's attributes a
   stylesheet or Figma can hold, as a presentation attribute is a property (SVG 2, styling.html#PresentationAttributes). */
export const CSS_PROPERTIES = path.join(TOOLS, 'component-contract', 'css-properties.json');
/* Each CSS property's value syntax, mdn-data's own file at the version css-properties.json names: m2-button.mjs's 2b asks of it
   which properties take a colour or a paint, the values a Figma paint holds (objects.SolidPaint in figma-nodes.json). */
export const CSS_SYNTAX = path.join(TOOLS, 'component-contract', 'vendor', 'mdn-data', 'css', 'properties.json');
/* The stores of what Figma and the browser do: rules.mjs holds each fact a row of the tool's table cites to one. */
export const FIGMA_FACTS = path.join(TOOLS, 'component-contract', 'figma-facts.json');
export const BROWSER_FACTS = path.join(TOOLS, 'component-contract', 'browser-facts.json');
export const OUTSIDE = [FIGMA_NODES, PROJECTS, ARIA_ROLES, VENDOR_PACKAGE, CSS_PROPERTIES, CSS_SYNTAX, FIGMA_FACTS, BROWSER_FACTS];

/* The packages the tests load, resolved from tools/round-trip/ (m1-button.mjs's React leg): each package's name, with the
   module the tests load from it. exit.mjs hashes each one's package.json into tests.sha, or "<name>: absent" when it is not
   installed, so installing or changing one turns every milestone red until the test's hand hands the tests in again. */
export const PACKAGES = { react: 'react', 'react-dom': 'react-dom/server', typescript: 'typescript' };
export const need = createRequire(path.join(TOOLS, 'round-trip', 'x.js'));
/* The package.json of an installed package, found up from the module it resolves to; null when it is not installed. */
export function packageJson(name) {
  let d;
  try { d = path.dirname(need.resolve(PACKAGES[name])); } catch { return null; }
  for (; d !== path.dirname(d); d = path.dirname(d)) {
    const f = path.join(d, 'package.json');
    if (fs.existsSync(f)) { try { if (JSON.parse(fs.readFileSync(f, 'utf8')).name === name) return f; } catch { /* not the package's own */ } }
  }
  return null;
}
/* The variables that move projects.cjs's list of projects (tools/snapshot/projects.cjs, root() and its worktree line), which
   rules.mjs reads for the names no tool file may hold: exit.mjs refuses a run with one set, as it does every ROUND_TRIP_ one. */
export const MOVERS = ['TOOLKIT_PROJECTS_ROOT', 'TOOLKIT_WORKTREE'];
/* Every file under a folder, for a walk of the tool's or the tests' own code: { files, hidden }, each path relative to it with
   "/" between its parts. Dotfiles are left out. `install`: node_modules at the folder's root is where its packages are installed
   (pnpm links each into node_modules/.pnpm), not its code, and is not walked. A node_modules folder anywhere else, or a link to a
   folder, would hide code from the walk: it is not walked, and is named in `hidden` for the caller to say red. A link to a file
   is a file. `leave`: names at the root not walked, as the tool's walks leave tests/. */
export function tree(dir, { install = false, leave = [] } = {}) {
  const files = [], hidden = [];
  const walk = (d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      if (e.name.startsWith('.') || (d === dir && leave.includes(e.name))) continue;
      const f = path.join(d, e.name), rel = path.relative(dir, f).split(path.sep).join('/');
      if (e.isSymbolicLink() && fs.statSync(f, { throwIfNoEntry: false })?.isDirectory()) hidden.push(`${rel}: a link to a folder, not walked`);
      else if (e.isDirectory() && e.name === 'node_modules') { if (!(install && d === dir)) hidden.push(`${rel}: a node_modules folder below the root, not walked`); }
      else if (e.isDirectory()) walk(f);
      else files.push(rel);
    }
  };
  walk(dir);
  return { files, hidden };
}
