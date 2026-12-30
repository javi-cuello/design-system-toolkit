/* The toolkit's files the tests read by path, outside their import graph, each named once here: capabilities.mjs reads
   Figma's node types, the button's ARIA role (aria-roles.json, through kb-facts.mjs) and aria-query's version (the vendor's
   package.json), rules.mjs the project list's reader. exit.mjs hashes each into tests.sha,
   so a change to one turns every milestone red as a change to a test does. No side effects, so exit.mjs may import it.
   Written by the test's hand; the builder never edits it. */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const TOOLS = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const FIGMA_NODES = path.join(TOOLS, 'component-contract', 'figma-nodes.json');
export const PROJECTS = path.join(TOOLS, 'snapshot', 'projects.cjs');
export const ARIA_ROLES = path.join(TOOLS, 'ui-check', 'vendor', 'aria-roles.json');
export const VENDOR_PACKAGE = path.join(TOOLS, 'ui-check', 'vendor', 'package.json');
export const OUTSIDE = [FIGMA_NODES, PROJECTS, ARIA_ROLES, VENDOR_PACKAGE];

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
