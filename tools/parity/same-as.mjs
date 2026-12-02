#!/usr/bin/env node
/*
 * "Same as…": a design prop and a code prop paired by a person, where the code renamed it and no rule could tell.
 * The code audit compares a component's props by name (compareProps), so a renamed prop shows as one Figma has and
 * one only code has; this writes the pair into the component's mapping under the design prop's Figma name, as every
 * mapping is keyed (`props: { <Figma name>: { code: <code prop> } }`), with the person's reason beside it in `why`
 * (a hand exception with no why is refused: exceptionsUnsaid), and the next run compares them as one. Nothing guesses
 * the pair: a person names both, and says why.
 *
 *   node tools/parity/same-as.mjs --project <label> <component folder> <design prop> <code prop> --why <reason>
 *
 * A library built elsewhere keeps its mappings in one JSON file (code.parity.mappings.components.json), written
 * here; a repo whose code follows the design keeps each as a parity.mjs module, which is code: said, not edited.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { parityMode } from './project.mjs';
import { contracts } from '../component-contract/official.mjs';

import { realpathSync } from 'node:fs';
/* The mapping with the pair written in; refused, with why, where it cannot be. */
export function sameAs(label, folder, designProp, codeProp, why) {
  const pm = parityMode(label);
  if (pm.error) return { refused: pm.error };
  if (pm.mode === 'governed') return { refused: `${label}'s mappings are its repo's parity.mjs modules: add \`props: { ${designProp}: '${codeProp}' }\` to ${folder}'s` };
  if (typeof why !== 'string' || !why.trim()) return { refused: `say why ${designProp} is ${codeProp} in code (--why <reason>): a pair with no reason is refused when the code is read` };
  if (pm.mode !== 'compared' || !pm.mappings) return { refused: `${label} compares no code` };
  const c = contracts(pm.where).find((x) => x.folder === folder);
  if (!c) return { refused: `${folder} is not one of ${label}'s components` };
  // the mapping is keyed by Figma's own names (contractEntry), so the design prop is named as Figma names it
  const names = Object.entries(c.contract.props).map(([k, p]) => p.figma || k);
  if (!names.includes(designProp)) return { refused: `${c.contract.component} has no prop ${designProp}; it has ${names.join(', ')}` };
  if (!/^[A-Za-z_$][\w$]*$/.test(codeProp)) return { refused: `${codeProp} is not a prop name` };
  const all = JSON.parse(fs.readFileSync(pm.mappings, 'utf8'));
  if (!all[folder]) return { refused: `${folder} has no mapping in ${pm.mappings}: map its story first` };
  const had = (all[folder].props || {})[designProp];
  // a pair over an arg the mapping already drives would leave two code props for one design prop: the person changes it
  const drives = typeof had === 'string' ? had : had && typeof had === 'object' ? had.arg : null;
  // (or its options under `axes` set one: each option's one arg, contractEntry, is the arg it drives)
  const byAxis = [...new Set(Object.values((all[folder].axes || {})[designProp] || {}).filter((r) => r && typeof r === 'object' && !('skip' in r) && !r.pseudo).flatMap((r) => Object.keys(r)))];
  if (drives || byAxis.length) return { refused: `${designProp} already drives ${drives || byAxis.join(', ')} in ${folder}'s mapping (its ${drives ? 'arg' : 'axes'}): change that entry by hand rather than pair it again` };
  // a pair already holding values keeps them, under the new code prop; one ruled missing from the code is not now
  const { missing, ...kept } = had && typeof had === 'object' ? had : {};
  all[folder].props = { ...all[folder].props, [designProp]: { ...kept, code: codeProp } };
  all[folder].why = { ...all[folder].why, [designProp]: why.trim() };
  fs.writeFileSync(pm.mappings, JSON.stringify(all, null, 2) + '\n');
  return { said: `${c.contract.component}: ${designProp} is ${codeProp} in code, in ${pm.mappings}. Run the code audit again to compare them.` };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === (() => { try { return realpathSync(process.argv[1]); } catch { return null; } })()) {
  const argv = process.argv.slice(2);
  const i = argv.indexOf('--project');
  const label = i < 0 ? null : argv.splice(i, 2)[1];
  const w = argv.indexOf('--why');
  const why = w < 0 ? null : argv.splice(w, 2)[1];
  const [folder, designProp, codeProp] = argv;
  if (!label || !codeProp || why === null) { console.error('usage: same-as.mjs --project <label> <component folder> <design prop> <code prop> --why <reason>'); process.exit(2); }
  // it writes the project's parity mappings: refused from a toolkit branch (shared/trial.cjs)
  createRequire(import.meta.url)('../shared/trial.cjs').refuseLabelWrite(label);
  const r = sameAs(label, folder, designProp, codeProp, why);
  if (r.refused) { console.error(`same-as: ${r.refused}`); process.exit(1); }
  console.log(r.said);
}
