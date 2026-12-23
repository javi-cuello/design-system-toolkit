#!/usr/bin/env node
// tools/shared/facts.mjs: which toolkit files rest on Figma's or the browser's mechanics, and what a trailer names.
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { facing, trailerIds, settled, KINDS } from './facts.mjs';

let n = 0;
const ok = (name, cond, why = '') => { n++; assert.ok(cond, `${name}${why ? `\n${why}` : ''}`); console.log('ok', name); };
ok('the translation, the snapshot\'s spec, a plugin\'s code, a probe and the store face Figma by their path',
  ['tools/component-contract/to-figma.mjs', 'tools/component-contract/rules.mjs', 'tools/component-contract/rules-paint.mjs', 'tools/component-contract/oracle-figma.mjs', 'tools/component-contract/eval.mjs',
    'tools/snapshot/spec.cjs', 'plugins/design-system-snapshot/code.js', 'tools/component-contract/probes/ring-stroke-corner-grows.mjs',
    'tools/component-contract/figma-facts.json'].every((f) => facing(f).includes('figma')));
ok('the code side, its driver and its store face the browser by their path',
  ['tools/component-contract/from-code.mjs', 'tools/component-contract/to-code.mjs', 'tools/component-contract/to-markup.mjs', 'tools/component-contract/oracle-dom.mjs',
    'tools/shared/cdp.mjs', 'tools/component-contract/browser-facts.json'].every((f) => facing(f).includes('browser')));
// 2026-12-22 (from-code, eval and to-markup split into parts): a part faces what its entry file faces, by its path alone
{ const dir = 'tools/component-contract/', kinds = (f) => facing(dir + f).join();
  const parts = readdirSync(new URL('../component-contract/', import.meta.url)).filter((f) => /^(from-code|eval|to-markup)-[a-z-]+\.mjs$/.test(f));
  const off = parts.filter((f) => kinds(f) !== kinds(`${/^(from-code|eval|to-markup)/.exec(f)[0]}.mjs`));
  ok('each part of a split file faces what the file it was cut from faces', parts.length > 0 && !off.length, off.join(' ')); }
ok('any other script faces Figma when it calls the Plugin API or REST, or cites a fact',
  facing('skills/x/scripts/walk.js', 'const n = await figma.getNodeByIdAsync(id);').join() === 'figma'
  && facing('tools/y/read.mjs', "fetch('https://api.figma.com/v1/files/' + key)").join() === 'figma'
  && facing('tools/y/z.mjs', '// the plain radius (figma-fact:smoothing-capped-by-side)').join() === 'figma');
ok('…and the browser when it drives a page from Node or cites a fact',
  facing('tools/y/m.mjs', "import { launch } from '../shared/cdp.mjs';").join() === 'browser'
  && facing('tools/y/m.mjs', "await send('Runtime.evaluate', { expression })").join() === 'browser'
  && facing('tools/y/m.mjs', '// (browser-fact:outline-zero-radius-stays-square)').join() === 'browser');
ok('a test, a fixture, a document, a vendored file and a page measuring itself face nothing',
  facing('tools/component-contract/test-contract.mjs', 'figma.currentPage').length === 0
  && facing('tools/component-contract/fixtures/a.mjs', 'figma.currentPage').length === 0
  && facing('tools/component-contract/README.md', 'figma-fact:smoothing-capped-by-side').length === 0
  && facing('tools/ui-check/vendor/axe.min.js', "send('Runtime.evaluate')").length === 0
  && facing('tools/docs-site/src/dashboard/ask.js', 'el.getBoundingClientRect()').length === 0
  && facing('tools/y/plain.mjs', 'const a = 1;').length === 0);
{ const F = [{ id: 'seen', status: 'checked' }, { id: 'thought', status: 'believed' }, { id: 'from-seen', status: 'derived', from: ['seen'] }, { id: 'twice', status: 'derived', from: ['from-seen', 'seen'] },
    { id: 'bare', status: 'derived' }, { id: 'from-thought', status: 'derived', from: ['seen', 'thought'] }, { id: 'from-none', status: 'derived', from: ['no-such'] }, { id: 'round', status: 'derived', from: ['back'] }, { id: 'back', status: 'derived', from: ['round'] }];
  ok('a derived fact is settled by the settled facts it names, never by its label', F.filter((f) => settled(f, F)).map((f) => f.id).join() === 'seen,from-seen,twice'); }
ok('a trailer names ids, bare or cited, around a note in brackets; none names none',
  trailerIds('ring-stroke-corner-grows, figma-fact:hug-ignores-bound-size (added)').join() === 'ring-stroke-corner-grows,hug-ignores-bound-size'
  && trailerIds('none — a rename') === null && trailerIds('').length === 0);
ok('a route named in a comment, or the citation form a message writes (<id>), faces nothing (review, 2026-12-18)',
  facing('tools/y/a.js', '// `figma_execute` runs the scanner\nconst a = 1;').length === 0
  && facing('tools/y/h.mjs', 'const msg = `cite it (figma-fact:<id>)`;').length === 0
  && facing('tools/y/c.mjs', '/* the plain radius (browser-fact:outline-zero-radius-stays-square) */').join() === 'browser');
ok('a bare none names nothing and gives no why; a note after a dash is no id (review, 2026-12-18)',
  trailerIds('none').length === 0 && trailerIds('none-x').length === 0 && trailerIds('none - a rename') === null
  && trailerIds('alpha — relied on').join() === 'alpha' && trailerIds('alpha, beta -- both read').join() === 'alpha,beta');
ok('each kind names its trailer, store and citation', KINDS.figma.trailer === 'Figma-facts' && KINDS.browser.trailer === 'Browser-facts'
  && KINDS.browser.store === 'tools/component-contract/browser-facts.json' && KINDS.browser.cite === 'browser-fact');
console.log(`${n}/${n} passed`);
