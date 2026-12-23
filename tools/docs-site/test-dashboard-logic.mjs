#!/usr/bin/env node
// What the dashboard computes and writes, held on its own source: that it
// scores with the shared model (scores.js), the words an audit ends with and the sweep's
// diff (audit.js), the queue row it writes as markup and the writes it sends (queue.js, record.js), with a
// Figma name in every field that reaches it. Run: node tools/docs-site/test-dashboard-logic.mjs
//
// The page is browser-only and its modules reach for the DOM when they load,
// so each pure function is lifted from its module's own text and run here
// with the real helpers it calls (labels.js, the record's isOpen and
// componentOf, lib/format.js). A function renamed or reshaped fails the lift,
// by name, rather than passing on a stale copy. What is DOM only (kpi, the
// run list, the changed list, the check catalogue) writes textContent for
// anything a file names; check.mjs reads that every module's names resolve.
// Of measures.js only what the checks could not read is held here, over a small stand-in document.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import * as labels from './src/dashboard/labels.js';
import { unusedNotRun } from '../figma-audit/stages.mjs';

let n = 0;
const ok = (name, cond, why = '') => { n++; assert.ok(cond, `${name}${why ? `\n${why}` : ''}`); console.log('ok', name); };
const read = (p) => fs.readFileSync(new URL(p, import.meta.url), 'utf8');

// lib/format.js, the real module (its one import.meta.env given a value, as test-lib.mjs does)
const fmtUrl = new URL('./src/lib/format.js', import.meta.url);
const F = await import(`data:text/javascript;base64,${Buffer.from(fs.readFileSync(fmtUrl, 'utf8').replace('import.meta.env', "({ BASE_URL: '/' })").replace(/from '(\.[^']+)'/g, (_, p) => `from '${new URL(p, fmtUrl).href}'`)).toString('base64')}`);

/* A declaration lifted whole from a module's text: `function name(` or `const name = `, to its closing brace. */
const lift = (src, name, file) => {
  let a = src.indexOf(`function ${name}(`);
  if (a < 0) a = src.indexOf(`const ${name} = `);
  assert.ok(a >= 0, `${file} no longer declares ${name}: this test lifts it by name`);
  if (src.slice(a - 6, a) === 'async ') a -= 6;                                // an async function stays async
  const line = src.slice(a, src.indexOf('\n', a));
  if (!line.includes('{') || /;\s*$/.test(line)) return line;                 // a one-line declaration
  let i = src.indexOf('{', a), d = 0;
  for (; i < src.length; i++) { if (src[i] === '{') d++; else if (src[i] === '}' && --d === 0) break; }
  return src.slice(a, i + 1) + (src[a] === 'c' ? ';' : '');
};
const run = (src, names, file, ctx) => {
  const c = vm.createContext(ctx);
  vm.runInContext(names.map((x) => lift(src, x, file)).join('\n') + `\n;this.__ = { ${names.join(', ')} };`, c);
  return c.__;
};

// ---- the score model: applied by tools/figma-audit/score-model.mjs, tested there (test-scores.mjs) ----
ok('the page scores with the one model the score report uses, and holds no copy of it',
  /import \{ computeScores \} from '\.\.\/\.\.\/\.\.\/figma-audit\/score-model\.mjs'/.test(read('./src/dashboard/scores.js')) && !/function computeScores/.test(read('./src/dashboard/scores.js')));

// ---- the words an audit ends with, and the sweep's diff (audit.js) ----
const A = run(read('./src/dashboard/audit.js'), ['auditHeadline', 'auditDetail', 'diffPrints', 'fileHeadline', 'ofFile'], 'audit.js', { plural: F.plural, Object });
ok('a run that filed and closed says both', A.auditHeadline(3, 2, 40, 0, 3) === '3 new findings, 2 closed');
ok('a run that reopened says which were new and which came back', A.auditHeadline(3, 0, 40, 1, 3) === '2 new findings, 1 finding reopened');
ok('a run that filed nothing new never says "Nothing to fix" while findings stay open', A.auditHeadline(0, 0, 40, 0, 5) === '5 findings still open, all already in the queue');
ok('…and says nothing to fix only when nothing is', A.auditHeadline(0, 0, 1, 0, 0) === 'Nothing to fix in 1 component' && A.auditHeadline(0, 4, 40, 0, 0) === '4 rows closed');
ok('the detail line says what the scan raised and what survived, or that nothing was', A.auditDetail(9, 4, 4, 0) === '9 raised by the scan, 4 survived judgement' && A.auditDetail(0, 0, 0, 0) === 'Every component scanned and nothing raised.');
ok('a run over several files names the file and which it is, and only a run of one says it is complete (report c22c7d27)',
  A.fileHeadline({ name: 'Foundations', n: 1, of: 3, next: 'Web' }) === 'Foundations audited (1 of 3)' && A.fileHeadline(false) === 'Audit complete' && A.fileHeadline({ name: 'Web', n: 1, of: 1 }) === 'Audit complete');
{
  const three = { name: 'Foundations', n: 1, of: 3 };
  ok('…and a later stage that threw still leaves the file named on its toast', A.ofFile(three, '3 new findings') === 'Foundations (1 of 3): 3 new findings' && A.ofFile(false, '3 new findings') === '3 new findings');
  const threw = [], src0 = read('./src/dashboard/audit.js');
  const RO = run(src0, ['ofFile', 'runOtherStages'], 'audit.js', { String, Boolean, batching: three, otherStages: async () => { throw new Error('x'); }, toast: (t) => threw.push(t) });
  await assert.rejects(RO.runOtherStages({}, {}, 1, { title: '3 new findings', tone: 'ok' }));
  ok('…as the run shows it', threw.length === 1 && threw[0] === 'Foundations (1 of 3): 3 new findings', JSON.stringify(threw));
  const os = lift(src0, 'otherStages', 'audit.js');
  ok('…and the stages\u2019 own last line takes the file\u2019s headline and names the next', /return \{ title: fileHeadline\(batching\) \+/.test(os) && /batching && batching\.next \? "Next: " \+ batching\.next/.test(os));
  // the run itself: each file's headline is asked while the run stands on that file, and the closing account comes once
  const src = read('./src/dashboard/audit.js'), toasts = [];
  const sb = { say() {}, lock() {}, unlock() {}, endProgress() {}, runProgress() {}, contextRules: async () => ({}), toast: (t, tone, o) => toasts.push([t, o.detail]), Set, Object, String,
    ctx: { libKey: 'a', switchLib: async () => {} }, api: {}, auditing: false, runSpend: null, lastSaid: {}, auditDone: true, runAudit: async () => {} };
  vm.createContext(sb);
  vm.runInContext('let batching = false;\n' + lift(src, 'fileHeadline', 'audit.js') + '\nconst runOtherStages = async () => toast(fileHeadline(batching), "ok", { detail: batching.next });\n' + lift(src, 'skips', 'audit.js') + '\n' + lift(src, 'runFiles', 'audit.js') + '\nthis.runFiles = runFiles;', sb);
  await sb.runFiles([{ key: 'a', label: 'Foundations', open: true }, { key: 'b', label: 'Icons', open: true }], 'all');
  ok('…each file in its turn, the next one named, and one closing account after the last',
    JSON.stringify(toasts.slice(0, 2)) === JSON.stringify([['Foundations audited (1 of 2)', 'Icons'], ['Icons audited (2 of 2)', null]]) && toasts.length === 3 && toasts[2][0] === 'Audit finished', JSON.stringify(toasts));
  toasts.length = 0;
  await sb.runFiles([{ key: 'a', label: 'Foundations', open: true }, { key: 'w', label: 'Web', kind: 'components', open: false }, { key: 'b', label: 'Icons', open: true }], 'all');
  ok('…a closed file that will be passed over is never named as next', toasts[0][1] === 'Icons' && toasts[1][1] === null, JSON.stringify(toasts));
}
const diff = A.diffPrints({ Button: 'x', Card: 'y', Gone: 'z' }, { Button: 'x', Card: 'y2', New: 'w' });
ok('the sweep diff: changed, added and removed, each sorted, the unchanged in none', JSON.stringify(diff) === JSON.stringify({ changed: ['Card'], added: ['New'], removed: ['Gone'] }));
ok('a first sweep against no baseline adds everything', JSON.stringify(A.diffPrints(null, { b: 1, a: 1 })) === JSON.stringify({ changed: [], added: ['a', 'b'], removed: [] }));

// ---- a run for a file with no component set (report e58c452c): what the tokens and icons stages read ----
const RM = run(read('./src/dashboard/audit.js'), ['runMeasures'], 'audit.js', { Object });
const ran = [{ id: 'tokens', status: 'ran' }, { id: 'icons', status: 'n/a' }];
ok('a tokens-only file (no scan) records the measures its tokens stage read',
  JSON.stringify(RM.runMeasures(false, null, { collections: 3, variables: 40, textStyles: 2, effectStyles: 1 }, ran)) === JSON.stringify({ collections: 3, variables: 40, textStyles: 2, effectStyles: 1 }));
ok('an icons file\'s scan of 0 sets keeps its own measures and adds the icons walked',
  JSON.stringify(RM.runMeasures(true, { sets: 0, pages: 1 }, { iconSets: 2, icons: 6 }, ran)) === JSON.stringify({ iconSets: 2, icons: 6, sets: 0, pages: 1 }));
ok('no run measures where a stage stopped (an icon page whose read reached no icon), a scan was partial, or nothing was read',
  RM.runMeasures(false, null, { iconSets: 0, icons: 0 }, [{ id: 'icons', status: 'stopped' }]) === null && RM.runMeasures(true, null, { collections: 1 }, ran) === null && RM.runMeasures(false, null, null, ran) === null);
{ const other = lift(read('./src/dashboard/audit.js'), 'otherStages', 'audit.js');
  ok('the page records a run for a file the components stage never ran on, and an icon page that yielded no icon stops its stage',
    /if \(!runId\) \{[^}]*runId = await recordRun\(\[\], 0, 0, 0, measures, 0\)/.test(other) && /await recordMeasures\(measures\)/.test(other)
    && /no icon component the read reached/.test(other) && /return \{ status: "stopped", why \}/.test(other) && !/return "empty"/.test(other)); }

{ const src = read('./src/dashboard/audit.js'), other = lift(src, 'otherStages', 'audit.js');
  ok('the page reads the file with its own settings and roles, and stops the icons stage where an icons-routed file shows no icon page',
    /await api\.scripts\(ctx\.libKey\)/.test(other) && /fact === "icons" && !applies\.icons && \(sc\.fileRoles \|\| \[\]\)\.includes\("icons"\)\)\s*throw/.test(other)
    && /async scripts\(file\)[^\n]*\?file=/.test(read('./src/dashboard/api.js')));
  ok('whether the components scan ran is a flag runAudit sets, never read from what the scan returned (a changes-audit of gone sets audits none)',
    /runMeasures\(!!scan\.scanned, /.test(other) && /scan\.scanned = true;/.test(lift(src, 'runAudit', 'audit.js')) && !/audited \|\| \[\]\)\.length > 0 \|\| !!scan\.measures/.test(other));
  ok('a stage whose checks ran nothing says its own words: icons and tokens apart',
    /stage\.target === "icons" \? "the icon page holds no icon component[^"]*" *\n? *: "the tokens checks ran nothing[^"]*"/.test(other)); }

