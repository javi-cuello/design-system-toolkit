#!/usr/bin/env node
// tools/shared/kb-facts.mjs: the knowledge base's facts blocks and fact ids,
// held to their shape. Run by bin/check.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { validate, ariaSplit, componentBlocks, factIds, unresolved, ariaRoles, wcagCriteria, COMPONENTS, A11Y_PAGES, componentKinds, kindOf, kindRow, implicitRole, kbConstant, variants, layersOf, statesOf } from './kb-facts.mjs';
import { axeStandards } from '../ui-check/axe-standards.mjs';

const TK = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
let n = 0;
const ok = (name, cond) => { n++; assert.ok(cond, name); console.log('ok', name); };

// a fixture knowledge base: one component page, the two accessibility pages
const good = { kind: 'switch', parts: [{ part: 'switch', element: 'button', role: 'switch', name: ['content', 'aria-labelledby'], aria: ['aria-checked'], pseudo: [':focus-visible'], keys: ['Space', 'Enter'], focus: ['self'] }], sources: ['https://www.w3.org/WAI/ARIA/apg/patterns/switch/'] };
const page = (b) => b === null ? '# Switch\n\nIntro.\n' : `# Switch\n\nIntro.\n\n\`\`\`kb-facts\n${typeof b === 'string' ? b : JSON.stringify(b, null, 2)}\n\`\`\`\n\n## Build\n`;
const made = [];
process.on('exit', () => { for (const d of made) fs.rmSync(d, { recursive: true, force: true }); }); // (at the end, so the folders the last cases make go too)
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
// a fact's spec pointers: read, held to their shape, and resolved in the pinned axe-core
const pointed = (spec) => ({ code: `- [required] Name it. <!-- id: code-a11y.names.1 spec: ${spec} -->\n` });
ok('a fact\'s spec pointers are read after its id, the id itself unchanged', factIds(fixture(pointed('axe:button-name aria:checkbox.aria-checked')))[0].spec.join() === 'axe:button-name,aria:checkbox.aria-checked'
  && factIds(fixture(pointed('axe:button-name')))[0].id === 'code-a11y.names.1' && factIds(fixture())[0].spec.length === 0 && errs(pointed('axe:button-name')).length === 0);
ok('a pointer of no form of the grammar, or naming no WAI-ARIA role, fails', errs(pointed('wcag:412')).some((e) => /no pointer of the grammar/.test(e)) && errs(pointed('aria:checkbox.requiredAttrs')).some((e) => /no pointer of the grammar/.test(e)) && errs(pointed('aria:widgetish.aria-checked')).some((e) => /names no WAI-ARIA 1.2 role/.test(e)));
const st = await axeStandards(), sources = { rules: st.rules, roles: ariaRoles(), wcag: wcagCriteria() };
const left = (spec) => unresolved(fixture(pointed(spec)), sources);
ok(`each form resolves in the pinned axe-core (${st.version}) and aria-query (${sources.roles.version}): a rule, a required prop, a supported prop, a context, an owned role`,
  left('axe:button-name aria:checkbox.aria-checked aria:checkbox.aria-readonly aria:tab.context-tablist aria:tablist.owns-tab').length === 0);
ok('and each fails where the package says otherwise: a rule axe lacks, a prop the role takes not, a context or owned role it has not, a malformed one',
  /names no rule/.test(left('axe:no-such-rule')[0]) && /takes no aria-pressed/.test(left('aria:checkbox.aria-pressed')[0]) && /required context is tablist/.test(left('aria:tab.context-menu')[0])
  && /requires owning tab/.test(left('aria:tablist.owns-option')[0]) && /no pointer of the grammar/.test(left('aria:checkbox.requiredAttrs')[0]) && /no role aria-query/.test(left('aria:checkboxx.aria-checked')[0]));
