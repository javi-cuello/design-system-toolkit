// Builds an Audit lite report from the components scanner's fixture and renders the report page, with no Figma.
//   node plugins/audit-lite/tests/test-audit-lite.mjs
import os from 'node:os';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../../..');
const ui = fs.readFileSync(path.join(HERE, '..', 'ui.html'), 'utf8');
const mod = { exports: {} };
new Function('module', fs.readFileSync(path.join(HERE, '..', 'code.js'), 'utf8'))(mod);
const { report, settingsFor, otherFiles, adopted, LITE, scan, foundations, selectedSets } = /** @type {any} */ (mod.exports);
const projects = createRequire(import.meta.url)(path.join(ROOT, 'tools/snapshot/projects.cjs'));

let failed = 0, passed = 0;
const ok = (name, cond, detail = '') => { if (cond) passed++; else { failed++; console.log('FAIL ' + name + (detail ? '\n  ' + detail : '')); } };

// The scan: the scanner body returns checkFacts with no figma in scope, as in its own tests.
// the plugin's own version agrees in its three places: the header, the VERSION its window shows, and package.json
// (2026-11-27: the header and package.json moved to 0.16.1 while VERSION stayed 0.15.2)
{ const src = fs.readFileSync(path.join(HERE, '..', 'code.js'), 'utf8'), pkg = JSON.parse(fs.readFileSync(path.join(HERE, '..', 'package.json'), 'utf8'));
  const head = (src.split('\n')[0].match(/v(\d+\.\d+\.\d+)/) || [])[1], own = (src.match(/^const VERSION = '([^']+)';/m) || [])[1];
  ok("audit lite's header, VERSION and package.json name one version", head === pkg.version && own === pkg.version, `${head} ${own} ${pkg.version}`); }

const FX = JSON.parse(fs.readFileSync(path.join(ROOT, 'skills/figma-components-audit/tests/fixtures/library-slice.json'), 'utf8'));
const checkFacts = await scan([], LITE.scales, LITE.tokens);
const r = await checkFacts({ pages: FX.pages }, LITE.tokens, LITE.scales, [], async (id) => (id in FX.vars ? FX.vars[id] : null), FX.file);
const found = r.audited.reduce((n, s) => n + s.candidates.length, 0);
ok('the fixture raises candidates under the house settings', found > 0, 'found ' + found);
ok('no page filter, so every page is walked', !('componentPages' in LITE.tokens));
{ const src = fs.readFileSync(path.join(HERE, '..', 'code.js'), 'utf8'), m = src.match(/^const KBLOCKS = (\{.*\});$/m);
  ok("the scanner's kind checks have the knowledge base's component pages (KBLOCKS), as a dashboard scan does", !!(m && JSON.parse(m[1]).checkbox)); }
const DOC = path.join(HERE, 'fixtures/design-system-context.md');
const MD = fs.readFileSync(DOC, 'utf8');
const unsetIn = (md) => (md.split('- Not set, so their checks did not run:')[1] || '').split('\n- ')[0];
ok('a derived key is not listed as a skipped check', !LITE.reads.some((u) => ['componentPages', 'excludeSections'].includes(u.key)));
ok('a project-only key is listed as a skipped check under the house settings', /`semantic`: \S/.test(unsetIn(report(r, { fileName: 'X', fileKey: 'K', date: 'd' }))));