// ---- why the unused-tokens check did not run (report b61237ba): each cause its own words ----
{ const said = [];
  const note = async (out) => { said.length = 0;
    const L = run(read('./src/dashboard/audit.js'), ['libraryStage'], 'audit.js', { Object, String, readLibrary: async () => ({ tokens: { findings: [], scope: [], ...out } }), fileStage: async () => ({}),
      stageBrief() {}, stageLine: () => 'no findings', stageEnd: (l, e) => l + ' stopped: ' + e.message, bucketFor: () => null, unusedNotRun, tell: (s, t) => said.push(t) });
    await L.libraryStage({ label: 'Tokens', target: 'tokens', owner: 'x', checks: { result: 'tokens' } }); return said.join(' '); };
  const unread = await note({ ran: ['tokens-naming'], unreadable: [{ name: 'Card', reason: 'timed out' }, { name: 'Menu', reason: 'no answer' }] });
  ok('unused tokens not checked for what Figma did not give: each component is named with its reason, and no other file is blamed',
    /NOT checked/.test(unread) && unread.includes('Card (timed out), Menu (no answer)') && !/other files|snapshot watch/.test(unread), unread);
  const shared = await note({ ran: ['tokens-naming'], usedElsewhere: true });
  ok('everything given but the file not known as the only user of its tokens: that is the reason said', /NOT checked/.test(shared) && /only user/.test(shared) && /snapshot watch/.test(shared), shared);
  const both = await note({ ran: ['tokens-naming'], unreadable: [{ name: 'Card', reason: 'timed out' }], usedElsewhere: true });
  ok('both hold: both are said', both.includes('Card (timed out)') && /only user/.test(both), both);
  ok('the unused check ran: no reason is given', !/NOT checked/.test(await note({ ran: ['tokens-unused'] })));
  // bin/audit's own handler, run the same way: a session is told what the page is
  const told = [], out = { ran: ['tokens-naming'], findings: [], scope: [], usedElsewhere: true };
  const A = run(read('../figma-audit/audit-session.mjs'), ['libraryStage'], 'audit-session.mjs', { Object, readLibrary: async () => ({ out: { tokens: out } }), file() {}, bucketFor: () => null, unusedNotRun, console: { log: told.push.bind(told) } });
  await A.libraryStage({ label: 'Tokens', target: 'tokens', checks: { result: 'tokens' } });
  ok('a session run says the same reason, under its stage', told.length === 1 && /^Tokens: .*only user/.test(told[0]), told.join('|')); }

