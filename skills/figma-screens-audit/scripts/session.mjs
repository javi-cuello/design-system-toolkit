#!/usr/bin/env node
// figma-screens-audit — scripts/session.mjs
// The screens audit run from a session: prints one script for the Figma bridge's execute tool (figma_execute), the
// probes (figma-components-audit scripts/probes.js) and this skill's screens.js, unchanged, as Audit lite embeds them.
// The session passes the printed script to the tool and judges what it returns (SKILL.md, *Judging screen rows*).
//
//   node skills/figma-screens-audit/scripts/session.mjs [--exempt "Cover,Archive"] [--selection]
//
//   --exempt     page names the walk leaves out: the project's exemptPages, from its context document; without it,
//                the house default (standards/audit-settings.json), as Audit lite uses with no document
//   --selection  walk only the screens the current selection covers (a screen, a layer in one, a section); a page
//                is everything on it selected. Nothing it covers walks every screen.
//
// The script returns { audited, screens, names, pages, failed, scope }: audited is one entry per screen with
// candidates, in the audit's shape ({ set, id, page, candidates }); scope says whether a selection scoped it.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../../..');

// the house's exempt pages, the one list Audit lite also falls back to
export const houseExempt = () => JSON.parse(fs.readFileSync(path.join(ROOT, 'standards/audit-settings.json'), 'utf8'))['audit-defaults'].pages.exemptPages;

export function sessionScript({ exempt = houseExempt(), selection = false } = {}) {
  createRequire(import.meta.url)(path.join(ROOT, 'skills/figma-components-audit/scripts/probes.js'));
  const factory = globalThis.__FCA_PROBES_FACTORY;
  if (typeof factory !== 'function') throw new Error('probes.js did not register its factory');
  const screens = fs.readFileSync(path.join(HERE, 'screens.js'), 'utf8');
  return [
    `const FCA = (${factory.toString()})();`,
    `const S = (function (FCA) {\n${screens}\n})(FCA);`,
    `const exempt = ${JSON.stringify(exempt)};`,
    // a selection the walk does not reach (a library's frame, an exempt page) scopes nothing, and says so
    selection
      ? 'const sel = await S.selected(figma.currentPage.selection, exempt);\nconst only = sel.screens.map((s) => s.id);'
      : 'const sel = null, only = [];',
    'const out = await S.run(exempt, only);',
    "return Object.assign(out, { scope: only.length ? { screens: sel.screens.map((s) => s.name), dropped: sel.dropped } : { whole: true, dropped: sel ? sel.dropped : [] } });",
  ].join('\n');
}

if (process.argv[1] && fs.realpathSync(fileURLToPath(import.meta.url)) === fs.realpathSync(path.resolve(process.argv[1]))) {
  const args = process.argv.slice(2);
  const eq = args.find((a) => a.startsWith('--exempt='));
  const at = eq ? 0 : args.indexOf('--exempt'), value = eq ? eq.slice('--exempt='.length) : at >= 0 ? args[at + 1] : undefined;
  const known = new Set(['--exempt', '--selection']);
  const unknown = args.filter((a, i) => a.startsWith('--') && !known.has(a) && !a.startsWith('--exempt=') && !(i === at + 1 && !eq && at >= 0 && args[at] === '--exempt'));
  if (unknown.length) { console.error('unknown option: ' + unknown.join(' ')); process.exit(2); }
  if ((eq || at >= 0) && (value === undefined || value.startsWith('--'))) { console.error('--exempt needs page names, comma-separated (an empty string for none)'); process.exit(2); }
  const exempt = eq || at >= 0 ? value.split(',').map((s) => s.trim()).filter(Boolean) : houseExempt();
  process.stdout.write(sessionScript({ exempt, selection: args.includes('--selection') }) + '\n');
}