ok(`and the rest of the grammar: a WCAG ${sources.wcag.version} criterion, a role whose children are presentational`, left('wcag:1.4.11 wcag:2.5.8 aria:button.childrenPresentational').length === 0);
ok('each fails where the source says otherwise: a criterion WCAG 2.2 lacks or made obsolete, presentational children a role has not, an axe rule that is best-practice alone',
  /no success criterion of WCAG 2.2$/.test(left('wcag:9.9.9')[0]) && /obsolete|it is in 2.0, 2.1/.test(left('wcag:4.1.1')[0]) && /not presentational/.test(left('aria:list.childrenPresentational')[0])
  && /no spec rule: axe tags it .*best-practice/.test(left('axe:tabindex')[0]) && left('axe:target-size').length === 0);
const cite = factIds(fixture({ code: '- [required] See WCAG 1.4.3. <!-- id: code-a11y.names.1 kind: cite -->\n' }))[0];
ok('a citation-only line says kind: cite before any pointer; another kind fails', cite.kind === 'cite' && cite.id === 'code-a11y.names.1' && errs({ code: '- [required] See. <!-- id: code-a11y.names.1 kind: cite spec: wcag:1.4.3 -->\n' }).length === 0
  && errs({ code: '- [required] See. <!-- id: code-a11y.names.1 kind: note -->\n' }).some((e) => /kind "note" is none of cite/.test(e)));
const pinned = JSON.parse(fs.readFileSync(path.join(TK, 'tools/ui-check/vendor/package.json'), 'utf8')).devDependencies;
ok('the vendored aria-roles.json and axe.min.js are the versions vendor/package.json pins (Dependabot bumps it there; --aria-from remakes the file)', sources.roles.version === pinned['aria-query'] && st.version === pinned['axe-core']);
const realSpec = unresolved(TK, sources);
ok(`every pointer in the toolkit's own knowledge base resolves${realSpec.length ? `: ${realSpec.slice(0, 3).join('; ')}` : ''}`, realSpec.length === 0);
const real = validate(TK);
ok(`the toolkit's own knowledge base is sound${real.length ? `: ${real.slice(0, 3).join('; ')}` : ''}`, real.length === 0);

// a set's kind, one rule for every reader (parity's run, the descriptions skill): the project's Component kinds row first
const blocksK = { button: {}, switch: {}, checkbox: {} };
const kindsK = componentKinds('## A library\n\n#### Component kinds\n\n| Set | Kind | Part |\n|---|---|---|\n| `{Set name}` | {kind} | |\n| Toggle | Switch | |\n| Checkbox | switch | |\n\n#### Component kinds\n\n| Set | Kind | States |\n|---|---|---|\n| Tree | tree-view | `Open`=`True` → `aria-expanded` |\n');
ok('componentKinds: every Component kinds table is read and merged, a template placeholder row skipped, a kind slugged',
  JSON.stringify(Object.keys(kindsK)) === '["Toggle","Checkbox","Tree"]' && kindsK.Toggle.kind === 'switch' && kindsK.Tree.states[0].attr === 'aria-expanded');
assert.throws(() => componentKinds('## Component kinds\n\n| Name | Thing |\n|---|---|\n| a | b |\n'), /Set and a Kind column/);
ok('componentKinds: (negative) a table without Set and Kind is refused, not read as empty', true);
const layersK = componentKinds('## Component kinds\n\n| Set | Kind | Layers |\n|---|---|---|\n| Tabs | tabs | `panel` -> `tabpanel`; tab row/tab 1 → tab |\n| Toggle | switch | |\n');
ok('componentKinds: a Layers cell ties each layer to a part, with either arrow; a row stating none has no layers',
  JSON.stringify(layersK.Tabs.layers) === '[{"layer":"panel","part":"tabpanel"},{"layer":"tab row/tab 1","part":"tab"}]' && !('layers' in layersK.Toggle));
