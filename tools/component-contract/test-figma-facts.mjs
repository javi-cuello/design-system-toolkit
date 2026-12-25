/* The Figma facts store (figma-facts.json) and the browser's (browser-facts.json, each checked fact naming the test that
   measures it in Chrome): every fact well formed, one not checked naming its settling check, and every
   figma-fact:<id> and browser-fact:<id> cited in the toolkit's code and standards an entry there, so an assumption about Figma or the browser is never
   written from memory and left to drift. A fact a stored-state set-aside cites (STORED_GAPS) keeps a probe that runs
   (probes/<id>.mjs) and its last run (probed); a run older than the newest Figma any probe ran under is warned of:
   re-run them all after a Figma release, node tools/component-contract/probes/probe.mjs --file <fileKey> --record. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { settled } from '../shared/facts.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(HERE, '../..');
const STATUS = ['checked', 'derived', 'believed', 'unchecked'];
// both stores, one shape: Figma's (figma-facts.json) and the browser's (browser-facts.json, cited browser-fact:<id>)
const storeOf = (file) => {
  const { facts } = JSON.parse(fs.readFileSync(path.join(HERE, file), 'utf8'));
  const ids = new Set();
  for (const f of facts) {
    assert.match(f.id || '', /^[a-z0-9-]+$/, `${file}: a fact's id is kebab-case: ${f.id}`);
    assert.ok(!ids.has(f.id), `${file}: one entry per fact: ${f.id}`); ids.add(f.id);
    assert.ok(STATUS.includes(f.status), `${f.id}: status is one of ${STATUS.join(', ')}`);
    assert.ok(f.fact && f.source, `${f.id}: says the fact and where it comes from`);
    if (f.status === 'checked' || f.status === 'derived') assert.match(f.on || '', /^\d{4}-\d{2}-\d{2}$/, `${f.id}: dated`);
    if (f.status !== 'checked') assert.ok(f.settles, `${f.id}: ${f.status}, so it names the check that settles it`);
  }
  return { facts, ids };
};
const { facts, ids } = storeOf('figma-facts.json'), browser = storeOf('browser-facts.json');
// derived is a claim about the store: it names the facts it follows from, and each is settled
{ const all = [...facts, ...browser.facts];
  for (const f of all.filter((x) => x.status === 'derived')) assert.ok(settled(f, all), `${f.id}: derived, so \`from\` names the facts it follows from, each checked or derived in turn; else it is believed`); }
// a browser fact checked is one a test measures in Chrome: its source names that test, by file and name, and both exist
for (const f of browser.facts.filter((x) => x.status === 'checked')) {
  const m = /^(tools\/[\w/.-]+\.mjs) "([^"]+)"/.exec(f.source);
  assert.ok(m, `${f.id}: a checked browser fact's source names the test that measures it: <test file> "<test name>"`);
  assert.ok(fs.existsSync(path.join(ROOT, m[1])) && fs.readFileSync(path.join(ROOT, m[1]), 'utf8').includes(m[2]), `${f.id}: its test ${m[1]} "${m[2]}" exists`);
}
const cited = { figma: [], browser: [] };
const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) {
  if (e.isDirectory()) { if (!/^(node_modules|\..*|_archive)$/.test(e.name)) walk(path.join(d, e.name)); continue; }
  if (!/\.(mjs|cjs|js|ts|md|html|py|sh|json)$/.test(e.name) || /^(test-figma-facts\.mjs|figma-facts\.json|browser-facts\.json|package-lock\.json)$/.test(e.name)) continue;
  // (a citation is taken whole up to its first character no id holds, so a misspelt one fails rather than vanishes)
  for (const m of fs.readFileSync(path.join(d, e.name), 'utf8').matchAll(/(figma|browser)-fact:(?!<id>)[ \t]*([^\s,;)`'"*<>[\]]*)/g)) cited[m[1]].push([path.relative(ROOT, path.join(d, e.name)), m[2].replace(/[.:]+$/, '')]);
} };
for (const d of ['tools', 'skills', 'standards', 'plugins', 'knowledge', 'bin']) if (fs.existsSync(path.join(ROOT, d))) walk(path.join(ROOT, d));
// (`<id>`: the form, as a README writes it)
assert.deepEqual(cited.figma.filter(([, id]) => id !== '<id>' && !ids.has(id)), [], 'every figma-fact:<id> cited is an entry in figma-facts.json');
assert.deepEqual(cited.browser.filter(([, id]) => id !== '<id>' && !browser.ids.has(id)), [], 'every browser-fact:<id> cited is an entry in browser-facts.json');
// (what the gate on a published set rests on is cited where it refuses, so a fact read otherwise leads back to it)
for (const id of ['publish-keeps-keys', 'edit-in-place-keeps-keys', 'same-name-redraw-is-a-new-component', 'instance-stays-on-deleted-main']) assert.ok(cited.figma.some(([f, x]) => f === path.join('tools', 'component-contract', 'draw-target.mjs') && x === id), `${id}: cited in draw-target.mjs`);
assert.ok(cited.figma.length > 0 && cited.browser.length > 0, 'each store is cited: a store nothing cites is a list, not a check');

// The set-asides' facts: each with its kept probe and that probe's last run, holding, under a named Figma
const { STORED_GAPS } = await import('./stored-state.mjs');
const { compareVersions, drawingIn } = await import('./probes/probe.mjs');
// a probe waits only on a run that draws in Figma (--draw), never on a reading in Chrome or a report (--self, --second, --causes)
assert.ok(drawingIn('node tools/component-contract/eval.mjs --project p --draw KEY --panel') && drawingIn('/opt/node /x/eval.mjs --projects a,b --draw')
  && !drawingIn('node tools/component-contract/eval.mjs --project p --second --panel --held-out') && !drawingIn('node eval.mjs --project p --causes switch')
  && !drawingIn('node eval.mjs --projects a,b --legs self,second') && !drawingIn('vim eval.mjs --draw'), 'a probe waits on a run that draws in Figma alone');
const leaned = new Map();
for (const [gap, why] of Object.entries(STORED_GAPS)) for (const m of why.matchAll(/figma-fact:([a-z0-9-]+)/g)) leaned.set(m[1], [...(leaned.get(m[1]) || []), gap]);
assert.ok(leaned.size > 0, 'the set-asides cite their facts');
const byId = new Map(facts.map((f) => [f.id, f]));
for (const [id, gaps] of leaned) {
  const f = byId.get(id), who = `${id} (cited by ${gaps.join(', ')})`;
  assert.ok(f, `${who}: an entry in figma-facts.json`);
  assert.match(f.probe || '', /^tools\/component-contract\/probes\/[a-z0-9-]+\.mjs$/, `${who}: a set-aside rests on a fact with a kept probe (probe: tools/component-contract/probes/<id>.mjs)`);
  assert.ok(fs.existsSync(path.join(ROOT, f.probe)), `${who}: its probe ${f.probe} exists`);
  assert.ok(f.probed && /^holds: /.test(f.probed.result || '') && /^\d+(\.\d+)*$/.test(f.probed.figma || '') && /^\d{4}-\d{2}-\d{2}$/.test(f.probed.on || ''), `${who}: its probe's last run recorded holding, with the Figma version and the date (probe.mjs --record)`);
  assert.equal(f.status, 'checked', `${who}: a set-aside rests on a checked fact`);
}
// a kept probe is a fact's: none stands in probes/ with no entry of its id
const { probeIds } = await import('./probes/probe.mjs');
assert.deepEqual(probeIds().filter((id) => !byId.has(id)), [], 'every kept probe has its fact in figma-facts.json');
// every probe's code is one a Figma run can take, and its check never holds on a reading that says nothing (a throw is said
// as not holding, probe.mjs); what Figma itself answers needs a run in the app
{ const Body = (async () => {}).constructor, wrong = [];
  for (const id of probeIds()) {
    const p = await import(`./probes/${id}.mjs`);
    try { new Body('figma', p.code); } catch (e) { wrong.push(`${id}: its code does not parse: ${e.message}`); }
    try { if (p.holds({}).holds !== false) wrong.push(`${id}: holds on no reading`); } catch { /* not holding */ }
  }
  assert.deepEqual(wrong, [], 'each kept probe parses, and holds on nothing it was not given'); }
