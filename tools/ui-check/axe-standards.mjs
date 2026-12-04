import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const AXE = fs.readFileSync(path.join(HERE, 'vendor/axe.min.js'), 'utf8');

/* axe's own rule ids and its copy of WAI-ARIA's roles, read in Node (a sandbox with a window of timers alone, as
   axe needs to load; it runs no rule there): { version, rules: Map of rule id → its tags, roles: { role: requirements } }. What a
   knowledge-base fact's `spec:` pointer resolves in (tools/shared/kb-facts.mjs --spec). */
export function axeStandards() {
  const timers = { setTimeout, clearTimeout, setInterval, clearInterval };
  const m = { exports: {} }, win = { ...timers };
  win.window = win;
  vm.runInContext(AXE, vm.createContext({ module: m, exports: m.exports, window: win, ...timers }));
  const axe = m.exports;
  return { version: axe.version, rules: new Map(axe.getRules().map((r) => [r.ruleId, r.tags])), roles: JSON.parse(JSON.stringify(axe.utils.getStandards().ariaRoles)) };
}
