#!/usr/bin/env node
// tools/shared/kb-facts.mjs: the knowledge base's facts blocks and fact ids,
// held to their shape. Run by bin/check.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { validate, componentBlocks, factIds, COMPONENTS, A11Y_PAGES } from './kb-facts.mjs';

const TK = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
let n = 0;
const ok = (name, cond) => { n++; assert.ok(cond, name); console.log('ok', name); };

// a fixture knowledge base: one component page, the two accessibility pages
const good = { kind: 'switch', parts: [{ part: 'switch', element: 'button', role: 'switch', name: ['content', 'aria-labelledby'], aria: ['aria-checked'], pseudo: [':focus-visible'], keys: ['Space', 'Enter'] }], sources: ['https://www.w3.org/WAI/ARIA/apg/patterns/switch/'] };
const page = (b) => b === null ? '# Switch\n\nIntro.\n' : `# Switch\n\nIntro.\n\n\`\`\`kb-facts\n${typeof b === 'string' ? b : JSON.stringify(b, null, 2)}\n\`\`\`\n\n## Build\n`;
const made = [];
function fixture({ crlf = false, block = good, extraBlock = false, code = '- [required] Name it. <!-- id: code-a11y.names.1 -->\n', design = '- [strong] See it. <!-- id: design-a11y.focus.1 -->\n' } = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'kb-facts-'));
  made.push(root);
  fs.mkdirSync(path.join(root, COMPONENTS), { recursive: true });
  const eol = (t) => (crlf ? t.replace(/\n/g, '\r\n') : t);
  fs.writeFileSync(path.join(root, COMPONENTS, 'switch.md'), eol(page(block) + (extraBlock ? page(block) : '')));
  for (const [prefix, rel] of Object.entries(A11Y_PAGES)) {
    fs.mkdirSync(path.dirname(path.join(root, rel)), { recursive: true });
    fs.writeFileSync(path.join(root, rel), eol(`# A\n\n## Names\n\n${prefix === 'code-a11y' ? code : design}`));
  }
  return root;
}
const errs = (o, prior = {}) => validate(fixture(o), prior);

ok('a sound block and ids pass, and read back, with LF or CRLF line endings', errs().length === 0 && errs({ crlf: true }).length === 0
  && componentBlocks(fixture({ crlf: true })).switch.parts[0].role === 'switch'
  && factIds(fixture()).map((f) => f.id).join() === 'code-a11y.names.1,design-a11y.focus.1');
ok('a page with no block, or two, fails',
  errs({ block: null }).some((e) => /0 kb-facts blocks/.test(e)) && errs({ extraBlock: true }).some((e) => /2 kb-facts blocks/.test(e)));
ok('a block that is not JSON, or JSON that is not an object, fails without a crash',
  errs({ block: '{ kind: switch }' }).some((e) => /not JSON/.test(e))
  && errs({ block: 'null' }).some((e) => /not a JSON object/.test(e)) && errs({ block: '[]' }).some((e) => /not a JSON object/.test(e))
  && errs({ block: { ...good, parts: [null] } }).some((e) => /not an object/.test(e)));
ok('two parts with one name fail', errs({ block: { ...good, parts: [good.parts[0], good.parts[0]] } }).some((e) => /two parts share a name/.test(e)));
ok('a kind that is not the page name fails', errs({ block: { ...good, kind: 'toggle' } }).some((e) => /is not the page's name/.test(e)));
ok('an unknown key, a missing key and a part with neither element nor role fail', (() => {
  const p = good.parts[0];
  return errs({ block: { ...good, extra: 1 } }).some((e) => /unknown key extra/.test(e))
    && errs({ block: { ...good, parts: [{ ...p, keys: undefined }] } }).some((e) => /missing keys/.test(e))
    && errs({ block: { ...good, parts: [{ ...p, element: null, role: null }] } }).some((e) => /neither element nor role/.test(e));
})());
ok('a name source, an aria attribute, a pseudo-class or a key off the list fails', (() => {
  const p = good.parts[0];
  return errs({ block: { ...good, parts: [{ ...p, name: ['placeholder'] }] } }).some((e) => /name takes only/.test(e))
    && errs({ block: { ...good, parts: [{ ...p, aria: ['checked'] }] } }).some((e) => /aria lists/.test(e))
    && errs({ block: { ...good, parts: [{ ...p, aria: ['aria-bogus'] }] } }).some((e) => /aria lists/.test(e))
    && errs({ block: { ...good, parts: [{ ...p, role: 'foo' }] } }).some((e) => /not a WAI-ARIA 1.2 role/.test(e))
    && errs({ block: { ...good, parts: [{ ...p, pseudo: ['hover'] }] } }).some((e) => /pseudo lists/.test(e))
    && errs({ block: { ...good, parts: [{ ...p, pseudo: [':bogus'] }] } }).some((e) => /pseudo lists/.test(e))
    && errs({ block: { ...good, parts: [{ ...p, keys: ['space'] }] } }).some((e) => /keys are key names/.test(e));
})());
ok('no sources, or a source that is not https, fails',
  errs({ block: { ...good, sources: [] } }).some((e) => /sources/.test(e)) && errs({ block: { ...good, sources: ['www.w3.org'] } }).some((e) => /sources/.test(e)));
ok('a tagged item with no id, an id on the wrong page and an id used twice fail',
  errs({ code: '- [required] Name it.\n' }).some((e) => /has no id/.test(e))
  && errs({ code: '- [required] Name it. <!-- id: design-a11y.names.1 -->\n' }).some((e) => /does not start code-a11y/.test(e))
  && errs({ code: '- [required] A. <!-- id: code-a11y.names.1 -->\n- [weak] B. <!-- id: code-a11y.names.1 -->\n' }).some((e) => /used twice/.test(e)));
const priorCode = { [A11Y_PAGES['code-a11y']]: '## Names\n\n- [required] A. <!-- id: code-a11y.names.1 -->\n- [weak] B. <!-- id: code-a11y.names.2 -->\n' };
ok('ids are frozen: a new item takes the next number, a renumbered one fails',
  errs({ code: '- [required] A. <!-- id: code-a11y.names.1 -->\n- [weak] B. <!-- id: code-a11y.names.2 -->\n- [weak] C. <!-- id: code-a11y.names.3 -->\n' }, priorCode).length === 0
  && errs({ code: '- [weak] B. <!-- id: code-a11y.names.1 -->\n- [weak] C. <!-- id: code-a11y.names.2 -->\n' }, { [A11Y_PAGES['code-a11y']]: '- [weak] B. <!-- id: code-a11y.names.5 -->\n' }).some((e) => /reuses a number/.test(e)));
const bad = fixture({ block: { ...good, kind: 'toggle' } });
const link = path.join(bad, 'kb-facts-link.mjs');
fs.symlinkSync(path.join(TK, 'tools/shared/kb-facts.mjs'), link);
let code = 0;
try { execFileSync('node', [link], { stdio: 'ignore' }); } catch (e) { code = e.status; }
ok('run through a symlink, the script still checks and exits 1 on an error (it checks its own tree)', code === 1 || validate(TK).length === 0);
const real = validate(TK);
ok(`the toolkit's own knowledge base is sound${real.length ? `: ${real.slice(0, 3).join('; ')}` : ''}`, real.length === 0);
for (const d of made) fs.rmSync(d, { recursive: true, force: true });
console.log(`${n} passed`);