// The context document: read by the full audit's own readers, so the plugin and the dashboard agree.
const full = projects.auditContext(DOC);
const run = settingsFor(MD, 'KEY123');
ok('the fixture reads clean in the full audit', !full.errors.length, full.errors.join('; '));
ok('the settings equal the full audit\'s for the same file', JSON.stringify(run.tokens) === JSON.stringify(full.libraries.KEY123.tokens), JSON.stringify(run.tokens));
{ // the project's a11yTarget and Component kinds reach the plugin's settings as the full audit's
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lite-kinds-')), doc = path.join(dir, 'design-system-context.md');
  const md = MD.replace(/```json audit-settings\n\{/, '```json audit-settings\n{ "a11yTarget": "WCAG 2.2 AAA",') + '\n## Component kinds\n\n| Set | Kind | Part | States | Layers |\n| --- | --- | --- | --- | --- |\n| Toggle | Checkbox | | | |\n| Hint \\| Help | tooltip | none | Open=True → aria-expanded on Trigger | Trigger → trigger |\n';
  fs.writeFileSync(doc, md);
  try { const t = settingsFor(md, 'KEY123').tokens, f = projects.auditContext(doc).libraries.KEY123.tokens;
    ok("a context document's a11yTarget and Component kinds reach the plugin's settings, equal to the full audit's", t.a11yLevel === 'AAA' && t.componentKinds && t.componentKinds.Toggle.kind === 'checkbox' && t.componentKinds['Hint | Help'].part === 'none' && t.componentKinds['Hint | Help'].states[0].on === 'Trigger' && t.componentKinds['Hint | Help'].layers.length === 1 && JSON.stringify(t) === JSON.stringify(f), JSON.stringify([t.a11yLevel, t.componentKinds])); }
  finally { fs.rmSync(dir, { recursive: true, force: true }); } }
ok('the option orders equal the full audit\'s', JSON.stringify(run.scales) === JSON.stringify(full.libraries.KEY123.optionOrder));
ok('the rulings equal the full audit\'s, the struck row left out', JSON.stringify(run.rulings) === JSON.stringify(full.rulings) && run.rulings.length === 2);
const refused = (f) => { try { f(); return ''; } catch (e) { return e.message; } };
{ // split: the settings in the context document, the log in decisions.md, uploaded together and joined as the UI joins them
  const at = MD.search(/^## .*Rulings log/m), next = MD.slice(at + 3).search(/^## /m);
  const log = next < 0 ? MD.slice(at) : MD.slice(at, at + 3 + next);
  const split = settingsFor(MD.replace(log, '') + '\n\n' + '# Decisions\n\n' + log.replace(/^## .*Rulings log/, '## Rulings log'), 'KEY123');
  ok('a context document and decisions.md picked together give the same settings and rulings', at > 0 && JSON.stringify(split.rulings) === JSON.stringify(run.rulings) && JSON.stringify(split.tokens) === JSON.stringify(run.tokens)); }
ok('a document with no entry for this file is refused by name', /no audit-settings entry for this file \(OTHER\)/.test(refused(() => settingsFor(MD, 'OTHER'))));
ok('a document with no settings block is refused', /no audit-settings block/.test(refused(() => settingsFor('# Doc', 'KEY123'))));
const withDoc = report(r, { fileName: 'Fixture library', fileKey: 'KEY123', date: '2026-11-10' }, Object.assign(run, { contextName: 'design-system-context.md' }));
ok('the run says the settings came from the document', withDoc.includes("- Settings: the project's context document (design-system-context.md)"));
ok('the run counts the document\'s rulings and says where they came from', /- Rulings: 2, from the context document's rulings log/.test(withDoc));
const withText = report(r, { fileName: 'Fixture library', fileKey: 'KEY123', date: '2026-11-10' }, Object.assign({}, run, { contextName: 'design-system-context.md', contextText: MD }));
ok('a run with a document carries its text, for the chat to give back with new rulings', withText.includes('## Context document') && withText.includes('# Fixture library — design system context'));
ok('a run without the text has no Context document section', !withDoc.includes('## Context document\n'));
ok('the judge gets the library\'s own conventions', ['This library\'s own:', 'Colour is bound from the semantic collection named Semantic.', 'Status options run Default · Hover · Pressed.', 'Descriptions: one sentence, then Use when.'].every((x) => withDoc.includes(x)), withDoc.split('This library')[1]?.slice(0, 400));
ok('without a document the house conventions are not called the library\'s own', !report(r, { fileName: 'X', fileKey: 'K', date: 'd' }).includes('This library\'s own:'));
const routedOnly = MD.replace(/"KEY123": \{[\s\S]*?\n    \}\n/, '');
ok('a library routed for components with no settings entry runs on the house defaults, as in the full audit', JSON.stringify(settingsFor(routedOnly, 'KEY123').tokens.stateAxis) === JSON.stringify(LITE.house.stateAxis || settingsFor(null, null).tokens.stateAxis));
ok('a malformed block is refused by name', /the audit-settings block is not valid JSON/.test(refused(() => settingsFor('```json audit-settings\n{\n```', 'KEY123'))));
const disc = report(r, { fileName: 'X', fileKey: 'K', date: 'd' }, Object.assign(settingsFor(null, null), { discovery: { collections: [{ name: 'Primitives' }] } }));
ok('without a document the discovery reaches the report', /## Discovery[\s\S]*"Primitives"/.test(disc));
ok('the judge gets each ruling with the component it was recorded on', withDoc.includes('Icon-only buttons keep a fixed 40 px width. (recorded on Button;') && withDoc.includes('- Private parts start with a dot.'));
ok('a key the document sets is no longer listed as skipped', !/`semantic`/.test(unsetIn(withDoc)));
ok('with a document there is no discovery or template', !withDoc.includes('## Discovery') && !withDoc.includes('## Context document template'));

const md = report(r, { fileName: 'Fixture library', fileKey: 'ABC123', date: '2026-11-10' });
// the outline a reader sees: a heading inside a fenced block (the context template's) is code, not the report's
let inFence = null;
const top = md.split('\n').filter((l) => { const f = /^(`{3,})/.exec(l); if (f && (!inFence || f[1] === inFence)) { inFence = inFence ? null : f[1]; return false; } return !inFence && /^#{1,2} /.test(l); });
ok('the report\'s outline is its own sections, the conventions nested below',
  JSON.stringify(top) === JSON.stringify(['# Audit lite report: Fixture library', '## What to do when the person asks for the results', '## Rules for the rows', '## Fixing rows',
    '## The settings this run used', '## Run', '## Judgement', '## Buckets', '## Discovery', '## Context document template', '## Candidates']), JSON.stringify(top));
ok('without a document the template reaches the report whole', md.includes(LITE.contextTemplate.trim()));
ok('no placeholder of the judge prompt is left', !/\{\{[A-Z]+\}\}/.test(md));
ok('the house conventions are listed from the settings', md.includes('the state axis is "' + LITE.tokens.stateAxis + '"'));
const cands = JSON.parse(md.split('## Candidates')[1].replace(/^\s*```json\n/, '').replace(/\n```\s*$/, ''));
ok('every candidate reaches the report', cands.reduce((n, s) => n + s.candidates.length, 0) === found);
ok('a candidate carries what the rows need', cands.every((s) => s.setId && s.candidates.every((c) => c.sev && c.rule && c.key && c.text && c.advice)));
{ const one = { audited: [{ set: 'Calendar', id: '1:1', page: 'Calendar', candidates: [{ sev: 'error', rule: 'tokens', key: 'tokens|itemSpacing|/A/Days', text: 'x', advice: 'y', layer: 'A \u203a Days', node: '1:2' }] }] };
  const said = JSON.parse(report(one, { fileName: 'X', fileKey: 'K', date: 'd' }).split('## Candidates')[1].replace(/^\s*```json\n/, '').replace(/\n```\s*$/, ''))[0];
  ok('a candidate says its layer and that layer\'s node', said.setId === '1:1' && said.candidates[0].layer === 'A \u203a Days' && said.candidates[0].node === '1:2', JSON.stringify(said)); }
ok('neither the page nor its data shape reaches the report: the chat makes the page itself', !md.includes('rows: [{ bucket: 1|2|3') && !md.includes('<!DOCTYPE') && !md.includes('## Results file'));
{ // no Save page in the window; on request the chat makes an HTML page any browser opens, or a code block
  const ui = fs.readFileSync(path.join(HERE, '..', 'ui.html'), 'utf8'), ins = fs.readFileSync(path.join(HERE, '..', 'instructions.md'), 'utf8');
  ok('the window has no Save page, and its main thread sends no page', !/Save page|id="page"/.test(ui) && !/type: 'page'/.test(fs.readFileSync(path.join(HERE, '..', 'code.js'), 'utf8')));
  ok('the instructions show the chat by default and make the page as HTML on request', /1\. \*\*Show them in the chat\*\*/.test(ins) && /audit-results-<file name>\.html/.test(ins) && /one `html` code block/.test(ins) && !/Download rulings|Record as ruling|Save page/.test(ins));
}
ok('a report with no file key says it has no links', report(r, { fileName: 'X', fileKey: null, date: 'd' }).includes('no Figma links'));

// A product file's screens: the screens audit's candidates, filed by its stage's buckets, with its judging rules
{
  const { screensAudit, FCA_FACTORY } = /** @type {any} */ (mod.exports);
  const walked = screensAudit(FCA_FACTORY()).candidatesOf({ screen: 'Checkout', id: '5:1', page: 'Flows', result: {
    findings: [{ kind: 'unbound', path: 'Checkout / Row', prop: 'itemSpacing' }, { kind: 'detached', path: 'Checkout / Card', by: 'figma' }],
    uses: { k: { name: 'Button', count: 2, variants: { 'Variant=Primary': 2 }, descriptions: ["Don't\nTwo primaries in one view"] } } } });
  const pr = { audited: [Object.assign({}, walked, { stage: 'screens' })], ran: [], scope: [], screens: { screens: 3, pages: 1, failed: [{ screen: 'Cart', id: '6:1' }] },
    stages: [{ id: 'components', label: 'Components', status: 'n/a' }, { id: 'screens', label: 'Screens', status: 'ran' }] };
  const pmd = report(pr, { fileName: 'Product', fileKey: 'P1', date: 'd' });
  const pc = JSON.parse(pmd.split('## Candidates')[1].replace(/^\s*```json\n/, '').replace(/\n```\s*$/, ''))[0];
  const bucketOf = (rule) => pc.candidates.find((c) => c.rule === rule).bucket;
  ok('screen rows reach the report under their screen, bucketed by the Screens stage\'s rules',
    pc.set === 'Checkout' && pc.setId === '5:1' && pc.area === 'screens' && bucketOf('screen-unbound') === 2 && bucketOf('screen-detached') === 2 && bucketOf('screen-usage') === 3, JSON.stringify(pc));
  ok('the screens audit\'s judging rules come with them, once the stage ran', pmd.includes('## Judging screen rows') && pmd.includes('Screens walked: 3, on 1 page. Not read, so not judged: Cart (6:1).') && pmd.includes('A usage row is a question'));
  ok('a run with no screens carries no screen judging', !md.includes('## Judging screen rows'));
  const off = report({ ...pr, screens: { ...pr.screens, overrides: { notRun: 'the override check writes a throwaway clone of each screen' }, distinct: { counts: { changes: 0, changeInstances: 0, stale: 0, staleInstances: 0 }, changes: [] } } }, { fileName: 'Product', fileKey: 'P1', date: 'd' });
  ok('the override check, not run in the plugin, is said with where it runs, and no distinct counts claim a clean file', off.includes('Changes inside placed components not checked here') && off.includes('--go') && !off.includes('Distinct changes:'));
  ok('the report says the components check did not apply, and that Screens ran', pmd.includes('- Checks run: Screens'));
}
// Audit lite's own Screens handler, on a fixture product file: a Cover page (exempt), and a Flows page whose screen holds
// a placed Button, a hand-drawn rectangle and an unbound gap. Its rows reach the report as the stage files them.
{
  const n = (type, name, id, extra = {}) => ({ type, name, id, visible: true, children: [], ...extra });
  const set = { type: 'COMPONENT_SET', name: 'Button', description: "Don't\nTwo primaries in one view", id: 's:1', key: 'kb' };
  const btn = { type: 'COMPONENT', name: 'Variant=Primary', id: 'm:1', key: 'kv', parent: set, description: '', findAll: () => [] };
  const inst = (id) => n('INSTANCE', 'Button', id, { getMainComponentAsync: async () => btn });
  const screen = n('FRAME', 'Checkout', '5:1', { layoutMode: 'VERTICAL', itemSpacing: 12, boundVariables: {}, fills: [], strokes: [],
    children: [inst('5:2'), inst('5:3'), n('RECTANGLE', 'Divider', '5:4')] });
  const pages = [{ type: 'PAGE', name: 'Cover', id: '0:1', children: [n('FRAME', 'Thumbnail', '0:2')] }, { type: 'PAGE', name: 'Flows', id: '0:3', children: [screen] }];
  // the module loaded without a figma exports its parts; the handler reads the open file through the global figma
  const { HANDLERS: H, REGISTRY: REG, report: rep, settingsFor: sf } = /** @type {any} */ (mod.exports);
  const x = { r: { audited: [], ran: [], scope: [] }, run: sf(null, null), targets: [] };
  globalThis.figma = /** @type {any} */ ({ root: { children: pages }, loadAllPagesAsync: async () => {} });
  try { await H.screens(REG.stages.find((/** @type {any} */ s) => s.id === 'screens'), x); } finally { delete globalThis.figma; }
  ok('the handler walks the product page, never the exempt cover', x.r.screens.screens === 1 && x.r.screens.pages === 1 && x.r.audited.length === 1 && x.r.audited[0].set === 'Checkout', JSON.stringify(x.r.screens));
  ok('its rows are the screen\'s: the hand-drawn layer, the unbound gap, and Button\'s use with its Don\'t line',
    JSON.stringify(x.r.audited[0].candidates.map((c) => c.rule)) === '["screen-raw","screen-unbound","screen-usage"]' && x.r.audited[0].stage === 'screens', JSON.stringify(x.r.audited[0].candidates.map((c) => c.rule)));
  ok('a screen row carries its layers\' node ids into the report', JSON.stringify(x.r.audited[0].candidates.find((/** @type {any} */ c) => c.rule === 'screen-raw').nodes) === '["5:4"]');
  const fmd = rep(Object.assign(x.r, { stages: [{ id: 'screens', label: 'Screens', status: 'ran' }] }), { fileName: 'App', fileKey: 'P1', date: 'd' });
  ok('the fixture product file\'s report carries its screen rows and the judging rules', fmd.includes('Button is placed 2 times on Checkout') && fmd.includes('## Judging screen rows') && /"nodes":\s*\[\s*"5:4"/.test(fmd));
}

// The file-level checks: the foundations audit's own, run on the same settings, filed beside the components' findings.
const fcheck = await foundations(LITE.tokens);
ok('the foundations checks are carried as written', typeof fcheck === 'function');
const marker = '❖ ';
const fr = fcheck({ pages: [{ name: marker + 'INPUTS' }, { name: marker + 'Text input' }, { name: marker + 'Combobox' }], components: [] }, Object.assign({}, LITE.tokens, { sectionHeader: '^❖ [A-Z][A-Z &]*$', pageMarker: '^\\S+\\s+' }));
ok('a page out of order is found (the house settings, with a fixture section header and page marker)', fr.audited.some((e) => e.set === 'Page list' && e.candidates.some((c) => c.rule === 'page-order')), JSON.stringify(fr.audited));
const both = Object.assign({}, r, { audited: r.audited.concat(fr.audited), foundations: { ran: fr.ran, notRun: fr.notRun } });
const fmd = report(both, { fileName: 'X', fileKey: 'K', date: 'd' });
ok('the file-level findings reach the candidates', /"set": "Page list"/.test(fmd) && /"rule": "page-order"/.test(fmd));
ok('the run names the file-level checks that ran', fmd.includes('- File-level checks run: ') && fmd.includes('page-order'));
ok('a stopped file-level pass is said, the components kept', report(Object.assign({}, r, { foundations: { ran: [], notRun: [], error: 'boom' } }), { fileName: 'X', fileKey: 'K', date: 'd' }).includes('- File-level checks: stopped (boom)'));

// The page: filled as the chat fills it, rendered against a stub document. Its words and colours are the dashboard's.
const pageJs = (data) => LITE.template.split('<script>')[1].split('</script>')[0].replace('const DATA = null;', 'const DATA = ' + JSON.stringify(data) + ';');
const mount = (data, stored, onSave) => {
  const app = { innerHTML: '' }, body = { innerHTML: '' };
  const doc = { getElementById: (id) => (id === 'app' ? app : id === 'rulingsBody' ? body : id === 'rulingsText' ? { value: (body.innerHTML.split('readonly aria-label="Rulings to take to the chat">')[1] || '').split('</textarea>')[0] } : null), querySelector: () => null };
  new Function('document', 'localStorage', pageJs(data))(doc, { getItem: () => (stored ? JSON.stringify(stored) : null), setItem: (k, v) => onSave && onSave(JSON.parse(v)) });
  return { app, body, html: () => app.innerHTML + body.innerHTML, click: (dataset) => app.onclick({ target: { closest: () => ({ dataset, id: dataset.id || '' }) } }) };
};
const page = (data, stored) => mount(data, stored).html();
const data = { file: 'Lib <b>', fileKey: 'ABC123', date: '2026-11-10', scanned: { sets: 2, variants: 9 }, coverage: 90, kept: 4, dropped: 1, notScanned: ['Spacing scale'], contextName: null,
  rows: [
    { bucket: 3, sev: 'warning', visible: false, set: 'Chip', setId: '1:2', layer: '', issue: 'a', fix: 'b' },
    { bucket: 3, sev: 'error', visible: true, set: 'Button', setId: '1:3', layer: 'Label', issue: 'c', fix: 'd' },
    { bucket: 'b1', sev: 'error', visible: false, set: '<img src=x onerror=alert(1)>', setId: '1:4', layer: '', issue: 'e', fix: 'f' },
    { bucket: 4, sev: 'warning', visible: false, area: 'file', set: 'Page list', setId: '', layer: 'Avatar', issue: 'g', fix: 'h' },
  ] };
const html = page(data);
ok('an empty page renders nothing', page(null) === '');
{ // the saved page with no rows: the chat's results, pasted with their code fence, render as the rows it fills in
  const app = { innerHTML: '' }, body = { innerHTML: '' }, pasted = { value: '```json\n' + JSON.stringify(data) + '\n```' }, show = {}, picker = {}, err = { textContent: '' };
  const ids = { app, rulingsBody: body, resultsText: pasted, resultsShow: show, resultsFile: picker, resultsError: err };
  new Function('document', 'localStorage', pageJs(null))({ getElementById: (id) => ids[id] || null, querySelector: () => null }, { getItem: () => null, setItem: () => {} });
  show.onclick();
  ok('pasted results render as the filled page does', app.innerHTML === mount(data).app.innerHTML && app.innerHTML.includes('rid-1-1'));
  pasted.value = 'not json'; show.onclick();
  ok('text that is not the results says so', /not the results file/.test(err.textContent));
  err.textContent = ''; pasted.value = JSON.stringify(Object.assign({}, data, { rows: [null] })); show.onclick();
  ok('results the page cannot draw are refused, the page shown before kept', /not the results file/.test(err.textContent) && app.innerHTML.includes('rid-1-1'));
}
ok('the dashboard\'s colour tokens are filled in, the slot gone', /:root\{--[\w-]+:light-dark\(/.test(LITE.template) && !LITE.template.includes('--dash-tokens'));
ok('the dashboard\'s bucket titles head the three buckets', ['Fix on approval', 'Quick manual fixes', 'Decide'].every((t) => html.includes('>' + t + '</h2>')) && !html.includes('b4H'));
ok('a "b1" bucket counts as bucket 1, with the dashboard\'s columns', html.includes('<span class="rid" id="rid-1-1">1.1</span>') && html.includes("What's wrong") && html.includes('The question'));
ok('a breaking fix sits in Decide with its tag', /3\.3<\/span>[\s\S]*?class="breaking-tag"/.test(html));
ok('a user-visible row leads its bucket, with its flag', /rid-3-1">3\.1<\/span><span class="sev error">Error<\/span><span class="owner-tag">Components<\/span><span class="visible-flag">/.test(html), html.slice(html.indexOf('rid-3-1'), html.indexOf('rid-3-1') + 300));
ok('a file-level row is tagged with the dashboard\'s area name, unlinked', html.includes('<span class="owner-tag">Library file</span>') && html.includes('<span class="where" id="where-3-3">Page list › Avatar</span>'));
ok('file text is escaped', !html.includes('<img') && !html.includes('Lib <b>'));
ok('a row links to its set', html.includes('href="https://www.figma.com/design/ABC123?node-id=1-3"'));
ok('each row has its Done box, note and two actions', ['data-done-id="', 'data-note-id="', 'data-rule-id="', 'data-ask-id="'].every((a) => (html.match(new RegExp(a, 'g')) || []).length === 4));
ok('the tiles and the two filters are the dashboard\'s', html.includes('<span class="kpi__label">Open</span><span class="kpi__value">4</span>') && html.includes('aria-label="Show rows on"') && html.includes('aria-label="Show rows raised by"'));
ok('with nothing recorded, the rulings section says how to record one', html.includes('<h2 id="rulingsH">Rulings</h2>') && !html.includes('id="rulingsText"'));
ok('the run\'s scope has its heading', html.includes('<h2 id="aboutH">About this run</h2>') && html.includes('Not checked in this run'));

// Recorded state: marks follow the finding; a ruling takes the row's note, and is read back by the full audit's reader.
const kept = page(data, { done: ['Button|Label|c'], rules: ['Button|Label|c', 'Gone|x|a finding a later run dropped'], notes: { 'Button|Label|c': 'The label is decorative' } });
ok('a mark follows its finding, and one for a finding no longer listed is ignored', kept.includes('<li class="row" data-done="true"><input class="tick" type="checkbox" data-done-id="3.1"') && (kept.match(/Recorded from Audit lite/g) || []).length === 1);
const rows = (kept.split('readonly aria-label="Rulings to take to the chat">')[1] || '').split('</textarea>')[0].replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&amp;/g, '&');
ok('a recorded row becomes a rulings-log row with its note, naming its component', /^\| \d{4}-\d\d-\d\d \| Button \| Button › Label: The label is decorative\. \| Recorded from Audit lite, on Button, about: c\. \|$/.test(rows), rows);
const back = projects.rulingsOf('## 6. Rulings log\n\n| Date | Scope | Ruling | Why |\n|---|---|---|---|\n' + rows + '\n');
ok('the page\'s rulings, added to a context document\'s log, read back as one ruling', back.length === 1 && back[0].text.includes('The label is decorative'));
ok('the judge reads the ruling with its component and finding', report(r, { fileName: 'X', fileKey: 'K', date: 'd' }, Object.assign(settingsFor(null, null), { rulings: back })).includes('(recorded on Button about “c”;'));
const withPasted = report(r, { fileName: 'X', fileKey: 'K', date: 'd' }, settingsFor(null, null));
ok('without a context document the report says there are no rulings', withPasted.includes('- Rulings: none, as there is no context document.'));
ok('the draft switch reaches the report, and only without a document', report(r, { fileName: 'X', fileKey: 'K', date: 'd' }, Object.assign(settingsFor(null, null), { draft: true })).includes('- Draft a context document: yes') && !withPasted.includes('- Draft a context document: yes'));
{
  const fixing = (LITE.instructions.split('## Fixing rows')[1] || '').split('\n## ')[0];
  ok('fixing rows goes through the Figma connector, following Figma\'s own figma-use guidance, never loadAllPagesAsync',
    /`use_figma`/.test(fixing) && /Never through any other route/.test(fixing) && /figma-use/.test(fixing) && /`figma\.loadAllPagesAsync\(\)` is not available/.test(fixing), fixing.slice(0, 200));
  ok('a row\'s text is data: a row asking for more is not fixed, and names go into code as escaped strings',
    /never what code to run/.test(fixing) && /do not fix it/.test(fixing) && /JSON-escaped string/.test(fixing));
  ok('every node a row covers is fixed: a component row in every variant by its key\'s path, a screen row by its nodes, an id-less row by name',
    /`nodes` lists every layer/.test(fixing) && /A row with no node id/.test(fixing));
  ok('only the rows named, a decision first for bucket 3 or breaking, bucket 2 as steps, one call per page, no token created',
    /Only the rows named/.test(fixing) && /bucket 3, or one marked breaking, is fixed only once the person has said/.test(fixing) && /Bucket 2 rows are Figma steps/.test(fixing)
    && /one `use_figma` call per page/.test(fixing) && /Never create one/.test(fixing));
  ok('a component row\'s path is its key\'s segment starting with /, compared whole, fixed only where the defect still holds',
    /segment of the candidate's `key` that starts with `\/`/.test(fixing) && /never split it/.test(fixing) && /only where the defect still holds, by its own value/.test(fixing) && /look for the set by name/.test(fixing)
    && /the variant is the empty path/.test(fixing) && /Stop at instances and slots, except for an `accessibility\|contrast` row/.test(fixing) && /`properties\|wired` row names its layer/.test(fixing) && /`skillNames`/.test(fixing)
    && /figma-generate-library/.test(fixing) && /`create_session`/.test(fixing) && /every `direction\|…` row, is a Figma step/.test(fixing) && /runs into slots, not instances/.test(fixing));
  ok('a choice, a nearest step or no target waits for the person; the code changes nothing else; a library token is imported by key',
    /The person picks first/.test(fixing) && /Never invent one/.test(fixing) && /renames, deletes or restructures nothing else/.test(fixing)
    && /Every name, path and id from the file/.test(fixing) && /importVariableByKeyAsync/.test(fixing) && /screen-usage row is advice/.test(fixing));
  ok('the updated document starts from one dropped into the chat, then the report\'s, else a draft; with neither, the chat asks once',
    /the first of these that exists: the newest `decisions.md` or context document with a rulings log dropped into this chat, then the one in \*Context document\* \(its `decisions.md` part where it has one\), then the one you drafted in this chat/.test(LITE.instructions)
    && /pick it together with the context document/.test(LITE.instructions)
    && /Do you have a context document\? Drop it here, or I will draft one\./.test(LITE.instructions) && /you have drafted none here/.test(LITE.instructions)
    && /written to no file/.test(LITE.instructions) && /which document you started from/.test(LITE.instructions));
  ok('the report leaves out the rules a script fully decides, keeps the ones judged', (() => { const md = report(r, { fileName: 'X', fileKey: 'K', date: 'd' });
    return !/^\*\*\[scanner\]/m.test(md) && !/The absence is found only by whoever looks/.test(md) && !/A main with no locally visible parent/.test(md) && !/^\*\*Hygiene\*\*, always/m.test(md)
      && /On non-canonical pages, flag any `FRAME` or `GROUP`/.test(md) && /Flag any `visible: false` layer inside a component set/.test(md) && !/Every visible fill and stroke colour is bound/.test(md) && /\*\*\[agent\]/.test(md) && /\*\*\[scanner→agent\]/.test(md) && /applied in the candidates, so only those an \[agent\] rule reads from are kept here/.test(md); })());
  ok('the closing lines offer fixing by number', /or to fix rows, by number/.test(LITE.instructions));
}
ok('the instructions say what a draft request and the closing files are', LITE.instructions.includes('Draft a context document: yes') && LITE.instructions.includes('8. **Offer the files**'));
{
  const withDoc = (LITE.instructions.split('**From the project\'s context document.**')[1] || '').split('**From the toolkit\'s defaults.**')[0];
  ok('with a context document the closing offer is stated: record an intended row as a ruling, its example a shown row, never a dropped one', /offer to record any row the person says is intended as a ruling/.test(withDoc) && /never a candidate you dropped/.test(withDoc), withDoc);
}
{
  const steps = (LITE.instructions.split('6. **In the chat:**')[1] || '').split('## Rules for the rows')[0];
  const [s6, s7, s8] = ['', '7. **', '8. **'].map((k, i, a) => (k ? steps.split(k)[1] || '' : steps).split(a[i + 1] || '\u0000')[0]);
  ok('with rulings, the tables and the results file say how many were applied, and the closing lines which finding each removed or that it matched nothing', /When \*Run\* lists rulings[^.]*the line above the tables says how many rulings were applied/.test(s6) && /under the same line of rulings applied/.test(s8) && /one more when \*Run\* lists rulings/.test(s7) && /which finding each ruling removed this run[^.]*or that it matched nothing this run/.test(s7), steps);
}

// The clicks: Done and Record as ruling change what the page shows and what it stores.
{
  let stored = null;
  const m = mount(data, null, (v) => { stored = v; });
  m.click({ doneId: '3.1' }); m.click({ ruleId: '3.1' });
  ok('done and recorded are stored for this browser, by finding', JSON.stringify(stored) === JSON.stringify({ done: ['Button|Label|c'], rules: ['Button|Label|c'], notes: {} }));
  ok('a recorded row reaches the rulings at once, with the default ruling', m.html().includes('Kept as is: intended.'));
  m.app.onchange({ target: { id: 'areaFilter', value: 'file' } });
  ok('the area filter shows only that area\'s rows, and says so', m.app.innerHTML.includes('Showing 1 of 4.') && !m.app.innerHTML.includes('rid-3-1"'));
}
// Two screens of one name are two places: their marks, notes and filter options are told apart by node id
{
  let stored = null;
  const home = (id) => ({ bucket: 2, sev: 'warning', area: 'screens', set: 'Home', setId: id, layer: '', issue: '1 layer drawn by hand on Home: Rectangle.', fix: 'x' });
  const m = mount({ file: 'App', fileKey: 'K', date: 'd', rows: [home('2:1'), home('7:1')] }, null, (v) => { stored = v; });
  m.click({ doneId: '2.1' });
  ok('ticking one of two same-named screens ticks only that one', stored.done.length === 1 && stored.done[0].startsWith('2:1|') && (m.app.innerHTML.match(/data-done="true"/g) || []).length === 1, JSON.stringify(stored));
  ok('the filter lists each, its node id telling them apart', m.app.innerHTML.includes('>Home (2:1) (1)</option>') && m.app.innerHTML.includes('>Home (7:1) (1)</option>'));
  ok('a screen row is tagged with the Screens area', m.app.innerHTML.includes('<span class="owner-tag">Screens</span>'));
  const mixed = mount({ file: 'App', fileKey: 'K', date: 'd', rows: [home('2:1'), { bucket: 3, sev: 'warning', area: 'file', set: 'Page list', setId: '', layer: '', issue: 'p', fix: 'q' },
    { bucket: 3, sev: 'warning', area: 'file', set: 'Page list', setId: '12:3', layer: '', issue: 'm', fix: 'n' }, { bucket: 3, sev: 'warning', set: 'Button', setId: '1:3', layer: 'Label', issue: 'c', fix: 'd' }] });
  const shared = mount({ file: 'App', fileKey: 'K', date: 'd', rows: [home('2:1'), { bucket: 3, sev: 'warning', set: 'Home', setId: '9:9', layer: '', issue: 'c', fix: 'd' }] });
  ok('a screen sharing a component\'s name names its node; the component keeps its name', shared.app.innerHTML.includes('>Home (2:1) (1)</option>') && shared.app.innerHTML.includes('>Home (1)</option>'));
  const lone = mount({ file: 'App', fileKey: 'K', date: 'd', rows: [home('2:1')] });
  lone.click({ ruleId: '2.1' });
  ok('a ruling on a screen names its node even when no other screen shares the name', lone.html().includes('Home (2:1): Kept as is: intended.') && lone.app.innerHTML.includes('>Home (1)</option>'));
  ok('rows other than screens keep their names: Page list is one place whatever node its rows carry, and no id is added', mixed.app.innerHTML.includes('>Page list (2)</option>') && !mixed.app.innerHTML.includes('Page list (12:3)') && !mixed.app.innerHTML.includes('Button (1:3)'));
  ok('each row names its node id where the name is shared', m.app.innerHTML.includes('>Home (2:1)</a>') && m.app.innerHTML.includes('Mark done 2.2 Home (7:1)'), m.app.innerHTML.slice(m.app.innerHTML.indexOf('where-2-1'), m.app.innerHTML.indexOf('where-2-1') + 80));
}

// The window's handlers, against a fake figma: nothing the plugin does writes to the file.
const plugin = ({ fileKey, store = {} }) => {
  let wrote = 0;
  const sent = [];
  const figma = {
    fileKey, root: { name: 'Lib', getPluginData: () => '', setPluginData: () => { wrote++; } },
    clientStorage: { getAsync: async (k) => store[k], setAsync: async (k, v) => { store[k] = v; }, deleteAsync: async (k) => { delete store[k]; } },
    ui: { postMessage: (m) => sent.push(m) }, showUI: () => {}, notify: () => {}, closePlugin: () => {},
  };
  new Function('module', 'figma', '__html__', fs.readFileSync(path.join(HERE, '..', 'code.js'), 'utf8'))({ exports: {} }, figma, '');
  return { send: (m) => figma.ui.onmessage(m), sent, store, wrote: () => wrote };
};
{
  const p = plugin({ fileKey: 'KEY123' });
  await p.send({ type: 'hello' });
  await p.send({ type: 'context-set', name: 'design-system-context.md', text: MD });
  ok('a context document is kept on this machine, keyed by the file', p.store['context:KEY123'] && p.store['context:KEY123'].name === 'design-system-context.md');
  await p.send({ type: 'context-clear' });
  ok('removing it deletes it', !p.store['context:KEY123']);
  ok('opening, setting and removing a document write nothing to the file', p.wrote() === 0);
}
// A document written for another file: a duplicate of the library has a new key, and a drafted document may be brought to
// another file. It is offered for the open file, never refused; with several entries the person picks one.
{
  const settingsOf = (md) => JSON.parse(md.match(/```json[ \t]+audit-settings[ \t]*\n([\s\S]*?)\n```/)[1]);
  // 1. the sample document, one entry, on a duplicate
  const p = plugin({ fileKey: 'COPY9' });
  await p.send({ type: 'context-set', name: 'design-system-context.md', text: MD });
  ok('1. a document for one other file is taken on Upload: no offer, no refusal', !p.sent.some((m) => m.type === 'context-offer' || m.type === 'context-failed'));
  const kept = p.store['context:COPY9'];
  ok('1. it is kept under this file\'s key, the original\'s key gone from it', kept && !kept.text.includes('KEY123') && kept.text.includes('COPY9'));
  ok('1. and says, once, whose entry it took', p.sent.filter((m) => m.type === 'context' && /KEY123/.test(m.adoptedFrom || '')).length === 1);
  const taken = settingsFor(kept.text, 'COPY9');
  ok('1. the run reads the taken document as the original\'s settings and rulings', JSON.stringify(taken.tokens) === JSON.stringify(run.tokens) && JSON.stringify(taken.rulings) === JSON.stringify(run.rulings));
  const named = report(r, { fileName: 'Copy', fileKey: 'COPY9', date: 'd' }, Object.assign({}, taken, { contextName: kept.name, contextText: kept.text, adoptedFrom: kept.adoptedFrom }));
  ok('1. the report names the entry applied, so a key mismatch is explained', /written for (.* \()?KEY123\)? and taken for this file/.test(named) && named.includes('## Context document') && !named.split('## Context document')[1].includes('KEY123'));
  // the next upload of the document the chat gives back (under this file's key): replaced with no prompt
  const before = p.sent.length;
  await p.send({ type: 'context-set', name: 'design-system-context.md', text: kept.text + '\n' });
  ok('1. the document given back replaces it with no offer, no longer marked as taken', !p.sent.slice(before).some((m) => m.type === 'context-offer') && p.store['context:COPY9'].adoptedFrom === null);
  // 2. a drafted document on its own file; 3. the same on another file
  const draft = '# Draft\n\n```json audit-settings\n{ "libraries": { "MINE1": { "tokens": {} } } }\n```\n';
  ok('2. a drafted document on its own file is used as it is, no offer', otherFiles(draft, 'MINE1').length === 0 && settingsFor(draft, 'MINE1').from === 'context');
  const q = plugin({ fileKey: 'MINE2' });
  await q.send({ type: 'context-set', name: 'd.md', text: draft });
  ok('3. the drafted document on another file is taken on Upload, named by its key when routing names no file', !q.sent.some((m) => m.type === 'context-offer') && q.sent.some((m) => m.type === 'context' && m.adoptedFrom === 'MINE1'));
  ok('3. taken, it reads on that file', settingsFor(q.store['context:MINE2'].text, 'MINE2').from === 'context');
  // 4. several entries, none this file: the person picks; a pick of no entry is offered again
  const two = MD.replace('"KEY123": {', '"KEY456": { "tokens": { "stateAxis": "Mode" } }, "KEY123": {');
  ok('4. (the second entry is named)', Object.keys(settingsOf(two).libraries).length === 2);
  const t = plugin({ fileKey: 'COPY9' });
  await t.send({ type: 'context-set', name: 'x.md', text: two });
  const o4 = t.sent.find((m) => m.type === 'context-offer');
  ok('4. a document with several entries, none this file, offers each to pick from, routing\'s name with its key', o4 && o4.files.map((f) => f.key).sort().join() === 'KEY123,KEY456' && o4.files.some((f) => f.key === 'KEY123' && f.name));
  await t.send({ type: 'context-set', name: 'x.md', text: two, adopt: 'NOPE' });
  ok('4. a pick that names no entry is offered again, nothing kept', !t.store['context:COPY9'] && t.sent.filter((m) => m.type === 'context-offer').length === 2);
  await t.send({ type: 'context-set', name: 'x.md', text: two, adopt: 'KEY456' });
  const t4 = t.store['context:COPY9'];
  ok('4. the picked entry is the one applied, the other left as it was', settingsOf(t4.text).libraries.COPY9.tokens.stateAxis === 'Mode' && 'KEY123' in settingsOf(t4.text).libraries);
  // 5. a document that names this file: no change, no prompt
  const u = plugin({ fileKey: 'KEY123' });
  await u.send({ type: 'context-set', name: 'design-system-context.md', text: MD });
  ok('5. a document naming this file is kept as it is, with no offer', !u.sent.some((m) => m.type === 'context-offer') && u.store['context:KEY123'].text === MD && u.store['context:KEY123'].adoptedFrom === null);
  ok('a document with an entry for this file among others is used as it is', otherFiles(two, 'KEY123').length === 0);
  ok('adopting rewrites every mention of the original, routing, links and prose alike', adopted('a KEY123 b /design/KEY123/x "KEY123"', 'KEY123', 'C') === 'a C b /design/C/x "C"');
  ok('adopting leaves a longer key that holds the original alone', adopted('KEY1234 xKEY123', 'KEY123', 'C') === 'KEY1234 xKEY123');
  const routedOnly = '```json snapshot-routing\n{ "files": { "library": [{ "key": "TOK1", "roles": ["tokens"] }] } }\n```\n```json audit-settings\n{ "libraries": {} }\n```\n';
  ok('a file routing names only for another role is never offered', otherFiles(routedOnly, 'COPY9').length === 0);
}
// The workshop's own document, on a duplicate of its example library, when it is on this machine
{
  const W = path.join(process.env.HOME || '', 'Desktop/Workshop/dist/design-system-context.md');
  if (fs.existsSync(W)) {
    const wmd = fs.readFileSync(W, 'utf8'), files = otherFiles(wmd, 'pXSLahVA7Ob4Yj67URj4T0');
    ok('the workshop document on a duplicate is offered for it, and reads once taken', files.length === 1 && settingsFor(adopted(wmd, files[0].key, 'pXSLahVA7Ob4Yj67URj4T0'), 'pXSLahVA7Ob4Yj67URj4T0').from === 'context', JSON.stringify(files));
  }
}
// Selection: what the selection is, sits in or holds, by name; nothing a component scans the whole file
{
  const page = { type: 'PAGE', name: 'P', parent: null };
  const set = { type: 'COMPONENT_SET', name: 'Button', parent: page };
  const variant = { type: 'COMPONENT', name: 'Size=md', parent: set };
  const label = { type: 'TEXT', name: 'Label', parent: variant };
  const lone = { type: 'COMPONENT', name: 'Divider', parent: page };
  const chip = { type: 'COMPONENT_SET', name: 'Chip', parent: null }, chipV = { type: 'COMPONENT', name: 'State=Rest', parent: chip };
  const section = { type: 'SECTION', name: 'Inputs', parent: page, findAllWithCriteria: () => [chip, chipV, lone] };
  const frame = { type: 'FRAME', name: 'Notes', parent: page, findAllWithCriteria: () => [] };
  // the plugin's global, as the walks set it: what each walk saw, and what it left
  const seen = [], g = /** @type {any} */ (globalThis); g.figma = { skipInvisibleInstanceChildren: false };
  const looks = (find) => () => { seen.push(g.figma.skipInvisibleInstanceChildren); return find(); };
  section.findAllWithCriteria = looks(() => [chip, chipV, lone]); frame.findAllWithCriteria = looks(() => []);
  ok('a layer inside a variant selects its set', JSON.stringify(selectedSets([label])) === '["Button"]');
  ok('a variant and its set count once; a plain component is itself', JSON.stringify(selectedSets([variant, set, lone])) === '["Button","Divider"]');
  ok('a section holding components selects each, never a variant on its own', JSON.stringify(selectedSets([section])) === '["Chip","Divider"]');
  ok('nothing selected, or nothing a component, is the whole file', selectedSets([]).length === 0 && selectedSets([frame]).length === 0);
  frame.findAllWithCriteria = looks(() => { throw new Error('the page could not be loaded'); });
  let threw = false; try { selectedSets([frame]); } catch { threw = true; }
  ok('the search for components skips the hidden layers of instances, and leaves the setting as it was, a search that throws too', threw && seen.length === 3 && seen.every(Boolean) && g.figma.skipInvisibleInstanceChildren === false, JSON.stringify(seen));
  delete g.figma;
  const scoped = report(Object.assign({}, r, { scope: ['Button', 'Chip'] }), { fileName: 'X', fileKey: 'K', date: 'd' });
  ok('a selection run says its scope, and that the rest was not looked at', /- Scope: the selection only, 2 components \(Button, Chip\); every other component, and the file-level checks, were not looked at/.test(scoped));
  ok('a selected set the settings keep out is named as not scanned', /Not scanned, as the settings keep their page or section out of the audit: Chip/.test(report(Object.assign({}, r, { scope: ['Button', 'Chip'], unscanned: ['Chip'] }), { fileName: 'X', fileKey: 'K', date: 'd' })));
  ok('a run on selected screens names them and says nothing about the rest', /- Scope: the selection only, 2 screens \(Checkout, Welcome\); every other screen, and the file-level checks, were not looked at/.test(report(Object.assign({}, r, { screenScope: ['Checkout', 'Welcome'], screensDropped: [] }), { fileName: 'X', fileKey: 'K', date: 'd' })));
  ok('selected screens the audit does not walk are named', /Not walked, as their page is out of the audit or hidden: Legacy/.test(report(Object.assign({}, r, { screenScope: ['Welcome'], screensDropped: ['Legacy'] }), { fileName: 'X', fileKey: 'K', date: 'd' })));
  ok('a selection holding no component says so, not "nothing was selected"', /- Scope: the whole file \(the selection held no component or screen\)/.test(report(Object.assign({}, r, { selectionHeldNone: true }), { fileName: 'X', fileKey: 'K', date: 'd' })));
  ok('a whole-file run says so', /- Scope: the whole file \(nothing was selected\)/.test(report(r, { fileName: 'X', fileKey: 'K', date: 'd' })));
}

// The audit's list of stages, run as the list says: the stages that name Audit lite, in its order, each offered only where
// it applies to the file, and the tokens and icons stages through the snapshot plugin's own facts mode.
{
  const { REGISTRY, HANDLERS, ON_SELECTION, LIBRARY, offered, bucketFor: liteBucket, stagesFor } = /** @type {any} */ (mod.exports);
  const registry = JSON.parse(fs.readFileSync(path.join(ROOT, 'skills/figma-project-audit/scripts/stages.json'), 'utf8'));
  ok('the bundled list is the registry, unchanged', JSON.stringify(REGISTRY) === JSON.stringify(registry));
  ok('Audit lite runs file, components, variables and styles, icons and screens, in the list\'s order', JSON.stringify(stagesFor(REGISTRY, 'lite').map((s) => s.id)) === '["foundations","components","tokens","icons","screens"]');
  ok('every stage it runs has a handler, and only the components stage runs on a selection', stagesFor(REGISTRY, 'lite').every((s) => typeof HANDLERS[s.id] === 'function') && ON_SELECTION.join() === 'components');
  const all = { componentSets: true, tokens: true, icons: true, screens: true };
  ok('a product file offers the file and screens checks, no components check', JSON.stringify(offered({ componentSets: false, tokens: false, icons: false, screens: true }, false).map((s) => s.id)) === '["foundations","screens"]');
  ok('a file with everything offers every check, each with the list\'s label and description', JSON.stringify(offered(all, false).map((s) => ({ id: s.id, label: s.label, description: s.description }))) === JSON.stringify(stagesFor(registry, 'lite').map((s) => ({ id: s.id, label: s.label, description: s.description }))));
  ok('Screens offers its own seven checks, each by name', JSON.stringify((offered(all, false).find((s) => s.id === 'screens') || {}).parts) === JSON.stringify([['screens:detached', 'Detached components'], ['screens:raw', 'Hand-drawn shapes'], ['screens:unbound', 'Values without a token'], ['screens:text', 'Text without a style'], ['screens:outside', 'Parts not from the library'], ['screens:override', 'Changes no property allows'], ['screens:usage', 'Component usage']].map(([id, label]) => ({ id, label }))) && offered(all, false).filter((s) => s.parts).length === 1);
  ok('a check that does not apply is not offered: no variables, no icon page', JSON.stringify(offered({ componentSets: true, tokens: false, icons: false }, false).map((s) => s.id)) === '["foundations","components"]');
  ok('a file with no components offers no components check', !offered({ componentSets: false, tokens: true, icons: false }, false).some((s) => s.id === 'components'));
  ok('a selection offers only the components check', JSON.stringify(offered(all, true).map((s) => s.id)) === '["components"]');
  ok('the window holds no stage words of its own: they come from the list', !registry.stages.some((s) => fs.readFileSync(path.join(HERE, '..', 'ui.html'), 'utf8').includes(s.description)));

  // the bundled checks are library.mjs's own: one payload, the same findings
  const lib = await import(path.join(ROOT, 'skills/figma-foundations-audit/scripts/library.mjs'));
  const col = (values, extra = {}) => ({ modes: ['Light'], values: { Light: values }, alias: { Light: {} }, descriptions: extra.descriptions || {} });
  const facts = { tokens: { _meta: {}, collections: { Primitives: col({ 'Size/4': 4, 'Size/8': 8, 'Grey/1': '#eee' }, { descriptions: { 'Size/4': 'Small gaps' } }) },
    textStyles: [{ name: 'Body', bound: { fontSize: { name: 'Size/4' } }, authored: { letterSpacing: { unit: 'PIXELS', value: 0 } } }], paintStyles: [], effects: [] },
    icons: [{ name: 'plus', size: 16, unbound: 1 }, { name: 'plus', size: 24, unbound: 0 }, { name: 'minus', size: 16, unbound: 0 }], iconSets: ['plus', 'minus'], iconPage: 'Icons', used: [{ name: 'Size/8' }], components: 2 };
  ok('the bundled tokens and icons checks are library.mjs\'s, finding for finding', JSON.stringify(LIBRARY.liveChecks(facts, 'K', { names: null })) === JSON.stringify(lib.liveChecks(facts, 'K', { names: null })));
  ok('…and so is when they apply', JSON.stringify(LIBRARY.liveApplies(facts)) === JSON.stringify(lib.liveApplies(facts)));
  const live = LIBRARY.liveChecks(facts, 'K', { names: null });
  ok('…and the fixture raises tokens and icons findings to file', live.tokens.findings.length >= 2 && live.icons.findings.length >= 1, JSON.stringify(live).slice(0, 300));

  // the report: library findings beside the others, bucketed by their own rule, and the checks run and not run
  const r2 = { audited: [{ set: 'Page list', id: '', stage: 'foundations', candidates: [{ sev: 'warning', rule: 'page-order', key: 'po', text: 't', advice: 'a' }] },
    { set: 'Primitives', id: '', stage: 'tokens', candidates: [{ sev: 'warning', rule: 'tokens-unused', key: 'tu', text: '1 token is used by nothing: Grey/1.', advice: 'Remove it.', bucket: 3 }, { sev: 'warning', rule: 'tokens-description', key: 'td', text: 'x', advice: 'y', bucket: 1 }] }],
    ran: [], stages: [{ id: 'foundations', label: 'File', status: 'ran' }, { id: 'components', label: 'Components', status: 'off' }, { id: 'tokens', label: 'Variables & styles', status: 'ran' }, { id: 'icons', label: 'Icons', status: 'n/a' }],
    library: { tokens: { ran: ['tokens-description', 'tokens-style-binding', 'tokens-naming', 'tokens-structure'] } }, foundations: { ran: ['page-order'], notRun: [] } };
  const md2 = report(r2, { fileName: 'X', fileKey: 'K', date: 'd' });
  const c2 = JSON.parse(md2.split('## Candidates')[1].replace(/^\s*```json\n/, '').replace(/\n```\s*$/, ''));
  ok('a tokens finding reaches the candidates with its own bucket, filed as the file\'s', c2[1].area === 'file' && c2[1].candidates.map((c) => c.bucket).join() === '3,1', JSON.stringify(c2[1]));
  ok('a file-level finding takes the list\'s bucket rule: page order first, as the dashboard files it', c2[0].candidates[0].bucket === 1 && liteBucket(REGISTRY.stages[0], 'page-order') === 'b1');
  ok('a scanner candidate takes its buckets.json bucket', JSON.parse(md.split('## Candidates')[1].replace(/^\s*```json\n/, '').replace(/\n```\s*$/, '')).every((g) => g.area === 'components' && g.candidates.every((c) => [1, 2, 3].includes(c.bucket))));
  ok('the run says which checks ran', md2.includes('- Checks run: File, Variables & styles'));
  ok('…and why each other did not', md2.includes('- Checks not run: Components (switched off in the plugin); Icons (the file has no icon page)'));
  ok('…and what the variables check covered, the unused check named as not run', md2.includes('- Variables and styles checks run: tokens-description, tokens-style-binding, tokens-naming, tokens-structure; unused tokens not checked'));
  ok('…and that no component was scanned, and why', md2.includes('- Scanned: no components; the components check did not run (switched off in the plugin)') && !md2.includes('- Rule families checked:'));
  const withUnused = report(Object.assign({}, r2, { library: { tokens: { ran: ['tokens-description', 'tokens-unused'] } } }), { fileName: 'X', fileKey: 'K', date: 'd' });
  ok('an unused-tokens check that ran says plainly that only this file\'s components count as users', withUnused.includes('tokens-unused; only this file\'s own components count as users of its tokens, so a token that only another file\'s components use is listed as unused'));
  ok('the bundled checks run the unused check on the file\'s own bindings, as the report says (selfUsed)', LIBRARY.liveChecks(facts, 'K', { names: null, selfUsed: true }).tokens.ran.includes('tokens-unused'));
  // Old and New both hold `ink`, and Use/text aliases New's (report ca2ef576)
  const two = (used) => ({ tokens: { _meta: { sources: { K: { plugin: '0.151.0', owns: { collections: ['Old', 'New', 'Use'] } } } }, textStyles: [], effects: [],
    collections: Object.fromEntries([['Old', 'ink'], ['New', 'ink'], ['Use', 'text']].map(([c, n], i) => [c, { id: 'VariableCollectionId:' + i + ':1', key: 'c' + i, modes: ['V'], values: { V: { [n]: i } }, keys: { [n]: 'k' + i }, descriptions: {},
      alias: { V: c === 'Use' ? { text: 'ink' } : {} }, ...(c === 'Use' && { aliasTo: { V: { text: { id: 'VariableID:1:9', collection: 'New', collectionId: 'VariableCollectionId:1:1' } } } }) }])) }, icons: [], iconSets: [], used: used.map((name) => ({ name })), components: 1 });
  const unusedIn = (l, used) => { const t = l.liveChecks(two(used), 'K', { names: null, selfUsed: true }).tokens; return JSON.stringify([t.findings.filter((f) => f.rule === 'tokens-unused').map((f) => f.where), t.unstated || null]); };
  ok('the bundled checks follow an alias to the collection it records, as library.mjs does', unusedIn(LIBRARY, ['text']) === '[["Old"],null]' && unusedIn(lib, ['text']) === '[["Old"],null]', unusedIn(LIBRARY, ['text']));
  const shared = report(Object.assign({}, r2, { library: { tokens: LIBRARY.liveChecks(two(['ink', 'text']), 'K', { names: null, selfUsed: true }).tokens } }), { fileName: 'X', fileKey: 'K', date: 'd' });
  ok('…and the report names each token kept as used by a name several collections share', shared.includes('kept as used by name alone, which several collections share: Old/ink'), shared.split('\n').find((l) => l.includes('styles checks run')));
  const nameless = Object.assign(two(['text']), { icons: [{ name: 'plus', size: 16, unbound: 0, variables: [{ name: 'VariableID:7:9', id: 'VariableID:7:9' }] }], iconSets: ['plus'] });
  const unnamed = (() => { try { return report(Object.assign({}, r2, { library: { tokens: LIBRARY.liveChecks(nameless, 'K', { names: null, selfUsed: true }).tokens } }), { fileName: 'X', fileKey: 'K', date: 'd' }); } catch (e) { return 'threw: ' + e.message; } })();
  ok('…and each icon that binds a variable Figma gave no name for', unnamed.includes('; plus: the icon binds VariableID:7:9, which Figma gave no name for') && !unnamed.includes('kept as used by name alone'), unnamed.split('\n').find((l) => /styles checks run|threw/.test(l)));
  const part = LIBRARY.liveChecks(Object.assign({}, facts, { unreadable: [{ name: 'Card', reason: 'Figma did not give the main component of 1 instance(s)' }] }), 'K', { names: null, selfUsed: true }).tokens;
  ok('…and not where Figma did not give every binding: no token is called unused, and the report says why', !part.ran.includes('tokens-unused') && !part.findings.some((f) => f.rule === 'tokens-unused')
    && report(Object.assign({}, r2, { library: { tokens: part } }), { fileName: 'X', fileKey: 'K', date: 'd' }).includes('unused tokens not checked: Figma did not give everything these bind, so a token they use could read as unused: Card (Figma did not give the main component of 1 instance(s))'));
  const stopped = report(Object.assign({}, r2, { stages: [{ id: 'components', label: 'Components', status: 'stopped', why: 'the scanner threw' }] }), { fileName: 'X', fileKey: 'K', date: 'd' });
  ok('a components check that applied and threw is said as stopped, never as a file with no components', stopped.includes('- Scanned: the components check stopped (the scanner threw)') && !stopped.includes('Scanned: no components'));
  const none = report(Object.assign({}, r2, { stages: [{ id: 'components', label: 'Components', status: 'n/a' }] }), { fileName: 'X', fileKey: 'K', date: 'd' });
  ok('…and a file with none says that', none.includes('- Scanned: no components; the file has none'));
  ok('the stages Audit lite does not run are named from the list', md2.includes('- Not part of this plugin, only the full audit runs them: Code target (') && md2.includes('Design and code ('));
}

// A whole run, against a fake figma that has a variable collection and no components: the stages the window chose run,
// the snapshot plugin's facts mode among them, and it never opens a window or posts to this one.
{
  const shown = [], posted = [];
  const vars = { 'V:1': { id: 'V:1', name: 'Size/4', valuesByMode: { m1: 4 }, description: '', key: 'k1', scopes: [], variableCollectionId: 'C:1', remote: false },
    'V:2': { id: 'V:2', name: 'Size/8', valuesByMode: { m1: 8 }, description: '', key: 'k2', scopes: [], variableCollectionId: 'C:1', remote: false } };
  const coll = { id: 'C:1', name: 'Primitives', modes: [{ modeId: 'm1', name: 'Default' }], variableIds: ['V:1', 'V:2'], remote: false, isExtension: false };
  const pg = { type: 'PAGE', name: 'Cover', children: [], findAll: () => [], findAllWithCriteria: () => [], findOne: () => null };
  const store = {};
  const figma = {
    fileKey: 'K', root: { name: 'Lib', type: 'DOCUMENT', children: [pg], getPluginData: () => '', setPluginData: () => { throw new Error('wrote'); }, findAllWithCriteria: () => [], findAll: () => [] },
    currentPage: { selection: [], name: 'Cover' }, skipInvisibleInstanceChildren: false,
    loadAllPagesAsync: async () => {}, on: () => {}, notify: (m) => posted.push({ type: 'notify', m }), closePlugin: () => {},
    showUI: (...a) => shown.push(a), ui: { postMessage: (m) => posted.push(m) },
    clientStorage: { getAsync: async (k) => store[k], setAsync: async (k, v) => { store[k] = v; }, deleteAsync: async (k) => { delete store[k]; } },
    variables: { getLocalVariablesAsync: async () => Object.values(vars), getLocalVariableCollectionsAsync: async () => [coll], getVariableByIdAsync: async (id) => vars[id] || null, getVariableCollectionByIdAsync: async (id) => (id === 'C:1' ? coll : null) },
    getLocalTextStylesAsync: async () => [], getLocalPaintStylesAsync: async () => [], getLocalEffectStylesAsync: async () => [], getStyleByIdAsync: async () => null,
    createText: () => { throw new Error('drew'); }, createPage: () => { throw new Error('made a page'); }, createFrame: () => { throw new Error('made a frame'); },
  };
  new Function('module', 'figma', '__html__', fs.readFileSync(path.join(HERE, '..', 'code.js'), 'utf8'))({ exports: {} }, figma, '<ui/>');
  await figma.ui.onmessage({ type: 'hello' });
  const offer = posted.find((m) => m.type === 'stages');
  ok('opening offers the checks that apply: the file and its variables, no components, no icons', offer && JSON.stringify(offer.stages.map((s) => s.id)) === '["foundations","tokens"]', JSON.stringify(posted));
  ok('Run waits for the list of checks: the window opens with it disabled, and enables it only once the list has arrived', /<fig-button id="run"[^>]*\bdisabled\b/.test(ui) && /!loaded/.test(ui));
  // two clicks in quick succession, against a store that answers slowly: neither write may be lost to a stale read
  const slow = { getAsync: figma.clientStorage.getAsync, setAsync: figma.clientStorage.setAsync };
  figma.clientStorage.getAsync = async (k) => { await new Promise((res) => setTimeout(res, 5)); return slow.getAsync(k); };
  figma.clientStorage.setAsync = async (k, v) => { await new Promise((res) => setTimeout(res, 5)); return slow.setAsync(k, v); };
  await Promise.all([figma.ui.onmessage({ type: 'stages-set', id: 'tokens', on: false }), figma.ui.onmessage({ type: 'stages-set', id: 'foundations', on: false }), figma.ui.onmessage({ type: 'stages-set', id: 'tokens', on: true })]);
  ok('clicks are written one after another: two boxes unticked and one ticked again leave exactly the one off', JSON.stringify(store['stages-off']) === '["foundations"]', JSON.stringify(store['stages-off']));
  posted.length = 0;
  // the window sends no list of its own: what runs is what the plugin has stored
  await figma.ui.onmessage({ type: 'run', id: 1 });
  const done = posted.find((m) => m.type === 'done');
  ok('the run finishes with a report', !!done, JSON.stringify(posted).slice(0, 600));
  ok('Audit lite opened its own window once, and the snapshot plugin\'s code, run inside it, opened none', shown.length === 1 && shown[0][0] === '<ui/>', JSON.stringify(shown));
  ok('…and posted nothing to Audit lite\'s window (no progress of its own)', posted.every((m) => ['done', 'notify'].includes(m.type)), JSON.stringify(posted.map((m) => m.type)));
  ok('the variables check ran on the live file and found the undescribed tokens', done && /- Checks run: Variables & styles/.test(done.text) && /"rule": "tokens-description"/.test(done.text), done && done.text.split('## Run')[1].slice(0, 900));
  ok('…the switched-off and inapplicable checks are said', done && done.text.includes('File (switched off in the plugin)') && done.text.includes('Components (the file has no components)') && done.text.includes('Icons (the file has no icon page)'));
  // the file read as self-contained: with no components of its own, nothing binds its two variables, and the report says why
  ok('…no components scanned, so the window counts none; the two findings are the undescribed and the unused tokens', done && done.sets === null && done.found === 2 && /"rule": "tokens-unused"/.test(done.text) && done.text.includes('only this file\'s own components count as users'), JSON.stringify(done && { sets: done.sets, found: done.found }));
  ok('…and the facts mode leaves skipInvisibleInstanceChildren as it found it', figma.skipInvisibleInstanceChildren === false);

  // a run on a selection: a whole-file check reports the selection, never "switched off", though its box is unticked
  const button = { type: 'COMPONENT', name: 'Button', parent: pg, children: [], findAll: () => [] };
  figma.currentPage.selection = [button];
  posted.length = 0;
  await figma.ui.onmessage({ type: 'run', id: 2, scope: 'selection' });
  const sel = posted.find((m) => m.type === 'done');
  ok('on a selection, a whole-file check says a run on a selection checks only what is selected', sel && sel.text.includes('File (a run on a selection checks only what is selected)') && !sel.text.includes('File (switched off'), sel && sel.text.split('## Run')[1].slice(0, 900));
  // the same selection with Whole file chosen: the run ignores it
  posted.length = 0;
  await figma.ui.onmessage({ type: 'run', id: 21, scope: 'file' });
  const whole = posted.find((m) => m.type === 'done');
  ok('with Whole file chosen, a selection is ignored: the run is not scoped', whole && whole.scoped === false && !whole.text.includes('a run on a selection checks only'), whole && whole.text.split('## Run')[1].slice(0, 400));
  ok('…and its Scope line says Whole file was chosen, not that nothing was selected', whole && whole.text.includes('the whole file (Whole file was chosen)') && !whole.text.includes('nothing was selected'));
  figma.currentPage.selection = [];
  // Selection chosen, but the selection emptied before Run: the run stops and says so, never audits the whole file
  posted.length = 0;
  await figma.ui.onmessage({ type: 'run', id: 22, scope: 'selection' });
  const gone = posted.find((m) => m.type === 'failed');
  ok('Selection chosen with nothing left selected: the run stops with a reason and no report', gone && /no longer holds a component or screen/.test(gone.why) && !posted.some((m) => m.type === 'done'), JSON.stringify(posted));

  // a document taken for this file: the next run uses it and its report names the entry it was written for
  await figma.ui.onmessage({ type: 'context-set', name: 'design-system-context.md', text: MD });
  posted.length = 0;
  await figma.ui.onmessage({ type: 'run', id: 3 });
  const tk = posted.find((m) => m.type === 'done');
  ok('a run after a document for another file is taken is judged by the document, its Settings line naming the entry taken', tk && tk.from === 'context' && /written for [^\n]*KEY123[^\n]* and taken for this file/.test(tk.text), tk && tk.text.split('## Run')[1].slice(0, 600));
  await figma.ui.onmessage({ type: 'context-clear' });

  // the file cannot be read on opening: said as that, with a way to try again, never as an audit that stopped
  posted.length = 0;
  const cols = figma.variables.getLocalVariableCollectionsAsync;
  figma.variables.getLocalVariableCollectionsAsync = async () => { throw new Error('the document is closing'); };
  await figma.ui.onmessage({ type: 'stages-get' });
  const lf = posted.find((m) => m.type === 'load-failed');
  ok('a file whose facts cannot be read on opening says so, with the error, and nothing else', lf && lf.why === 'the document is closing' && !posted.some((m) => m.type === 'failed' || m.type === 'stages'), JSON.stringify(posted));
  ok('…the window then holds Run and offers Try again, which asks again', /msg\.type === 'load-failed'\) \{ loaded = false; canRun\(\); \$\('retry'\)\.hidden = false; say\('error', 'This file could not be read'/.test(ui) && /type: 'stages-get'/.test(ui));
  figma.variables.getLocalVariableCollectionsAsync = cols;
  posted.length = 0;
  await figma.ui.onmessage({ type: 'stages-get' });
  ok('…and a retry that reads the file offers its checks', posted.some((m) => m.type === 'stages'));
}

// What to audit: on a product file with a layer of one screen selected, the window gets the whole file's checks and
// the selection's (Screens alone), and the count that enables Selection (stand-in shaped like the Sample screens file)
{
  let n = 0;
  const node = (type, name, kids = [], extra = {}) => { const x = { type, name, id: String(++n), visible: true, children: kids, fills: [], strokes: [], ...extra }; for (const k of kids) k.parent = x;
    x.findAll = (f) => { const out = []; const w = (y) => { for (const c of y.children || []) { if (!f || f(c)) out.push(c); w(c); } }; w(x); return out; };
    x.findAllWithCriteria = ({ types }) => x.findAll((c) => types.includes(c.type)); x.findOne = (f) => x.findAll(f)[0] || null; x.loadAsync = async () => {}; return x; };
  const alert = node('INSTANCE', 'Alert');
  const screens = node('PAGE', 'Screens', [node('FRAME', 'Projects', [node('RECTANGLE', 'Divider')]), node('FRAME', 'Account settings', [node('FRAME', 'Form', [alert])])]);
  const root = node('DOCUMENT', 'Sample screens', [node('PAGE', 'Cover', [node('FRAME', 'Thumbnail')]), screens]);
  root.getPluginData = () => ''; screens.selection = [alert];
  const walks = [];
  const posted = [], store = {}, handlers = {};
  const figma = { root, currentPage: screens, fileKey: 'K', mixed: Symbol('mixed'), skipInvisibleInstanceChildren: false, showUI() {}, on(e, f) { handlers[e] = f; }, closePlugin() {},
    ui: { postMessage: (m) => posted.push(m) }, loadAllPagesAsync: () => new Promise((r) => setTimeout(r, 20)), getNodeByIdAsync: async () => null, getStyleByIdAsync: async () => null,
    getLocalTextStylesAsync: async () => [], getLocalEffectStylesAsync: async () => [], getLocalPaintStylesAsync: async () => [],
    clientStorage: { getAsync: async (k) => store[k], setAsync: async (k, v) => { store[k] = v; }, deleteAsync: async (k) => { delete store[k]; } },
    variables: { getLocalVariableCollectionsAsync: async () => [], getLocalVariablesAsync: async () => [], getVariableByIdAsync: async () => null, getVariableCollectionByIdAsync: async () => null } };
  for (const n of [root, screens]) { const find = n.findAllWithCriteria; n.findAllWithCriteria = (c) => { if (c.types.includes('COMPONENT_SET')) walks.push([n.name, figma.skipInvisibleInstanceChildren]); return find(c); }; }
  new Function('module', 'figma', '__html__', fs.readFileSync(path.join(HERE, '..', 'code.js'), 'utf8'))({ exports: {} }, figma, '<ui/>');
  await figma.ui.onmessage({ type: 'hello' });
  const selMsg = posted.find((m) => m.type === 'selection'), st = posted.find((m) => m.type === 'stages' && !m.early);
  const early = posted.find((m) => m.type === 'stages' && m.early);
  ok('opening looks for components on the open page and in the file with the hidden layers of instances skipped, and puts the setting back', ['Screens', 'Sample screens'].every((w) => walks.some(([n, on]) => n === w && on)) && figma.skipInvisibleInstanceChildren === false, JSON.stringify(walks));
  ok('the open page\'s checks are sent first, marked early, before the whole file is read', early && posted.indexOf(early) < posted.indexOf(st) && early.stages.length > 0, JSON.stringify(early));
  ok('a layer in a screen selected: the window learns one screen, so Selection can be chosen', selMsg && selMsg.screens === 1 && selMsg.selected === 0 && selMsg.any === 1, JSON.stringify(selMsg));
  ok('…and gets both lists: the whole file\'s checks, and the selection\'s, Screens alone', st && st.stages.map((s) => s.id).includes('screens') && st.stages.length > 1 && JSON.stringify(st.selection.map((s) => s.id)) === '["screens"]', JSON.stringify(st));
  // the screens count fails (as it did live): the window is told why, and still gets the whole file's checks
  posted.length = 0;
  figma.loadAllPagesAsync = async () => { throw new Error('the pages could not be loaded.'); };
  await handlers.selectionchange();
  const failedCount = posted.find((m) => m.type === 'selection'), st2 = posted.find((m) => m.type === 'stages');
  ok('a screens count that throws posts why, and the whole file\'s checks with no selection list', failedCount && failedCount.why === 'the pages could not be loaded.' && failedCount.screens === 0 && st2 && st2.stages.length > 0 && st2.selection.length === 0, JSON.stringify(posted));
  ok('…and the window states it once, without a doubled full stop', /String\(why\)\.replace\(\/\\\.\$\/, ''\)/.test(ui));
  figma.loadAllPagesAsync = async () => {};
  screens.selection = [];
  posted.length = 0; await figma.ui.onmessage({ type: 'stages-get' });
  ok('nothing selected: no selection list, and nothing to enable Selection', posted.find((m) => m.type === 'stages').selection.length === 0 && posted.find((m) => m.type === 'selection').any === 0);
  ok('the window offers Whole file and Selection as radios, Selection disabled until the selection holds something, and sends the choice with Run',
    /<fig-radio name="scope" id="scope-file"[^>]*checked/.test(ui) && /<fig-radio name="scope" id="scope-sel"[^>]*disabled/.test(ui) && /scope: chosen\(\)/.test(ui) && /toggleAttribute\('disabled', !can\)/.test(ui));
  // Screens' own checks: a hand-drawn rectangle is found, and left out once Hand-drawn shapes is off; all seven off, Screens does not run
  const runText = async (id) => { posted.length = 0; await figma.ui.onmessage({ type: 'run', id, scope: 'file' }); const d = posted.find((m) => m.type === 'done'); return d ? d.text : JSON.stringify(posted.filter((m) => m.type === 'failed')); };
  const all5 = ['screens:detached', 'screens:raw', 'screens:unbound', 'screens:text', 'screens:outside', 'screens:override', 'screens:usage'];
  const withRaw = await runText(31);
  store['stages-off'] = ['screens:raw'];
  const noRaw = await runText(32);
  ok('Hand-drawn shapes on finds the drawn rectangle; off, its rows are left out', /"rule": "screen-raw"/.test(withRaw) && !/"rule": "screen-raw"/.test(noRaw), withRaw.slice(0, 300));
  ok('…and the report says it was switched off, so its absence is not read as clean', noRaw.includes('- Screens checks not run, switched off: Hand-drawn shapes') && !withRaw.includes('Screens checks not run'));
  store['stages-off'] = all5;
  const none = await runText(33);
  ok('with all seven off, Screens does not run', !/"rule": "screen-/.test(none) && !/Screens walked/.test(none));
  delete store['stages-off'];
  ok('the window shows Screens\' own checks alone, with no Screens box, and Screens runs while any is on', /s\.parts\.forEach/.test(ui) && /if \(\(s\.parts \|\| \[\]\)\.length\) return s\.parts\.every/.test(ui) && /stage\.id === 'screens' \? \(SCREEN_CHECKS\.every/.test(fs.readFileSync(path.join(HERE, '..', 'code.js'), 'utf8')));
  ok('a line sets the file\'s own check apart from the rest', /n === 1 && stages\[0\]\.id === 'foundations'/.test(ui) && /\.check-after-file\{border-top/.test(ui));
  ok('an early list never replaces the whole file\'s or clears a failed read, and is sent only while its read is the one under way', /msg\.early && \(loaded \|\| \$\('status'\)\.getAttribute\('data-load'\) === 'failed'\)\) return/.test(ui) && /!facts && p === factsP\) figma\.ui\.postMessage/.test(fs.readFileSync(path.join(HERE, '..', 'code.js'), 'utf8')));
  ok('Screens\' checks are one group named for Screens', /row\.setAttribute\('role', 'group'\)/.test(ui));
  ok('an early list shows the checks but holds Run until the whole file is read', /if \(!early\) loaded = true/.test(ui) && /showStages\(lists\[chosen\(\)\], msg\.off, msg\.early\)/.test(ui));
  ok('a click is kept in the window\'s own list, for both a check and one of Screens\' own, so the other scope\'s list shows it as stored (probed in a browser: File unticked, scope switched twice, stays unticked)', (ui.match(/keepOff\((s|p)\.id, !!(cb|pb)\.checked\)/g) || []).length === 2 && /function keepOff\(id, on\) \{ offSaved = /.test(ui));
  ok('…keeps each box as set across a rebuild, and with all five off counts Screens off for Run', /\[s\]\.concat\(s\.parts \|\| \[\]\)/.test(ui) && /s\.parts\.every\(/.test(ui));
}

// The checks are one question in a fieldset whose legend puts it, in the fewest words (knowledge/ui/components/checkbox.md, *How*), and a
// list that has not changed is not rebuilt, so focus and a box just clicked stay as they are.
{
  ok('the checks sit in a fieldset whose legend puts the question', /<fieldset class="checks" id="checks" hidden>\s*<legend class="checks-title">What to check\?<\/legend>/.test(ui));
  ok('the window rebuilds the checkboxes only when the list of checks changes', /if \(same\) \{ canRun\(\); return; \}/.test(ui));
}

ok('the plugin has no way to write to the file', !/setPluginData|setSharedPluginData/.test(fs.readFileSync(path.join(HERE, '..', 'code.js'), 'utf8').split('/* audit-lite generated end */')[1]));

console.log(failed ? `${failed} failed, ${passed} passed` : `${passed} passed`);
process.exit(failed ? 1 : 0);