// ---- the queue row (queue.js): every field a Figma file names reaches the markup escaped ----
const queue = read('./src/dashboard/queue.js');
const helpers = ['dated', 'SKILL_ID', 'said', 'STOCK_ADVICE', 'advice', 'problem', 'cell', 'contrastCells', 'COLUMNS'];
const Q = run(queue, helpers, 'queue.js', { esc: F.esc, fmtDate: F.date, sentence: (s) => { const t = String(s || '').trim(); return !t ? '' : (/[.!?:]$/.test(t) ? t : t + '.'); }, OWNER_LABEL: labels.OWNER_LABEL, ownerLabel: (o, t) => labels.ownerLabel(o, 'web', t), RegExp, Object, String, Array });
// the row's markup, lifted from build(): from the labelled-by ids to the end of the innerHTML it writes
const b = lift(queue, 'build', 'queue.js');
const from = b.indexOf("const row_ = "), to = b.indexOf("'</div>';", b.indexOf('row.innerHTML =')) + "'</div>';".length;
ok('build() still writes a row\'s markup in one innerHTML assignment', from > 0 && to > from);
const sevLabel = vm.runInNewContext(`(${queue.match(/export const SEV_LABEL = (\{[^\n]*\});/)[1]})`);
const rowHtml = (id, r, bucket = 'b1') => {
  const c = vm.createContext({ ...Q, esc: F.esc, SEV_LABEL: sevLabel, OWNER: labels.OWNER, LANDS: labels.LANDS, placeOf: labels.placeOf, openNodeOf: labels.openNodeOf, ownerLabel: (o, t) => labels.ownerLabel(o, 'web', t), id, r, bucket, n: '1.1', row: {} });
  vm.runInContext(b.slice(from, to), c);
  return c.row.innerHTML;
};
const NAME = '<img src=x onerror=alert(1)>';
const html = rowHtml(`n1-"${NAME}`, { where: `Button ${NAME} — panel`, layer: `Label ${NAME}`, sev: `warn"><script>1</script>`, owner: `x"${NAME}`, lands: 'figma', fix: ['&lt;b&gt;escaped by rows.mjs&lt;/b&gt;'], rec: ['Use `token`'], failedWhy: `Figma said ${NAME}` });
ok('the row says the layer beside its component', /Button [^<]* — panel › Label /.test(html), html);
ok('a hostile name in the row\'s where, layer, id, severity, owner and last failure never becomes an element', !/<img|<script/i.test(html), html);
// a value that ended its attribute early would leave an attribute of its own (onerror=) in the tag
const attrs = new Set([...html.matchAll(/<\w+((?:\s+[\w-]+(?:="[^"]*")?)*)\s*\/?>/g)].flatMap((m) => m[1].replace(/="[^"]*"/g, '').trim().split(/\s+/).filter(Boolean)));
const tags = new Set([...html.matchAll(/<(\w+)/g)].map((m) => m[1]));
ok('…and never ends an attribute early: the tags and attributes are the row\'s own, and its ids carry the quote as an entity',
  [...tags].every((t) => ['input', 'div', 'span', 'a', 'ul', 'li', 'p', 'label', 'textarea', 'button'].includes(t))
  && [...attrs].every((a) => !/^on/.test(a)) && attrs.has('aria-labelledby') && html.includes('id="tick-n1-&quot;&lt;img'), [...tags, ...attrs].join(' '));
ok('the where is shown as text, its dash and words kept', html.includes('Button &lt;img src=x onerror=alert(1)&gt; — panel'));
ok('a row the Figma file filed carries "Fix this" only in the first bucket', html.includes('>Fix this</button>') && !rowHtml('x', { where: 'A', fix: ['f'] }, 'b2').includes('Fix this'));
ok('an unknown lands value draws no tag', !rowHtml('x', { where: 'A', fix: ['f'], lands: `"${NAME}` }).includes('lands-tag'));
// a list-only file-wide row leads with its check, which is stored unescaped and may quote the file's names
const lead = Q.problem({ where: 'Page list', check: `page names differ: ${NAME}`, fix: ['Page list: a, b'] });
ok('a file-wide row leads with its check, escaped, then its list', lead.length === 2 && lead[0] === 'Page names differ: &lt;img src=x onerror=alert(1)&gt;.' && lead[1] === 'Page list: a, b', JSON.stringify(lead));
ok('a row that states its problem shows its fix lines as they are', JSON.stringify(Q.problem({ where: 'Button', check: 'x', fix: ['Button is dimmed twice'] })) === '["Button is dimmed twice"]');
ok('the stock advice the row\'s own buttons already offer is not repeated', Q.advice(['Fix it in Figma, or record a ruling.', 'Bind it to `space/4`', '']).join('|') === 'Bind it to `space/4`');
ok('a stored date reads as the page writes dates, in a cell', Q.cell('The fix', 'Raised on 2026-10-11').includes('<li>Raised on 11 Oct 2026</li>'));
ok('a skill named in a row\'s text is said by its chip\'s label', Q.said('Still raised by figma-components-audit on 2026-10-11') === 'Still raised by Components on 11 Oct 2026');
const two = Q.contrastCells({ fix: ['In Figma — a boolean', 'In MUI — a variant', 'A plain sentence — with a dash'], rec: ['In Figma: make it a variant', 'In code: add a prop', 'See the docs'] }, ['What differs', 'Pick one']);
ok('a comparison row splits only a labelled side, and offers the options as choices', (two.match(/class="side"/g) || []).length === 2 && two.includes('<li class="opt-note">A plain sentence — with a dash</li>') && (two.match(/class="opt"/g) || []).length === 2);
// ---- the queue's writes (queue.js) and the record they go through (record.js) ----
// The service merges a write into the stored row per key: a key left out keeps its value, null clears it.
const LB = run(read('./src/dashboard/labels.js'), ['BREAKING', 'isBreaking'], 'labels.js', {});
const W = run(queue, ['writeRow', 'standingOf', 'unverified', 'sectionOf'], 'queue.js', { store: { doc: (p) => ({ set: async (b) => { W.sent = [p, b]; } }) }, Object, ctx: { statusTab: 'open' }, isBreaking: LB.isBreaking });
await W.writeRow('a', { done: true, n: '1.2', verified: null });
ok('a row write sends only the keys it changes, never the row\'s place on screen', W.sent[0] === 'rows/a' && JSON.stringify(W.sent[1]) === '{"done":true,"verified":null}', JSON.stringify(W.sent));
ok('an edited note clears its answer in the debounced save, however many keystrokes follow', /staleAnswer\.add\(id\)/.test(queue) && /save\(id, staleAnswer\.delete\(id\) \? \{ noteAnswer: null, noteAnsweredAt: null \}/.test(queue));
ok('a refused write takes back only its own keys, and only where they still hold what it set', /function restore\(held, coll, id, was, sent\)/.test(read('./src/dashboard/record.js')) && /cur\[k\] !== sent\[k\]/.test(read('./src/dashboard/record.js')));
ok('every row write goes through that one helper', (queue.match(/store\.doc\("rows\/"/g) || []).length === 1);
ok('no row write sends undefined, which the merge would read as "keep the old value"',
  !/\b(verified|verifiedAt|verifyNote|noteAnswer|noteAnsweredAt|failedWhy|failedAt)\s*[:=][^\n]*\bundefined\b/.test(queue));
{
  // report 341cc9c6: Fix all took every row of a category, so one row's note went to 40 rows of other checks
  const rows = { a: ['structure', 'structure|hidden|/Badge'], b: ['structure', 'structure|hidden|/Icon'], c: ['structure', 'structure|dead-spread|/Card'], d: ['W12', 'W12|Content slot'], e: ['W12', 'W12|Rows slot'],
    f: ['tokens-unused', 'tokens-unused|Primitives'], g: ['tokens-unused', 'tokens-unused|Semantic'], h: ['tokens', null], i: ['tokens', null], j: ['tokens', 'tokens|fill|/A'], k: ['structure', 'structure|hidden|/Done'],
    l: ['tokens', 'tokens|paddingLeft|/'], m: ['tokens', 'tokens|paddingRight|/'], n: ['tokens', 'tokens|topLeftRadius|/'], o: ['tokens', 'tokens|bottomRightRadius|/A'], p: ['tokens', 'tokens|minHeight|/'], q: ['tokens', 'tokens|maxWidth|/A'] };
  const st = Object.fromEntries(Object.entries(rows).map(([id, [rule, key]]) => [id, { rule, key, bucket: 1, done: id === 'k' }]));
  const Q2 = run(queue, ['oneBox', 'checkOf', 'siblingsOf'], 'queue.js', { state: st, rowsIn: () => Object.keys(st), String });
  ok('Fix all runs the open rows of the same check, never its whole category', Q2.siblingsOf('a').join() === 'a,b' && Q2.siblingsOf('c').join() === 'c', Q2.siblingsOf('a').join());
  ok('…and where the rule is the check itself, every layer or variable it names', Q2.siblingsOf('d').join() === 'd,e' && Q2.siblingsOf('f').join() === 'f,g' && Q2.siblingsOf('h').join() === 'h,i');
  ok('…the sides of one box are one check: its paddings, its corners, its smallest and largest sizes', ['l', 'n', 'p'].map((x) => Q2.siblingsOf(x).join()).join(' ') === 'l,m n,o p,q', ['l', 'n', 'p'].map((x) => Q2.siblingsOf(x).join()).join(' '));
}
const fixRows = lift(queue, 'fixRows', 'queue.js'), planFix = lift(queue, 'planFix', 'queue.js');
ok('a fix that ran clears the last failure, and the result counts only the rows their re-check cleared',
  /failedWhy: null, failedAt: null/.test(fixRows) && /if \(still === false\) \{ fixed\+\+;/.test(fixRows));
// a description is written as markdown, naming only what the component has (report 82d64247: plain "description" text,
// "## Usage" on the canvas, props a chart never had)
{
  const fixTxt = read('../../skills/figma-components-audit/scanner/fix.txt');
  ok('the fix prompt writes a description to descriptionMarkdown, never description, and names no prop the component lacks',
    /written to `node\.descriptionMarkdown`, never `node\.description`/.test(fixTxt) && /never name one it lacks/.test(fixTxt) && /componentPropertyDefinitions/.test(fixTxt));
}
ok('the code\'s own {error} is a failure, never "applied" (fix.txt asks the code to return one when the node is not found)',
  /if \(out && typeof out === "object" && out\.error\) throw/.test(fixRows) && fixRows.indexOf('out.error) throw') < fixRows.indexOf('applied.push(id)'));
ok('the prompt\'s refusal ("Not fixed: …") is never offered to run', /if \(REFUSED\.test\(plan\.summary \|\| ""\)\) return \{ why/.test(planFix));
ok('Figma closing mid-run stops the rest, rather than failing each row in turn', /e\.code === "no_plugin"\) gone = /.test(fixRows) && /if \(stop \|\| gone\)/.test(fixRows));
ok('the settings and the fix instruction are read once per run, and each owner\'s check runs once over every changed component, through the one recheck',
  (fixRows.match(/contextRules\(\)/g) || []).length === 1 && (fixRows.match(/await recheck\(/g) || []).length === 1 && !/OWNER_CHECK/.test(fixRows) && !/contextRules|api\.scripts/.test(planFix));
// ---- the one check-and-compare (recheck) that Fix, the row's Verify and the toolbar's Verify read ----
const runs = [];
// what figma-component-descriptions' verify.js answers in Figma (957cace5), and the body it was sent
const verifyJs = read('../../skills/figma-component-descriptions/scripts/verify.js');
const desc = { sent: null, answer: null, scripts: { descriptions: verifyJs, stages: null } };
let raisedOnButton = ['Button padding is raw'];
const RC = run(queue, ['FILE_WIDE', 'WHOLE_FILE_CHECK', 'targetOf', 'writesDescription', 'descriptionFaults', 'recheck', 'recheckable'], 'queue.js', {
  OWNER: labels.OWNER, componentOf: labels.componentOf, ownerLabel: (o) => o, sentence: (x) => String(x).replace(/\.?$/, '.'), Object, Set, Error, RegExp, String, JSON,
  api: { scripts: async () => desc.scripts }, gatherTimeout: () => 1000, stageById: () => null,
  SCANS: 'nothing', bridge: { exec: async (code) => { desc.sent = code; if (desc.answer instanceof Error) throw desc.answer; return desc.answer; } },
  OWNER_CHECK: {
    'figma-components-audit': async (targets) => { runs.push(['c', targets]); return { Button: raisedOnButton, Card: [] }; },
    'figma-variable-audit': async () => { throw Object.assign(new Error('The source library isn\u2019t open'), { code: 'no_plugin' }); },
    'component-validator': async (targets) => { runs.push(['v', targets]); return {}; },
    'figma-foundations-audit': async () => ({}),
  } });
const got = await RC.recheck({
  a: { owner: 'figma-components-audit', where: 'Button \u2014 panel', check: 'Button padding is raw' },
  b: { owner: 'figma-components-audit', where: 'Card', check: 'Card fill is raw' },
  c: { owner: 'figma-components-audit', where: 'Gone', check: 'x' },
  d: { owner: 'figma-components-audit', where: 'Whole library', check: 'x' },
  e: { owner: 'figma-variable-audit', where: 'Colour', check: 'x' },
  f: { owner: 'component-validator', where: 'Chip', check: 'x' },
  g: { owner: 'figma-snapshot-router', where: 'Card', check: 'Breaking for designers: x' },
}, {});
ok('recheck runs each owner\'s check once over its rows\' components', JSON.stringify(runs) === JSON.stringify([['c', ['Button', 'Card', 'Gone']], ['v', ['Chip']]]), JSON.stringify(runs));
{
  const heard = [], ran = runs.length, wait = { say: (t) => heard.push(t) };
  await RC.recheck({ a: { owner: 'figma-components-audit', where: 'Button', check: 'x' }, b: { owner: 'figma-components-audit', where: 'Card', check: 'x' }, f: { owner: 'component-validator', where: 'Chip', check: 'x' } }, {}, wait);
  ok('recheck says each check as it starts, which it is of how many and on what (report 27864c80)',
    JSON.stringify(heard) === JSON.stringify(['Checking 1 of 2: figma-components-audit on 2 components\u2026', 'Checking 2 of 2: component-validator on Chip\u2026']), JSON.stringify(heard));
  heard.length = 0;
  await RC.recheck({ d: { owner: 'figma-components-audit', where: 'Whole library', check: 'x' }, g: { owner: 'figma-snapshot-router', where: 'Card', check: 'x' }, f: { owner: 'component-validator', where: 'Chip', check: 'x' } }, {}, wait);
  ok('…counted over the checks that run, never "2 of 2" with no 1', JSON.stringify(heard) === JSON.stringify(['Checking component-validator on Chip\u2026']), JSON.stringify(heard));
  runs.length = ran;
}
// the line of a check that waits on Figma: its time, and whom it waits for, on a clock the test turns
{
  let now = 1000, clocks = [], answer = null, status = [];
  const node = () => ({ textContent: '', children: [], attrs: {}, setAttribute(k, v) { this.attrs[k] = v; }, append(...k) { for (const x of k) { x.parent = this; this.children.push(x); } },
    remove() { this.parent.children = this.parent.children.filter((x) => x !== this); } });
  const box = node();
  // the wall clock set back an hour mid-wait: nothing reads it
  const W = run(queue, ['WAIT_SAY', 'waitsOn', 'queueWait'], 'queue.js', {
    Math, performance: { now: () => now }, Date: { now: () => -3600000 }, ctx: { libKey: 'L' }, api: { status: async () => { if (answer instanceof Error) throw answer; return answer; } },
    queueStatus: (t) => status.push(t), document: { getElementById: (id) => (id === 'queueWait' ? box : null), createElement: node },
    setInterval: (f) => { clocks.push(f); return clocks.length; }, clearInterval: (i) => { clocks[i - 1] = null; } });
  const tick = async () => { for (const f of clocks.filter(Boolean)) await f(); }, at = async (ms) => { now = 1000 + ms; await tick(); };
  const words = (i = 0) => box.children[i].children[0].textContent, time = (i = 0) => box.children[i].children[1];
  const wait = W.queueWait('Verifying 6 rows\u2026');
  await at(4000);
  ok('a waiting check shows its time, hidden from a screen reader, on a line of its own', time().textContent === ' 4 s' && time().attrs['aria-hidden'] === 'true' && words() === 'Verifying 6 rows\u2026' && JSON.stringify(status) === '[""]', JSON.stringify(status));
  const busyBy = (by, fileKey = 'L') => ({ files: [{ fileKey: 'OTHER', busy: { run: 1, by: 'x' } }, { fileKey, busy: { run: 3, by } }] });
  answer = busyBy('another'); await at(20000);
  ok('…with no Figma call of its own out (saving, or the validator service), whoever holds the file is not blamed', words() === 'Verifying 6 rows\u2026', words());
  wait.call = { file: 'L', since: now }; await at(25000);
  ok('…nor before its call has been out 10 s', words() === 'Verifying 6 rows\u2026', words());
  await at(31000);
  ok('…past it, it says it waits for another check in the same file, though that run began after its own step', words() === 'Verifying 6 rows\u2026 Waiting for another check in this file to finish.', words());
  answer = busyBy(wait.id); await at(72000);
  ok('…its own run in Figma is said as Figma not having answered, minutes counted as minutes', words() === 'Verifying 6 rows\u2026 Figma has not answered yet.' && time().textContent === ' 1 min 12 s', words());
  answer = new Error('down'); await at(79000);
  ok('…a service that does not answer leaves the reason as it was', words() === 'Verifying 6 rows\u2026 Figma has not answered yet.', words());
  wait.call = { file: 'SRC', since: now }; answer = busyBy('another', 'SRC'); await at(90000);
  ok('…a wait on the source library names it', words() === 'Verifying 6 rows\u2026 Waiting for another check in the source library to finish.', words());
  const second = W.queueWait('Re-running Card\u2026');
  ok('…a second check has its own line, and wipes no result beside the first', box.children.length === 2 && words(1) === 'Re-running Card\u2026' && words() !== words(1) && status.length === 1);
  now += 9000; const late = tick(); wait.call = null; wait.say('Saving\u2026'); await late;
  ok('…an answer that comes after the call ended writes nothing', words() === 'Saving\u2026', words());
  wait.end(); second.end();
  ok('…and an ended check leaves no line and no clock', !box.children.length && !clocks.some(Boolean));
}
// the call a wait is on is named to the service, and is out only while it is
{
  const bodies = [], wait = { id: 'w1', call: null }; let during = null;
  const src = read('./src/dashboard/api.js');
  const E = vm.runInNewContext('({' + src.slice(src.indexOf('  async exec('), src.indexOf('  async claude(')) + '})', { readOnly: () => false, performance: { now: () => 7 }, JSON,
    fetch: async (u, o) => { bodies.push(JSON.parse(o.body)); during = wait.call && wait.call.file; if (bodies.length > 1) throw new Error('gone'); return { json: async () => ({ ok: true }) }; } });
  await E.exec('x', { does: 'writes', asked: 'the person' }, 1, 'L', wait);
  const after = wait.call; await assert.rejects(E.exec('x', { does: 'reads' }, 1, 'L', wait));
  ok('a call to Figma carries its wait\'s id, and is what the wait is on until it answers or fails', bodies[0].by === 'w1' && during === 'L' && after === null && wait.call === null, JSON.stringify(bodies));
  ok('…and says whether it reads or writes, and who asked for a write, beside its file and its timeout', JSON.stringify(bodies.map((b) => [b.does, b.asked, b.timeout, b.fileKey])) === JSON.stringify([['writes', 'the person', 1, 'L'], ['reads', undefined, 1, 'L']]), JSON.stringify(bodies));
  const checks = queue.slice(queue.indexOf('const OWNER_CHECK = {'), queue.indexOf('const candidatesBySet'));
  ok('…every check a Verify runs hands its waiting line to each Figma call', (checks.match(/(api|bridge)\.exec\(/g) || []).length === 7 && (checks.match(/, line\);/g) || []).length === 7);
}
// a Verify that throws ends its wait: no clock runs on over its result
{
  const ended = [], stub = { Object, JSON, Date, state: { a: { where: 'Card' } }, ctx: {}, fixing: false, OWNER: 'o', document: { getElementById: () => null }, isBusy: () => false, busy: () => () => {}, recheckable: () => true,
    clearRowMessage() {}, rowMessage() {}, queueStatus() {}, toast() {}, sentence: (x) => x, ownerLabel: () => 'o', targetOf: () => 'Card', unverifiedRows: () => ['a'], contextRules: async () => { throw new Error('down'); },
    queueWait: () => ({ say() {}, end: () => ended.push(1) }) };
  const VR = run(queue, ['verifyRow', 'verifyTicked'], 'queue.js', stub);
  await VR.verifyRow('a'); ok('a row\'s Verify that fails ends its waiting line', ended.length === 1);
  await VR.verifyTicked(); ok('…and so does the toolbar\'s', ended.length === 2);
}
// by key where both have one (the review of components-audit 2.71.0): a row fixed in its first variant is reworded, and is not gone
{
  const keyed = raisedOnButton = [{ key: 'tokens|gap|/A/Days', text: 'B=2 has a raw gap of 4' }], ran = runs.length;
  const k = await RC.recheck({
    a: { owner: 'figma-components-audit', where: 'Button', key: 'tokens|gap|/A/Days', check: 'B=1 has a raw gap of 4 \u2014 also B=2' },
    b: { owner: 'figma-components-audit', where: 'Button', key: 'tokens|gap|/B/Days', check: 'B=2 has a raw gap of 4' },
    c: { owner: 'figma-components-audit', where: 'Button', check: 'B=2 has a raw gap of 4' },
  }, {});
  ok('recheck finds a reworded finding by its key, and the same words under another key are another finding', k.a.still === true && k.a.hits[0] === keyed[0].text && k.b.still === false, JSON.stringify(k));
  ok('…a row filed before keys is still read by its words', k.c.still === true, JSON.stringify(k.c));
  raisedOnButton = ['Button padding is raw']; runs.length = ran;
}
// the validator's own re-run hands the key on (second review of 2.71.0): one of a finding's two particulars fixed, the wording moves and the row is not cleared
{
  const V = run(queue, ['OWNER_CHECK'], 'queue.js', { Object, Array, Error, JSON, String, Set, ctx: {}, gatherTimeout: () => 1000, stageById: () => null, candidatesBySet: () => ({}),
    SCANS: 'nothing', bridge: { exec: async () => ({ components: [] }) },
    api: { scripts: async () => ({ snapshot: 'x' }), validate: async () => ({ ok: true, findings: [{ component: 'Chip', class: 'WC2', layer: 'Icon', key: 'WC2|Icon', detail: 'inside stroke of 2' }] }) } });
  const raised = await V.OWNER_CHECK['component-validator'](['Chip'], { codeTarget: 'web' });
  ok('the validator\'s re-run gives each finding its key beside its words', raised.Chip[0].key === 'WC2|Icon' && raised.Chip[0].text === 'WC2 \u00b7 Icon \u00b7 inside stroke of 2', JSON.stringify(raised));
}
// a dashboard audit files the layer, its node and the component's own id, and dismisses by key: two layers can share their words
{
  const filed = [], days = (at, node) => ({ key: 'tokens|itemSpacing|' + at + '/Days', rule: 'tokens', sev: 'error', text: 'Days has a raw gap of 7', advice: 'Bind it.', layer: at.slice(1) + ' \u203a Days', node });
  const FR = run(read('./src/dashboard/audit.js'), ['candidateId', 'nodesOf', 'fileRows'], 'audit.js', { Object, Set, OWNER: 'o', stagesFor: () => [], bucketFor: () => 'b1',
    api: { scripts: async () => ({}) }, pullRecord: async () => {}, fileStage: async (o, t, rd, findings, dismissed) => { filed.push({ findings, dismissed }); return {}; } });
  await FR.fileRows([{ set: 'Calendar', findings: [{ i: 0, sev: 'error', text: 'x' }], dropped: [{ i: 1, why: 'meant' }] }],
    { audited: [{ set: 'Calendar', id: '1:1', candidates: [days('/A', '1:2'), days('/B', '1:3')] }] });
  const { findings: [one], dismissed } = JSON.parse(JSON.stringify(filed[0]));
  ok('a dashboard audit files the layer and its node beside the component\'s id', one.layer === 'A \u203a Days' && one.layerNode === '1:2' && one.node === '1:1', JSON.stringify(one));
  ok('…and a candidate the judge dropped is dismissed though another says the same words', dismissed.length === 1 && dismissed[0].key === 'tokens|itemSpacing|/B/Days' && dismissed[0].why === 'meant', JSON.stringify(dismissed));
}
ok('…a finding the check still raises is still, one it no longer raises is cleared, with what reproduces',
  got.a.still === true && got.a.reach === 'ran' && got.a.hits[0] === 'Button padding is raw' && got.b.still === false && got.b.reach === 'ran');
ok('…a component a scoped check did not reach is no verdict, a whole-file check\'s silence is a clear',
  got.c.still === null && got.c.reach === 'absent' && got.f.still === false && got.f.reach === 'ran');
ok('…a file-wide row, a closed Figma and an owner with no check are each no verdict, said apart',
  got.d.reach === 'wide' && got.e.reach === 'shut' && got.e.still === null && got.g.reach === 'failed' && got.g.still === null);
// 957cace5: a description the audit no longer raises is checked by the descriptions skill's verify.js too
desc.answer = { ok: 1, compactOk: 0, missing: [], issues: [], duplicates: [], falseFixity: [],
  compactIssues: [{ page: 'Table', name: 'Card', bad: ['compact-tier component has full-structure headings'] }],
  unknownNames: [{ page: 'Chip bar', name: 'Card', names: ['Chip'] }] };
const dr = await RC.recheck({ b: { owner: 'figma-components-audit', where: 'Card', key: 'metadata|description', check: 'Card fill is raw' } }, { tokens: { internalPrefix: '_', groupSeparator: ' / ' } });
ok('a description row the audit clears is not verified while verify.js raises its description: it stays open with what it found',
  dr.b.still === true && dr.b.reach === 'ran' && dr.b.hits.some((h) => /full-structure headings/.test(h)) && dr.b.hits.some((h) => /names Chip, which the file does not define/.test(h)), JSON.stringify(dr.b));
ok('…verify.js runs with its CONFIG from the project\'s settings, its own logic unchanged',
  desc.sent.startsWith('// verify.js') && desc.sent.includes('const CONFIG = {"internalPrefix":"_","separator":"/"') && !desc.sent.includes('internalPrefix: null,') && desc.sent.endsWith(verifyJs.slice(verifyJs.indexOf('\n};') + 3)));
desc.answer = Object.assign({}, desc.answer, { compactIssues: [], unknownNames: [] });
ok('…and verify.js clean on it, the row is verified', (await RC.recheck({ b: { owner: 'figma-components-audit', where: 'Card', key: 'metadata|description', check: 'x' } }, {})).b.still === false);
desc.answer = Object.assign(new Error('Figma is closed'), { code: 'no_plugin' });
const dShut = (await RC.recheck({ b: { owner: 'figma-components-audit', where: 'Card', key: 'metadata|description', check: 'x' } }, {})).b;
desc.scripts = {};
const dNone = (await RC.recheck({ b: { owner: 'figma-components-audit', where: 'Card', key: 'metadata|guidance', check: 'x' } }, {})).b;
ok('…a verify.js that cannot run, or is not served, is no verdict, never a clear', dShut.still === null && dShut.reach === 'shut' && dNone.still === null && dNone.reach === 'failed');
desc.sent = null;
ok('…a row that writes no description is never sent to verify.js', (await RC.recheck({ b: { owner: 'figma-components-audit', where: 'Card', key: 'tokens|fill', check: 'x' } }, {})).b.still === false && desc.sent === null);
ok('a row gets its own Verify only where its check can re-run it: not a breaking change, not a file-wide row of a scoped check, not an owner with no check',
  RC.recheckable({ owner: 'figma-components-audit', where: 'Button' }) && !RC.recheckable({ owner: 'figma-snapshot-router', where: 'Card' })
  && !RC.recheckable({ owner: 'figma-components-audit', where: 'Whole library' }) && RC.recheckable({ owner: 'figma-foundations-audit', where: 'Page list' })
  && !RC.recheckable({ owner: 'figma-screens-audit', where: 'Home' }));
const verifyRowSrc = lift(queue, 'verifyRow', 'queue.js');
ok('the row\'s Verify stamps only on a verdict: closed (done, verified) when gone, open with what reproduces when not',
  /if \(v\.reach !== "ran"\) \{[\s\S]*?return queueStatus/.test(verifyRowSrc) && /done: true, verified: true/.test(verifyRowSrc) && /verified: false, verifiedAt: now, verifyNote: "Still reproduces on "/.test(verifyRowSrc)
  && (verifyRowSrc.match(/await recheck\(/g) || []).length === 1 && (lift(queue, 'verifyTicked', 'queue.js').match(/await recheck\(/g) || []).length === 1);
// ---- busy (busy.js): the one spinner mechanism ----
const busySrc = read('./src/dashboard/busy.js').replace(/^export /gm, '');
const clock = { now: 0, timers: [] };
const B = vm.runInNewContext(busySrc + ';({ busy, isBusy })', { WeakMap, Date: { now: () => clock.now }, setTimeout: (f, ms) => { const t = { f, at: clock.now + ms }; clock.timers.push(t); return t; }, clearTimeout: (t) => { clock.timers = clock.timers.filter((x) => x !== t); } });
const tick = (ms) => { clock.now += ms; for (const t of clock.timers.filter((x) => x.at <= clock.now)) { clock.timers = clock.timers.filter((x) => x !== t); t.f(); } };
const el = (tag) => ({ tagName: tag, a: {}, setAttribute(k, v) { this.a[k] = v; }, removeAttribute(k) { delete this.a[k]; } });
const btn = el('BUTTON');
let end = B.busy(btn);
ok('a pressed button is aria-disabled at once and shows no spinner before the threshold', btn.a['aria-disabled'] === 'true' && !btn.a['aria-busy'] && B.isBusy(btn));
end(); ok('…work done under the threshold never shows the spinner, and frees the button at once', !btn.a['aria-busy'] && !btn.a['aria-disabled'] && !B.isBusy(btn));
end = B.busy(btn); tick(1000);
ok('past the threshold it takes aria-busy, which draws the spinner', btn.a['aria-busy'] === 'true');
tick(100); end();
ok('…and once shown it holds its minimum before it goes', btn.a['aria-busy'] === 'true' && (tick(400), !btn.a['aria-busy'] && !btn.a['aria-disabled']));
const line = el('P'); end = B.busy(line); tick(1000);
ok('a step line takes aria-busy alone, never aria-disabled', line.a['aria-busy'] === 'true' && !('aria-disabled' in line.a)); end(); tick(500);
end = B.busy(btn); tick(1000); end(); const again = B.busy(btn); tick(500);
ok('a spell begun while the last one is held is not ended by the last one\'s clearing', btn.a['aria-disabled'] === 'true' && B.isBusy(btn)); again(); tick(500);
const css = read('./src/dashboard/dashboard.css');
ok('the spinner is drawn from aria-busy, and stills to a whole dotted ring under reduced motion',
  /:is\(\.button, \.fix-status\)\[aria-busy="true"\]::before \{[^}]*animation: busy-spin/.test(css) && /prefers-reduced-motion: reduce\) \{\s*:is\(\.button, \.fix-status\)\[aria-busy="true"\]::before \{ border-style: dotted/.test(css));
ok('a busy button keeps its width: the padding it gains at the start it gives up at the end',
  /padding-inline: calc\(var\(--space-12\) \+ var\(--busy-shift\)\) calc\(var\(--space-12\) - var\(--busy-shift\)\)/.test(css));
const srcs = queue + read('./src/dashboard/audit.js') + read('./src/dashboard/ask.js');
ok('every press that waits on work is busy through the one helper: Fix, Save as ruling, Delete, both Verifies, Audit, Check changes, Ask',
  ['busy(pressed)', 'busy(document.getElementById("ntoggle-" + id))', 'busy(del)', 'busy(btn)', 'busy(verifyBtn)', 'busy(auditBtn)', 'busy(sweepBtn)', 'busy(askSend)', 'busy(fixUi.el("fixStatus"))'].every((x) => srcs.includes(x))
  && !/(askSend|verifyBtn|auditBtn)\.disabled = /.test(srcs));
ok('a row stands open, done or ruled by its verdict, the tab it shows under and the menus count by',
  W.standingOf({ done: true }) === 'open' && W.standingOf({ verified: null }) === 'open' && W.standingOf({ verified: true }) === 'done' && W.standingOf({ verified: true, ruledAt: 'x' }) === 'ruled');
// 95970cc0: breaking changes stand apart from Open, in their own section, with their own two actions
ok('an open breaking change stands under its own tab and section, not Open; decided, it is done like any row',
  W.standingOf({ owner: LB.BREAKING, verified: null }) === 'changes' && W.standingOf({ owner: LB.BREAKING, verified: true }) === 'done'
  && W.sectionOf({ owner: LB.BREAKING, bucket: 'b3' }) === 'bk' && W.sectionOf({ owner: 'figma-components-audit', bucket: 'b3' }) === 'b3');
const meas = read('./src/dashboard/measures.js');
ok('Open counts no breaking change; Breaking changes counts the file in view\'s only, as its tab does, and Closed takes both out of the total',
  meas.includes('const open = known ? rows.filter((r) => isOpen(r) && !isBreaking(r)).length + others.open') && meas.includes('const breaking = known ? rows.filter((r) => isOpen(r) && isBreaking(r)).length : null;')
  && meas.includes('["Breaking changes"') && meas.includes('String(total - open - (breaking || 0) - others.breaking)'));
ok('the Open and Breaking changes tiles are links to their lists: a plain click opens it here, a modified one is the browser\'s',
  /"open"\],/.test(meas) && /"changes"\],/.test(meas) && meas.includes('document.createElement(list ? "a" : "div")') && /e\.metaKey \|\| e\.ctrlKey[^\n]*showList\(list\)/.test(meas));
// b3a73136: the Audit window's files read as rows, each tied to the line that says what the Audit reads
const picksSrc = lift(meas, 'paintPicks', 'measures.js');
ok('each Audit window row: the name first and the role beside it, its note tied to the box, a blocked file saying why and what to do, a stale snapshot its own line',
  picksSrc.includes('name.textContent = r.name || r.label') && picksSrc.includes('role.textContent = r.label')
  && picksSrc.includes('box.setAttribute("aria-describedby", note.id)') && picksSrc.includes('li.dataset.blocked')
  && meas.includes("Can\\u2019t be audited: not open in Figma. Open it and run the Desktop Bridge plugin in it.")
  && picksSrc.includes('box.setAttribute("aria-describedby", note.id + " " + st.id)') && /Run the snapshot plugin in it/.test(picksSrc)
  && !picksSrc.includes('"\\u26a0 Snapshot again"'));
const showListSrc = lift(queue, 'showList', 'queue.js');
ok('…which selects the tab, and scrolls to and focuses the heading of the first section it shows',
  showListSrc.includes('selectStatus(tab)') && showListSrc.includes('tab === "changes" ? ["bk"]') && showListSrc.includes('h.tabIndex = -1') && showListSrc.includes('document.getElementById("firstRunH")') && showListSrc.includes('h.focus('));
ok('a breaking row offers Dismiss alone, never Save as ruling or Verify',
  /bucket === "bk"\s*\? '<button[^']*data-dismiss[^']*'[^\n]*>Dismiss</.test(queue) && !/data-announce|data-revert|api\.announce/.test(queue)
  && /: '<button[^\n]*data-note-toggle/.test(queue));
ok('Dismiss closes the row, done, with a note the router does not read as its own close, so it stays closed (test-breaking.mjs)',
  (() => { const f = lift(queue, 'dismissRow', 'queue.js'); return /writeRow\(id, \{ done: true, verified: true,/.test(f) && f.includes('verifyNote: "Dismissed on "'); })()
  && !/verifyNote: "(Cleared|Closed) by figma-snapshot-router/.test(queue));
ok('a never-audited file with breaking changes shows them under their own tab, and the first-run prompt stays for the rest',
  (() => { const c = { statusTab: 'open' }; const D = { dataset: { firstRun: 'yes' } };
    const f = run(queue, ['settleFirstRun'], 'queue.js', { Object, DASH: D, ctx: c, isBreaking: LB.isBreaking, state: { a: { owner: LB.BREAKING } }, selectStatus: (k) => { c.statusTab = k; } }).settleFirstRun;
    const moved = f() === true && c.statusTab === 'changes' && D.dataset.breaking === 'yes';
    const c2 = { statusTab: 'open' }, D2 = { dataset: { firstRun: 'yes' } };
    const none = run(queue, ['settleFirstRun'], 'queue.js', { Object, DASH: D2, ctx: c2, isBreaking: LB.isBreaking, state: { a: { owner: 'figma-components-audit' } }, selectStatus: () => { c2.statusTab = 'x'; } }).settleFirstRun() === false && c2.statusTab === 'open' && D2.dataset.breaking === 'no';
    return moved && none; })()
  && /:scope:is\(\[data-nothing="yes"\], \[data-first-run="yes"\]:not\(\[data-breaking="yes"\]\)\) :is\(\.status-tabs, #queuePane\) \{ display: none; \}/.test(css)
  && css.includes(':scope[data-first-run="yes"][data-breaking="yes"] :is(#statusTab-open, #statusTab-ruled, #tabEmpty, #queuePane > .bucket:not([aria-labelledby="bkH"])) { display: none; }'));
const astro = read('./src/dashboard/Dashboard.astro');
ok('the footer names the project\'s records, one per file under its key, from the project\'s own folders, never the toolkit repo',
  astro.includes('relative(project.repo || dirname(project.root), project.audit)') && astro.includes('<code>{recordDir}/&lt;file key&gt;.json</code>') && !/audit\.json<\/code> in the toolkit repo/.test(astro));
ok('a ticked row whose re-check could not run (verdict cleared to null) is offered to Verify again, a closed one is not',
  W.unverified({ done: true, verified: null, verifiedAt: null }) === true && W.unverified({ done: true, verified: true, verifiedAt: 'x', updatedAt: 'y' }) === false && W.unverified({ done: true, ruledAt: 'x' }) === false);
const recSrc = read('./src/dashboard/record.js');
const recCtx = { libKey: 'L' };
const R = run(recSrc, ['refused', 'restore', 'docRef'], 'record.js', { Object, Error, ctx: recCtx, RECORD: { rows: { a: { done: false, note: 'n', verified: true } } }, announce: () => { R.announced++; }, pullRecord: async () => {}, api: { patch: async (k, b) => { R.patched = b; if (R.onPatch) R.onPatch(); return R.answer; } } });
R.announced = 0;
R.answer = { ok: true };
await R.docRef('rows/a').set({ verified: null, done: true });
const kept = (await R.docRef('rows/a').get()).data();
ok('the record mirrors the service\'s merge: a key left out kept, a key sent null cleared', kept.note === 'n' && kept.done === true && kept.verified === null, JSON.stringify(kept));
R.answer = { ok: false, error: 'This is a read-only copy of the dashboard.' };
let threw = null; try { await R.docRef('rows/a').set({ done: false }); } catch (e) { threw = e.message; }
ok('a write the service refuses throws, so no caller says Saved over it', threw === 'This is a read-only copy of the dashboard.', String(threw));
const rowA = async () => (await R.docRef('rows/a').get()).data();
ok('…and puts the entry back as it was, so the next render does not show what the service never kept', (await rowA()).done === true, JSON.stringify(await rowA()));
threw = null; try { await R.docRef('rows/a').delete(); } catch (e) { threw = e.message; }
ok('a refused delete puts the entry back too', threw && (await rowA()) && (await rowA()).note === 'n');
threw = null; try { await R.docRef('rows/new').set({ done: true }); } catch (e) { threw = e.message; }
ok('a refused write to a new entry leaves no entry behind', threw && (await R.docRef('rows/new').get()).exists === false);
R.answer = { ok: true };
await R.docRef('rows/a').set({ note: undefined, done: false });
ok('a key sent undefined keeps its value locally, as the service keeps it (JSON drops it)', (await rowA()).note === 'n' && (await rowA()).done === false, JSON.stringify(await rowA()));
R.announced = 0; R.onPatch = () => { recCtx.libKey = 'M'; };
await R.docRef('rows/a').set({ done: true });
ok('a write answered after the page moved to another file does not re-render that file with this one\'s record', R.announced === 0);
R.onPatch = null; recCtx.libKey = 'L';

const vt = lift(queue, 'verifyTicked', 'queue.js');
ok('Verify writes a note\'s answer only when it answered: no Claude, or a failed call, never erases an earlier one',
  /if \(answered\) Object\.assign\(verdict, \{ noteAnswer: answered, noteAnsweredAt: now \}\)/.test(vt) && !/noteAnswer: answered \|\| null/.test(vt));
ok('…a refused row write is counted and the rows after it still run, and a stop part-way never says nothing was stamped',
  /try \{ await writeRow\(id, verdict\); \}\s*catch \(e\) \{ unsaved\+\+;[^\n]*continue; \}/.test(vt) && /stamped \? /.test(vt));
ok('a fix that ran in Figma and was refused its record says so, not "Nothing was stamped"', /ran \? "Applied in Figma but not recorded/.test(fixRows));
ok('taking a ruling back sends the date cell its record call wrote (and when it was ruled), so the service can tell a renamed component from another',
  /api\.unrule\(r\.ruling \|\| r\.note \|\| "", r\.where \|\| id, r\.ruledAt, r\.ruledOn\)/.test(queue) && /ruledOn: already \? null : \(res\.date \|\| null\)/.test(queue) && /res\.elsewhere/.test(lift(queue, 'unrecordRuling', 'queue.js')));
const runAuditSrc = lift(read('./src/dashboard/audit.js'), 'runAudit', 'audit.js');
ok('an audit\'s measures, scores and changed list are each kept apart, so one refused write never skips the run\'s record',
  !/^\s*await (recordMeasures|recordScores|consumeMoved)\(/m.test(runAuditSrc) && (runAuditSrc.match(/await keep\("/g) || []).length === 7);
const mainSrc = read('./src/dashboard/main.js');
ok('a switch of file forgets whose record the figures counted, and a failed read of the new one is marked for dashes',
  /ctx\.recordFor = null;/.test(mainSrc) && /ctx\.recordFailed = key;/.test(mainSrc) && /ctx\.recordFailed === ctx\.libKey/.test(read('./src/dashboard/measures.js')));
ok('a row the record no longer holds leaves the queue on the next read', /if \(!\(id in rows\)\) delete state\[id\]/.test(mainSrc));
const sig = (b.match(/const sig = JSON\.stringify\(\[([^\]]*)\]\)/) || [])[1] || '';
ok('a row repaints when anything its markup draws changes: its last failure, check, comparison, target and where it lands',
  ['r.failedWhy', 'r.check', 'r.contrast', 'r.target', 'r.lands'].every((f) => sig.includes(f)), sig);
// ---- what the last checks could not read (measures.js; the record's `unstated`, toolkit-standard §D 15, report 432ea68a) ----
{
  // a document small enough to read: text goes in as text, and markup set as HTML throws
  class El {
    constructor(tag) { this.tag = tag; this.kids = []; this.className = ''; this.hidden = false; this.open = false; this.own = ''; }
    set textContent(v) { this.kids = []; this.own = String(v); }
    get textContent() { return this.own + this.kids.map((k) => (typeof k === 'string' ? k : k.textContent)).join(''); }
    set innerHTML(_) { throw new Error('record text set as HTML'); }
    append(...k) { this.kids.push(...k); }
    replaceChildren(...k) { this.own = ''; this.kids = k; }
    setAttribute(k, v) { (this.attrs ||= {})[k] = v; }
    close() { this.open = false; }
    focus() { El.focused = this; }
    all(tag) { return this.kids.flatMap((k) => (typeof k === 'string' ? [] : [...(k.tag === tag ? [k] : []), ...k.all(tag)])); }
  }
  const setup = () => {
    const els = { unread: new El('p'), unreadCount: new El('span'), unreadList: Object.assign(new El('table'), { caption: new El('caption'), tHead: new El('thead') }), unreadDialog: new El('dialog'), tab: new El('button') };
    els.unread.hidden = true;
    const ctx = { libKey: 'L', unstated: null };
    const label = (o, target) => labels.ownerLabel(o, '', target);
    const M = run(read('./src/dashboard/measures.js'), ['placeOf', 'inWords', 'unreadGroups', 'renderUnread'], 'measures.js',
      { ctx, unreadShown: '', document: { getElementById: (id) => els[id], querySelector: () => els.tab, createElement: (t) => new El(t) }, ownerChipLabel: label, OWNER_LABEL: labels.OWNER_LABEL, num: F.num, plural: F.plural, sentence: F.sentence, Map, Object, String, JSON });
    return { els, ctx, renderUnread: M.renderUnread, show: (u) => { M.renderUnread(u); return els; } };
  };
  const mixed = 'the store says only that its paints are mixed';
  const gap = (at, kind = 'fill colour', why = mixed) => ({ at, kind, why });
  const two = { 'figma-components-audit': { gaps: [gap('Button'), gap('Card'), gap('Card')], assisted: { variant: ['Tag'] } },
    'figma-foundations-audit': { gaps: [gap('Icons', 'page', 'no component on it reached the store')], assisted: {} } };

  const none = setup();
  ok('a file whose checks read everything says nothing of it', [undefined, null, {}, { 'figma-components-audit': { gaps: [], assisted: {} } }].every((u) => none.show(u).unread.hidden));
  let e = setup().show(two);
  // the table as read: per group its fact, its check and reason, then each row's cells
  const table = (x) => x.unreadList.all('tbody').map((b) => { const [head, ...rows] = b.all('tr'); return [head.all('th')[0].kids[0], head.all('p')[0].textContent, ...rows.map((r) => [...r.kids[0].kids.map((c) => c.textContent || c), r.kids[1].textContent].filter(Boolean).join(' ~ '))]; });
  const same = (x, want) => JSON.stringify(table(x)) === JSON.stringify(want);
  ok('two checks: the line counts both, each reason is said once under its fact and its check, the longest first', !e.unread.hidden && e.unreadCount.textContent === 'The last checks could not read 4 things in this file'
    && same(e, [['Fill colour', `Components: ${mixed}`, 'Button', 'Card'], ['Page', 'Library file: no component on it reached the store', 'Icons']]), JSON.stringify(table(e)));
  ok('…under the head the page holds', e.unreadList.kids[0] === e.unreadList.caption && e.unreadList.kids[1] === e.unreadList.tHead);
  const weights = 'its stroke weights differ, and it has no sides to read them from';
  e = setup().show({ 'component-validator|web': { gaps: [gap('Button | State=Rest | /Icon', 'strokeWeight', weights), gap('Card | Size=L | /', 'strokeWeight', weights), gap('Tag', 'textStyle', 'its style resolves to nothing: S:0a1b2c3d4e5f,12:3')] }, 'made-up-check': { gaps: [gap('Row', 'check', 'x')] } });
  ok('a target is named as the queue names it, and no id reaches the screen', same(e, [['Stroke weight', `Web build: ${weights}`, 'Button ~ Icon ~ State=Rest', 'Card ~ Size=L'], ['Text style', 'Web build: its style resolves to nothing', 'Tag'], ['Check', 'Another check: x', 'Row']]), JSON.stringify(table(e)));
  const rowsOf = (...at) => table(setup().show({ 'figma-components-audit': { gaps: at.map((x) => gap(x)) } }))[0].slice(2).join(' ;; ');
  ok('two layers of one component stay two rows, and a layer of a row names its whole path', rowsOf('Button | Size=S, State=Hover | /Label', 'Button | State=Rest | /Row/Label', 'Tag > Icon') === 'Button ~ Label ~ Size=S, State=Hover ;; Button ~ Row/Label ~ State=Rest ;; Tag > Icon');
  const inStates = (n) => rowsOf(...Array.from({ length: n }, (_, i) => `Button | State=${i} | /Label`));
  ok('one layer in several variants is one row: up to three named, more counted', inStates(3) === 'Button ~ Label ~ State=0\nState=1\nState=2' && inStates(4) === 'Button ~ Label ~ 4 variants', inStates(4));
  e = setup().show({ 'figma-components-audit': { gaps: [null, gap('Card'), { at: 'Chip', kind: 'radius' }], assisted: { variant: 'Tag' } }, 'figma-foundations-audit': null, 'component-validator|web': { gaps: gap('Tabs') } });
  ok('an odd entry is counted and hides nothing beside it', e.unreadCount.textContent === 'The last checks could not read 4 things in this file'
    && same(e, [['Unnamed', 'Components: no reason recorded', 'Place not recorded'], ['Fill colour', `Components: ${mixed}`, 'Card'], ['Radius', 'Components: no reason recorded', 'Chip'], ['Fill colour', `Web build: ${mixed}`, 'Tabs']]), JSON.stringify(table(e)));
  ok('a component and its variant are two rows, and a name that holds the separator is said whole', rowsOf('Card', 'Card | Size=L | /') === 'Card ;; Card ~ Size=L' && rowsOf('A | B | Size=L | /Row') === 'A › B › Size=L ~ Row', rowsOf('A | B | Size=L | /Row'));
  e = setup().show({ 'figma-components-audit': { gaps: [gap('Tab | State=Rest | /it`s `on`', 'variant', '`Glyph` is not `here')] } });
  ok('a reason\'s closed pair of backticks is code, an odd one and a layer\'s own stay as they are', e.unreadList.all('code').map((c) => c.textContent).join() === 'Glyph' && /it`s `on`/.test(e.unreadList.textContent) && /is not `here/.test(e.unreadList.textContent), e.unreadList.textContent);
  ok('a name is never judged by its look: a page named 16:9 is said as it is', rowsOf('16:9', '12:34') === '16:9 ;; 12:34');
  e = setup().show({ 'figma-components-audit': { gaps: Array.from({ length: 30 }, (_, i) => gap(`Part ${i}`)) } });
  ok('a long group is shown whole', table(e)[0].length === 32);
  e = setup().show({ 'figma-components-audit': { gaps: Array.from({ length: 30 }, (_, i) => gap(`Part ${i}`, 'opacity', `reason ${i}`)) } });
  ok('…and so is a long list of reasons', table(e).length === 30);
  e = setup().show({ 'figma-components-audit': { gaps: [gap('<img src=x onerror=alert(1)>', 'fill colour', '<b>bold</b>')] } });
  ok('markup in a gap is shown as text', /<img src=x onerror=alert\(1\)>/.test(e.unreadList.textContent) && /<b>bold<\/b>/i.test(e.unreadList.textContent) && !e.unreadList.all('img').length && !e.unreadList.all('b').length);
  ok('a value worked out by a rule was read: with nothing unread the line stays away', setup().show({ 'figma-components-audit': { gaps: [], assisted: { parent: ['A', 'B'] } } }).unread.hidden);
  const kept = setup(); kept.show(two); kept.els.unreadDialog.open = true; const before = kept.els.unreadList.kids[2];
  kept.show(JSON.parse(JSON.stringify(two)));
  ok('a poll that brings the same record leaves the open dialog and its list as they are', kept.els.unreadDialog.open && kept.els.unreadList.kids[2] === before);
  kept.show({ 'figma-components-audit': { gaps: [gap('Chip')] } });
  ok('…one that brings another redraws the list and keeps the dialog open', kept.els.unreadDialog.open && /Chip/.test(kept.els.unreadList.textContent) && !/Card/.test(kept.els.unreadList.textContent), kept.els.unreadList.textContent);
  kept.show(null);
  ok('…and one with nothing unread, or a change of file, closes it and hides the line, focus on the tab in view', kept.els.unread.hidden && !kept.els.unreadDialog.open && El.focused === kept.els.tab);
  El.focused = null; kept.show(two); kept.show(null);
  ok('…a closed one takes focus from nobody', kept.els.unread.hidden && El.focused === null);

  // live and static: both readings hand the page the record with it, by the one get()
  const src = read('./src/dashboard/api.js'), from = src.indexOf('async get()'), get = src.slice(from, src.indexOf('async patch(', from)).trim().replace(/,$/, '');
  for (const live of [true, false]) {
    const DASH = { dataset: {} }, asked = [];
    const c = vm.createContext({ DASH, ctx: { libKey: 'L' }, window: { DASH_LIBS: [] }, encodeURIComponent, Object, Error,
      fetch: async (u) => { asked.push(u); if (!live && u.startsWith('/data')) return { ok: false, status: 404 }; return { ok: true, status: 200, json: async () => ({ libraries: { L: { unstated: two } } }) }; } });
    const rec = await vm.runInContext(`var api = { ${get} }; api.get()`, c);
    const got = setup().show(rec.libraries.L.unstated);
    ok(live ? 'the live page shows the line and the dialog\u2019s list' : '…and so does the published copy', (DASH.dataset.readonly === 'yes') === !live && asked.at(-1).startsWith(live ? '/data' : '/audit/')
      && got.unreadCount.textContent.includes('4 things') && got.unreadList.all('tbody').length === 2);
  }
  // main.js itself, run whole over stand-ins for what it imports: what it hands renderUnread, when, and what still runs
  // beside a record it cannot draw
  const start = async (libraries) => {
    const any = new Proxy(function () {}, { get: (_, k) => (k === 'then' || k === Symbol.toPrimitive ? undefined : any), set: () => true, apply: () => any });
    const calls = [], status = { textContent: '' }, m = setup(), said = {}, lib = m.ctx, on = [];
    const does = (name) => (...a) => { calls.push(name); return a.length ? undefined : null; };
    const doc = { getElementById: (id) => (id === 'sweepState' ? status : any), addEventListener() {}, hidden: false };
    const step = run(read('./src/dashboard/record.js'), ['step'], 'record.js', { document: doc, console: { error() {} } }).step;
    const c = vm.createContext({ ctx: lib, DASH: { dataset: { readonly: 'yes' } }, state: said, step, document: doc, location: { hash: '' }, localStorage: any, window: { DASH_LIBS: [{ key: 'L', roles: ['components'] }, { key: 'M', roles: ['components'] }], DASH_SCRIPTS: { buckets: {} } },
      addEventListener() {}, setTimeout() {}, clearTimeout() {}, encodeURIComponent, decodeURIComponent, Object, Boolean, Error, Math,
      onRecord: (fn) => on.push(fn), announce: () => on.forEach((fn) => step('The dashboard', () => fn({ libraries }))), pullRecord: async () => { for (const fn of on) step('The dashboard', () => fn({ libraries })); }, forget() {}, componentFromHash: () => null,
      renderUnread: (...a) => { calls.push('unread'); m.renderUnread(...a); }, api: { status: async () => ({}), scripts: async () => null, freshness: async () => null }, askClaude: any,
      ...Object.fromEntries(['build', 'paintAskButtons', 'paintVerify', 'queueStatus', 'loadMeasures', 'paintFiles', 'renderLibrary', 'renderQueuePane', 'renderRuns', 'setFreshness', 'renderChanged', 'renderChecks', 'loadContext', 'loadThread', 'setAsk'].map((x) => [x, does(x)])) });
    vm.runInContext(read('./src/dashboard/main.js').replace(/^import .*$/gm, ''), c);
    await new Promise((r) => setTimeout(r, 0));
    return { calls, status, els: m.els, ctx: lib };
  };
  let p = await start({ L: { unstated: two }, M: {} });
  ok('the page shows what the file in view could not read, before the queue decides whether the file is empty', !p.els.unread.hidden && p.calls.indexOf('unread') >= 0 && p.calls.indexOf('unread') < p.calls.indexOf('build'), p.calls.join());
  await p.ctx.switchLib('M');
  ok('…and forgets it on a change of file', p.els.unread.hidden && p.ctx.libKey === 'M');
  {
    p = await start({ L: { get unstated() { throw new Error('no record'); } } });
    ok('a failure to draw them is said, and the figures, runs and changed list still show', /What was not read failed/.test(p.status.textContent) && ['build', 'renderLibrary', 'renderChanged', 'renderRuns', 'renderQueuePane', 'loadContext'].every((x) => p.calls.includes(x)), p.status.textContent + ' ' + p.calls.join());
  }
  // the empty file's own words (queue.js)
  const empty = (unstated, state = {}, lastRuns = []) => { const m = setup(); m.show(unstated); return run(read('./src/dashboard/queue.js'), ['nothingRecorded'], 'queue.js', { state, ctx: { ...m.ctx, lastRuns }, Object }).nothingRecorded(); };
  ok('a file with nothing recorded says so, and one with a row, a run or something unread or worked out does not', empty(null) && !empty(null, { a: {} }) && !empty(null, {}, [{}]) && !empty(two) && !empty({ 'figma-components-audit': { gaps: [], assisted: { parent: ['A'] } } }));
}
console.log(`${n}/${n} passed`);
