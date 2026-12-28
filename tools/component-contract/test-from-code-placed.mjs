#!/usr/bin/env node
// tools/component-contract/from-code.mjs, read in Chrome: placed components: their overrides, swaps, icons and pointer values, read and drawn (test-from-code.mjs holds the pure parts).
import './fixtures/own-lock.mjs';
import assert from 'node:assert/strict';
import { ok, passed } from './fixtures/drawn-offline.mjs';
import { within } from './fixtures/cases.mjs';
import { put, attrsOf, at4 } from './fixtures/page-stand-ins.mjs';
import { stackBox as box } from '../shared/fixtures/placed.mjs';
import { always, itself } from '../shared/fixtures/answers.mjs';

import { wordNodes, wordsAsDrawn, asFigma, wordsOf, carries, axisValueOf } from './from-code.mjs';

// 2026-12-20 (S2 a-spot round 6): a placed component's own vector mask stretched over an instance scaled from it (a 14 by
// 24 flag at 10.5 by 18) reads as the walk records that part: its corners in the instance's pixels and no paths, so the
// pair draws through the placed component; before, the main's paths beside radii in box pixels, a pair that draws wrong
{ const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path'), { spawnSync } = await import('node:child_process');
  const { findChrome } = await import('../shared/cdp.mjs');
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'mask-placed-')), repo = path.join(home, 'p'), comps = path.join(repo, 'figma-design-system', 'snapshot', 'components');
  put(path.join(repo, 'snapshot.config.json'), { toolkit: path.resolve(import.meta.dirname, '..', '..'), project: 'p', paths: { tokens: 'figma-design-system/snapshot/tokens.json', components: 'figma-design-system/snapshot/components', styles: 'styles', graphics: false } });
  put(path.join(repo, 'styles', '_tokens.scss'), ':root { --x: 0; }\n');
  put(path.join(repo, 'figma-design-system', 'snapshot', 'tokens.json'), {});
  put(path.join(repo, 'figma-design-system', 'design-system-context.md'), `# p\n\n\`\`\`json audit-settings\n${JSON.stringify({ language: 'en-US', libraries: { K: { name: 'P', code: { parity: { tiers: ['Light'] } } } } })}\n\`\`\`\n\n\`\`\`json snapshot-routing\n${JSON.stringify({ repo, files: { library: [{ key: 'K', roles: ['tokens', 'components'] }] } })}\n\`\`\`\n`);
  const flag = [{ windingRule: 'NONZERO', data: 'M 0 24 L 0 0 L 14 0 L 14 13 L 1.5 13 L 1.5 24 L 0 24 Z' }], fr = [[14, 0, 2], [14, 13, 2]];
  put(path.join(comps, 'tele', 'contract.json'), { contract: 1, component: 'Tele', props: {}, anatomy: { root: { kind: 'container', width: 14, height: 24 },
    flag: { kind: 'graphic', parent: 'root', order: 0, width: 14, height: 24, absolute: { x: 0, y: 0 }, constraints: { horizontal: 'scale', vertical: 'scale' }, radius: 'mixed', vertexRadii: fr, paths: flag, background: '#ff0000' } }, variants: [] });
  put(path.join(comps, 'tele', 'figma.json'), { name: 'Tele', id: '1:2', page: 'P', description: '', props: {}, key: 'k2', default: { name: 'Tele', type: 'COMPONENT', w: 14, h: 24, sizing: 'FIXED/FIXED', children: [{ name: 'Flag', type: 'VECTOR', w: 14, h: 24, radius: 'mixed', vertexRadii: fr, paths: flag }] }, variants: [] });
  put(path.join(comps, 'host', 'contract.json'), { contract: 1, component: 'Host', props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'row' }, width: 40, height: 40, background: '#000000' },
    tele: { kind: 'instance', parent: 'root', order: 0, component: 'Tele', key: 'k2', width: 10.5, height: 18 },
    'tele/flag': { kind: 'graphic', parent: 'tele', order: 0, width: 10.5, height: 18, absolute: { x: 0, y: 0 }, constraints: { horizontal: 'scale', vertical: 'scale' }, radius: 'mixed', vertexRadii: [[10.5, 0, 1.5], [10.5, 9.75, 1.5]], background: '#ff0000' } }, variants: [] });
  put(path.join(comps, 'host', 'figma.json'), { name: 'Host', id: '1:1', page: 'P', description: '', props: {}, key: 'k1', default: { name: 'Host', type: 'COMPONENT', w: 40, h: 40, sizing: 'FIXED/FIXED', children: [{ name: 'Tele', type: 'INSTANCE', w: 10.5, h: 18, children: [{ name: 'Flag', type: 'VECTOR', w: 10.5, h: 18 }] }] }, variants: [] });
  try {
    if (!fs.existsSync(findChrome())) ok('Chrome is here to read a placed component\'s stretched mask in (none found: install Chrome, the toolkit\'s one browser)', false);
    else {
      const r = spawnSync(process.execPath, [new URL('./from-code.mjs', import.meta.url).pathname, '--project', 'p', 'host', '--self'], { encoding: 'utf8', env: { ...process.env, TOOLKIT_PROJECTS_ROOT: home, TOOLKIT_READ_CACHE: 'off' } });
      const out = path.join(repo, 'figma-design-system', 'round-trip', 'self', 'from-code', 'host.json');
      const j = fs.existsSync(out) ? JSON.parse(fs.readFileSync(out, 'utf8')) : null, f = ((j && j.asFigma.anatomy) || {})['tele/flag'];
      // covers to-code,from-code: vector-shape
      ok('the self leg reads a placed component\'s mask stretched over a smaller instance as the walk records it: its radii in the instance\'s pixels, no paths, nothing assisted',
        r.status === 0 && !!f && JSON.stringify(f.vertexRadii) === '[[10.5,0,1.5],[10.5,9.75,1.5]]' && f.radius === 'mixed' && f.paths === undefined && !Object.keys(j.assisted || {}).length, JSON.stringify([r.status, f, j && j.assisted, r.stderr.slice(-400)]));
    }
  } finally { fs.rmSync(home, { recursive: true, force: true }); }
}
// 2026-12-11 (S2 F25): a vector no clip or mask can draw, an open path or a stroke along it, is drawn as an inline SVG
// of its own paths (to-markup's svg data-vector, css.mjs's fill and stroke on it) and read back off it: its paths, its
// corners rounded vertex by vertex, its fill and its stroke, centred as Figma strokes an open path whatever it records
// (figma-fact:open-path-stroke-centred); before, its paths, radii and the stroke's line were said unread
{ const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path'), { spawnSync } = await import('node:child_process');
  const { findChrome } = await import('../shared/cdp.mjs');
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'vector-svg-')), repo = path.join(home, 'p'), comps = path.join(repo, 'figma-design-system', 'snapshot', 'components');
  try {
    put(path.join(repo, 'snapshot.config.json'), { toolkit: path.resolve(import.meta.dirname, '..', '..'), project: 'p', paths: { tokens: 'figma-design-system/snapshot/tokens.json', components: 'figma-design-system/snapshot/components', styles: 'styles', graphics: false } });
    put(path.join(repo, 'styles', '_tokens.scss'), ':root { --x: 0; }\n');
    put(path.join(repo, 'figma-design-system', 'snapshot', 'tokens.json'), {});
    put(path.join(repo, 'figma-design-system', 'design-system-context.md'), `# p\n\n\`\`\`json audit-settings\n${JSON.stringify({ language: 'en-US', libraries: { K: { name: 'P', code: { parity: { tiers: ['Light'] } } } } })}\n\`\`\`\n\n\`\`\`json snapshot-routing\n${JSON.stringify({ repo, files: { library: [{ key: 'K', roles: ['tokens', 'components'] }] } })}\n\`\`\`\n`);
    const wave = [{ windingRule: 'NONE', data: 'M 0 4 L 10 0 L 20 4' }], tip = [{ windingRule: 'NONZERO', data: 'M 7.5 0 L 15 9 L 0 9 L 7.5 0 Z' }], hair = [{ windingRule: 'NONE', data: 'M 0 0 L 12 6' }];
    put(path.join(comps, 'pin', 'contract.json'), { contract: 1, component: 'Pin', props: {},
      anatomy: { root: { kind: 'container', layout: { direction: 'row', gap: 4 }, width: 80, height: 20, background: '#000000' },
        wave: { kind: 'graphic', parent: 'root', order: 0, width: 20, height: 4, paths: wave, border: { color: '#ff0000', width: 2, cap: 'round' } },
        tip: { kind: 'graphic', parent: 'root', order: 1, width: 15, height: 9, radius: 'mixed', vertexRadii: [[7.5, 0, 1]], paths: tip, background: '#ffffff', border: { color: '#00ff00', width: 1, align: 'center' } },
        hair: { kind: 'graphic', parent: 'root', order: 2, width: 12, height: 6, paths: hair },
        dots: { kind: 'graphic', parent: 'root', order: 3, width: 12, height: 6, paths: hair, border: { color: '#0000ff', width: 1, dash: [4, 2.5] } },
        bend: { kind: 'graphic', parent: 'root', order: 4, width: 12, height: 6, paths: hair, border: { color: '#0000ff', width: 1, join: 'bevel' } }, spike: { kind: 'graphic', parent: 'root', order: 5, width: 12, height: 6, paths: hair, border: { color: '#0000ff', width: 1, strokeMiterLimit: 10 } } }, variants: [] });
    put(path.join(comps, 'pin', 'figma.json'), { name: 'Pin', id: '1:1', page: 'P', description: '', props: {}, key: 'k1', default: { name: 'Pin', type: 'COMPONENT', w: 80, h: 20, sizing: 'FIXED/FIXED', children: [{ name: 'Wave', type: 'VECTOR', w: 20, h: 4 }, { name: 'Tip', type: 'VECTOR', w: 15, h: 9 }, { name: 'Hair', type: 'VECTOR', w: 12, h: 6 }, { name: 'Dots', type: 'VECTOR', w: 12, h: 6 }, { name: 'Bend', type: 'VECTOR', w: 12, h: 6 }, { name: 'Spike', type: 'VECTOR', w: 12, h: 6 }] }, variants: [] });
    if (!fs.existsSync(findChrome())) ok('Chrome is here to read a vector drawn as an SVG in (none found: install Chrome, the toolkit\'s one browser)', false);
    else {
      const r = spawnSync(process.execPath, [new URL('./from-code.mjs', import.meta.url).pathname, '--project', 'p', 'pin', '--self'], { encoding: 'utf8', env: { ...process.env, TOOLKIT_PROJECTS_ROOT: home, TOOLKIT_READ_CACHE: 'off' } });
      const out = path.join(repo, 'figma-design-system', 'round-trip', 'self', 'from-code', 'pin.json');
      const j = fs.existsSync(out) ? JSON.parse(fs.readFileSync(out, 'utf8')) : null, a = (j && j.asFigma.anatomy) || {};
      // covers to-code,from-code: vector-shape stroke-cap
      ok('the self leg reads an open stroked vector drawn as an SVG back: its paths, its stroke\'s colour, width and round ends, centred, and no fill',
        r.status === 0 && !!a.wave && JSON.stringify(at4(a.wave.paths)) === JSON.stringify(wave) && !!a.wave.border && a.wave.border.width === 2 && a.wave.border.cap === 'round' && a.wave.border.align === 'center' && /^(#ff0000|rgba?\(255, 0, 0(, 1)?\))$/i.test(a.wave.border.color) && a.wave.background === undefined && a.wave.icon === undefined && !a.wave.asset,
        JSON.stringify([r.status, a.wave, r.stderr.slice(-600)]));
      ok('the self leg reads a closed vector with a centred stroke drawn as an SVG back: its corners rounded vertex by vertex, radius mixed, its fill and stroke',
        !!a.tip && JSON.stringify(a.tip.vertexRadii) === '[[7.5,0,1]]' && a.tip.radius === 'mixed' && JSON.stringify(at4(a.tip.paths)) === JSON.stringify(tip) && /^(#ffffff|rgba?\(255, 255, 255(, 1)?\))$/i.test(a.tip.background) && !!a.tip.border && a.tip.border.align === 'center' && a.tip.border.width === 1,
        JSON.stringify(a.tip));
      ok('the self leg reads an open vector that paints nothing back as its paths alone', !!a.hair && JSON.stringify(at4(a.hair.paths)) === JSON.stringify(hair) && a.hair.border === undefined && a.hair.background === undefined, JSON.stringify(a.hair));
      // (its dash read threw: no case held one, and no stored contract does, 2026-12-22)
      ok('the self leg reads an open vector with a dashed stroke back, its dashes in px as the design gives them', !!a.dots && !!a.dots.border && JSON.stringify(a.dots.border.dash) === '[4,2.5]' && a.dots.border.width === 1, JSON.stringify(a.dots));
      // (written with no browser to run it, 2026-12-23: what each comes to is held by the cases on svgStroke above)
      ok('the self leg reads an open vector\'s bevel join and its miter limit back, and neither on one that states none', !!a.bend && !!a.bend.border && a.bend.border.join === 'bevel' && !('strokeMiterLimit' in a.bend.border) && !!a.spike && !!a.spike.border && a.spike.border.strokeMiterLimit === 10 && !('join' in a.spike.border) && !!a.dots && !!a.dots.border && !('join' in a.dots.border) && !('strokeMiterLimit' in a.dots.border), JSON.stringify([a.bend, a.spike]));
    }
  } finally { fs.rmSync(home, { recursive: true, force: true }); }
}
// (review of 2026-11-30: on the self leg a swap and the icon it places are read from the module's label end to end: declared
// as prop-swaps and glyph-instances, no field of either assisted; a component with no text, so no face is asked for)
{ const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path'), { spawnSync } = await import('node:child_process');
  const { findChrome } = await import('../shared/cdp.mjs');
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'prop-swaps-')), repo = path.join(home, 'p'), comps = path.join(repo, 'figma-design-system', 'snapshot', 'components');
  try {
    put(path.join(repo, 'snapshot.config.json'), { toolkit: path.resolve(import.meta.dirname, '..', '..'), project: 'p', paths: { tokens: 'figma-design-system/snapshot/tokens.json', components: 'figma-design-system/snapshot/components', styles: 'styles', graphics: false } });
    put(path.join(repo, 'styles', '_tokens.scss'), ':root { --x: 0; }\n');
    put(path.join(repo, 'figma-design-system', 'snapshot', 'tokens.json'), {});
    put(path.join(repo, 'figma-design-system', 'design-system-context.md'), `# p\n\n\`\`\`json audit-settings\n${JSON.stringify({ language: 'en-US', libraries: { K: { name: 'P', code: { parity: { tiers: ['Light'] } } } } })}\n\`\`\`\n\n\`\`\`json snapshot-routing\n${JSON.stringify({ repo, files: { library: [{ key: 'K', roles: ['tokens', 'components'] }] } })}\n\`\`\`\n`);
    put(path.join(comps, 'chip', 'contract.json'), { contract: 1, component: 'Chip', props: { icon: { type: 'instance', figma: 'Icon', swaps: ['icon'] }, isOn: { type: 'boolean', default: false, axis: true, figmaValues: ['false', 'true'], figma: 'isOn' } },
      anatomy: { root: { kind: 'container', layout: { direction: 'row' }, width: 40, height: 10, background: '#000000' }, icon: { kind: 'instance', parent: 'root', order: 0, component: 'Icons/star', key: 'ks', width: 10, height: 10 } }, variants: [{ when: { isOn: true }, set: { 'root.background': '#ff0000' } }] });
    put(path.join(comps, 'chip', 'figma.json'), { name: 'Chip', id: '1:1', page: 'P', description: '', props: { isOn: { type: 'VARIANT', values: ['false', 'true'], default: 'false' }, 'Icon#1:0': { type: 'INSTANCE_SWAP', default: '9:9' } }, key: 'k1',
      default: { name: 'isOn=false', type: 'COMPONENT', w: 40, h: 10, sizing: 'FIXED/FIXED', children: [{ name: 'Icon', type: 'INSTANCE', w: 10, h: 10, component: 'Icons/star', key: 'ks' }] }, variants: [{ name: 'isOn=false' }, { name: 'isOn=true' }] });
    if (!fs.existsSync(findChrome())) ok('Chrome is here to read a swap from the module in (none found: install Chrome, the toolkit\'s one browser)', false);
    else {
      const r = spawnSync(process.execPath, [new URL('./from-code.mjs', import.meta.url).pathname, '--project', 'p', 'chip', '--self'], { encoding: 'utf8', env: { ...process.env, TOOLKIT_PROJECTS_ROOT: home, TOOLKIT_READ_CACHE: 'off' } });
      const out = path.join(repo, 'figma-design-system', 'round-trip', 'self', 'from-code', 'chip.json');
      const j = fs.existsSync(out) ? JSON.parse(fs.readFileSync(out, 'utf8')) : null;
      const icon = j && j.asFigma.anatomy.icon, swap = j && Object.values(j.asFigma.props).find((q) => q.code === 'icon');
      // covers from-code: instance-swap nested-instance
      ok('the self leg reads a swap and its icon from the module\'s label: declared prop-swaps and glyph-instances, nothing assisted by design-swaps or icon-as-instance',
        r.status === 0 && !!swap && swap.type === 'instance' && swap.figma === 'Icon' && JSON.stringify(swap.swaps) === '["icon"]' && icon && icon.kind === 'instance' && icon.component === 'Icons/star' && icon.key === 'ks'
        && (j.declared || []).includes('prop-swaps') && (j.declared || []).includes('glyph-instances') && !(j.assisted || {})['design-swaps'] && !(j.assisted || {})['icon-as-instance'],
        JSON.stringify([r.status, j && j.asFigma.props, icon, j && j.declared, j && j.assisted, r.stderr.slice(-400)]));
    }
  } finally { fs.rmSync(home, { recursive: true, force: true }); }
}
// (second review of 2026-11-29: text drawn in a face the project does not serve is a finding about the project, exit 3
// with its kind, never a broken run: eval's three-failures stop then depended on which components ran first)
{ const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path'), { spawnSync } = await import('node:child_process');
  const { findChrome } = await import('../shared/cdp.mjs');
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'faces-refused-')), repo = path.join(home, 'p'), comps = path.join(repo, 'figma-design-system', 'snapshot', 'components');
  try {
    put(path.join(repo, 'snapshot.config.json'), { toolkit: path.resolve(import.meta.dirname, '..', '..'), project: 'p', paths: { tokens: 'figma-design-system/snapshot/tokens.json', components: 'figma-design-system/snapshot/components', styles: 'styles', graphics: false } });
    put(path.join(repo, 'styles', '_tokens.scss'), ':root { --x: 0; }\n');
    put(path.join(repo, 'figma-design-system', 'snapshot', 'tokens.json'), {});
    put(path.join(repo, 'figma-design-system', 'design-system-context.md'), `# p\n\n\`\`\`json audit-settings\n${JSON.stringify({ language: 'en-US', libraries: { K: { name: 'P', code: { parity: { tiers: ['Light'] } } } } })}\n\`\`\`\n\n\`\`\`json snapshot-routing\n${JSON.stringify({ repo, files: { library: [{ key: 'K', roles: ['tokens', 'components'] }] } })}\n\`\`\`\n`);
    put(path.join(comps, 'tag', 'contract.json'), { contract: 1, component: 'Tag', props: { on: { type: 'boolean', default: false, axis: true, figma: 'On' } }, anatomy: { root: { kind: 'container', layout: { direction: 'row' }, background: '#000000' }, label: { kind: 'text', parent: 'root', content: 'Tag', fontFamily: 'Kit Sans', fontSize: 12 } }, variants: [{ when: { on: true }, set: { 'root.background': '#ff0000' } }] });
    put(path.join(comps, 'tag', 'figma.json'), { name: 'Tag', id: '1:2', page: 'P', description: '', props: { On: { type: 'VARIANT', values: ['False', 'True'], default: 'False' } }, key: 'k2', default: { name: 'On=False', type: 'COMPONENT', children: [{ name: 'Label', type: 'TEXT', characters: 'Tag' }] }, variants: [{ name: 'On=False' }, { name: 'On=True' }] });
    if (!fs.existsSync(findChrome())) ok('Chrome is here to read text in an unserved face in (none found: install Chrome, the toolkit\'s one browser)', false);
    else {
      const r = spawnSync(process.execPath, [new URL('./from-code.mjs', import.meta.url).pathname, '--project', 'p', 'tag', '--self'], { encoding: 'utf8', env: { ...process.env, TOOLKIT_PROJECTS_ROOT: home, TOOLKIT_READ_CACHE: 'off' } });
      ok('the self leg refuses text the project\'s faces do not draw as a finding: exit 3, its kind last (faces-unserved)', r.status === 3 && /faces do not draw.*\[refused: faces-unserved\]\s*$/.test(r.stderr), JSON.stringify([r.status, r.stderr.slice(-400)]));
    }
  } finally { fs.rmSync(home, { recursive: true, force: true }); }
}
// (2026-12-10: a glyph the project's served face lacks, a password field's "●" in carbon's IBM Plex Sans, refused the whole
// component as faces-unserved, so the self leg read twice came back 39 of 40: the project's fact is read and said on the
// reading, the same whether the page drew it or the read cache answered)
{ const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path'), { spawnSync } = await import('node:child_process');
  const { findChrome } = await import('../shared/cdp.mjs'), { face } = await import('./fixtures/face.mjs');
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'faces-lack-')), repo = path.join(home, 'p'), comps = path.join(repo, 'figma-design-system', 'snapshot', 'components');
  try {
    put(path.join(repo, 'snapshot.config.json'), { toolkit: path.resolve(import.meta.dirname, '..', '..'), project: 'p', paths: { tokens: 'figma-design-system/snapshot/tokens.json', components: 'figma-design-system/snapshot/components', styles: 'styles', stylesheets: ['styles/fonts.css'], graphics: false } });
    put(path.join(repo, 'styles', '_tokens.scss'), ':root { --x: 0; }\n');
    put(path.join(repo, 'styles', 'fonts.css'), '@font-face { font-family: "Kit Sans"; src: url(kit.ttf); }\n');
    put(path.join(repo, 'styles', 'kit.ttf'), face('Kit Sans'));
    put(path.join(repo, 'figma-design-system', 'snapshot', 'tokens.json'), {});
    put(path.join(repo, 'figma-design-system', 'design-system-context.md'), `# p\n\n\`\`\`json audit-settings\n${JSON.stringify({ language: 'en-US', libraries: { K: { name: 'P', code: { parity: { tiers: ['Light'] } } } } })}\n\`\`\`\n\n\`\`\`json snapshot-routing\n${JSON.stringify({ repo, files: { library: [{ key: 'K', roles: ['tokens', 'components'] }] } })}\n\`\`\`\n`);
    put(path.join(comps, 'tag', 'contract.json'), { contract: 1, component: 'Tag', props: { on: { type: 'boolean', default: false, axis: true, figma: 'On' } }, anatomy: { root: { kind: 'container', layout: { direction: 'row' }, background: '#000000' }, label: { kind: 'text', parent: 'root', content: 'Tag ●', typography: 'literal 12/16 regular Kit Sans' } }, variants: [{ when: { on: true }, set: { 'root.background': '#ff0000' } }] });
    put(path.join(comps, 'tag', 'figma.json'), { name: 'Tag', id: '1:2', page: 'P', description: '', props: { On: { type: 'VARIANT', values: ['False', 'True'], default: 'False' } }, key: 'k2', default: { name: 'On=False', type: 'COMPONENT', children: [{ name: 'Label', type: 'TEXT', characters: 'Tag ●' }] }, variants: [{ name: 'On=False' }, { name: 'On=True' }] });
    if (!fs.existsSync(findChrome())) ok('Chrome is here to read a glyph the project\'s face lacks in (none found: install Chrome, the toolkit\'s one browser)', false);
    else {
      const out = path.join(repo, 'figma-design-system', 'round-trip', 'self', 'from-code', 'tag.json');
      const read = (cache) => { const r = spawnSync(process.execPath, [new URL('./from-code.mjs', import.meta.url).pathname, '--project', 'p', 'tag', '--self'], { encoding: 'utf8', env: { ...process.env, TOOLKIT_PROJECTS_ROOT: home, TOOLKIT_LOCK_DIR: path.join(home, 'lock'), TOOLKIT_READ_CACHE: cache } }); const j = fs.existsSync(out) ? JSON.parse(fs.readFileSync(out, 'utf8')) : null; fs.rmSync(out, { force: true }); return { r, notes: ((j && j.notes) || []).filter((x) => /glyph the project's faces lack/.test(x)) }; };
      const live = read('off'), first = read('on'), kept = read('on');
      ok('a glyph the project\'s served face lacks is read, not refused, and said on the reading by the character it lacks', live.r.status === 0 && live.notes.length === 1 && /no face the project serves of .*Kit Sans.* has a glyph for "●" \(U\+25CF\)/.test(live.notes[0]), JSON.stringify([live.r.status, live.notes, live.r.stderr.slice(-400)]));
      ok('…said the same where the read cache answered the render and the page never drew it', first.r.status === 0 && kept.r.status === 0 && /0 combination\(s\) asked of the page/.test(kept.r.stdout) && JSON.stringify(kept.notes) === JSON.stringify(live.notes) && JSON.stringify(first.notes) === JSON.stringify(live.notes), JSON.stringify([first.notes, kept.notes, kept.r.stdout.slice(-300)]));
    }
  } finally { fs.rmSync(home, { recursive: true, force: true }); }
}
// (report 75ea7e06, 2026-12-22: a default's stand-in words were measured too: "baT" loses the T-a kerning pair, so a tab
// 55.34 wide read 56.25; here a "*", said twice by its stand-in, read twice as wide)
{ const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path'), { spawnSync } = await import('node:child_process');
  const { findChrome, launch, newPage, attach, navigate, call } = await import('../shared/cdp.mjs'), { face } = await import('./fixtures/face.mjs'), { serveSite } = await import('./served.mjs');
  const { markStandIns, standInAttrs, wordsAsDrawn, wordNodes } = await import('./from-code.mjs');
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'own-words-')), repo = path.join(home, 'p'), comps = path.join(repo, 'figma-design-system', 'snapshot', 'components');
  try {
    put(path.join(repo, 'snapshot.config.json'), { toolkit: path.resolve(import.meta.dirname, '..', '..'), project: 'p', paths: { tokens: 'figma-design-system/snapshot/tokens.json', components: 'figma-design-system/snapshot/components', styles: 'styles', stylesheets: ['styles/fonts.css'], graphics: false } });
    put(path.join(repo, 'styles', '_tokens.scss'), ':root { --x: 0; }\n');
    put(path.join(repo, 'styles', 'fonts.css'), '@font-face { font-family: "Kit Sans"; src: url(kit.ttf); }\n');
    put(path.join(repo, 'styles', 'kit.ttf'), face('Kit Sans'));
    put(path.join(repo, 'figma-design-system', 'snapshot', 'tokens.json'), {});
    put(path.join(repo, 'figma-design-system', 'design-system-context.md'), `# p\n\n\`\`\`json audit-settings\n${JSON.stringify({ language: 'en-US', libraries: { K: { name: 'P', code: { parity: { tiers: ['Light'] } } } } })}\n\`\`\`\n\n\`\`\`json snapshot-routing\n${JSON.stringify({ repo, files: { library: [{ key: 'K', roles: ['tokens', 'components'] }] } })}\n\`\`\`\n`);
    // a ripple laid out by the root's width, so its own is the words' (12px a character); and a text prop bound to no
    // layer, which the markup carries as an attribute only where it is given otherwise than its default: so in the
    // stand-in's build alone, where the read stopped (11 of carbon's components, 2026-12-22)
    put(path.join(comps, 'mark', 'contract.json'), { contract: 1, component: 'Mark', props: { label: { type: 'string', default: '*', figma: 'Label', sets: ['label'] }, note: { type: 'string', default: 'Note', figma: 'Note' } }, anatomy: { root: { kind: 'container', layout: { direction: 'row' }, width: 'hug', height: 16, background: '#000000' },
      label: { kind: 'text', parent: 'root', order: 0, content: '{label}', typography: 'literal 12/16 regular Kit Sans' },
      ripple: { kind: 'graphic', parent: 'root', order: 1, shape: 'ellipse', width: 12, height: 16, position: 'absolute', absolute: { x: 0, y: 0, end: 0, bottom: 0 }, constraints: { horizontal: 'scale', vertical: 'scale' }, background: '#ff0000' } }, variants: [] });
    put(path.join(comps, 'mark', 'figma.json'), { name: 'Mark', id: '1:2', page: 'P', description: '', props: { Label: { type: 'TEXT', default: '*' }, Note: { type: 'TEXT', default: 'Note' } }, key: 'k2', default: { name: 'Mark', type: 'COMPONENT', w: 12, h: 16, children: [{ name: 'Label', type: 'TEXT', characters: '*' }, { name: 'Ripple', type: 'ELLIPSE', w: 12, h: 16 }] }, variants: [] });
    if (!fs.existsSync(findChrome())) ok('Chrome is here to measure a text\'s own words in (none found: install Chrome, the toolkit\'s one browser)', false);
    else {
      const r = spawnSync(process.execPath, [new URL('./from-code.mjs', import.meta.url).pathname, '--project', 'p', 'mark', '--self'], { encoding: 'utf8', env: { ...process.env, TOOLKIT_PROJECTS_ROOT: home, TOOLKIT_LOCK_DIR: path.join(home, 'lock'), TOOLKIT_READ_CACHE: 'off' } });
      const out = path.join(repo, 'figma-design-system', 'round-trip', 'self', 'from-code', 'mark.json'), j = fs.existsSync(out) ? JSON.parse(fs.readFileSync(out, 'utf8')) : null, A = (j && j.asFigma.anatomy) || {};
      ok('the self leg measures a text\'s default in its own words, never its stand-in\'s, and still reads it bound to its prop', r.status === 0 && A.ripple && A.ripple.width === 12 && A.label && A.label.content === '{label}', JSON.stringify([r.status, A.ripple, A.label, r.stderr.slice(-400)]));
      // the stand-in's words marked on the drawn tree, beside words laid out as they are
      const browser = await launch({}), site = await serveSite({ 'index.html': '<!doctype html><body></body>' });
      try {
        const tab = await attach(await newPage(browser.endpoint)); await navigate(tab, `${site.url}index.html`);
        const got = await call(tab, ([mark, attrsOf, words, nodes]) => {
          const [markStandIns, attrs, wordsOf, wordNodes] = [mark, attrsOf, words, nodes].map((x) => new Function(`return ${x}`)());
          const tree = (html) => { const d = document.createElement('div'); d.innerHTML = html; return d; };
          const both = (a, b, given) => { const d = tree(a); markStandIns(d, tree(b), given); return d; }, read = (e) => wordsOf(e, getComputedStyle(e), wordNodes);
          const d = both('<p>Tab<i></i>Save</p><p>Save</p><input placeholder="Name" aria-labelledby="ds-id-1"><b><span data-paragraph>ab</span><span data-paragraph></span></b>', '<p>baT<i></i>Save</p><p>Save</p><input placeholder="emaN" aria-labelledby="ds-id-2"><b><span data-paragraph></span><span data-paragraph>ba</span></b>');
          let odd = null; try { both('<p>a</p>', '<p>a<i></i></p>'); } catch (e) { odd = e.message; }
          const alone = attrs(both('<p id="x">a</p>', '<p id="x" note="etoN">a</p>', ['etoN']).firstChild); let other = null; try { both('<p>a</p>', '<p aria-invalid="true">a</p>', ['etoN']); } catch (e) { other = e.message; }
          return { alone, other, read: [...d.children].map(read), shown: d.textContent, attrs: attrs(d.querySelector('input')), marked: d.querySelectorAll('[data-stand-in]').length, odd };
        }, [markStandIns, standInAttrs, wordsAsDrawn, wordNodes].map(String));
        ok('a bound text reads back as its stand-in where it stands, a literal beside it as itself, paragraph by paragraph, with the drawn words left in place', JSON.stringify(got.read) === JSON.stringify(['baTSave', 'Save', '', '\nba']) && got.shown === 'TabSaveSaveab', JSON.stringify(got));
        ok('…an attribute that carries a text prop too, an id made for each drawing never, and the mark itself is no attribute read', JSON.stringify(got.attrs) === '{"placeholder":"emaN","aria-labelledby":"ds-id-1"}' && got.marked === 4, JSON.stringify(got));
        ok('…an attribute only the stand-in\'s build writes reads back where its value is a stand-in given, whole; any other stops the read', JSON.stringify(got.alone) === '{"id":"x","note":"etoN"}' && /stand-in/.test(got.other || ''), JSON.stringify([got.alone, got.other]));
        ok('…and where the two are not drawn alike, the read stops, never pairs them by guess', /stand-in/.test(got.odd || ''), String(got.odd));
      } finally { await browser.close(); await site.close(); }
    }
  } finally { fs.rmSync(home, { recursive: true, force: true }); }
}
// (2026-12-18: a self reading's pairs, threes and fours went on one tab, a library's button 390 s; they go on up to
// four tabs of the reading's one Chrome, read cache on or off, each taken in serial order, so the reading is the same)
{ const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path'), { spawnSync } = await import('node:child_process');
  const { findChrome } = await import('../shared/cdp.mjs');
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'self-tabs-')), repo = path.join(home, 'p'), comps = path.join(repo, 'figma-design-system', 'snapshot', 'components');
  try {
    put(path.join(repo, 'snapshot.config.json'), { toolkit: path.resolve(import.meta.dirname, '..', '..'), project: 'p', paths: { tokens: 'figma-design-system/snapshot/tokens.json', components: 'figma-design-system/snapshot/components', styles: 'styles', graphics: false } });
    put(path.join(repo, 'styles', '_tokens.scss'), ':root { --x: 0; }\n');
    put(path.join(repo, 'figma-design-system', 'snapshot', 'tokens.json'), {});
    put(path.join(repo, 'figma-design-system', 'design-system-context.md'), `# p\n\n\`\`\`json audit-settings\n${JSON.stringify({ language: 'en-US', libraries: { K: { name: 'P', code: { parity: { tiers: ['Light'] } } } } })}\n\`\`\`\n\n\`\`\`json snapshot-routing\n${JSON.stringify({ repo, files: { library: [{ key: 'K', roles: ['tokens', 'components'] }] } })}\n\`\`\`\n`);
    const axes = ['a', 'b', 'c'], cap = (k) => k.toUpperCase();
    put(path.join(comps, 'pill', 'contract.json'), { contract: 1, component: 'Pill', props: Object.fromEntries(axes.map((k) => [k, { type: 'boolean', default: false, axis: true, figma: cap(k) }])),
      anatomy: { root: { kind: 'container', layout: { direction: 'row' }, width: 40, height: 10, background: '#000000' }, dot: { kind: 'container', parent: 'root', order: 0, width: 10, height: 10, background: '#0000ff' } },
      variants: [{ when: { a: true }, set: { 'root.background': '#ff0000' } }, { when: { b: true }, set: { 'dot.background': '#00ff00' } }, { when: { c: true }, set: { 'root.width': 60 } }, { when: { a: true, b: true }, set: { 'dot.background': '#ffff00' } }] });
    const names = (i) => axes.map((k, j) => `${cap(k)}=${(i >> j) & 1 ? 'True' : 'False'}`).join(', ');
    put(path.join(comps, 'pill', 'figma.json'), { name: 'Pill', id: '1:3', page: 'P', description: '', props: Object.fromEntries(axes.map((k) => [cap(k), { type: 'VARIANT', values: ['False', 'True'], default: 'False' }])), key: 'k3',
      default: { name: names(0), type: 'COMPONENT', w: 40, h: 10, sizing: 'FIXED/FIXED', children: [{ name: 'Dot', type: 'FRAME', w: 10, h: 10 }] }, variants: [...Array(8).keys()].map((i) => ({ name: names(i) })) });
    if (!fs.existsSync(findChrome())) ok('Chrome is here to read a component on several tabs in (none found: install Chrome, the toolkit\'s one browser)', false);
    else {
      const out = path.join(repo, 'figma-design-system', 'round-trip', 'self', 'from-code', 'pill.json');
      const read = (cache) => { const r = spawnSync(process.execPath, [new URL('./from-code.mjs', import.meta.url).pathname, '--project', 'p', 'pill', '--self'], { encoding: 'utf8', env: { ...process.env, TOOLKIT_PROJECTS_ROOT: home, TOOLKIT_LOCK_DIR: path.join(home, 'lock'), TOOLKIT_READ_CACHE: cache } }); const j = fs.existsSync(out) ? JSON.parse(fs.readFileSync(out, 'utf8')) : null; fs.rmSync(out, { force: true }); return { r, j: j && JSON.stringify({ ...j, seconds: 0, at: 0 }) }; };
      const live = read('off'), first = read('on'), kept = read('on');
      ok('a self reading reads its pairs and threes on several tabs of its one Chrome', live.r.status === 0 && / on 3 tabs$/m.test(live.r.stdout) && !!live.j, JSON.stringify([live.r.status, live.r.stdout.slice(-300), live.r.stderr.slice(-400)]));
      ok('…the read cache on too where it asks the page, keeping every tab\'s answers; one it answers whole on one tab; the reading the same', first.r.status === 0 && kept.r.status === 0 && / on 3 tabs$/m.test(first.r.stdout) && /[1-9]\d* answer\(s\) newly kept/.test(first.r.stdout)
        && /0 combination\(s\) asked of the page, 0 answer\(s\) newly kept; Chrome not launched/.test(kept.r.stdout) && !/ tabs$/m.test(kept.r.stdout) && first.j === live.j && kept.j === live.j, JSON.stringify([first.r.stdout.slice(-400), kept.r.stdout.slice(-400), first.r.stderr.slice(-300), kept.r.stderr.slice(-300)]));
    }
  } finally { fs.rmSync(home, { recursive: true, force: true }); }
}
// …and end to end on the self leg (to-markup's page in Chrome, from-code's reading): a card's override inside the tag
// it places, at its defaults and at a variant, read back as written, through the tag's hooks: a fill its written size
// says (read through the hook, or it read 0)
{ const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path'), { spawnSync } = await import('node:child_process');
  const { findChrome } = await import('../shared/cdp.mjs');
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'edge-hooks-')), repo = path.join(home, 'p'), comps = path.join(repo, 'figma-design-system', 'snapshot', 'components');
  try {
    put(path.join(repo, 'snapshot.config.json'), { toolkit: path.resolve(import.meta.dirname, '..', '..'), project: 'p', paths: { tokens: 'figma-design-system/snapshot/tokens.json', components: 'figma-design-system/snapshot/components', styles: 'styles', graphics: false } });
    put(path.join(repo, 'styles', '_tokens.scss'), ':root { --x: 0; }\n');
    put(path.join(repo, 'figma-design-system', 'snapshot', 'tokens.json'), {});
    put(path.join(repo, 'figma-design-system', 'design-system-context.md'), `# p\n\n\`\`\`json audit-settings\n${JSON.stringify({ language: 'en-US', libraries: { K: { name: 'P', code: { parity: { tiers: ['Light'] } } } } })}\n\`\`\`\n\n\`\`\`json snapshot-routing\n${JSON.stringify({ repo, files: { library: [{ key: 'K', roles: ['tokens', 'components'] }] } })}\n\`\`\`\n`);
    put(path.join(comps, 'tag', 'contract.json'), { contract: 1, component: 'Tag', props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'row', padding: { top: 2, end: 4, bottom: 2, start: 4 } }, background: '#000000' }, box: { kind: 'container', parent: 'root', order: 0, width: 10, height: 10, background: '#0000ff' } }, variants: [] });
    put(path.join(comps, 'tag', 'figma.json'), { name: 'Tag', id: '1:2', page: 'P', description: '', props: {}, key: 'k2', default: { name: 'Tag', type: 'COMPONENT', children: [{ name: 'Box', type: 'FRAME', w: 10, h: 10 }] }, variants: [] });
    put(path.join(comps, 'card', 'contract.json'), { contract: 1, component: 'Card', props: { loud: { type: 'boolean', default: false, axis: true, figma: 'Loud' } }, anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, tag: { kind: 'instance', parent: 'root', component: 'Tag', order: 0, with: {} }, 'tag/box': { kind: 'container', parent: 'tag', order: 0, width: 'fill', height: 10, background: '#22aa22' } }, variants: [{ when: { loud: true }, set: { 'tag/box.background': '#ff0000' } }] });
    put(path.join(comps, 'card', 'figma.json'), { name: 'Card', id: '1:1', page: 'P', description: '', props: { Loud: { type: 'VARIANT', values: ['False', 'True'], default: 'False' } }, key: 'k1', default: { name: 'Loud=False', type: 'COMPONENT', children: [{ name: 'Tag', type: 'INSTANCE', component: 'Tag', children: [{ name: 'Box', type: 'FRAME', w: 10, h: 10 }] }] }, variants: [{ name: 'Loud=False' }, { name: 'Loud=True' }] });
    if (!fs.existsSync(findChrome())) ok('Chrome is here to read an override through a placed component\'s hooks in (none found: install Chrome, the toolkit\'s one browser)', false);
    else {
      const r = spawnSync(process.execPath, [new URL('./from-code.mjs', import.meta.url).pathname, '--project', 'p', 'card', '--self'], { encoding: 'utf8', env: { ...process.env, TOOLKIT_PROJECTS_ROOT: home, TOOLKIT_READ_CACHE: 'off', TOOLKIT_SELF_DRAWN_CACHE: '0' } });
      const out = path.join(repo, 'figma-design-system', 'round-trip', 'self', 'from-code', 'card.json');
      const j = fs.existsSync(out) ? JSON.parse(fs.readFileSync(out, 'utf8')).contract : null;
      ok('the self leg reads an override set through a placed component\'s hooks as written: a fill, a fill colour at the defaults and at the variant that changes it',
        r.status === 0 && !!j && j.anatomy['tag/box'].background === 'rgba(34, 170, 34, 1)' && j.anatomy['tag/box'].width === 'fill' && JSON.stringify(j.variants) === JSON.stringify([{ when: { loud: true }, set: { 'tag/box.background': 'rgba(255, 0, 0, 1)' } }]), JSON.stringify([r.status, j && j.anatomy['tag/box'], j && j.variants, r.stderr.slice(-300)]));
    }
  } finally { fs.rmSync(home, { recursive: true, force: true }); }
}
// (S2 F45) end to end on the self leg: a placed component's own look the design overrides on the instance, read back as
// the code writes it. A clip the instance stops where nothing inside draws past it (its box looks as a clip would) is
// read from the rule that wins its overflow, this component's own (a swipe row's list item read as its component's clip,
// 2026-12-12); one this component writes nothing of reads nothing. And a stroke set on a placeholder drawing a placed
// component's swap takes (a page's dashed border on a banner's slot) is that component's own part's hook, read back
{ const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path'), { spawnSync } = await import('node:child_process');
  const { findChrome } = await import('../shared/cdp.mjs');
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'own-look-')), repo = path.join(home, 'p'), comps = path.join(repo, 'figma-design-system', 'snapshot', 'components');
  const spec = (name, id, key, kids = []) => ({ name, id, page: 'P', description: '', props: {}, key, default: { name, type: 'COMPONENT', children: kids }, variants: [] });
  try {
    put(path.join(repo, 'snapshot.config.json'), { toolkit: path.resolve(import.meta.dirname, '..', '..'), project: 'p', paths: { tokens: 'figma-design-system/snapshot/tokens.json', components: 'figma-design-system/snapshot/components', styles: 'styles', graphics: false } });
    put(path.join(repo, 'styles', '_tokens.scss'), ':root { --x: 0; }\n');
    put(path.join(repo, 'figma-design-system', 'snapshot', 'tokens.json'), {});
    put(path.join(repo, 'figma-design-system', 'design-system-context.md'), `# p\n\n\`\`\`json audit-settings\n${JSON.stringify({ language: 'en-US', libraries: { K: { name: 'P', code: { parity: { tiers: ['Light'] } } } } })}\n\`\`\`\n\n\`\`\`json snapshot-routing\n${JSON.stringify({ repo, files: { library: [{ key: 'K', roles: ['tokens', 'components'] }] } })}\n\`\`\`\n`);
    put(path.join(comps, 'card', 'contract.json'), { contract: 1, component: 'Card', props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'row' }, width: 40, height: 20, overflow: 'hidden', background: '#000000' }, box: { kind: 'container', parent: 'root', order: 0, width: 10, height: 10, background: '#0000ff' } }, variants: [] });
    put(path.join(comps, 'card', 'figma.json'), spec('Card', '1:2', 'kc', [{ name: 'Box', type: 'FRAME', w: 10, h: 10 }]));
    for (const [folder, name, over] of [['row', 'Row', { overflow: 'visible' }], ['still', 'Still', {}]]) {
      put(path.join(comps, folder, 'contract.json'), { contract: 1, component: name, props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, card: { kind: 'instance', parent: 'root', component: 'Card', order: 0, with: {}, ...over } }, variants: [] });
      put(path.join(comps, folder, 'figma.json'), spec(name, `2:${folder.length}`, `k${folder}`, [{ name: 'Card', type: 'INSTANCE', component: 'Card', children: [{ name: 'Box', type: 'FRAME', w: 10, h: 10 }] }]));
    }
    put(path.join(comps, 'slot', 'contract.json'), { contract: 1, component: 'Slot', props: {}, anatomy: { root: { kind: 'container', width: 60, height: 20 } }, variants: [] });
    put(path.join(comps, 'slot', 'figma.json'), spec('Slot', '3:1', 'ks'));
    put(path.join(comps, 'banner', 'contract.json'), { contract: 1, component: 'Banner', props: { slot: { type: 'instance', swaps: ['slot'], figma: 'slot' } }, anatomy: { root: { kind: 'container', layout: { direction: 'row' }, width: 100, height: 40 }, slot: { kind: 'instance', parent: 'root', component: 'Slot', order: 0, width: 60, height: 20 } }, variants: [] });
    put(path.join(comps, 'banner', 'figma.json'), spec('Banner', '3:2', 'kb', [{ name: 'Slot', type: 'INSTANCE', component: 'Slot' }]));
    put(path.join(comps, 'page', 'contract.json'), { contract: 1, component: 'Page', props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'column' } }, banner: { kind: 'instance', parent: 'root', component: 'Banner', order: 0, with: { slot: 'Slot' } },
      'banner/slot': { kind: 'instance', parent: 'banner', component: 'Slot', order: 0, width: 60, height: 20, border: { color: '#ff00ff', dash: [1, 2], width: 1 } } }, variants: [] });
    put(path.join(comps, 'page', 'figma.json'), spec('Page', '3:3', 'kp', [{ name: 'Banner', type: 'INSTANCE', component: 'Banner', children: [{ name: 'Slot', type: 'INSTANCE', component: 'Slot' }] }]));
    const slotAt = (order) => ({ kind: 'instance', parent: 'root', component: 'Slot', order, width: 60, height: 20 });
    put(path.join(comps, 'pane', 'contract.json'), { contract: 1, component: 'Pane', props: { showHead: { type: 'boolean', default: false, figma: 'Show head', shows: ['head'] }, showFoot: { type: 'boolean', default: false, figma: 'Show foot', shows: ['foot'] }, headSlot: { type: 'instance', swaps: ['head'], figma: 'Head' }, footSlot: { type: 'instance', swaps: ['foot'], figma: 'Foot' } },
      anatomy: { root: { kind: 'container', layout: { direction: 'row' }, width: 200, height: 40 } }, variants: [{ when: { showHead: true }, add: { head: slotAt(0) } }, { when: { showFoot: true }, add: { foot: slotAt(1) } }] });
    put(path.join(comps, 'pane', 'figma.json'), spec('Pane', '3:4', 'kn', [{ name: 'Head', type: 'INSTANCE', component: 'Slot' }, { name: 'Foot', type: 'INSTANCE', component: 'Slot' }]));
    put(path.join(comps, 'shelf', 'contract.json'), { contract: 1, component: 'Shelf', props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'column' } }, pane: { kind: 'instance', parent: 'root', component: 'Pane', order: 0, with: {} },
      'pane/ind': { kind: 'instance', parent: 'pane', component: 'Ind', order: 0, with: {} } }, variants: [] });
    put(path.join(comps, 'shelf', 'figma.json'), spec('Shelf', '3:5', 'kf', [{ name: 'Pane', type: 'INSTANCE', component: 'Pane', children: [{ name: 'Ind', type: 'INSTANCE', component: 'Ind', children: [{ name: 'Box', type: 'FRAME', w: 10, h: 10 }] }] }]));
    // (a text prop the placed component binds to no layer: carried on its element, read back from there)
    // (and a drawing's swap its own boolean shows, given where that boolean hides it: carried on its element, read back
    // from there, S2 I9's divider type)
    put(path.join(comps, 'ind', 'contract.json'), { contract: 1, component: 'Ind', props: { labelText: { type: 'string', figma: 'Label text' }, note: { type: 'string', figma: 'Note', default: '50' }, showMark: { type: 'boolean', default: false, figma: 'Show mark', shows: ['mark'] }, swapMark: { type: 'instance', figma: 'Swap mark', swaps: ['mark'] } },
      anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, box: { kind: 'container', parent: 'root', order: 0, width: 10, height: 10, background: '#0000ff' } }, variants: [{ when: { showMark: true }, add: { mark: { kind: 'instance', parent: 'root', component: 'Mark/Full', order: 1 } } }] });
    put(path.join(comps, 'ind', 'figma.json'), { ...spec('Ind', '4:1', 'ki', [{ name: 'Box', type: 'FRAME', index: 0, w: 10, h: 10 }]), props: { 'Label text': 'TEXT', Note: 'TEXT', 'Show mark': 'BOOLEAN', 'Swap mark': 'INSTANCE_SWAP' } });
    for (const [folder, name, w] of [['bar', 'Bar', { 'Label text': '0', Note: '50', 'Show mark': false, 'Swap mark': 'Mark/Inset' }], ['bare', 'Bare', {}]]) {
      put(path.join(comps, folder, 'contract.json'), { contract: 1, component: name, props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, ind: { kind: 'instance', parent: 'root', component: 'Ind', order: 0, with: w } }, variants: [] });
      put(path.join(comps, folder, 'figma.json'), spec(name, `4:${folder.length}`, `k${folder}`, [{ name: 'Ind', type: 'INSTANCE', component: 'Ind', children: [{ name: 'Box', type: 'FRAME', w: 10, h: 10 }] }]));
    }
    if (!fs.existsSync(findChrome())) ok('Chrome is here to read a placed component\'s own look in (none found: install Chrome, the toolkit\'s one browser)', false);
    else {
      const read = (folder) => {
        const r = spawnSync(process.execPath, [new URL('./from-code.mjs', import.meta.url).pathname, '--project', 'p', folder, '--self'], { encoding: 'utf8', env: { ...process.env, TOOLKIT_PROJECTS_ROOT: home, TOOLKIT_READ_CACHE: 'off', TOOLKIT_SELF_DRAWN_CACHE: '0' } });
        const out = path.join(repo, 'figma-design-system', 'round-trip', 'self', 'from-code', `${folder}.json`);
        const whole = fs.existsSync(out) ? JSON.parse(fs.readFileSync(out, 'utf8')) : null;
        return { r, whole, j: whole && whole.contract };
      };
      const row = read('row'), still = read('still'), page = read('page');
      ok('the self leg reads a clip the instance stops where nothing draws past it from the rule that wins its overflow, this component\'s own; one it writes nothing of reads nothing',
        row.r.status === 0 && row.j.anatomy.card.overflow === 'visible' && still.r.status === 0 && still.j.anatomy.card.overflow === undefined, JSON.stringify([row.j && row.j.anatomy.card, still.j && still.j.anatomy.card, row.r.stderr.slice(-300)]));
      // (whose rule each is, told by the sheet it stands in: on a generated page nothing is left untold)
      ok('…and the owner of every rule read there is told by its sheet, so neither reading carries anything untold',
        [row, still, page].every((x) => x.whole && !('untold' in x.whole) && !(x.whole.notes || []).some((n) => /cannot be told/.test(n))), JSON.stringify([row, still, page].map((x) => x.whole && [x.whole.untold, x.whole.notes])));
      // (one component in a pane of two slots, both of whose booleans read off: which holds it is untold, and carried)
      const shelf = read('shelf'), lost = (shelf.whole || {}).untold || [];
      ok('…and what a slot holds that the page cannot tell is carried by the reading as untold, beside its note',
        shelf.r.status === 0 && lost.length === 2 && lost.every((u) => shelf.whole.notes.includes(u)), JSON.stringify([shelf.whole && [shelf.whole.untold, shelf.whole.notes, shelf.j.anatomy], shelf.r.stderr.slice(-300)]));
      const sb = page.j && page.j.anatomy['banner/slot'];
      ok('…and a stroke on a swapped placeholder drawing inside a placed component, set through that component\'s own part\'s hook, reads back',
        page.r.status === 0 && !!sb && !!sb.border && sb.border.dash === 'dashed' && sb.border.width === 1, JSON.stringify([sb, page.r.stderr.slice(-400)]));
      const bar = read('bar'), bare = read('bare');
      ok('…and a text prop the placed component binds to no layer reads back as given, from the attribute its element carries; one at its default, or not given, reads none',
        bar.r.status === 0 && (bar.j.anatomy.ind.with || {})['Label text'] === '0' && !('Note' in (bar.j.anatomy.ind.with || {})) && bare.r.status === 0 && !('Label text' in (bare.j.anatomy.ind.with || {})), JSON.stringify([bar.j && bar.j.anatomy.ind, bare.j && bare.j.anatomy.ind, bar.r.stderr.slice(-300)]));
      ok('…and a drawing\'s swap its own boolean hides there reads back as given, from the attribute its element carries; not given, none',
        bar.r.status === 0 && (bar.j.anatomy.ind.with || {})['Swap mark'] === 'Mark/Inset' && bare.r.status === 0 && !('Swap mark' in (bare.j.anatomy.ind.with || {})), JSON.stringify([bar.j && bar.j.anatomy.ind, bare.j && bare.j.anatomy.ind, bar.r.stderr.slice(-300)]));
    }
  } finally { fs.rmSync(home, { recursive: true, force: true }); }
}
// (S2, 2026-12-20) end to end on the self leg: an icon a placed component swaps in two levels down, drawn as one box
// (a mark), whose clip this component stops (the design says overflow visible on the instance): read as UNCLIPPED from
// the rule that wins its overflow, this component's own through the hooks; unsaid it read as its component's own
// clipped icon and the part dropped as that component's own (a swipe row's list item's trailing more_vert, drawn none)
{ const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path'), { spawnSync } = await import('node:child_process');
  const { findChrome } = await import('../shared/cdp.mjs');
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'trail-')), repo = path.join(home, 'p'), comps = path.join(repo, 'figma-design-system', 'snapshot', 'components');
  try {
      const spec = (name, id, key, kids = [], props = {}) => ({ name, id, page: 'P', description: '', props, key, default: { name, type: 'COMPONENT', children: kids }, variants: [] });
    put(path.join(repo, 'snapshot.config.json'), { toolkit: path.resolve(import.meta.dirname, '..', '..'), project: 'p', paths: { tokens: 'figma-design-system/snapshot/tokens.json', components: 'figma-design-system/snapshot/components', styles: 'styles', graphics: false } });
    put(path.join(repo, 'styles', '_tokens.scss'), ':root { --x: 0; }\n');
    put(path.join(repo, 'figma-design-system', 'snapshot', 'tokens.json'), {});
    put(path.join(repo, 'figma-design-system', 'design-system-context.md'), `# p\n\n\`\`\`json audit-settings\n${JSON.stringify({ language: 'en-US', libraries: { K: { name: 'P', code: { parity: { tiers: ['Light'] } } } } })}\n\`\`\`\n\n\`\`\`json snapshot-routing\n${JSON.stringify({ repo, files: { library: [{ key: 'K', roles: ['tokens', 'components'] }] } })}\n\`\`\`\n`);
    const glyph = (folder, name, key, id) => { put(path.join(comps, folder, 'contract.json'), { contract: 1, component: name, figma: { name, key, id }, props: {}, anatomy: { root: { kind: 'container', width: 24, height: 24, overflow: 'hidden' }, icon: { kind: 'graphic', parent: 'root', width: 4, height: 16, background: '#000000' } }, variants: [] }); put(path.join(comps, folder, 'figma.json'), spec(name, id, key, [{ name: 'icon', type: 'VECTOR', w: 4, h: 16 }])); };
    glyph('arrow', 'Icons/arrow', 'ka', '5:1'); glyph('more', 'more', 'km', '5:2');
    put(path.join(comps, 'trail', 'contract.json'), { contract: 1, component: 'Trail', props: { icon: { type: 'instance', figma: 'Icon', swaps: ['icon'] } }, anatomy: { root: { kind: 'container', layout: { direction: 'row' }, width: 'hug', height: 'hug' }, icon: { kind: 'instance', parent: 'root', component: 'Icons/arrow', key: 'ka', width: 20, height: 20, order: 0, swappedBy: 'icon' } }, variants: [] });
    put(path.join(comps, 'trail', 'figma.json'), spec('Trail', '6:1', 'kt', [{ name: 'Icon', type: 'INSTANCE', component: 'Icons/arrow', w: 20, h: 20 }], { Icon: 'INSTANCE_SWAP' }));
    put(path.join(comps, 'item', 'contract.json'), { contract: 1, component: 'Item', props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, stateLayer: { kind: 'container', parent: 'root', order: 0, layout: { direction: 'row', firstOnTop: true }, width: 'fill', height: 'hug' }, 'stateLayer/trail': { kind: 'instance', parent: 'stateLayer', component: 'Trail', key: 'kt', with: { Icon: 'arrow' }, withKeys: { Icon: 'ka' }, exposed: true, width: 'hug', height: 'hug', order: 0 } }, variants: [] });
    put(path.join(comps, 'item', 'figma.json'), spec('Item', '6:2', 'ki', [{ name: 'State layer', type: 'FRAME', children: [{ name: 'Trail', type: 'INSTANCE', component: 'Trail', children: [{ name: 'Icon', type: 'INSTANCE', component: 'Icons/arrow' }] }] }]));
    put(path.join(comps, 'swipe', 'contract.json'), { contract: 1, component: 'Swipe', props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, item: { kind: 'instance', parent: 'root', component: 'Item', key: 'ki', order: 0 },
      'item/stateLayer': { kind: 'container', parent: 'item', order: 0, layout: { direction: 'row', firstOnTop: true }, width: 'fill', height: 'hug' }, 'item/stateLayer/trail': { kind: 'instance', parent: 'item/stateLayer', component: 'Trail', key: 'kt', with: { Icon: 'more' }, withKeys: { Icon: 'km' }, exposed: true, width: 'hug', height: 'hug', order: 0 },
      'item/stateLayer/trail/icon': { kind: 'instance', parent: 'item/stateLayer/trail', component: 'more', key: 'km', width: 20, height: 20, order: 0, overflow: 'visible' } }, variants: [] });
    put(path.join(comps, 'swipe', 'figma.json'), spec('Swipe', '6:3', 'ks', [{ name: 'Item', type: 'INSTANCE', component: 'Item', children: [{ name: 'State layer', type: 'FRAME', children: [{ name: 'Trail', type: 'INSTANCE', component: 'Trail', children: [{ name: 'Icon', type: 'INSTANCE', component: 'more' }] }] }] }]));
    if (!fs.existsSync(findChrome())) ok('Chrome is here to read a swapped icon mark\'s stopped clip in (none found: install Chrome, the toolkit\'s one browser)', false);
    else {
      const r = spawnSync(process.execPath, [new URL('./from-code.mjs', import.meta.url).pathname, '--project', 'p', 'swipe', '--self'], { encoding: 'utf8', env: { ...process.env, TOOLKIT_PROJECTS_ROOT: home, TOOLKIT_READ_CACHE: 'off', TOOLKIT_SELF_DRAWN_CACHE: '0' } });
      const out = path.join(repo, 'figma-design-system', 'round-trip', 'self', 'from-code', 'swipe.json');
      const icon = fs.existsSync(out) ? JSON.parse(fs.readFileSync(out, 'utf8')).contract.anatomy['item/stateLayer/trail/icon'] : null;
      ok('the self leg reads an icon mark whose clip this component stops two placed levels down as UNCLIPPED, and keeps the part',
        r.status === 0 && !!icon && icon.component === 'more' && icon.overflow === 'visible', JSON.stringify([icon, r.stderr.slice(-300)]));
      // (and one whose component's root does not clip, the same visible written on it: no clip stopped, nothing said.
      // 2026-12-20 review: the mark's read asked no clip of its component, so it said visible where the design says nothing)
      const c = JSON.parse(fs.readFileSync(path.join(comps, 'more', 'contract.json'), 'utf8')); delete c.anatomy.root.overflow; put(path.join(comps, 'more', 'contract.json'), c);
      const r2 = spawnSync(process.execPath, [new URL('./from-code.mjs', import.meta.url).pathname, '--project', 'p', 'swipe', '--self'], { encoding: 'utf8', env: { ...process.env, TOOLKIT_PROJECTS_ROOT: home, TOOLKIT_READ_CACHE: 'off', TOOLKIT_SELF_DRAWN_CACHE: '0' } });
      const icon2 = fs.existsSync(out) ? JSON.parse(fs.readFileSync(out, 'utf8')).contract.anatomy['item/stateLayer/trail/icon'] : null;
      ok('the self leg reads an icon mark whose component does not clip, written visible, as no stopped clip',
        r2.status === 0 && (!icon2 || icon2.overflow === undefined), JSON.stringify([icon2, r2.stderr.slice(-300)]));
    }
  } finally { fs.rmSync(home, { recursive: true, force: true }); }
}
// 2026-11-28: a glyph inside a placed icon that a variant adds, read back by the self leg end to end (to-markup's page
// in Chrome, from-code's reading): where the variant swaps the held icon holder for another library's, the icon it adds
// there is drawn open, its glyph a layer of its own (it was drawn as a mark, no glyph in it); and where the variant
// renames the icon's wrapper (`❖ Icon` for `<Icon>`), the glyph is mapped by the path the store spells it at (it was
// mapped under the base's name, no layer of the design, and so not read)
{ const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path'), { spawnSync } = await import('node:child_process');
  const { findChrome } = await import('../shared/cdp.mjs');
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'placed-glyph-')), repo = path.join(home, 'p'), comps = path.join(repo, 'figma-design-system', 'snapshot', 'components');
  const glyph = { kind: 'graphic', width: 14, height: 14, background: '#ff0000', order: 0 };
  try {
    put(path.join(repo, 'snapshot.config.json'), { toolkit: path.resolve(import.meta.dirname, '..', '..'), project: 'p', paths: { tokens: 'figma-design-system/snapshot/tokens.json', components: 'figma-design-system/snapshot/components', styles: 'styles', graphics: false } });
    put(path.join(repo, 'styles', '_tokens.scss'), ':root { --x: 0; }\n');
    put(path.join(repo, 'figma-design-system', 'snapshot', 'tokens.json'), {});
    put(path.join(repo, 'figma-design-system', 'design-system-context.md'), `# p\n\n\`\`\`json audit-settings\n${JSON.stringify({ language: 'en-US', libraries: { K: { name: 'P', code: { parity: { tiers: ['Light'] } } } } })}\n\`\`\`\n\n\`\`\`json snapshot-routing\n${JSON.stringify({ repo, files: { library: [{ key: 'K', roles: ['tokens', 'components'] }] } })}\n\`\`\`\n`);
    // the held holder: a status mark of this library's
    put(path.join(comps, 'status', 'contract.json'), { contract: 1, component: 'Status', figma: { key: 'ks' }, props: {}, anatomy: { root: { kind: 'container', width: 16, height: 16 }, dot: { ...glyph, parent: 'root', background: '#000000' } }, variants: [] });
    put(path.join(comps, 'status', 'figma.json'), { name: 'Status', id: '1:1', key: 'ks', props: { Size: ['16'] }, variants: [{ name: 'Size=16', type: 'COMPONENT', w: 16, h: 16, children: [{ name: 'Dot', type: 'VECTOR', w: 14, h: 14 }] }] });
    // a note whose error state swaps the held status for another library's, and adds that one's icon with its glyph
    put(path.join(comps, 'note', 'contract.json'), { contract: 1, component: 'Note', figma: { key: 'kn' }, props: { tone: { type: 'enum', values: ['info', 'error'], figmaValues: ['Info', 'Error'], default: 'info', axis: true, figma: 'Tone' } },
      anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, st: { kind: 'instance', parent: 'root', component: 'Status', key: 'ks', width: 16, height: 16, order: 0 } },
      variants: [{ when: { tone: 'error' }, set: { 'st.component': 'Err', 'st.key': 'ke' }, add: { 'st/glyph': { kind: 'instance', parent: 'st', component: 'Glyph', key: 'kg', width: 16, height: 16, order: 0 }, 'st/glyph/vector': { ...glyph, parent: 'st/glyph' } } }] });
    put(path.join(comps, 'note', 'figma.json'), { name: 'Note', id: '2:1', key: 'kn', props: { Tone: ['Info', 'Error'] }, variants: [
      { name: 'Tone=Info', type: 'COMPONENT', children: [{ name: 'St', type: 'INSTANCE', w: 16, h: 16, instanceOf: 'Status', instanceOfKey: 'ks' }] },
      { name: 'Tone=Error', type: 'COMPONENT', children: [{ name: 'St', type: 'INSTANCE', w: 16, h: 16, instanceOf: 'Err', instanceOfKey: 'ke', children: [{ name: 'Glyph', type: 'INSTANCE', w: 16, h: 16, instanceOf: 'Glyph', instanceOfKey: 'kg', children: [{ name: 'Vector', type: 'VECTOR', w: 14, h: 14 }] }] }] }] });
    // a badge whose info state renames another library's icon wrapper and draws another glyph in it
    put(path.join(comps, 'badge', 'contract.json'), { contract: 1, component: 'Badge', figma: { key: 'kb' }, props: { kind: { type: 'enum', values: ['plain', 'info'], figmaValues: ['Plain', 'Info'], default: 'plain', axis: true, figma: 'Kind' } },
      anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, icon: { kind: 'instance', parent: 'root', component: 'Wrap', key: 'kw', name: '<Icon>', width: 16, height: 16, order: 0 }, 'icon/warn': { ...glyph, parent: 'icon' } },
      variants: [{ when: { kind: 'info' }, set: { 'icon.name': '❖ Icon' }, add: { 'icon/glyph': { ...glyph, parent: 'icon', background: '#0000ff' } }, remove: ['icon/warn'] }] });
    put(path.join(comps, 'badge', 'figma.json'), { name: 'Badge', id: '3:1', key: 'kb', props: { Kind: ['Plain', 'Info'] }, variants: [
      { name: 'Kind=Plain', type: 'COMPONENT', children: [{ name: '<Icon>', type: 'INSTANCE', w: 16, h: 16, instanceOf: 'Wrap', instanceOfKey: 'kw', children: [{ name: 'Warn', type: 'VECTOR', w: 14, h: 14 }] }] },
      { name: 'Kind=Info', type: 'COMPONENT', children: [{ name: '❖ Icon', type: 'INSTANCE', w: 16, h: 16, instanceOf: 'Wrap', instanceOfKey: 'kw', children: [{ name: 'Glyph', type: 'VECTOR', w: 14, h: 14 }] }] }] });
    if (!fs.existsSync(findChrome())) ok('Chrome is here to read a placed icon\'s glyph in (none found: install Chrome, the toolkit\'s one browser)', false);
    else {
      const read = (folder) => {
        const r = spawnSync(process.execPath, [new URL('./from-code.mjs', import.meta.url).pathname, '--project', 'p', folder, '--self'], { encoding: 'utf8', env: { ...process.env, TOOLKIT_PROJECTS_ROOT: home, TOOLKIT_READ_CACHE: 'off' } });
        const out = path.join(repo, 'figma-design-system', 'round-trip', 'self', 'from-code', `${folder}.json`);
        return { r, got: fs.existsSync(out) ? JSON.parse(fs.readFileSync(out, 'utf8')).asFigma : null };
      };
      const addAt = (got, k, v) => (((got && got.variants) || []).find((x) => (x.when || {})[k] === v) || {}).add || {};
      const note = read('note'), na = addAt(note.got, 'tone', 'error');
      // covers from-code: nested-instance
      ok('the self leg reads the glyph of an icon a variant adds where it swaps the held holder for another library\'s: the icon an instance, its glyph a graphic inside it',
        note.r.status === 0 && (na['st/glyph'] || {}).kind === 'instance' && (na['st/glyph/vector'] || {}).kind === 'graphic' && na['st/glyph/vector'].parent === 'st/glyph', JSON.stringify([note.r.status, na, note.r.stderr.slice(-400)]));
      const badge = read('badge'), ba = addAt(badge.got, 'kind', 'info');
      ok('…and the glyph a variant adds in an icon wrapper it renames, by the path the store spells it at, its colour read',
        badge.r.status === 0 && (ba['icon/glyph'] || {}).kind === 'graphic' && ba['icon/glyph'].background === 'rgba(0, 0, 255, 1)' && !/inside another component's instance/.test(badge.r.stdout), JSON.stringify([badge.r.status, ba, badge.r.stdout.slice(-400), badge.r.stderr.slice(-400)]));
    }
  } finally { fs.rmSync(home, { recursive: true, force: true }); }
}
// 2026-11-28: a placed component the design gives a pointer value of its own where nothing forwards one (a definition
// tooltip's item at Hover while shown): with nothing forced, the holder's sheet draws it at that value's look under the
// holder's attribute, its rest's elsewhere (to-code's drawnAsOf), and the reading takes it at that value
{ const fs = await import('node:fs');
  const { findChrome, launch, newPage, attach, navigate, waitFor, call } = await import('../shared/cdp.mjs');
  const { selfSiteFiles, selfMapping } = await import('./site.mjs'), { serveSite } = await import('./served.mjs');
  const { HOUSE, drawnAsOf, heldOf } = await import('./to-code.mjs');
  const { drawnAsSeen } = await import('./from-code.mjs');
  const link = { contract: 1, component: 'Link', folder: 'link', props: { state: { type: 'enum', values: ['rest', 'hover'], default: 'rest', figmaValues: ['Rest', 'Hover'], role: 'interaction', pointer: ['hover'], figma: 'State' } },
    anatomy: { root: { kind: 'container', layout: { direction: 'row' }, width: 10, height: 10, background: '#000000' } }, variants: [{ when: { state: 'hover' }, set: { 'root.background': '#ff0000' } }] };
  const card = { contract: 1, component: 'Card', folder: 'card', props: { shown: { type: 'boolean', default: false, axis: true, figma: 'Shown' } },
    anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, link: { kind: 'instance', parent: 'root', component: 'Link', with: { State: 'Rest' } } },
    variants: [{ when: { shown: true }, set: { 'link.with': { State: 'Hover' } } }] };
  const library = { Card: card, Link: link }, files = selfSiteFiles(library, 'card', { settingsOf: always(HOUSE) });
  const sel = selfMapping(card, { library, settings: HOUSE }).byId.link;
  if (!fs.existsSync(findChrome())) ok('Chrome is here to draw a placed component\'s pointer look in (none found: install Chrome, the toolkit\'s one browser)', false);
  else {
    const browser = await launch({}), site = await serveSite(files);
    try {
      const tab = await attach(await newPage(browser.endpoint));
      await navigate(tab, `${site.url}index.html`); await waitFor(tab, '!!window.ready', { timeout: 10000 });
      const at = (shown) => call(tab, ([q, v]) => { const s = document.createElement('section'); s.append(window.R.card({ shown: v })); document.getElementById('stage').replaceChildren(s); return getComputedStyle(document.querySelector(q)).backgroundColor; }, [sel, shown]);
      const hint = drawnAsOf(card, { shown: true }, heldOf(library)).find((x) => x.id === 'link'), asked = [{ id: 'link', selector: sel, pseudo: hint && hint.pseudo }];
      const off = await at(false), offSeen = await drawnAsSeen(tab, asked), on = await at(true), onSeen = await drawnAsSeen(tab, asked);
      ok('a placed component\'s own pointer value nothing forwards: its look drawn by the holder\'s sheet under the holder\'s attribute, nothing forced, its rest\'s elsewhere',
        off === 'rgb(0, 0, 0)' && on === 'rgb(255, 0, 0)', JSON.stringify([off, on]));
      // (review of 2026-11-28: read at that value only where the page shows it so, the same unforced as forced, never
      // from the sheet's own word for it)
      ok('…and read at that value only where the page draws it as that pseudo-class draws it, never where it does not',
        onSeen.length === 1 && axisValueOf({ Rest: {}, Hover: { pseudo: 'hover' } }, {}, false, onSeen[0].pseudo) === 'Hover' && offSeen.length === 0
        && await call(tab, (q) => !document.querySelector(`${q}:hover`), sel), JSON.stringify([onSeen, offSeen]));
      // (asked of the rendered page as one question the read cache keeps, never worked out inside a render a kept reading
      // never runs: a second reading from the cache takes it at that value too, the page never asked)
      const { recorder } = await import('./read-cache.mjs'), os = await import('node:os'), path = await import('node:path');
      const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'seen-')), drawIt = (t) => call(t, () => { const s = document.createElement('section'); s.append(window.R.card({ shown: true })); document.getElementById('stage').replaceChildren(s); });
      let launched = 0;
      const ask = async () => { const rec = recorder({ key: 'seen', dir, live: async () => { launched++; return tab; } }); await rec.reset('shown', drawIt); const r = await rec.step('drawn-as', JSON.stringify(asked), (t) => drawnAsSeen(t, asked)); await rec.close(); return r; };
      const first = await ask(), kept = await ask();
      fs.rmSync(dir, { recursive: true, force: true });
      ok('…asked as one question the read cache keeps: a reading from the cache takes it at that value, the page never asked', first.length === 1 && JSON.stringify(kept) === JSON.stringify(first) && launched === 1, JSON.stringify([first, kept, launched]));
    } finally { await browser.close(); await site.close(); }
  }
}
// 2026-12-18: the same where the placed component is a native control drawn inside its host (its library's Button a
// <button>), its own sheet keying its pointer look on the host (`ds-button:hover > button`): forced on the inner element
// alone, its look fell to its rest's, and every such reading lost its State (a tile's button at Hover, 16 combinations)
{ const fs = await import('node:fs');
  const { findChrome, launch, newPage, attach, navigate, waitFor, call } = await import('../shared/cdp.mjs');
  const { selfSiteFiles, selfMapping } = await import('./site.mjs'), { serveSite } = await import('./served.mjs');
  const { HOUSE, drawnAsOf, heldOf } = await import('./to-code.mjs');
  const { drawnAsSeen } = await import('./from-code.mjs');
  const btn = { contract: 1, component: 'Button', folder: 'button', props: { state: { type: 'enum', values: ['rest', 'hover'], default: 'rest', figmaValues: ['Rest', 'Hover'], role: 'interaction', pointer: ['hover'], figma: 'State' } },
    anatomy: { root: { kind: 'container', layout: { direction: 'row' }, width: 10, height: 10, background: '#000000' } }, variants: [{ when: { state: 'hover' }, set: { 'root.background': '#ff0000' } }] };
  const card = { contract: 1, component: 'Card', folder: 'card', props: { shown: { type: 'boolean', default: false, axis: true, figma: 'Shown' } },
    anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, btn: { kind: 'instance', parent: 'root', component: 'Button', with: { State: 'Rest' } } },
    variants: [{ when: { shown: true }, set: { 'btn.with': { State: 'Hover' } } }] };
  const own = { ...HOUSE, elements: { Button: 'button' } };
  for (const c of [btn, card]) (await import('node:module')).createRequire(import.meta.url)('../snapshot/projects.cjs').recordSettings(c, own);
  const library = { Card: card, Button: btn }, files = selfSiteFiles(library, 'card', { settingsOf: always(own) });
  const sel = selfMapping(card, { library, settings: own }).byId.btn;
  if (!fs.existsSync(findChrome())) ok('Chrome is here to draw a placed button\'s pointer look in (none found: install Chrome, the toolkit\'s one browser)', false);
  else {
    const browser = await launch({}), site = await serveSite(files);
    try {
      const tab = await attach(await newPage(browser.endpoint));
      await navigate(tab, `${site.url}index.html`); await waitFor(tab, '!!window.ready', { timeout: 10000 });
      const at = (shown) => call(tab, ([q, v]) => { const s = document.createElement('section'); s.append(window.R.card({ shown: v })); document.getElementById('stage').replaceChildren(s); const n = document.querySelector(q); return [n.localName, getComputedStyle(n).backgroundColor]; }, [sel, shown]);
      const hint = drawnAsOf(card, { shown: true }, heldOf(library), own).find((x) => x.id === 'btn'), asked = [{ id: 'btn', selector: sel, pseudo: hint && hint.pseudo }];
      const off = await at(false), offSeen = await drawnAsSeen(tab, asked), on = await at(true);
      // (each element forced while it is read, by its tag: the button and its host, never the card holding them)
      const named = [], send = tab.send.bind(tab);
      tab.send = (method, params) => { if (method === 'CSS.forcePseudoState' && (params.forcedPseudoClasses || []).length) named.push(send('DOM.describeNode', { nodeId: params.nodeId }).then((r) => r.node.localName)); return send(method, params); };
      const onSeen = await drawnAsSeen(tab, asked);
      tab.send = send;
      const forced = [...new Set(await Promise.all(named))].sort();
      ok('a placed native control\'s own pointer value nothing forwards, its sheet keyed on its host: read at that value where the page draws it so, forced on it and its host, never its holder',
        off[0] === 'button' && on[1] === 'rgb(255, 0, 0)' && onSeen.length === 1 && offSeen.length === 0 && JSON.stringify(forced) === '["button","ds-button"]', JSON.stringify([off, on, sel, onSeen, offSeen, forced]));
    } finally { await browser.close(); await site.close(); }
  }
}
// (review of 2026-11-28: that look holds only while the holder is at none of its pointer states: pressed, the placed
// component's own :active stands, never the hover look outranking it)
{ const fs = await import('node:fs');
  const { findChrome, launch, newPage, attach, navigate, waitFor, call, forceState } = await import('../shared/cdp.mjs');
  const { selfSiteFiles, selfMapping } = await import('./site.mjs'), { serveSite } = await import('./served.mjs');
  const { HOUSE } = await import('./to-code.mjs');
  const link = { contract: 1, component: 'Link', folder: 'link', props: { state: { type: 'enum', values: ['rest', 'hover', 'press'], default: 'rest', figmaValues: ['Rest', 'Hover', 'Press'], role: 'interaction', pointer: ['hover', 'press'], figma: 'State' } },
    anatomy: { root: { kind: 'container', layout: { direction: 'row' }, width: 10, height: 10, background: '#000000' } }, variants: [{ when: { state: 'hover' }, set: { 'root.background': '#ff0000' } }, { when: { state: 'press' }, set: { 'root.background': '#0000ff' } }] };
  const card = { contract: 1, component: 'Card', folder: 'card', props: { shown: { type: 'boolean', default: false, axis: true, figma: 'Shown' }, state: { type: 'enum', values: ['rest', 'press'], default: 'rest', role: 'interaction', pointer: ['press'], figma: 'State' } },
    anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, link: { kind: 'instance', parent: 'root', component: 'Link', with: { State: 'Rest' } } },
    variants: [{ when: { shown: true }, set: { 'link.with': { State: 'Hover' } } }, { when: { shown: true, state: 'press' }, set: { 'link.with': { State: 'Press' } } }] };
  const library = { Card: card, Link: link }, files = selfSiteFiles(library, 'card', { settingsOf: always(HOUSE) });
  const sel = selfMapping(card, { library, settings: HOUSE }).byId.link;
  if (!fs.existsSync(findChrome())) ok('Chrome is here to press a holder in (none found: install Chrome, the toolkit\'s one browser)', false);
  else {
    const browser = await launch({}), site = await serveSite(files);
    try {
      const tab = await attach(await newPage(browser.endpoint));
      await navigate(tab, `${site.url}index.html`); await waitFor(tab, '!!window.ready', { timeout: 10000 });
      await call(tab, () => { const s = document.createElement('section'); s.append(window.R.card({ shown: true })); document.getElementById('stage').replaceChildren(s); });
      const bg = () => call(tab, (q) => getComputedStyle(document.querySelector(q)).backgroundColor, sel);
      const at = await bg();
      await forceState(tab, [{ selector: '#stage section > *', pseudo: 'active' }, { selector: sel, pseudo: 'active' }]);
      const pressed = await bg();
      ok('the holder\'s look for a placed component\'s own pointer value holds at its rest alone: pressed, the placed component\'s own :active stands',
        at === 'rgb(255, 0, 0)' && pressed === 'rgb(0, 0, 255)', JSON.stringify([at, pressed]));
    } finally { await browser.close(); await site.close(); }
  }
}
// (and the sheet names it by the placed component's own settings, the reader's pseudoFor, never the holder's: two
// components of one library with pointer states of their own, the placed one's Glow at :hover, which the holder's lack)
{ const fs = await import('node:fs');
  const { findChrome, launch, newPage, attach, navigate, waitFor, call } = await import('../shared/cdp.mjs');
  const { selfSiteFiles, selfMapping } = await import('./site.mjs'), { serveSite } = await import('./served.mjs');
  const { HOUSE } = await import('./to-code.mjs');
  const GLOW = { ...HOUSE, pseudoClasses: { ...(HOUSE.pseudoClasses || {}), glow: ':hover' } };
  const link = { contract: 1, component: 'Link', folder: 'link', props: { state: { type: 'enum', values: ['rest', 'glow'], default: 'rest', figmaValues: ['Rest', 'Glow'], role: 'interaction', pointer: ['glow'], figma: 'State' } },
    anatomy: { root: { kind: 'container', layout: { direction: 'row' }, width: 10, height: 10, background: '#000000' } }, variants: [{ when: { state: 'glow' }, set: { 'root.background': '#ff0000' } }] };
  const card = { contract: 1, component: 'Card', folder: 'card', props: { shown: { type: 'boolean', default: false, axis: true, figma: 'Shown' } },
    anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, link: { kind: 'instance', parent: 'root', component: 'Link', with: { State: 'Rest' } } },
    variants: [{ when: { shown: true }, set: { 'link.with': { State: 'Glow' } } }] };
  const library = { Link: link, Card: card }, settingsOf = (f) => (f === 'link' ? GLOW : HOUSE), files = selfSiteFiles(library, 'card', { settingsOf });
  const sel = selfMapping(card, { library, settings: HOUSE }).byId.link;
  if (!fs.existsSync(findChrome())) ok('Chrome is here to draw a placed component under its own settings in (none found: install Chrome, the toolkit\'s one browser)', false);
  else {
    const browser = await launch({}), site = await serveSite(files);
    try {
      const tab = await attach(await newPage(browser.endpoint));
      await navigate(tab, `${site.url}index.html`); await waitFor(tab, '!!window.ready', { timeout: 10000 });
      const at = (shown) => call(tab, ([q, v]) => { const s = document.createElement('section'); s.append(window.R.card({ shown: v })); document.getElementById('stage').replaceChildren(s); return getComputedStyle(document.querySelector(q)).backgroundColor; }, [sel, shown]);
      const [off, on] = [await at(false), await at(true)];
      ok('a placed component\'s own pointer value is drawn by the holder\'s sheet as the placed component\'s own settings name it, the holder\'s lacking it',
        off === 'rgb(0, 0, 0)' && on === 'rgb(255, 0, 0)' && /\[data-part="link"\]:where\(:not\(:hover\)\)/.test(files['all.css']), JSON.stringify([off, on]));
    } finally { await browser.close(); await site.close(); }
  }
}
// (second review of 2026-11-28: and while the placed one is at none of its own pointer states, whatever the holder's: a
// holder with no pointer state of its own, the placed component's sheet loaded first, its own :active stands)
{ const fs = await import('node:fs');
  const { findChrome, launch, newPage, attach, navigate, waitFor, call, forceState } = await import('../shared/cdp.mjs');
  const { selfSiteFiles, selfMapping } = await import('./site.mjs'), { serveSite } = await import('./served.mjs');
  const { HOUSE } = await import('./to-code.mjs');
  const link = { contract: 1, component: 'Link', folder: 'link', props: { state: { type: 'enum', values: ['rest', 'hover', 'press'], default: 'rest', figmaValues: ['Rest', 'Hover', 'Press'], role: 'interaction', pointer: ['hover', 'press'], figma: 'State' } },
    anatomy: { root: { kind: 'container', layout: { direction: 'row' }, width: 10, height: 10, background: '#000000' } }, variants: [{ when: { state: 'hover' }, set: { 'root.background': '#ff0000' } }, { when: { state: 'press' }, set: { 'root.background': '#0000ff' } }] };
  const card = { contract: 1, component: 'Card', folder: 'card', props: { shown: { type: 'boolean', default: false, axis: true, figma: 'Shown' } },
    anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, link: { kind: 'instance', parent: 'root', component: 'Link', with: { State: 'Rest' } } },
    variants: [{ when: { shown: true }, set: { 'link.with': { State: 'Hover' } } }] };
  const library = { Link: link, Card: card }, files = selfSiteFiles(library, 'card', { settingsOf: always(HOUSE) });
  const sel = selfMapping(card, { library, settings: HOUSE }).byId.link;
  if (!fs.existsSync(findChrome())) ok('Chrome is here to press a placed component in (none found: install Chrome, the toolkit\'s one browser)', false);
  else {
    const browser = await launch({}), site = await serveSite(files);
    try {
      const tab = await attach(await newPage(browser.endpoint));
      await navigate(tab, `${site.url}index.html`); await waitFor(tab, '!!window.ready', { timeout: 10000 });
      await call(tab, () => { const s = document.createElement('section'); s.append(window.R.card({ shown: true })); document.getElementById('stage').replaceChildren(s); });
      const bg = () => call(tab, (q) => getComputedStyle(document.querySelector(q)).backgroundColor, sel);
      const at = await bg();
      await forceState(tab, [{ selector: sel, pseudo: 'active', within: '#stage section > *' }]);
      const pressed = await bg();
      ok('the holder\'s look for a placed component\'s own pointer value gives way to that one\'s own state, a holder with none of its own, its sheet after the placed one\'s',
        at === 'rgb(255, 0, 0)' && pressed === 'rgb(0, 0, 255)', JSON.stringify([at, pressed]));
    } finally { await browser.close(); await site.close(); }
  }
}
// (second review of 2026-11-28: the page asked with the placed element forced alone: a holder forced along with it would
// draw it at the holder's own state, here a fade its hover gives it, and the look the page shows go unclaimed)
{ const fs = await import('node:fs');
  const { findChrome, launch, newPage, attach, navigate, waitFor, call } = await import('../shared/cdp.mjs');
  const { selfSiteFiles, selfMapping } = await import('./site.mjs'), { serveSite } = await import('./served.mjs');
  const { HOUSE } = await import('./to-code.mjs');
  const { drawnAsSeen } = await import('./from-code.mjs');
  const link = { contract: 1, component: 'Link', folder: 'link', props: { state: { type: 'enum', values: ['rest', 'hover', 'press'], default: 'rest', figmaValues: ['Rest', 'Hover', 'Press'], role: 'interaction', pointer: ['hover', 'press'], figma: 'State' } },
    anatomy: { root: { kind: 'container', layout: { direction: 'row' }, width: 10, height: 10, background: '#000000' } }, variants: [{ when: { state: 'hover' }, set: { 'root.background': '#ff0000' } }, { when: { state: 'press' }, set: { 'root.background': '#0000ff' } }] };
  const card = { contract: 1, component: 'Card', folder: 'card', props: { shown: { type: 'boolean', default: false, axis: true, figma: 'Shown' }, state: { type: 'enum', values: ['rest', 'hover'], default: 'rest', role: 'interaction', pointer: ['hover'], figma: 'State' } },
    anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, link: { kind: 'instance', parent: 'root', component: 'Link', with: { State: 'Rest' } } },
    variants: [{ when: { shown: true }, set: { 'link.with': { State: 'Hover' } } }, { when: { state: 'hover' }, set: { 'link.opacity': 0.5 } }] };
  const library = { Link: link, Card: card }, files = selfSiteFiles(library, 'card', { settingsOf: always(HOUSE) });
  const sel = selfMapping(card, { library, settings: HOUSE }).byId.link;
  if (!fs.existsSync(findChrome())) ok('Chrome is here to ask a drawn pointer value of (none found: install Chrome, the toolkit\'s one browser)', false);
  else {
    const browser = await launch({}), site = await serveSite(files);
    try {
      const tab = await attach(await newPage(browser.endpoint));
      await navigate(tab, `${site.url}index.html`); await waitFor(tab, '!!window.ready', { timeout: 10000 });
      await call(tab, () => { const s = document.createElement('section'); s.append(window.R.card({ shown: true })); document.getElementById('stage').replaceChildren(s); });
      // (each element the page is asked to force, recorded by its backend id, which outlives a refetch of the document:
      // the placed element's alone, which releasing forces once more before it clears it, shared/cdp.mjs releaseStates)
      const asked = [], send = tab.send.bind(tab);
      tab.send = (method, params) => { if (method === 'CSS.forcePseudoState' && (params.forcedPseudoClasses || []).length) asked.push(send('DOM.describeNode', { nodeId: params.nodeId }).then((r) => r.node.backendNodeId)); return send(method, params); };
      const seen = await drawnAsSeen(tab, [{ id: 'link', selector: sel, pseudo: 'hover' }]);
      // (2026-12-24, a third review: a placed component's pointer focus was asked with keyboard focus beside it)
      const classes = new Set(), sent = tab.send;
      tab.send = (method, params) => { if (method === 'CSS.forcePseudoState') for (const p of params.forcedPseudoClasses || []) classes.add(p); return sent(method, params); };
      await drawnAsSeen(tab, [{ id: 'link', selector: sel, pseudo: 'focus', plain: true }]);
      tab.send = sent;
      ok('a placed component\'s pointer focus is asked by itself, where it draws keyboard focus apart', [...classes].join() === 'focus', [...classes]);
      tab.send = send;
      const forced = new Set(await Promise.all(asked));
      ok('a placed component\'s drawn pointer value is asked with it forced alone, never its holder with it', seen.length === 1 && forced.size === 1, JSON.stringify([seen, forced.size]));
      // 2026-11-29: a finite animation still running 3 s after the state is forced fails the read, never measured mid-way
      // (the error was swallowed and the look read as it stood); an endless one is no wait
      const spin = (iterations) => call(tab, (n) => { document.getAnimations().forEach((a) => a.cancel()); document.querySelector('section').animate([{ opacity: 1 }, { opacity: 0.5 }], { duration: 10000, iterations: n === 'endless' ? Infinity : n }); }, iterations);
      await spin(1);
      const slow = await drawnAsSeen(tab, [{ id: 'link', selector: sel, pseudo: 'hover' }]).then(() => null, (e) => e);
      await spin('endless');
      const endless = await drawnAsSeen(tab, [{ id: 'link', selector: sel, pseudo: 'hover' }]).then(() => null, (e) => e);
      ok('…an animation still running 3 s after the state is forced fails the read, naming the state', slow && /hover on .*an animation still ran after 3 s/.test(slow.message), slow && slow.message);
      ok('…an endless one does not', endless === null || !/animation still ran/.test(endless.message), endless && endless.message);
    } finally { await browser.close(); await site.close(); }
  }
}
// 2026-12-18, a definition tooltip's item at Hover while shown: the holder draws a part of it at that look through the
// placed component's own custom property, which its :hover rule reads with the look as its fallback, so forced the
// property goes and the look stays; only the computed look is compared, a custom property alone drawing nothing
// (css-variables-1 §2)
{ const fs = await import('node:fs');
  const { findChrome, launch, newPage, attach, navigate, waitFor, call } = await import('../shared/cdp.mjs');
  const { selfSiteFiles, selfMapping } = await import('./site.mjs'), { serveSite } = await import('./served.mjs');
  const { HOUSE } = await import('./to-code.mjs');
  const { drawnAsSeen } = await import('./from-code.mjs');
  const term = { contract: 1, component: 'Term', folder: 'term', props: { state: { type: 'enum', values: ['rest', 'hover'], default: 'rest', figmaValues: ['Rest', 'Hover'], role: 'interaction', pointer: ['hover'], figma: 'State' } },
    anatomy: { root: { kind: 'container', layout: { direction: 'column' } }, mark: { kind: 'graphic', parent: 'root', width: 10, height: 2, background: '#000000' } }, variants: [{ when: { state: 'hover' }, set: { 'mark.background': '#ff0000' } }] };
  const tip = { contract: 1, component: 'Tip', folder: 'tip', props: { shown: { type: 'boolean', default: false, axis: true, figma: 'Shown' } },
    anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, term: { kind: 'instance', parent: 'root', component: 'Term', with: { State: 'Rest' } } },
    variants: [{ when: { shown: true }, set: { 'term.with': { State: 'Hover' } } }] };
  const library = { Term: term, Tip: tip }, files = selfSiteFiles(library, 'tip', { settingsOf: always(HOUSE) });
  const sel = selfMapping(tip, { library, settings: HOUSE }).byId.term;
  if (!fs.existsSync(findChrome())) ok('Chrome is here to ask a drawn pointer value of (none found: install Chrome, the toolkit\'s one browser)', false);
  else {
    const browser = await launch({}), site = await serveSite(files);
    try {
      const tab = await attach(await newPage(browser.endpoint));
      await navigate(tab, `${site.url}index.html`); await waitFor(tab, '!!window.ready', { timeout: 10000 });
      const at = (shown) => call(tab, (s0) => { const s = document.createElement('section'); s.append(window.R.tip({ shown: s0 })); document.getElementById('stage').replaceChildren(s); }, shown);
      await at(true);
      const viaProp = /:not\(:hover\)[^{]*\{\s*--ds-term__mark__/.test(files['all.css']);
      const on = await drawnAsSeen(tab, [{ id: 'term', selector: sel, pseudo: 'hover' }]);
      await at(false);
      const off = await drawnAsSeen(tab, [{ id: 'term', selector: sel, pseudo: 'hover' }]);
      ok('a part of a placed component drawn at its pointer look through its own custom property reads as that value; at rest it does not', viaProp && on.length === 1 && off.length === 0, JSON.stringify([viaProp, on, off]));
    } finally { await browser.close(); await site.close(); }
  }
}

passed();
