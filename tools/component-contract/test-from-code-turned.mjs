#!/usr/bin/env node
// tools/component-contract/from-code.mjs, read in Chrome: turned, stretched and scaled parts, drawn shapes, props and vectors (test-from-code.mjs holds the pure parts).
import './fixtures/own-lock.mjs';
import { isDeepStrictEqual } from 'node:util';
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import { ok, passed } from './fixtures/drawn-offline.mjs';
import { within } from './fixtures/cases.mjs';
import { put, at4 } from './fixtures/page-stand-ins.mjs';
import { stackBox as box } from '../shared/fixtures/placed.mjs';
import { itself } from '../shared/fixtures/answers.mjs';

import { sameAsRead } from './rules.mjs';
import { asFigma, declaredKeys, shareOf, stretchedLength } from './from-code.mjs';
import { toCss } from './to-code.mjs';

// (third review of 2026-11-28: the self leg reads that copy once: a wrapper the sheet hides holds nothing drawn)
{ const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path'), { spawnSync } = await import('node:child_process');
  const { findChrome } = await import('../shared/cdp.mjs');
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'turned-copy-')), repo = path.join(home, 'p'), comps = path.join(repo, 'figma-design-system', 'snapshot', 'components');
  try {
    put(path.join(repo, 'snapshot.config.json'), { toolkit: path.resolve(import.meta.dirname, '..', '..'), project: 'p', paths: { tokens: 'figma-design-system/snapshot/tokens.json', components: 'figma-design-system/snapshot/components', styles: 'styles', graphics: false } });
    put(path.join(repo, 'styles', '_tokens.scss'), ':root { --x: 0; }\n');
    put(path.join(repo, 'figma-design-system', 'snapshot', 'tokens.json'), {});
    put(path.join(repo, 'figma-design-system', 'design-system-context.md'), `# p\n\n\`\`\`json audit-settings\n${JSON.stringify({ language: 'en-US', libraries: { K: { name: 'P', code: { parity: { tiers: ['Light'] } } } } })}\n\`\`\`\n\n\`\`\`json snapshot-routing\n${JSON.stringify({ repo, files: { library: [{ key: 'K', roles: ['tokens', 'components'] }] } })}\n\`\`\`\n`);
    put(path.join(comps, 'tag', 'contract.json'), { contract: 1, component: 'Tag', props: { on: { type: 'boolean', default: false, axis: true, figma: 'On' } }, anatomy: { root: { kind: 'container', layout: { direction: 'row' }, width: 40, height: 10, background: '#000000' } }, variants: [{ when: { on: true }, set: { 'root.background': '#ff0000' } }] });
    put(path.join(comps, 'tag', 'figma.json'), { name: 'Tag', id: '1:2', page: 'P', description: '', props: { On: { type: 'VARIANT', values: ['False', 'True'], default: 'False' } }, key: 'k2', default: { name: 'On=False', type: 'COMPONENT', w: 40, h: 10, sizing: 'FIXED/FIXED', children: [] }, variants: [{ name: 'On=False' }, { name: 'On=True' }] });
    put(path.join(comps, 'card', 'contract.json'), { contract: 1, component: 'Card', props: { state: { type: 'enum', values: ['rest', 'hover'], default: 'rest', role: 'interaction', pointer: ['hover'], figma: 'State' } }, anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, tag: { kind: 'instance', parent: 'root', component: 'Tag', rotation: 90, width: 40, height: 10, with: { On: 'False' } } }, variants: [{ when: { state: 'hover' }, set: { 'tag.with': { On: 'True' } } }] });
    put(path.join(comps, 'card', 'figma.json'), { name: 'Card', id: '1:1', page: 'P', description: '', props: { State: { type: 'VARIANT', values: ['Rest', 'Hover'], default: 'Rest' } }, key: 'k1', default: { name: 'State=Rest', type: 'COMPONENT', w: 10, h: 40, sizing: 'HUG/HUG', children: [{ name: 'Tag', type: 'INSTANCE', w: 10, h: 40, rotation: 90, component: 'Tag' }] }, variants: [{ name: 'State=Rest' }, { name: 'State=Hover' }] });
    if (!fs.existsSync(findChrome())) ok('Chrome is here to read a turned copy in (none found: install Chrome, the toolkit\'s one browser)', false);
    else {
      const r = spawnSync(process.execPath, [new URL('./from-code.mjs', import.meta.url).pathname, '--project', 'p', 'card', '--self'], { encoding: 'utf8', env: { ...process.env, TOOLKIT_PROJECTS_ROOT: home, TOOLKIT_READ_CACHE: 'off' } });
      const out = path.join(repo, 'figma-design-system', 'round-trip', 'self', 'from-code', 'card.json');
      const ids = fs.existsSync(out) ? Object.keys(JSON.parse(fs.readFileSync(out, 'utf8')).contract.anatomy) : null;
      ok('the self leg reads a pointer state\'s copy turned a quarter once: the copy hidden at its wrapper is not drawn', r.status === 0 && JSON.stringify(ids) === '["root","tag"]', JSON.stringify([r.status, ids, r.stderr.slice(-300)]));
    }
  } finally { fs.rmSync(home, { recursive: true, force: true }); }
}
// 2026-12-17, S2 B1: a placed component turned a quarter and stretched between its parent's insets keeps its own size on
// that axis, as derive keeps it (QUARTER): a vertical slider's row of stops, 354 by 4 turned 90 and stretched top to
// bottom, was read with no height. Its sheet states it as CSS does: both insets and an auto size in a parent of a written
// length (CSS 2.2 §10.6.4), so the reader reads that room less both insets, confirmed by the box it renders (stretchedLength);
// one unturned and stretched still says no size on that axis, as derive drops it.
{ const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path'), { spawnSync } = await import('node:child_process');
  const { findChrome } = await import('../shared/cdp.mjs');
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'turned-stretch-')), repo = path.join(home, 'p'), comps = path.join(repo, 'figma-design-system', 'snapshot', 'components');
  try {
    put(path.join(repo, 'snapshot.config.json'), { toolkit: path.resolve(import.meta.dirname, '..', '..'), project: 'p', paths: { tokens: 'figma-design-system/snapshot/tokens.json', components: 'figma-design-system/snapshot/components', styles: 'styles', graphics: false } });
    put(path.join(repo, 'styles', '_tokens.scss'), ':root { --x: 0; }\n');
    put(path.join(repo, 'figma-design-system', 'snapshot', 'tokens.json'), {});
    put(path.join(repo, 'figma-design-system', 'design-system-context.md'), `# p\n\n\`\`\`json audit-settings\n${JSON.stringify({ language: 'en-US', libraries: { K: { name: 'P', code: { parity: { tiers: ['Light'] } } } } })}\n\`\`\`\n\n\`\`\`json snapshot-routing\n${JSON.stringify({ repo, files: { library: [{ key: 'K', roles: ['tokens', 'components'] }] } })}\n\`\`\`\n`);
    put(path.join(comps, 'dots', 'contract.json'), { contract: 1, component: 'Dots', props: { on: { type: 'boolean', default: false, axis: true, figma: 'On' } }, anatomy: { root: { kind: 'container', layout: { direction: 'row' }, width: 100, height: 4, background: '#000000' } }, variants: [{ when: { on: true }, set: { 'root.background': '#ff0000' } }] });
    put(path.join(comps, 'dots', 'figma.json'), { name: 'Dots', id: '1:2', page: 'P', description: '', props: { On: { type: 'VARIANT', values: ['False', 'True'], default: 'False' } }, key: 'k2', default: { name: 'On=False', type: 'COMPONENT', w: 100, h: 4, sizing: 'FIXED/FIXED', children: [] }, variants: [{ name: 'On=False' }, { name: 'On=True' }] });
    put(path.join(comps, 'bare', 'contract.json'), { contract: 1, component: 'Bare', props: {}, anatomy: { root: { kind: 'container', width: 100, height: 6, background: '#0000ff' } }, variants: [] });
    put(path.join(comps, 'bare', 'figma.json'), { name: 'Bare', id: '1:3', page: 'P', description: '', props: {}, key: 'k3', default: { name: 'Bare', type: 'COMPONENT', w: 100, h: 6, sizing: 'FIXED/FIXED', children: [] } });
    const turned = { kind: 'instance', parent: 'root', order: 0, component: 'Dots', with: { On: 'False' }, position: 'absolute', rotation: 90, width: 354, height: 4, absolute: { x: 20, y: 0, end: -330, bottom: 350 }, constraints: { horizontal: 'center', vertical: 'stretch' } };
    const flat = { kind: 'instance', parent: 'root', order: 1, component: 'Dots', with: { On: 'False' }, position: 'absolute', height: 4, absolute: { x: 0, y: 20, end: 0, bottom: 330 }, constraints: { horizontal: 'stretch', vertical: 'min' } };
    // (and one turned the other way, stretched across: its own width the insets leave, 30 between 10 and 4 in 44)
    const across = { kind: 'instance', parent: 'root', order: 2, component: 'Dots', with: { On: 'False' }, position: 'absolute', rotation: -90, width: 30, height: 4, absolute: { x: 10, y: 100, end: 4 }, constraints: { horizontal: 'stretch', vertical: 'min' } };
    // (and one as high as what it holds, pinned across: its sheet says fit-content, a menu under its field)
    const holds = { kind: 'instance', parent: 'root', order: 3, component: 'Bare', position: 'absolute', height: 'hug', absolute: { x: 0, y: 40, end: 0 }, constraints: { horizontal: 'stretch', vertical: 'min' } };
    put(path.join(comps, 'rail', 'contract.json'), { contract: 1, component: 'Rail', props: { on: { type: 'boolean', default: false, axis: true, figma: 'On' } }, anatomy: { root: { kind: 'container', width: 44, height: 354, background: '#ffffff' }, turned, flat, across, holds }, variants: [{ when: { on: true }, set: { 'root.background': '#eeeeee' } }] });
    put(path.join(comps, 'rail', 'figma.json'), { name: 'Rail', id: '1:1', page: 'P', description: '', props: { On: { type: 'VARIANT', values: ['False', 'True'], default: 'False' } }, key: 'k1', default: { name: 'On=False', type: 'COMPONENT', w: 44, h: 354, sizing: 'FIXED/FIXED', children: [{ name: 'Turned', type: 'INSTANCE', w: 354, h: 4, rotation: 90, component: 'Dots' }, { name: 'Flat', type: 'INSTANCE', w: 44, h: 4, component: 'Dots' }, { name: 'Across', type: 'INSTANCE', w: 30, h: 4, rotation: -90, component: 'Dots' }, { name: 'Holds', type: 'INSTANCE', w: 44, h: 6, component: 'Bare' }] }, variants: [{ name: 'On=False' }, { name: 'On=True' }] });
    if (!fs.existsSync(findChrome())) ok('Chrome is here to read a turned, stretched part in (none found: install Chrome, the toolkit\'s one browser)', false);
    else {
      const r = spawnSync(process.execPath, [new URL('./from-code.mjs', import.meta.url).pathname, '--project', 'p', 'rail', '--self'], { encoding: 'utf8', env: { ...process.env, TOOLKIT_PROJECTS_ROOT: home, TOOLKIT_READ_CACHE: 'off' } });
      const out = path.join(repo, 'figma-design-system', 'round-trip', 'self', 'from-code', 'rail.json');
      const j = fs.existsSync(out) ? JSON.parse(fs.readFileSync(out, 'utf8')) : null, a = j ? j.contract.anatomy : {};
      ok('a placed component turned a quarter and stretched by its insets keeps its own size on that axis, read from the sheet; one unturned and stretched says none there',
        r.status === 0 && a.turned && a.turned.height === 4 && a.turned.width === 354 && a.turned.constraints && a.turned.constraints.vertical === 'stretch' && a.flat && a.flat.width === undefined && a.flat.height === 4 && a.across && a.across.width === 30 && a.across.height === 4 && a.across.constraints && a.across.constraints.horizontal === 'stretch'
        && !(j.assisted || {})['design-hug'] && !(j.assisted || {})['design-size'],
        JSON.stringify([r.status, a.turned, a.flat, a.across, j && j.assisted, r.stderr.slice(-400)]));
      // (a menu under its field was read hugging on the design's word though its sheet wrote fit-content, 2026-12-23)
      ok('a placed component out of the flow whose sheet writes fit-content hugs by the code\'s own word, the design not asked',
        r.status === 0 && a.holds && a.holds.height === 'hug' && !JSON.stringify((j.assisted || {})['design-hug'] || []).includes('holds'), JSON.stringify([a.holds, j && j.assisted]));
      // 2026-12-17 (report 143b6516): drawn in a placed wrapper now (to-code placedTurn), its point and far edges read
      // back as derive writes them, by its own sizes (turnedBack), and its sizes from the wrapper's, swapped
      ok('…a placed part turned in its wrapper reads back its point and far edges as the contract states them, by its own sizes',
        r.status === 0 && (await import('node:util')).isDeepStrictEqual(a.turned.absolute, turned.absolute) && (await import('node:util')).isDeepStrictEqual(a.across.absolute, across.absolute),
        JSON.stringify([a.turned.absolute, a.across.absolute, a.across.constraints]));
    }
  } finally { fs.rmSync(home, { recursive: true, force: true }); }
}
// 2026-12-18 (review of ca5a9a57): a frame placed absolute and pinned top and bottom writes no length; a part scaled
// inside it (50% of it, 25% down) resolves against the room its insets leave, 100.123 less 3.3 and 4.4, never the box
// Chrome rounds it to: its point read off that room, 23.11 of the contract's 23.106, not 23.09 off the box (writtenRoom)
{ const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path'), { spawnSync } = await import('node:child_process');
  const { findChrome } = await import('../shared/cdp.mjs');
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'stretch-room-')), repo = path.join(home, 'p'), comps = path.join(repo, 'figma-design-system', 'snapshot', 'components');
  try {
    put(path.join(repo, 'snapshot.config.json'), { toolkit: path.resolve(import.meta.dirname, '..', '..'), project: 'p', paths: { tokens: 'figma-design-system/snapshot/tokens.json', components: 'figma-design-system/snapshot/components', styles: 'styles', graphics: false } });
    put(path.join(repo, 'styles', '_tokens.scss'), ':root { --x: 0; }\n');
    put(path.join(repo, 'figma-design-system', 'snapshot', 'tokens.json'), {});
    put(path.join(repo, 'figma-design-system', 'design-system-context.md'), `# p\n\n\`\`\`json audit-settings\n${JSON.stringify({ language: 'en-US', libraries: { K: { name: 'P', code: { parity: { tiers: ['Light'] } } } } })}\n\`\`\`\n\n\`\`\`json snapshot-routing\n${JSON.stringify({ repo, files: { library: [{ key: 'K', roles: ['tokens', 'components'] }] } })}\n\`\`\`\n`);
    const room = 100.123 - 3.3 - 4.4;
    const frame = { kind: 'container', parent: 'root', order: 0, position: 'absolute', width: 10, height: room, absolute: { x: 4, y: 3.3, end: 30, bottom: 4.4 }, constraints: { horizontal: 'min', vertical: 'stretch' }, background: '#00ff00' };
    const line = { kind: 'container', parent: 'frame', order: 0, position: 'absolute', width: 2, height: room / 2, absolute: { x: 4, y: room / 4, end: 4, bottom: room / 4 }, constraints: { horizontal: 'min', vertical: 'scale' }, background: '#ff0000' };
    put(path.join(comps, 'rail', 'contract.json'), { contract: 1, component: 'Rail', props: { on: { type: 'boolean', default: false, axis: true, figma: 'On' } }, anatomy: { root: { kind: 'container', width: 44, height: 100.123, background: '#ffffff' }, frame, 'frame/line': line }, variants: [{ when: { on: true }, set: { 'root.background': '#eeeeee' } }] });
    put(path.join(comps, 'rail', 'figma.json'), { name: 'Rail', id: '1:1', page: 'P', description: '', props: { On: { type: 'VARIANT', values: ['False', 'True'], default: 'False' } }, key: 'k1', default: { name: 'On=False', type: 'COMPONENT', w: 44, h: 100.123, sizing: 'FIXED/FIXED', children: [{ name: 'Frame', type: 'FRAME', w: 10, h: room, children: [{ name: 'Line', type: 'RECTANGLE', w: 2, h: room / 2 }] }] }, variants: [{ name: 'On=False' }, { name: 'On=True' }] });
    if (!fs.existsSync(findChrome())) ok('Chrome is here to read a part inside a stretched frame in (none found: install Chrome, the toolkit\'s one browser)', false);
    else {
      const r = spawnSync(process.execPath, [new URL('./from-code.mjs', import.meta.url).pathname, '--project', 'p', 'rail', '--self'], { encoding: 'utf8', env: { ...process.env, TOOLKIT_PROJECTS_ROOT: home, TOOLKIT_READ_CACHE: 'off' } });
      const out = path.join(repo, 'figma-design-system', 'round-trip', 'self', 'from-code', 'rail.json');
      const j = fs.existsSync(out) ? JSON.parse(fs.readFileSync(out, 'utf8')) : null, a = j ? j.contract.anatomy : {}, l = a['frame/line'] || {};
      ok('a part scaled inside a frame stretched between two insets, in a positioned parent, resolves its share against the room the insets leave, not the frame\'s rounded box',
        r.status === 0 && a.frame && Math.abs(a.frame.height - room) < 0.005 && (a.frame.constraints || {}).vertical === 'stretch' && l.absolute && l.absolute.y === +(room / 4).toFixed(2) && Math.abs(l.height - room / 2) < 0.005,
        JSON.stringify([r.status, a.frame, l, r.stderr.slice(-400)]));
    }
  } finally { fs.rmSync(home, { recursive: true, force: true }); }
}
// 2026-12-17 (report c0995e3f): a placed part turned a quarter and scaled is drawn in its placed wrapper, the wrapper's
// insets and size shares of the parent: read back, its own sizes from the wrapper's, swapped (its length the share of
// the parent's written length, shareOf), its point and far edge as the contract states them (and the far edge a scaled
// part's reading adds, centredEdges, by its own height as derive writes one: 354 - 27 - 4). And one turned in every
// combination but scaled only in one (On=True), whose wrapper is no box elsewhere (display: contents): there it places
// itself and reads back as the contract states it, its constraints in each
{ const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path'), { spawnSync } = await import('node:child_process'), { isDeepStrictEqual } = await import('node:util');
  const { findChrome } = await import('../shared/cdp.mjs');
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'turned-scale-')), repo = path.join(home, 'p'), comps = path.join(repo, 'figma-design-system', 'snapshot', 'components');
  try {
    put(path.join(repo, 'snapshot.config.json'), { toolkit: path.resolve(import.meta.dirname, '..', '..'), project: 'p', paths: { tokens: 'figma-design-system/snapshot/tokens.json', components: 'figma-design-system/snapshot/components', styles: 'styles', graphics: false } });
    put(path.join(repo, 'styles', '_tokens.scss'), ':root { --x: 0; }\n');
    put(path.join(repo, 'figma-design-system', 'snapshot', 'tokens.json'), {});
    put(path.join(repo, 'figma-design-system', 'design-system-context.md'), `# p\n\n\`\`\`json audit-settings\n${JSON.stringify({ language: 'en-US', libraries: { K: { name: 'P', code: { parity: { tiers: ['Light'] } } } } })}\n\`\`\`\n\n\`\`\`json snapshot-routing\n${JSON.stringify({ repo, files: { library: [{ key: 'K', roles: ['tokens', 'components'] }] } })}\n\`\`\`\n`);
    const scaled = { kind: 'container', parent: 'root', order: 0, position: 'absolute', rotation: 90, width: 300, height: 4, absolute: { x: 20, y: 27, end: -276 }, constraints: { horizontal: 'center', vertical: 'scale' }, background: '#ff0000' };
    const late = { kind: 'container', parent: 'root', order: 1, position: 'absolute', rotation: 90, width: 100, height: 4, absolute: { x: 4, y: 20, end: -60 }, constraints: { horizontal: 'max', vertical: 'min' }, background: '#0000ff' };
    put(path.join(comps, 'rail', 'contract.json'), { contract: 1, component: 'Rail', props: { on: { type: 'boolean', default: false, axis: true, figma: 'On' } }, anatomy: { root: { kind: 'container', width: 44, height: 354, background: '#ffffff' }, scaled, late }, variants: [{ when: { on: true }, set: { 'late.constraints': { horizontal: 'max', vertical: 'scale' } } }] });
    put(path.join(comps, 'rail', 'figma.json'), { name: 'Rail', id: '1:1', page: 'P', description: '', props: { On: { type: 'VARIANT', values: ['False', 'True'], default: 'False' } }, key: 'k1', default: { name: 'On=False', type: 'COMPONENT', w: 44, h: 354, sizing: 'FIXED/FIXED', children: [{ name: 'Scaled', type: 'RECTANGLE', w: 300, h: 4, rotation: 90 }, { name: 'Late', type: 'RECTANGLE', w: 100, h: 4, rotation: 90 }] }, variants: [{ name: 'On=False' }, { name: 'On=True' }] });
    if (!fs.existsSync(findChrome())) ok('Chrome is here to read a turned, scaled part in (none found: install Chrome, the toolkit\'s one browser)', false);
    else {
      const r = spawnSync(process.execPath, [new URL('./from-code.mjs', import.meta.url).pathname, '--project', 'p', 'rail', '--self'], { encoding: 'utf8', env: { ...process.env, TOOLKIT_PROJECTS_ROOT: home, TOOLKIT_READ_CACHE: 'off' } });
      const out = path.join(repo, 'figma-design-system', 'round-trip', 'self', 'from-code', 'rail.json');
      const j = fs.existsSync(out) ? JSON.parse(fs.readFileSync(out, 'utf8')) : null, a = j ? j.contract.anatomy : {}, vs = j ? j.contract.variants || [] : [];
      ok('a placed part turned a quarter and scaled reads back from its wrapper its own sizes, its point and far edge, and its constraints, as the contract states them',
        r.status === 0 && a.scaled && a.scaled.width === 300 && a.scaled.height === 4 && isDeepStrictEqual(a.scaled.absolute, { ...scaled.absolute, bottom: 323 }) && isDeepStrictEqual(a.scaled.constraints, scaled.constraints),
        JSON.stringify([r.status, a.scaled, r.stderr.slice(-400)]));
      ok('…one whose wrapper this combination does not draw places itself and is read so; scaled in the other, its constraints read there',
        a.late && isDeepStrictEqual(a.late.absolute, late.absolute) && a.late.width === 100 && a.late.height === 4 && isDeepStrictEqual(a.late.constraints, late.constraints)
        && vs.some((v) => v.when && v.when.on === true && isDeepStrictEqual((v.set || {})['late.constraints'], { horizontal: 'max', vertical: 'scale' })),
        JSON.stringify([a.late, vs]));
    }
  } finally { fs.rmSync(home, { recursive: true, force: true }); }
}
// 2026-12-17 (report 143b6516): a part placed out of the flow, turned a quarter and stretched top to bottom (a vertical
// slider's row of stops, 354 by 4 turned 90 in a 44 by 354 box) is stretched by Figma on its parent's axes: made 100
// taller, its length grows to 454 and its thickness stays 4 (figma-fact:turned-stretch-grows-length). Drawn in Chrome
// from the sheet and the markup to-code and to-markup write, made taller and wider, it stands where Figma's box does: 4
// wide at 20, from the top to the bottom, its length the parent's. Insets on the unturned box (the sheet before) grew
// its thickness instead, as a transform lays out nothing (css-transforms-1 §3, https://www.w3.org/TR/css-transforms-1/).
{ const fs = await import('node:fs');
  const { findChrome, launch, newPage, attach, navigate, call } = await import('../shared/cdp.mjs');
  const { BASE } = await import('./to-code.mjs');
  const stops = { kind: 'container', parent: 'root', order: 0, position: 'absolute', rotation: 90, width: 354, height: 4, absolute: { x: 20, y: 0, end: -330, bottom: 350 }, constraints: { horizontal: 'center', vertical: 'stretch' }, background: '#ff0000' };
  // (and one turned the other way, stretched across: its thickness then the wrapper's width, 4 between 10 and 30 in 44)
  const across = { kind: 'container', parent: 'root', order: 1, position: 'absolute', rotation: -90, width: 30, height: 4, absolute: { x: 10, y: 100, end: 4 }, constraints: { horizontal: 'stretch', vertical: 'min' }, background: '#0000ff' };
  const c = { contract: 1, component: 'Rail', props: {}, anatomy: { root: { kind: 'container', width: 44, height: 354, layout: { direction: 'column', gap: 0 } }, stops, across }, variants: [] };
  const naming = { kind: 'class', prefix: 'ds-', part: '__' }, css = toCss(c, 'rail', { naming });
  if (!fs.existsSync(findChrome())) ok('Chrome is here to draw a turned, stretched part in (none found: install Chrome, the toolkit\'s one browser)', false);
  else {
    const browser = await launch({});
    try {
      const tab = await attach(await newPage(browser.endpoint));
      // (the markup as to-markup draws it, each turned part in its wrapper: the self-read case above reads it so)
      await navigate(tab, `data:text/html,${encodeURIComponent(`<!doctype html><style>body{margin:0}${BASE}${css}</style><div class="ds-rail"><div data-turn="stops"><div class="ds-rail__stops"></div></div><div data-turn="across"><div class="ds-rail__across"></div></div></div>`)}`);
      const got = await call(tab, () => { const p = document.querySelector('.ds-rail'), box = (q) => { const r = document.querySelector(q).getBoundingClientRect(), o = p.getBoundingClientRect(); return [r.left - o.left, r.top - o.top, r.width, r.height].map((v) => Math.round(v * 100) / 100); };
        const out = { design: [box('.ds-rail__stops'), box('.ds-rail__across')] };
        p.style.blockSize = '454px'; p.style.inlineSize = '64px'; out.resized = [box('.ds-rail__stops'), box('.ds-rail__across')];
        return out; });
      // covers to-code: constraint-stretch
      ok('a placed part turned a quarter and stretched stands where Figma\'s box does, and grows its length with the parent, never its thickness',
        JSON.stringify(got.design) === JSON.stringify([[20, 0, 4, 354], [10, 100, 4, 30]]) && JSON.stringify(got.resized) === JSON.stringify([[30, 0, 4, 454], [10, 100, 24, 30]]), JSON.stringify(got));
    } finally { await browser.close(); }
  }
}
// 2026-12-17 (report c0995e3f): every constraint of a layer turned a quarter acts on its turned box on its parent's axes
// (figma-fact:turned-constraints-on-parent-axes): a row of stops 300 by 4 turned 90 at 20, 27 in a 44 by 354 box, centred
// across and scaled top to bottom, in an instance made 64 by 454 stands at 30, 34.63, 4 by 384.75 (27 and 300 scaled by
// 454/354); stretched instead, 4 by 400 at 30, 27. Turned by one variant (an orientation) and scaled or stretched by
// another (a fit), Chrome draws the combination's sheet so, within the 1/64 px it lays out in
{ const fs = await import('node:fs');
  const { findChrome, launch, newPage, attach, navigate, call } = await import('../shared/cdp.mjs');
  const { BASE } = await import('./to-code.mjs');
  const stops = { kind: 'container', parent: 'root', order: 0, position: 'absolute', width: 'fill', height: 4, absolute: { x: 0, y: 20, end: 0, bottom: 20 }, constraints: { horizontal: 'stretch', vertical: 'center' }, background: '#ff0000' };
  const props = { orientation: { type: 'enum', values: ['horizontal', 'vertical'], default: 'horizontal', figma: 'Orientation' }, fit: { type: 'enum', values: ['hug', 'fill'], default: 'hug', figma: 'Fit' } };
  const rail = (vertical) => ({ contract: 1, component: 'Rail', props, anatomy: { root: { kind: 'container', layout: { direction: 'row' }, width: 354, height: 44 }, stops },
    variants: [{ when: { orientation: 'vertical' }, set: { 'root.layout': { direction: 'column' }, 'root.width': 44, 'root.height': 354, 'stops.rotation': 90, 'stops.width': 300, 'stops.height': 4, 'stops.absolute': { x: 20, y: 27, end: -276, bottom: 323 }, 'stops.constraints': { horizontal: 'center', vertical: 'min' } } },
      { when: { fit: 'fill' }, set: { 'stops.constraints': { horizontal: 'center', vertical } } }] });
  if (!fs.existsSync(findChrome())) ok('Chrome is here to draw a turned, scaled part in (none found: install Chrome, the toolkit\'s one browser)', false);
  else {
    const browser = await launch({});
    try {
      const tab = await attach(await newPage(browser.endpoint));
      const drawnAt = async (vertical) => {
        const css = toCss(rail(vertical), 'rail', { naming: { kind: 'class', prefix: 'ds-', part: '__' } });
        await navigate(tab, `data:text/html,${encodeURIComponent(`<!doctype html><style>body{margin:0}${BASE}${css}</style><div class="ds-rail" data-orientation="vertical" data-fit="fill"><div data-turn="stops"><div class="ds-rail__stops"></div></div></div>`)}`);
        return call(tab, () => { const p = document.querySelector('.ds-rail'), box = () => { const r = document.querySelector('.ds-rail__stops').getBoundingClientRect(), o = p.getBoundingClientRect(); return [r.left - o.left, r.top - o.top, r.width, r.height]; };
          const design = box(); p.style.blockSize = '454px'; p.style.inlineSize = '64px'; return { design, resized: box() }; });
      };
      const near = (a, b) => a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) <= 1 / 64 + 0.005);
      const sc = await drawnAt('scale'), st = await drawnAt('stretch'), f = 454 / 354;
      // covers to-code: constraint-scale
      ok('a placed part turned by one variant and scaled by another stands where Figma\'s turned box does, and scales its length with the parent, never its thickness',
        near(sc.design, [20, 27, 4, 300]) && near(sc.resized, [30, 27 * f, 4, 300 * f]), JSON.stringify(sc));
      ok('…stretched by the other, it grows its length by the parent\'s growth', near(st.design, [20, 27, 4, 300]) && near(st.resized, [30, 27, 4, 400]), JSON.stringify(st));
    } finally { await browser.close(); }
  }
}
// 2026-11-29: on the self leg a drawing is read from the page's own markup (drawnShape): an ellipse and a rectangle drawn
// as empty aria-hidden boxes come back graphics with no assist, the rectangle named by its structure; a fixed root, which to-code
// writes at 100% of its host, fills the room, so its canvas is the room's, still borrowed
{ const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path'), { spawnSync } = await import('node:child_process');
  const { findChrome } = await import('../shared/cdp.mjs');
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'drawn-shape-')), repo = path.join(home, 'p'), comps = path.join(repo, 'figma-design-system', 'snapshot', 'components');
  try {
    put(path.join(repo, 'snapshot.config.json'), { toolkit: path.resolve(import.meta.dirname, '..', '..'), project: 'p', paths: { tokens: 'figma-design-system/snapshot/tokens.json', components: 'figma-design-system/snapshot/components', styles: 'styles', graphics: false } });
    put(path.join(repo, 'styles', '_tokens.scss'), ':root { --x: 0; }\n');
    put(path.join(repo, 'figma-design-system', 'snapshot', 'tokens.json'), {});
    put(path.join(repo, 'figma-design-system', 'design-system-context.md'), `# p\n\n\`\`\`json audit-settings\n${JSON.stringify({ language: 'en-US', libraries: { K: { name: 'P', code: { parity: { tiers: ['Light'] } } } } })}\n\`\`\`\n\n\`\`\`json snapshot-routing\n${JSON.stringify({ repo, files: { library: [{ key: 'K', roles: ['tokens', 'components'] }] } })}\n\`\`\`\n`);
    put(path.join(comps, 'marks', 'contract.json'), { contract: 1, component: 'Marks', props: { on: { type: 'boolean', default: false, axis: true, figma: 'On' } }, anatomy: { root: { kind: 'container', layout: { direction: 'row', gap: 4 }, width: 40, height: 10, background: '#ffffff' }, dot: { kind: 'graphic', shape: 'ellipse', parent: 'root', order: 0, width: 8, height: 8, background: '#000000' }, bar: { kind: 'graphic', shape: 'rectangle', parent: 'root', order: 1, width: 10, height: 4, background: '#ff0000' } }, variants: [{ when: { on: true }, set: { 'root.background': '#eeeeee' } }] });
    put(path.join(comps, 'marks', 'figma.json'), { name: 'Marks', id: '1:1', page: 'P', description: '', props: { On: { type: 'VARIANT', values: ['False', 'True'], default: 'False' } }, key: 'k1', default: { name: 'On=False', type: 'COMPONENT', w: 40, h: 10, sizing: 'FIXED/FIXED', children: [{ name: 'Dot', type: 'ELLIPSE', w: 8, h: 8 }, { name: 'Bar', type: 'RECTANGLE', w: 10, h: 4 }] }, variants: [{ name: 'On=False' }, { name: 'On=True' }] });
    if (!fs.existsSync(findChrome())) ok('Chrome is here to read drawn shapes in (none found: install Chrome, the toolkit\'s one browser)', false);
    else {
      const r = spawnSync(process.execPath, [new URL('./from-code.mjs', import.meta.url).pathname, '--project', 'p', 'marks', '--self'], { encoding: 'utf8', env: { ...process.env, TOOLKIT_PROJECTS_ROOT: home, TOOLKIT_READ_CACHE: 'off' } });
      const out = path.join(repo, 'figma-design-system', 'round-trip', 'self', 'from-code', 'marks.json');
      const j = fs.existsSync(out) ? JSON.parse(fs.readFileSync(out, 'utf8')) : null, a = j ? j.contract.anatomy : {};
      // covers from-code: vector-shape
      // (2026-12-11, S2 NG-b: a root laid out at a drawn width is written at it, so its width is its own sheet's and nothing
      // is taken from the room it is read in)
      ok('the self leg reads an empty aria-hidden ellipse and rectangle as graphics from the page, the rectangle by its structure, borrowing nothing of either; a root at its drawn width takes nothing from the room',
        r.status === 0 && a.dot && a.dot.kind === 'graphic' && a.dot.shape === 'ellipse' && a.bar && a.bar.kind === 'graphic' && a.bar.shape === 'rectangle'
        && !(j.assisted || {})['design-shape'] && !(j.assisted || {})['design-kind'] && !(j.assisted || {})['design-room'] && a.root.width === 40,
        JSON.stringify([r.status, a.dot, a.bar, a.root && a.root.width, j && j.assisted, r.stderr.slice(-300)]));
    }
  } finally { fs.rmSync(home, { recursive: true, force: true }); }
}
// (review of 2026-11-29: on the self leg a prop's design name, isBold where the convention says Is bold, is read from the
// module's label end to end: declared as prop-names, never in assisted)
{ const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path'), { spawnSync } = await import('node:child_process');
  const { findChrome } = await import('../shared/cdp.mjs');
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'prop-names-')), repo = path.join(home, 'p'), comps = path.join(repo, 'figma-design-system', 'snapshot', 'components');
  try {
    put(path.join(repo, 'snapshot.config.json'), { toolkit: path.resolve(import.meta.dirname, '..', '..'), project: 'p', paths: { tokens: 'figma-design-system/snapshot/tokens.json', components: 'figma-design-system/snapshot/components', styles: 'styles', graphics: false } });
    put(path.join(repo, 'styles', '_tokens.scss'), ':root { --x: 0; }\n');
    put(path.join(repo, 'figma-design-system', 'snapshot', 'tokens.json'), {});
    put(path.join(repo, 'figma-design-system', 'design-system-context.md'), `# p\n\n\`\`\`json audit-settings\n${JSON.stringify({ language: 'en-US', libraries: { K: { name: 'P', code: { parity: { tiers: ['Light'] } } } } })}\n\`\`\`\n\n\`\`\`json snapshot-routing\n${JSON.stringify({ repo, files: { library: [{ key: 'K', roles: ['tokens', 'components'] }] } })}\n\`\`\`\n`);
    put(path.join(comps, 'pill', 'contract.json'), { contract: 1, component: 'Pill', props: { isBold: { type: 'boolean', default: false, axis: true, figmaValues: ['false', 'true'], figma: 'isBold' } }, anatomy: { root: { kind: 'container', layout: { direction: 'row' }, width: 40, height: 10, background: '#000000' } }, variants: [{ when: { isBold: true }, set: { 'root.background': '#ff0000' } }] });
    put(path.join(comps, 'pill', 'figma.json'), { name: 'Pill', id: '1:1', page: 'P', description: '', props: { isBold: { type: 'VARIANT', values: ['false', 'true'], default: 'false' } }, key: 'k1', default: { name: 'isBold=false', type: 'COMPONENT', w: 40, h: 10, sizing: 'FIXED/FIXED', children: [] }, variants: [{ name: 'isBold=false' }, { name: 'isBold=true' }] });
    if (!fs.existsSync(findChrome())) ok('Chrome is here to read a prop\'s name from the module in (none found: install Chrome, the toolkit\'s one browser)', false);
    else {
      const r = spawnSync(process.execPath, [new URL('./from-code.mjs', import.meta.url).pathname, '--project', 'p', 'pill', '--self'], { encoding: 'utf8', env: { ...process.env, TOOLKIT_PROJECTS_ROOT: home, TOOLKIT_READ_CACHE: 'off' } });
      const out = path.join(repo, 'figma-design-system', 'round-trip', 'self', 'from-code', 'pill.json');
      const j = fs.existsSync(out) ? JSON.parse(fs.readFileSync(out, 'utf8')) : null;
      ok('the self leg names a prop from the module\'s label: declared prop-names, nothing assisted by joined-names',
        r.status === 0 && j && j.asFigma.props.isBold && j.asFigma.props.isBold.figma === 'isBold' && (j.declared || []).includes('prop-names') && !(j.assisted || {})['joined-names']
        && !Object.values(j.assisted || {}).flat().some((f) => /^props\.isBold\.figma$/.test(f)),
        JSON.stringify([r.status, j && j.asFigma.props, j && j.declared, j && j.assisted, r.stderr.slice(-300)]));
    }
  } finally { fs.rmSync(home, { recursive: true, force: true }); }
}
// 2026-12-19: a text whose fills stack (an opaque one under a translucent token) is written by css.mjs as background
// layers clipped to its glyphs (browser-fact:background-clip-text-unprefixed) and read back as that fill list, bottom
// up, each named by its token: no row on its colour
{ const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path'), { spawnSync } = await import('node:child_process');
  const { findChrome } = await import('../shared/cdp.mjs'), { face } = await import('./fixtures/face.mjs');
  const { roundTrip } = await import('./to-figma.mjs');
  const { derive } = createRequire(import.meta.url)('./derive.cjs');
  const spec = { name: 'Hint', id: '9:9', props: {}, variants: [{ name: 'Hint', type: 'COMPONENT', w: 200, h: 30, layout: 'HORIZONTAL', pad: [0, 0, 0, 0], gap: 0, align: 'MIN/MIN', sizing: 'HUG/HUG', children: [{ type: 'TEXT', name: 'Label', text: 'Helper text', w: 150, h: 26, x: 0, y: 0, textStyle: 'literal', fontSize: 20, fills: ['#d9d9d9', '#16161640'] }] }] };
  if (!fs.existsSync(findChrome())) ok('Chrome is here to read a text whose fills stack (none found: install Chrome, the toolkit\'s one browser)', false);
  else {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'text-fills-')), repo = path.join(home, 'p'), comps = path.join(repo, 'figma-design-system', 'snapshot', 'components');
      try {
      put(path.join(repo, 'snapshot.config.json'), { toolkit: path.resolve(import.meta.dirname, '..', '..'), project: 'p', paths: { tokens: 'figma-design-system/snapshot/tokens.json', components: 'figma-design-system/snapshot/components', styles: 'styles', stylesheets: ['styles/fonts.css'], graphics: false } });
      put(path.join(repo, 'styles', '_tokens.scss'), ':root { --text-disabled: #16161640; }\n');
      put(path.join(repo, 'styles', 'fonts.css'), '@font-face { font-family: "Kit Sans"; src: url(kit.ttf); }\n'); put(path.join(repo, 'styles', 'kit.ttf'), face('Kit Sans'));
      put(path.join(repo, 'figma-design-system', 'snapshot', 'tokens.json'), { collections: { Text: { modes: ['Light'], values: { Light: { 'Text/disabled': '#16161640' } } } }, textStyles: [] });
      put(path.join(repo, 'figma-design-system', 'design-system-context.md'), `# p\n\n\`\`\`json audit-settings\n${JSON.stringify({ language: 'en-US', libraries: { K: { name: 'P', code: { parity: { tiers: ['Light'] } } } } })}\n\`\`\`\n\n\`\`\`json snapshot-routing\n${JSON.stringify({ repo, files: { library: [{ key: 'K', roles: ['tokens', 'components'] }] } })}\n\`\`\`\n`);
      const contract = derive(spec);
      const [, t] = Object.entries(contract.anatomy).find(([, e]) => e.kind === 'text');
      t.typography = 'literal 20/26 regular Kit Sans'; t.color = ['#d9d9d9', 'Text/disabled'];
      put(path.join(comps, 'hint', 'contract.json'), contract); put(path.join(comps, 'hint', 'figma.json'), spec);
      const r = spawnSync(process.execPath, [new URL('./from-code.mjs', import.meta.url).pathname, '--project', 'p', 'hint', '--self'], { encoding: 'utf8', env: { ...process.env, TOOLKIT_PROJECTS_ROOT: home, TOOLKIT_READ_CACHE: 'off' } });
      const out = path.join(repo, 'figma-design-system', 'round-trip', 'self', 'from-code', 'hint.json');
      const got = fs.existsSync(out) ? JSON.parse(fs.readFileSync(out, 'utf8')).asFigma : null;
      const label = got && Object.values(got.anatomy).find((e) => e.kind === 'text'), rows = got ? roundTrip(contract, got, { layoutUnit: true }).rows : null;
      // covers from-code: text-fill
      ok('the self leg reads a text whose fills stack, written as background layers clipped to its glyphs, back as the fill list in its token: no row on its colour',
        r.status === 0 && !!label && Array.isArray(label.color) && label.color.length === 2 && label.color[1] === 'Text/disabled' && /^(#d9d9d9|rgba?\(217, 217, 217(, 1)?\))$/i.test(label.color[0]) && !rows.some((x) => /^label\.(color|background)$/.test(x.at)),
        JSON.stringify([r.status, label, rows, r.stderr.slice(-600)]));
    } finally { fs.rmSync(home, { recursive: true, force: true }); }
  }
}
// 2026-11-30: on the self leg a prop the markup renames off an HTML attribute's name (title as titleOption; type, no
// attribute of a <div>, keeps its own) is keyed by the contract key the module's label says (declaredKeys), a derive key beside it (showType, named type) left,
// and a graphic the sheet sizes as a share of its icon (5.7 of 16, which Chrome renders 5.6875) is read at that share
// (shareOf): declared prop-keys, nothing assisted by joined-prop or design-size, end to end
{ const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path'), { spawnSync } = await import('node:child_process');
  const { findChrome } = await import('../shared/cdp.mjs');
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'prop-keys-')), repo = path.join(home, 'p'), comps = path.join(repo, 'figma-design-system', 'snapshot', 'components');
  try {
    put(path.join(repo, 'snapshot.config.json'), { toolkit: path.resolve(import.meta.dirname, '..', '..'), project: 'p', paths: { tokens: 'figma-design-system/snapshot/tokens.json', components: 'figma-design-system/snapshot/components', styles: 'styles', graphics: false } });
    put(path.join(repo, 'styles', '_tokens.scss'), ':root { --x: 0; }\n');
    put(path.join(repo, 'figma-design-system', 'snapshot', 'tokens.json'), {});
    put(path.join(repo, 'figma-design-system', 'design-system-context.md'), `# p\n\n\`\`\`json audit-settings\n${JSON.stringify({ language: 'en-US', libraries: { K: { name: 'P', code: { parity: { tiers: ['Light'] } } } } })}\n\`\`\`\n\n\`\`\`json snapshot-routing\n${JSON.stringify({ repo, files: { library: [{ key: 'K', roles: ['tokens', 'components'] }] } })}\n\`\`\`\n`);
    put(path.join(comps, 'fold', 'contract.json'), { contract: 1, component: 'Fold', props: { title: { type: 'boolean', default: true, figma: 'Title', shows: ['bar'] }, showType: { type: 'boolean', default: true, figma: 'type', shows: ['chevron'] }, title_2: { type: 'boolean', default: true, figma: 'Title', shows: ['chevron'] }, type: { type: 'enum', values: ['plain', 'loud'], default: 'plain', axis: true, figmaValues: ['Plain', 'Loud'], figma: 'Type' }, bare: { type: 'boolean', figma: 'Bare' } },
      anatomy: { root: { kind: 'container', layout: { direction: 'row' }, width: 40, height: 16, background: '#000000' }, bar: { kind: 'container', parent: 'root', order: 0, width: 8, height: 16, background: '#00ff00' },
        chevron: { kind: 'container', parent: 'root', order: 1, width: 16, height: 16 }, dot: { kind: 'container', parent: 'root', order: 2, width: 14.666667, height: 13.333333, background: '#0000ff' }, speck: { kind: 'container', parent: 'root', order: 3, width: 0.001, height: 16 }, 'chevron/vector': { kind: 'graphic', parent: 'chevron', order: 0, width: 10, height: 5.7, absolute: { x: 3, y: 5.3 }, constraints: { horizontal: 'scale', vertical: 'scale' }, background: '#ffffff' } },
      variants: [{ when: { type: 'loud' }, set: { 'root.background': '#ff0000' } }, { when: { bare: true }, set: { 'root.background': '#00ff00' } }] });
    put(path.join(comps, 'fold', 'figma.json'), { name: 'Fold', id: '1:1', page: 'P', description: '', props: { 'Title#1:0': { type: 'BOOLEAN', default: true }, 'type#2:0': { type: 'BOOLEAN', default: true }, 'Title#3:0': { type: 'BOOLEAN', default: true }, Type: { type: 'VARIANT', values: ['Plain', 'Loud'], default: 'Plain' } }, key: 'k1', default: { name: 'Type=Plain', type: 'COMPONENT', w: 40, h: 16, sizing: 'FIXED/FIXED', children: [{ name: 'Bar', type: 'FRAME', w: 8, h: 16 }, { name: 'Chevron', type: 'FRAME', w: 16, h: 16, children: [{ name: 'Vector', type: 'VECTOR', w: 10, h: 5.7 }] }, { name: 'Dot', type: 'FRAME', w: 14.666667, h: 13.333333 }, { name: 'Speck', type: 'FRAME', w: 0.001, h: 16 }] }, variants: [{ name: 'Type=Plain' }, { name: 'Type=Loud' }] });
    if (!fs.existsSync(findChrome())) ok('Chrome is here to key a renamed prop and size a shared graphic in (none found: install Chrome, the toolkit\'s one browser)', false);
    else {
      const r = spawnSync(process.execPath, [new URL('./from-code.mjs', import.meta.url).pathname, '--project', 'p', 'fold', '--self'], { encoding: 'utf8', env: { ...process.env, TOOLKIT_PROJECTS_ROOT: home, TOOLKIT_READ_CACHE: 'off' } });
      const out = path.join(repo, 'figma-design-system', 'round-trip', 'self', 'from-code', 'fold.json');
      const j = fs.existsSync(out) ? JSON.parse(fs.readFileSync(out, 'utf8')) : null;
      const v = j && j.asFigma.anatomy['chevron/vector'];
      ok('the self leg keys a prop renamed off an HTML attribute\'s name by the contract key its label says: declared prop-keys, nothing assisted by joined-prop; a derive key beside it whose name camel-cases to another\'s (showType, named type) stays, and one derive numbered (a second Title\'s title_2) is read under its own key',
        r.status === 0 && j && j.asFigma.props.type && j.asFigma.props.type.code === 'type' && j.asFigma.props.title && j.asFigma.props.title.code === 'titleOption' && j.asFigma.props.showType && j.asFigma.props.showType.code === 'showType' && j.asFigma.props.title_2 && j.asFigma.props.title_2.code === 'title_2' && j.asFigma.props.title_2.figma === 'Title'
        && (j.declared || []).includes('prop-keys') && !(j.assisted || {})['joined-prop'],
        JSON.stringify([r.status, j && j.asFigma.props, j && j.declared, j && j.assisted, r.stderr.slice(-400)]));
      // (a boolean the contract states no default for: a render starts it at off, which is no default of its)
      const bare = j && j.asFigma.props.bare;
      ok('the self leg reads a boolean its contract gives no default with none, in the shaped contract and the reading, and says so; one with a default keeps it',
        !!bare && bare.type === 'boolean' && !('default' in bare) && !('undefaulted' in bare) && (j.notes || []).filter((x) => /^bare: the contract states no default for it/.test(x)).length === 1
        && j.asFigma.props.title.default === true && !(j.notes || []).some((x) => /^title.*states no default/.test(x))
        && j.asFigma.variants.some((v) => v.when.bare === true && v.set['root.background'] === 'rgba(0, 255, 0, 1)') && !j.asFigma.variants.some((v) => v.when.bare === false),
        JSON.stringify([r.status, bare, j && j.notes, j && Object.keys(j), j && j.asFigma.variants, r.stderr.slice(-300)]));
      // covers from-code: css-percent-size
      ok('the self leg reads a graphic the sheet sizes as a share of its icon at that share (5.7 of 16, not the 5.69 Chrome lays it out at): nothing assisted by design-size',
        !!v && v.height === 5.7 && v.width === 10 && !(j.assisted || {})['design-size'], JSON.stringify([v, j && j.assisted]));
      // 2026-12-10: a library retaken at six decimals; its sheet writes 14.666667 as 0.9166666688rem, which Chrome serves at
      // six significant digits, 0.916667rem (probed 2026-12-11)
      const dot = j && j.asFigma.anatomy.dot;
      ok('the self leg keeps a written size as Chrome serves it (14.666672 of 0.916667rem), never the design\'s 14.666667 in its place: nothing assisted by design-size',
        !!dot && dot.width === 14.666672 && dot.height === 13.333328 && !(j.assisted || {})['design-size'], JSON.stringify([dot, j && j.assisted]));
      // 2026-12-11: a Figma frame 0.001 wide, written 0.0000625rem, which Chrome serialises 6.25e-05rem
      const speck = j && j.asFigma.anatomy.speck;
      ok('the self leg reads a frame 0.001 wide, its length serialised in scientific notation (6.25e-05rem), as that width: nothing assisted by design-size',
        !!speck && speck.width === 0.001 && speck.height === 16 && !(j.assisted || {})['design-size'], JSON.stringify([speck, j && j.assisted]));
    }
  } finally { fs.rmSync(home, { recursive: true, force: true }); }
}
// 2026-12-11 (S2 F21): a vector's corners rounded vertex by vertex are drawn as arcs in its clip and read back as its
// vertices and radii (rules.mjs roundPaths, unroundPaths); and a part placed and sized as a share of a parent of a
// six-decimal size is read at that share of the parent as its sheet writes it, never of the parent's two-decimal reading
// nor the box Chrome lays out in 1/64 px against a block laid out so too (a spotlight's lightning, 31.304611 read 31.28,
// 38.621063 read 38.59, design-size taking the design's)
{ const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path'), { spawnSync } = await import('node:child_process');
  const { findChrome } = await import('../shared/cdp.mjs');
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'vector-geometry-')), repo = path.join(home, 'p'), comps = path.join(repo, 'figma-design-system', 'snapshot', 'components');
  try {
    put(path.join(repo, 'snapshot.config.json'), { toolkit: path.resolve(import.meta.dirname, '..', '..'), project: 'p', paths: { tokens: 'figma-design-system/snapshot/tokens.json', components: 'figma-design-system/snapshot/components', styles: 'styles', graphics: false } });
    put(path.join(repo, 'styles', '_tokens.scss'), ':root { --x: 0; }\n');
    put(path.join(repo, 'figma-design-system', 'snapshot', 'tokens.json'), {});
    put(path.join(repo, 'figma-design-system', 'design-system-context.md'), `# p\n\n\`\`\`json audit-settings\n${JSON.stringify({ language: 'en-US', libraries: { K: { name: 'P', code: { parity: { tiers: ['Light'] } } } } })}\n\`\`\`\n\n\`\`\`json snapshot-routing\n${JSON.stringify({ repo, files: { library: [{ key: 'K', roles: ['tokens', 'components'] }] } })}\n\`\`\`\n`);
    const tri = [{ windingRule: 'NONZERO', data: 'M 7.5 0 L 15 9 L 0 9 L 7.5 0 Z' }];
    put(path.join(comps, 'bolt', 'contract.json'), { contract: 1, component: 'Bolt', props: {},
      anatomy: { root: { kind: 'container', layout: { direction: 'row' }, width: 64, height: 48, background: '#000000' }, frame: { kind: 'container', parent: 'root', order: 0, width: 37.338863, height: 39.231953 },
        'frame/speck': { kind: 'graphic', parent: 'frame', order: 0, width: 0.286924, height: 0.491484, absolute: { x: 0, y: 31.304611 }, constraints: { horizontal: 'scale', vertical: 'scale' }, background: '#ffffff' },
        'frame/mid': { kind: 'graphic', parent: 'frame', order: 2, width: 0.792776, height: 1.655045, absolute: { x: 0.850063, y: 37.576912 }, constraints: { horizontal: 'scale', vertical: 'scale' }, background: '#ffffff' },
        'frame/tall': { kind: 'graphic', parent: 'frame', order: 1, width: 23.667158, height: 38.621063, absolute: { x: 13.671704, y: 0 }, constraints: { horizontal: 'scale', vertical: 'scale' }, background: '#ffffff' },
        carat: { kind: 'graphic', parent: 'root', order: 1, width: 15, height: 9, radius: 'mixed', vertexRadii: [[7.5, 0, 1]], paths: tri, background: '#ffffff' } }, variants: [] });
    put(path.join(comps, 'bolt', 'figma.json'), { name: 'Bolt', id: '1:1', page: 'P', description: '', props: {}, key: 'k1', default: { name: 'Bolt', type: 'COMPONENT', w: 64, h: 48, sizing: 'FIXED/FIXED', children: [{ name: 'Frame', type: 'FRAME', w: 37.338863, h: 39.231953, children: [{ name: 'Speck', type: 'VECTOR', w: 0.286924, h: 0.491484 }, { name: 'Tall', type: 'VECTOR', w: 23.667158, h: 38.621063 }, { name: 'Mid', type: 'VECTOR', w: 0.792776, h: 1.655045 }] }, { name: 'Carat', type: 'VECTOR', w: 15, h: 9, radius: 'mixed', vertexRadii: [[7.5, 0, 1]], paths: tri }] }, variants: [] });
    if (!fs.existsSync(findChrome())) ok('Chrome is here to read a vector\'s rounded corners and a share of a six-decimal parent in (none found: install Chrome, the toolkit\'s one browser)', false);
    else {
      const r = spawnSync(process.execPath, [new URL('./from-code.mjs', import.meta.url).pathname, '--project', 'p', 'bolt', '--self'], { encoding: 'utf8', env: { ...process.env, TOOLKIT_PROJECTS_ROOT: home, TOOLKIT_READ_CACHE: 'off' } });
      const out = path.join(repo, 'figma-design-system', 'round-trip', 'self', 'from-code', 'bolt.json');
      const j = fs.existsSync(out) ? JSON.parse(fs.readFileSync(out, 'utf8')) : null, a = (j && j.asFigma.anatomy) || {};
      // (a clip's numbers come back as Chrome keeps them, single precision: the vertex to a ten-thousandth)
      // covers to-code,from-code: vector-shape
      ok('the self leg reads a vector\'s corners rounded vertex by vertex back off the arcs its clip draws: its vertices and radii, its radius mixed, its paths the design\'s',
        r.status === 0 && !!a.carat && JSON.stringify(a.carat.vertexRadii) === '[[7.5,0,1]]' && a.carat.radius === 'mixed' && JSON.stringify(at4(a.carat.paths)) === JSON.stringify(tri), JSON.stringify([r.status, a.carat, r.stderr.slice(-400)]));
      // covers from-code: css-percent-size
      ok('the self leg reads a part placed and sized as a share of a six-decimal parent at that share of the parent as written: its point and size kept as read, the design\'s to the compare (sameAsRead), never written in their place, nothing assisted by design-size',
        !!a['frame/speck'] && !!a['frame/tall'] && sameAsRead(a['frame/speck'].absolute.y, 31.304611) && a['frame/tall'].height === 38.62 && a['frame/speck'].height === 0.49 && !!a['frame/mid'] && a['frame/mid'].height === 1.66
        && [[a['frame/tall'].height, 38.621063], [a['frame/speck'].height, 0.491484], [a['frame/mid'].height, 1.655045]].every(([x, y]) => sameAsRead(x, y)) && !(j.assisted || {})['design-size'],
        JSON.stringify([a['frame/speck'], a['frame/tall'], a['frame/mid'], j && j.assisted]));
    }
  } finally { fs.rmSync(home, { recursive: true, force: true }); }
}

passed();
