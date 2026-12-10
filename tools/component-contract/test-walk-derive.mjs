#!/usr/bin/env node
/*
 * node tools/component-contract/test-walk-derive.mjs — the snapshot plugin's own walk, handed to derive the way a
 * snapshot hands it: the plugin's code (plugins/design-system-snapshot/code.js) runs collectLibrary over a made-up
 * library in a stand-in `figma`, as test-walk.mjs runs it; the store writes what it sends (store.cjs writeLibrary,
 * the call deliver.cjs makes); the stored figma.json is read back as every reader reads it (readSpecs) and derived.
 *
 * test-contract.mjs and test-check-specs.cjs build their specs by hand and test-walk.mjs never reaches derive, so a
 * field the walk renamed or dropped showed only in a live project run (independent review, 2026-12-10). Here the
 * contract must rebuild every stored variant (selfCheck) and carry each named field: a variant axis, a boolean that
 * shows a layer, a text property, an instance swap, a bound variable and auto layout padding. A control renames one
 * walk field in a copy of the payload and the same check fails.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { walkChip } from './fixtures/walked-chip.mjs';

const require = createRequire(import.meta.url);
const store = require('../snapshot/store.cjs');
const { derive, selfCheck } = require('./derive.cjs');

let n = 0;
const ok = (name, cond, why) => { n++; assert.ok(cond, why ? name + '\n' + why : name); console.log('ok', name); };

/* ---- a made-up library, walked by the plugin's own code (fixtures/walked-chip.mjs) ---- */
const payload = await walkChip();
ok('the plugin\'s collectLibrary runs over the made-up library and sends its two components', payload.components.map((c) => c.name).join() === 'Chip,Glyph', JSON.stringify(payload.components.map((c) => c.name)));

/* ---- the hand-off: the store writes the payload as a snapshot does, a reader reads it back, derive takes it ---- */
function handOff(p) {
  const P = store.paths(fs.mkdtempSync(path.join(os.tmpdir(), 'walk-derive-')));
  try {
    const r = store.writeLibrary(p, P, { ids: ['KFAKE'], files: [['KFAKE']] });
    if (r.refused) throw new Error(r.refused);
    const { spec } = store.readSpecs(P.components).find((x) => x.spec.name === 'Chip');
    const written = JSON.parse(fs.readFileSync(path.join(P.components, store.folderOf('Chip'), 'contract.json'), 'utf8'));
    return { spec, written };
  } finally { fs.rmSync(path.dirname(P.components), { recursive: true, force: true }); }
}
/* each named field as the contract carries it, or why not */
function arrived(c) {
  const p = c.props || {}, missing = [];
  const find = (f) => Object.entries(c.anatomy || {}).find(([, e]) => f(e));
  if (!(p.size && p.size.type === 'enum' && p.size.values.join() === 'small,large')) missing.push('variant axis Size');
  if (!(p.showIcon && p.showIcon.type === 'boolean' && (p.showIcon.shows || []).some((s) => /icon/i.test(s)))) missing.push('boolean Show icon showing the icon');
  if (!(p.label && p.label.type === 'string' && (p.label.sets || []).join() === 'label' && p.label.default === 'Chip' && c.anatomy.label.content === '{label}')) missing.push('text property Label');
  if (!(p.icon && p.icon.type === 'instance' && (p.icon.swaps || []).length === 1)) missing.push('instance swap Icon');
  const root = c.anatomy && c.anatomy.root;
  const padding = root && root.layout && root.layout.padding;
  if (!(padding && padding.start === 'Space/200')) missing.push('padding bound to Space/200');
  if (!find((e) => e.background === 'Color/ink' || e.color === 'Color/ink')) missing.push('a fill bound to Color/ink');
  return missing;
}

const { spec, written } = handOff(payload);
const contract = derive(spec);
ok('the store derives the contract as it writes the spec, and a reader deriving from the stored spec makes the same one', JSON.stringify(written) === JSON.stringify(contract));
const bad = selfCheck(spec, contract);
ok(`the contract rebuilds every one of the ${spec.variants.length} stored variants (selfCheck)`, bad.length === 0 && spec.variants.length === 4, bad.join('\n'));
const missing = arrived(contract);
ok('the variant axis, the boolean that shows a layer, the text property, the instance swap, the bound variable and the padding all arrive', missing.length === 0,
  missing.join('\n') + '\n' + JSON.stringify({ props: contract.props, root: contract.anatomy && contract.anatomy.root }, null, 1));

// the control: a walk field derive reads renamed in a copy of the payload (the plugin's `pad`, its value and its
// binding, as `padding`), the check fails
const renamed = JSON.parse(JSON.stringify(payload));
const swap = (o) => { if (o && 'pad' in o) { o.padding = o.pad; delete o.pad; } };
const unpad = (t) => { swap(t); swap(t && t.bindings); for (const c of (t && t.children) || []) unpad(c); };
for (const v of renamed.components.find((c) => c.name === 'Chip').variants) unpad(v);
const control = handOff(renamed);
ok('…and a walk field renamed in a copy of the payload (pad as padding) is caught', arrived(derive(control.spec)).includes('padding bound to Space/200'));

console.log(`${n}/${n} passed`);