const asked = (f) => { try { return JSON.stringify(f()); } catch (e) { return e.message; } };
ok('layersOf: a part of several words is one part, and an entry with a second arrow is refused',
  asked(() => layersOf('x -> close button; a/b → overflow indicator')) === '[{"layer":"x","part":"close button"},{"layer":"a/b","part":"overflow indicator"}]' && /Layers entry is/.test(asked(() => layersOf('x → tab y → tab'))));
ok('statesOf: `on <layer>` gives the state to that layer, its name of several words too; without it, no layer is named',
  asked(() => statesOf('Open=True → aria-expanded on Menu button; Open → aria-busy')) === '[{"prop":"Open","value":"True","attr":"aria-expanded","on":"Menu button"},{"prop":"Open","value":null,"attr":"aria-busy"}]');
const pipedK = componentKinds('## Component kinds\n\n| Set | Kind | Part |\n|---|---|---|\n| `Grid | Wide` | list | None |\n| Grid \\| Slim | list | item |\n');
ok('componentKinds: a set whose name holds a `|` is one set, in backticks or escaped; Part none is said in any case',
  JSON.stringify(Object.entries(pipedK).map(([k, x]) => [k, x.kind, x.part])) === '[["Grid | Wide","list","none"],["Grid | Slim","list","item"]]');