// a group's probe refuses a reading where the group stays, or its box is not its layers' union
{ const { holds } = await import('./probes/group-follows-its-children.mjs');
  const kid = (box, constraints) => ({ name: 'a', box, constraints }), group = (box, kids, constraints = null) => ({ name: 'g', box, constraints, in: kids });
  const of = (g, constraints) => { const m = group([20, 20, 40, 30], [kid([20, 20, 10, 10], 'SCALE/SCALE'), kid([50, 40, 10, 10], 'MIN/MIN')], constraints), side = { size: [160, 200], groups: Array(14).fill(group(g, [kid([32, 40, 16, 20], 'SCALE/SCALE'), kid([50, 40, 10, 10], 'MIN/MIN')])) }; return holds({ main: { size: [100, 100], groups: Array(14).fill(m) }, instance: side, frame: side }).holds; };
  assert.ok(of([32, 40, 28, 20]) && !of([20, 20, 40, 30]) && !of([32, 40, 28, 20], 'MIN/MIN'), 'the group\'s probe holds its box to its layers\' union, and to stating no constraints'); }
// a swap's probe refuses an override kept by place, or an id that names the old main's layer
{ const { holds } = await import('./probes/swap-names-new-mains-layers.mjs');
  const LEFT = { Alpha: [25, true], Beta: [75, true], Label: [0, true], Hidden: [0, false] }, WAS = ['Alpha', 'Beta', 'Label', 'Hidden'], NOW = ['Hidden', 'Label', 'Beta', 'Alpha'];
  const kid = (main, name, [red, visible], styled) => ({ names: `${main}/${name}`, under: true, name, red, visible, styled });
  const of = (takes, main = 'Moved') => { const s = { slotLayerIds: [], slotIds: {}, twins: [['First', 0], ['Twin', 25], ['Twin', 75]], otherKind: [['TEXT', 'Alpha', 25]], slot: NOW.map((n) => kid('Moved', n, [0, true], n === 'Label' ? false : null)) };
    for (const how of ['property', 'swapComponent']) for (const where of ['component', 'instance']) {
      s[`moved ${how} ${where}`] = NOW.map((n, i) => kid(main, n, LEFT[takes(n, i)], n === 'Label' ? takes(n, i) === 'Label' : null));
      s[`renamed ${how} ${where}`] = ['One', 'Two', 'Other', 'Four'].map((n) => kid('Renamed', n, [0, true], n === 'Other' ? false : null)); }
    return holds(s).holds; };
  assert.ok(of((n) => n) && !of((n, i) => WAS[i]) && !of((n) => n, 'Old'), 'a swap\'s probe holds each override to the new main\'s layer of its name, and each id to the new main\'s'); }
const newest = facts.filter((f) => f.probed && f.probed.figma).map((f) => f.probed.figma).sort(compareVersions).at(-1);
for (const id of leaned.keys()) {
  const f = byId.get(id);
  if (newest && compareVersions(f.probed.figma, newest) < 0) console.log(`warning: ${id} was last probed under Figma ${f.probed.figma}, older than ${newest}: re-run node tools/component-contract/probes/probe.mjs --record --file <scratch fileKey>`);
  // (a probe that shows Figma draws the stored state: the set-aside citing it excuses rows Figma does not refuse)
  if (f.refuses === false) console.log(`warning: ${id} says Figma draws the stored state (refuses: false), yet ${leaned.get(id).join(', ')} cites it: that set-aside must excuse no row`);
}
console.log(`figma facts: ${facts.length} facts, ${cited.figma.length} citations; browser facts: ${browser.facts.length} facts, ${cited.browser.length} citations; all resolve; ${leaned.size} set-aside facts, each probed`);