ok('the context template\'s Component kinds table has a column for each fact the reader takes', (() => {
  const reads = [...String(componentKinds).matchAll(/get\('([a-z]+)'\)/g)].map((m) => m[1]);
  const table = fs.readFileSync(path.join(TK, 'skills/figma-context-capture/assets/context-template.md'), 'utf8').split(/^#### Component kinds$/m)[1];
  const head = /^\|(.*)\|$/m.exec(table)[1].split('|').map((x) => x.trim().toLowerCase());
  return reads.length > 4 && [...new Set(reads)].sort().join() === [...head].sort().join();
})());
ok('no component page has a part called none, the word that says a set\'s root is no part', Object.values(componentBlocks(TK)).every((b) => b.parts.every((p) => p.part !== 'none')));
assert.throws(() => layersOf('panel'), /Layers entry is/);
assert.throws(() => layersOf('panel -> tabpanel; panel -> tab'), /two parts/);
ok('layersOf: (negative) an entry with no part, or one layer given two, is refused', true);
ok('aria-roles.json keeps where each role takes its name from and whether it must have one, for every role',
  Object.values(ariaRoles().roles).every((r) => Array.isArray(r.nameFrom) && typeof r.accessibleNameRequired === 'boolean')
  && ariaRoles().roles.switch.nameFrom.join() === 'author,contents' && ariaRoles().roles.switch.accessibleNameRequired === true
  && ariaRoles().roles.tablist.nameFrom.join() === 'author' && ariaRoles().roles.tablist.accessibleNameRequired === false);
ok('kindOf: the row outranks the name; a row naming a kind with no page is null, never the name\'s slug; no row, the slug',
  kindOf('Checkbox', blocksK, kindsK) === 'switch' && kindOf('Tree', blocksK, kindsK) === null && kindOf('Button', blocksK, kindsK) === 'button' && kindOf('Checkbox', blocksK) === 'checkbox');
ok('kindRow: a set is found by its name or its name\'s slug (a parity target\'s folder)', kindRow('toggle', kindsK) === kindsK.Toggle && kindRow('Nothing', kindsK) === null);
ok('implicitRole: HTML-AAM\'s role for a kb-facts element, the most specific entry first (aria-query elementRoles)',
  implicitRole('button') === 'button' && implicitRole('a[href]') === 'link' && implicitRole('a') === 'generic' && implicitRole('input[type=checkbox]') === 'checkbox'
  && implicitRole('input') === 'textbox' && implicitRole('select') === 'combobox' && implicitRole('h2, h3') === 'heading' && implicitRole(':is(input, select)') === null);
ok('implicitRole: an element aria-query lacks is read from HTML_ARIA (ARIA in HTML\'s svg row), never where aria-query holds one',
  implicitRole('svg') === 'graphics-document' && !ariaRoles().elements.some(([e]) => e.name === 'svg') && implicitRole('button') === 'button' && implicitRole('div') !== 'graphics-document');
{ // derive.cjs require()s to-code.mjs, whose graph reaches this module through parity's project.mjs: require() refuses
  // an ESM graph holding a top-level await, which turned every project's stored specs red (2026-12-07)
  const { createRequire } = await import('node:module');
  let err = null; try { createRequire(import.meta.url)('./kb-facts.mjs'); } catch (e) { err = e; }
  ok('kb-facts.mjs loads under require(): no top-level await in its graph', !err || (console.error(err.code), false));
}
// the scanner's KBLOCKS constant, as the dashboard and a session's audit both prepend it
{
  const c = kbConstant(TK);
  const m = /^const KBLOCKS = (.*);\n$/s.exec(c);
  ok('kbConstant is one const line the scanner reads, holding every component page', !!m && Object.keys(JSON.parse(m[1])).length === Object.keys(componentBlocks(TK)).length && Object.keys(JSON.parse(m[1])).length > 0);
  ok('(negative) pages that cannot be read give no constant, never a broken one', kbConstant(path.join(os.tmpdir(), 'no-such-toolkit')) === '');
}
ok('keys: a function key, a letter, * and two modifiers in one order are key names; three, one twice, another order or F13 are none', (() => {
  const on = (k) => errs({ block: { ...good, parts: [{ ...good.parts[0], keys: [k] }] } });
  return ['F8', 'F12', 'A', 'Control+A', '*', 'Control+Shift+Home', 'Control+Shift+End', 'Alt+PageDown', 'Shift+Tab'].every((k) => on(k).length === 0)
    && ['F0', 'F13', 'a', 'Ctrl+A', 'Shift+Control+Home', 'Shift+Shift+Home', 'Control+Alt+Shift+Home', 'Control+', '**'].every((k) => on(k).some((e) => /keys are key names/.test(e)));
})());
ok('keys: the tree view names Control+A and * from its own prose', (() => { const k = componentBlocks(TK)['tree-view'].parts.find((p) => p.part === 'tree').keys; return k.includes('Control+A') && k.includes('*'); })());
ok('keys and focus: the toast region, the listbox, the tree view and the feed article hold what their prose states', (() => {
  const b = componentBlocks(TK), at = (kind, part) => b[kind].parts.find((p) => p.part === part), all = (p, ks) => ks.every((k) => p.keys.includes(k)), range = ['Shift+Space', 'Control+Shift+Home', 'Control+Shift+End', 'Control+A'];
  return at('toast', 'region').keys.join() === 'F8' && at('toast', 'region').focus.join() === 'script' && all(at('listbox', 'listbox'), range)
    && all(at('tree-view', 'tree'), [...range, 'Shift+ArrowUp', 'Shift+ArrowDown']) && at('feed', 'article').focus.join() === 'self,script' && !at('alert', 'live alert').focus.length;
})());
ok('focus: script, a part focused by script alone, passes, and the modal dialog title takes it, no tab stop', errs({ block: { ...good, parts: [{ ...good.parts[0], focus: ['script'] }] } }).length === 0
  && componentBlocks(TK)['modal-dialog'].parts.find((p) => p.part === 'title').focus.join() === 'script');
ok('focus: missing, off the list, or listed twice fails; [] and a preferred-first pair pass', (() => {
  const p = good.parts[0], { focus, ...nof } = p;
  const lb = (f, role = 'listbox') => ({ block: { ...good, parts: [{ ...p, element: null, role, focus: f }] } });
  return errs({ block: { ...good, parts: [nof] } }).some((e) => /missing focus/.test(e))
    && errs({ block: { ...good, parts: [{ ...p, focus: ['tab'] }] } }).some((e) => /focus lists/.test(e))
    && errs({ block: { ...good, parts: [{ ...p, focus: ['self', 'self'] }] } }).some((e) => /focus lists/.test(e))
    && errs({ block: { ...good, parts: [{ ...p, focus: [] }] } }).length === 0
    && errs(lb(['roving', 'active-descendant'])).length === 0;
})());
ok('focus: active-descendant on a role that takes no aria-activedescendant fails (an option, a switch); on a listbox or a combobox element it passes', (() => {
  const p = good.parts[0];
  const on = (q) => errs({ block: { ...good, parts: [{ ...p, ...q, focus: ['active-descendant'] }] } });
  return on({ element: null, role: 'option' }).some((e) => /takes no aria-activedescendant/.test(e))
    && on({}).some((e) => /role "switch", which takes no aria-activedescendant/.test(e))
    && on({ element: null, role: 'listbox' }).length === 0
    && on({ element: 'input[type=text][list]', role: null }).length === 0;
})());
ok('or: a part\'s href form, a link with Enter alone, passes; variants() merges it over the part, an unstated key inherited', (() => {
  const p = { ...good.parts[0], element: 'button', role: null, or: [{ when: 'href', element: 'a[href]', keys: ['Enter'] }] };
  const [v] = variants(p);
  return errs({ block: { ...good, parts: [p] } }).length === 0 && variants(good.parts[0]).length === 0
    && v.when === 'href' && v.element === 'a[href]' && v.keys.join() === 'Enter' && v.focus.join() === 'self' && v.part === 'switch' && !('or' in v);
})());
ok('or: (negative) an unknown when, an unknown key, a part or an or inside, an empty form, two forms sharing a when, an empty or non-array or, or a form with no when fail', (() => {
  const on = (or) => errs({ block: { ...good, parts: [{ ...good.parts[0], or }] } });
  return on([{ when: 'disabled', keys: ['Enter'] }]).some((e) => /when "disabled" is none of href/.test(e))
    && on([{ when: 'href', href: true }]).some((e) => /unknown key href/.test(e))
    && on([{ when: 'href', part: 'link', keys: ['Enter'] }]).some((e) => /states no part/.test(e))
    && on([{ when: 'href', or: [], keys: ['Enter'] }]).some((e) => /states no or/.test(e))
    && on([{ when: 'href' }]).some((e) => /states nothing besides when/.test(e))
    && on([{ when: 'href', keys: ['Enter'] }, { when: 'href', element: 'a[href]' }]).some((e) => /two or forms share a when/.test(e))
    && on([]).some((e) => /or lists its other forms/.test(e)) && on([null]).some((e) => /not an object/.test(e))
    && on({ when: 'href', keys: ['Enter'] }).some((e) => /or lists its other forms/.test(e))
    && on([{ keys: ['Enter'] }]).some((e) => /when "undefined" is none of href/.test(e));
})());
ok('or: (negative) the merged form is checked as a part is: a bad key, role or aria, neither element nor role, active-descendant on a role that takes none', (() => {
  const on = (v) => errs({ block: { ...good, parts: [{ ...good.parts[0], or: [{ when: 'href', ...v }] }] } });
  return on({ keys: ['enter'] }).some((e) => /when "href": keys are key names/.test(e))
    && on({ role: 'hyperlink' }).some((e) => /when "href": role "hyperlink" is not/.test(e))
    && on({ aria: ['aria-bogus'] }).some((e) => /when "href": aria lists/.test(e))
    && on({ element: null, role: null }).some((e) => /when "href": neither element nor role/.test(e))
    && on({ focus: ['active-descendant'] }).some((e) => /when "href": focus active-descendant on role "switch"/.test(e));
})());
ok('ariaSplit splits aria by WAI-ARIA 1.2\'s own marking: aria-checked and aria-expanded=true are states, aria-controls a property', (() => {
  const { states, properties } = ariaSplit({ aria: ['aria-checked', 'aria-expanded=true', 'aria-controls'] });
  return states.join() === 'aria-checked,aria-expanded=true' && properties.join() === 'aria-controls';
})());
console.log(`${n} passed`);
