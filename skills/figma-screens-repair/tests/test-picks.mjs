// tests/test-picks.mjs — a person's picks, from the offers to the write: a dry run, its offers ranked, a pick, the write
//   node skills/figma-screens-repair/tests/test-picks.mjs
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as FAKE from '../../../tools/shared/fake-clone.mjs';
import { offersOf, ownTokens, picksOf, variablesOf } from '../scripts/offers.mjs';
import { approvedRelinks, foreignGiven, keysOf, moveRules, relinkScript, tokensOf } from '../scripts/session.mjs';

let n = 0; const ok = (name, cond, why = '') => { n++; assert.ok(cond, name + (why ? '\n' + JSON.stringify(why) : '')); };
const F = FAKE.L, run = (fig, code) => new (Object.getPrototypeOf(async () => {}).constructor)('figma', code)(fig);
const V = (name, value) => ({ name, key: 'k' + name, collection: 'Space', type: 'FLOAT', value, scopes: ['GAP'] });
const candidates = [V('S/8', 8), V('S/12', 12), V('S/24', 24)];
const type = { fontName: { family: 'Inter', style: 'Regular' }, lineHeight: { unit: 'PIXELS', value: 24 }, letterSpacing: { unit: 'PERCENT', value: 0 }, paragraphSpacing: 0, paragraphIndent: 0, listSpacing: 0, hangingPunctuation: false, hangingList: false, leadingTrim: 'NONE', textCase: 'ORIGINAL', textDecoration: 'NONE', textWrapStyle: 'AUTO' };
const styles = [{ name: 'Body', key: 'kb', family: 'Inter', weight: 'Regular', size: 16, authored: { lineHeight: type.lineHeight, letterSpacing: type.letterSpacing } }];
// (as Figma: a bound field shows its variable's value, a styled text its style's properties)
const world = ({ style = {}, sticks = true } = {}) => {
  const box = F('FRAME', 'Box', '1:2', { layoutMode: 'VERTICAL', paddingTop: 7, paddingBottom: 7, paddingLeft: 24, fills: [], strokes: [] });
  const text = F('TEXT', 'Title', '1:3', { ...type, characters: 'Hello', width: 80, height: 24, fontSize: 15, textStyleId: '', fills: [] });
  const live = { id: 'S:kb', key: 'kb', ...type, fontSize: 16, ...style };
  text.setTextStyleIdAsync = async (id) => { text.textStyleId = id; if (id) for (const p of [...Object.keys(type), 'fontSize']) text[p] = live[p]; };
  const fig = FAKE.figmaWith([F('PAGE', 'Flows', 'P1', { children: [F('FRAME', 'Home', '1:1', { fills: [], strokes: [], children: [box, text] })] })]);
  const vars = new Map(), was = box.setBoundVariable;
  box.setBoundVariable = function (p, v) { was.call(box, p, v); if (v && sticks) box[p] = candidates.find((c) => 'V:' + c.key === v.id).value; };
  fig.variables = { ...(fig.variables || {}), importVariableByKeyAsync: async (key) => vars.get(key) || vars.set(key, { id: 'V:' + key, key }).get(key), getVariableByIdAsync: async (id) => [...vars.values()].find((v) => v.id === id) || null };
  fig.importStyleByKeyAsync = async () => live; fig.loadFontAsync = async () => {};
  return { box, text, fig };
};
const go = (w, picks, write = false) => run(w.fig, relinkScript({ only: ['1:1'], given: { candidates, styles, picks }, write }));
const row = (r, rule) => r.rows.find((x) => x.rule === rule);
const offers = async () => offersOf(await go(world()), { variables: candidates, styles });
const answered = async (value, text) => { const o = await offers(); for (const g of o.groups) g.pick = g.rule === 'screen-text' ? text : value; return picksOf(o); };

{
  const o = await offers();
  ok('the two sevens are one question, the text another', o.groups.length === 2 && o.groups[0].layers.length === 2, o);
  ok('no pick, no picks: an open group stays open', Object.keys(picksOf(o)).length === 0);
}
{
  const picks = await answered('S/8', 'Body'), w = world(), d = await go(w, picks);
  ok('dry: both sevens planned to the one pick, the text to its style, nothing written', row(d, 'screen-unbound').bound.filter((r) => r.pick === 'S/8').length === 2 && row(d, 'screen-text').applied[0].pick === 'Body' && w.box.paddingTop === 7 && w.text.textStyleId === '', d);
  const r = await go(w, picks, true);
  ok('write: bound to the pick, now showing its value; the exact 24 bound as ever, no pick on it', w.box.paddingTop === 8 && w.box.paddingBottom === 8 && w.box.boundVariables.paddingTop.id === 'V:kS/8' && row(r, 'screen-unbound').bound.length === 3 && row(r, 'screen-unbound').bound.filter((x) => x.pick).length === 2, r);
  ok('…the text styled, its words as they were', w.text.textStyleId === 'S:kb' && w.text.fontSize === 16 && w.text.characters === 'Hello' && row(r, 'screen-text').offered.length === 0, r);
}
{
  const picks = await answered('keep', 'keep'), w = world(), r = await go(w, picks, true), kept = [...row(r, 'screen-unbound').offered, ...row(r, 'screen-text').offered];
  ok('keep: the layers untouched, each row saying the pick', w.box.paddingTop === 7 && w.text.textStyleId === '' && kept.length === 3 && kept.every((o) => o.pick === 'keep'), r);
}
{
  // (kept, then the library gained the very variable: the person's word stands)
  const picks = await answered('keep', 'keep'), w = world(), more = [...candidates, V('S/7', 7)];
  const r = await run(w.fig, relinkScript({ only: ['1:1'], given: { candidates: more, styles, picks }, write: true }));
  ok('keep holds even where one variable now matches', w.box.paddingTop === 7 && !(w.box.boundVariables || {}).paddingTop && row(r, 'screen-unbound').offered.every((o) => o.pick === 'keep'), r);
}
{
  const picks = await answered('S/8', 'Body'), w = world(); w.box.paddingTop = 9; w.text.fontSize = 14;
  const r = await go(w, picks, true), open = [...row(r, 'screen-unbound').offered, ...row(r, 'screen-text').offered];
  ok('a layer changed since the pick: offered again, saying so, the pick never taken', w.box.paddingTop === 9 && w.box.paddingBottom === 8 && w.text.textStyleId === '' && open.length === 2 && open.every((o) => /changed since the pick/.test(o.refused) && !o.pick), r);
}
{
  const picks = await answered('S/8', 'keep'), w = world({ sticks: false }), r = await go(w, picks, true), u = row(r, 'screen-unbound');
  ok('a write that does not show the picked value is put back and said', w.box.paddingTop === 7 && !(w.box.boundVariables || {}).paddingTop && u.bound.length === 0 && u.restored === true && u.offered.every((o) => !o.pick), r);
}
{
  const tied = () => { const w = world({ style: { boundVariables: {} } }); w.text.boundVariables = { fontSize: [{ id: 'V:own' }] }; return w; };
  const o = offersOf(await go(tied()), { variables: candidates, styles }), g = o.groups.find((x) => x.rule === 'screen-text'); g.pick = 'Body';
  ok('a bound text says so beside its ranking', /bound to a variable \(fontSize\)/.test(g.note), g);
  const picks = picksOf(o), w = tied(), r = await go(w, picks, true), t = row(r, 'screen-text');
  ok('a pick on a text bound to a variable is not taken, and says so', w.text.textStyleId === '' && t.offered.length === 1 && /would replace what the text is bound to/.test(t.offered[0].refused), r);
}
{
  const o = await offers(), bad = (pick, more) => { const c = JSON.parse(JSON.stringify(o)); c.groups[0].pick = pick; if (more) c.groups[0].alternatives.push(...more); try { picksOf(c); return ''; } catch (e) { return e.message; } };
  ok('a pick that is no alternative is refused', /none of its alternatives/.test(bad('S/99')));
  ok('a name two alternatives share is picked by its key', /pick one by its key/.test(bad('S/8', [{ name: 'S/8', key: 'other' }])) && bad('other', [{ name: 'S/8', key: 'other' }]) === '');
  ok('a part whose replacement would lose something has no key, so is no pick a script takes', /replaced by hand/.test((() => { try { picksOf({ groups: [{ rule: 'screen-detached', what: 'x', pick: 'Button', layers: [], alternatives: [{ name: 'Button' }] }] }); return ''; } catch (e) { return e.message; } })()));
}
{
  // (met live 2026-12-22: a text bound to variables, and a picked style of another size that holds the very same ones)
  const own = { lineHeight: [{ id: 'V:own' }] }, tied = () => { const w = world({ style: { boundVariables: { lineHeight: [{ id: 'V:own' }], fontSize: [{ id: 'V:size' }] } } }); w.text.boundVariables = { ...own }; return w; };
  const o = offersOf(await go(tied()), { variables: candidates, styles }); for (const g of o.groups) if (g.rule === 'screen-text') g.pick = 'Body';
  const w = tied(), r = await go(w, picksOf(o), true), x = row(r, 'screen-text');
  ok('a bound text takes a picked style that holds what it is bound to', x.applied.length === 1 && x.applied[0].pick === 'Body' && w.text.textStyleId === 'S:kb' && w.text.fontSize === 16, x);
}
{
  // (kept as a detached frame: the layer whole, so no step changes a value of it)
  const w = world(), r = await go(w, { 'screen-detached|1:2|': { take: 'keep', name: 'keep', shown: '', screen: '1:1' } }, true), u = row(r, 'screen-unbound');
  ok('a layer kept on one step is left alone by every other', !u.bound.length && u.offered.length === 3 && u.offered.every((o) => o.pick === 'keep') && !(w.box.boundVariables || {}).paddingLeft, r);
  ok('…and a pick whose own step did not run is said', r.unused.length === 1 && /^not run/.test(r.unused[0].why), r);
}
{
  const picks = await answered('S/8', 'Body'), w = world(); w.text.remove(); w.box.paddingTop = 8; w.box.boundVariables = { paddingTop: { id: 'V:x' } };
  const r = await go(w, picks);
  ok('a pick whose layer is gone, or no longer open, is named with why', r.unused.map((x) => x.rule).sort().join() === 'screen-text,screen-unbound' && r.unused.every((x) => /nothing is open there now/.test(x.why)), r);
  ok('…and every pick used leaves nothing to name', !('unused' in await go(world(), picks)));
}
{
  const picks = await answered('S/8', 'Body'), w = world(); w.box.paddingTop = 12; w.text.fontSize = 16;
  const r = await go(w, picks), b = row(r, 'screen-unbound').offered.find((x) => x.field === 'paddingTop'), t = row(r, 'screen-text').offered[0];
  ok('a layer with one exact match since the pick is offered again, never given what the person did not pick', !!b && !!t && !row(r, 'screen-unbound').bound.some((x) => x.field === 'paddingTop') && !row(r, 'screen-text').applied.length && [b, t].every((x) => /changed since the pick/.test(x.refused) && !x.pick), r);
}
{
  const picks = await answered('S/8', 'Body'); globalThis.__toolkitDeadline = Date.now();
  let r; try { r = await go(world(), picks); } finally { delete globalThis.__toolkitDeadline; }
  const open = r.rows.flatMap((x) => x.offered || []).filter((o) => o.refused);
  ok('a picked layer not reached in time says that, never that it changed', open.length === 3 && open.every((o) => /not reached/.test(o.refused)), r);
}
{
  const kept = offersOf(await go(world(), await answered('keep', 'keep')), { variables: candidates, styles });
  ok('ranked again, what was kept is still answered "keep"', kept.groups.length === 2 && kept.groups.every((g) => g.pick === 'keep') && Object.values(picksOf(kept)).length === 3, kept);
  const twins = { rows: [{ rule: 'screen-foreign', id: '1:1', offered: [{ id: '1:9', layer: 'B', from: 'B', to: null, why: '2 components of that name', candidates: [{ name: 'B', key: 'k1' }, { name: 'B', key: 'k2' }] }] }] };
  const two = offersOf(twins, { variables: candidates, styles }); two.groups[0].pick = 'B';
  ok('two official parts of one name: picked by key, never by the name', (() => { try { picksOf(two); return false; } catch (e) { return /pick one by its key/.test(e.message); } })() && (two.groups[0].pick = 'k2', picksOf(two)['screen-foreign|1:9|'].take === 'k2'));
}
{
  // (a second ranking: what the dry run took, what it never reached and what stays open all come with it)
  const rank = (r) => offersOf(r, { variables: candidates, styles }), picks = await answered('S/8', 'Body'), again = picksOf(rank(await go(world(), picks)));
  ok('ranked again after a dry run, every pick still stands', JSON.stringify(Object.keys(again).sort()) === JSON.stringify(Object.keys(picks).sort()) && Object.values(again).every((p) => p.take !== 'keep'), again);
  const w = world(), done = rank(await go(w, picks, true));
  ok('…after the write, what it settled is no answer any more', !done.answered && !done.groups.length, done);
  const back = rank(await go(world({ sticks: false }), picks, true)), g = back.groups.find((x) => x.rule === 'screen-unbound' && x.pick);
  ok('…a write put back leaves its group answered, and taking the pick out asks again', g && g.pick === 'kS/8' && g.layers.length === 2 && (delete g.pick, !Object.values(picksOf(back)).some((p) => p.take === 'kS/8')), back);
  const changed = world(); changed.box.paddingTop = 9; const c = rank(await go(changed, picks));
  ok('…a layer changed since is asked again, unanswered', c.groups.length === 1 && c.groups[0].layers[0].field === 'paddingTop' && !c.groups[0].pick, c);
  const keeps = await answered('keep', 'keep'); globalThis.__toolkitDeadline = Date.now();
  let late; try { late = await go(world(), keeps); } finally { delete globalThis.__toolkitDeadline; }
  const w2 = world(); await go(w2, picksOf(rank(late)), true);
  ok('…and a keep on a layer the run never reached still holds', w2.box.paddingTop === 7 && w2.text.textStyleId === '', rank(late));
  const fewer = offersOf(await go(world({ sticks: false }), picks, true), { variables: [], styles });
  ok('…a pick the library no longer offers is said', fewer.groups.some((x) => /picked before, no longer near: S\/8/.test(x.note) && !x.pick), fewer);
}
{
  // (the frame kept whole, one value of it given its own pick: the nearer answer)
  const picks = { ...(await answered('S/8', 'Body')), 'screen-detached|1:2|': { take: 'keep', name: 'keep', shown: '', screen: '1:1' } }, w = world(), u = row(await go(w, picks, true), 'screen-unbound');
  ok('a value picked on a layer kept takes its pick; the rest of the layer is kept', w.box.paddingTop === 8 && w.box.paddingBottom === 8 && !(w.box.boundVariables || {}).paddingLeft && u.offered.length === 1 && u.offered[0].pick === 'keep', u);
}
{
  // (met live 2026-12-22: the command waited on a module that waited on it, and ended with no result)
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'picks-')), at = (f, x) => { const p = path.join(dir, f); fs.writeFileSync(p, JSON.stringify(x)); return p; };
  const o = await offers(); for (const g of o.groups) g.pick = 'keep';
  const tokens = at('t.json', { collections: {}, textStyles: styles });
  const cmd = (picks) => spawnSync(process.execPath, [fileURLToPath(new URL('../scripts/session.mjs', import.meta.url)), '--relink', tokens, '--screen', '1:1', '--picks', at('p.json', picks)], { encoding: 'utf8' });
  const c = cmd(o); o.groups[0].pick = 'Nope'; const bad = cmd(o);
  fs.rmSync(dir, { recursive: true, force: true });
  ok('the command itself takes the picks into the script it prints', c.status === 0 && /take\\*":\\*"keep/.test(c.stdout), { status: c.status, err: c.stderr });
  ok('…and refuses a pick that is no alternative', bad.status === 2 && /none of its alternatives/.test(bad.stderr), { status: bad.status, err: bad.stderr });
}
{
  // (the go was given on the dry run's list: the library then gained the sevens' very variable)
  const dry = await go(world(), {}), listed = approvedRelinks([dry]), more = [...candidates, V('S/7', 7)], w = world();
  ok('a dry run\'s list: what it planned, by screen and layer, no offer in it', JSON.stringify(listed) === '{"1:1":{"screen-unbound|1:2|paddingLeft":"S/24|Space|kS/24|24"}}', listed);
  const write = (given, only = ['1:1']) => run(w.fig, relinkScript({ only, given: { candidates: more, styles, ...given }, write: true })), r = await write({ approved: listed }), u = row(r, 'screen-unbound');
  ok('a match that arose after the dry run is offered, saying so; what was listed is written', w.box.boundVariables.paddingLeft.id === 'V:kS/24' && !w.box.boundVariables.paddingTop && w.box.paddingTop === 7 && u.bound.length === 1 && u.offered.length === 2 && u.offered.every((o) => /not in the dry run/.test(o.why)), r);
  for (const [what, change] of [['another variable of that name', { key: 'kOther' }], ['the same one, its value written otherwise', { value: 24.0000001 }]]) {
    const v = world(), one = candidates.find((c) => c.name === 'S/24'), was = v.box.paddingLeft; if (change.value) v.box.paddingLeft = change.value;
    const got = row(await run(v.fig, relinkScript({ only: ['1:1'], given: { candidates: candidates.map((c) => (c === one ? { ...c, ...change } : c)), styles, approved: listed }, write: true })), 'screen-unbound');
    ok(what + ' since the dry run: offered, never bound on that go', !(v.box.boundVariables || {}).paddingLeft && got.offered.some((o) => o.field === 'paddingLeft' && /not in the dry run/.test(o.why)), { was, got });
  }
  const RELINK = new Function(fs.readFileSync(new URL('../scripts/relink-book.js', import.meta.url), 'utf8'))();
  ok('a planned row that says no key is no approval', RELINK.listed('screen-unbound', { id: '1:2', field: 'paddingLeft', to: 'S/24', collection: 'Space' })[1] === null && !!RELINK.unlisted({ write: true, approved: { 'screen-unbound|1:2|paddingLeft': null } }, 'screen-unbound', { id: '1:2', field: 'paddingLeft', to: 'S/24', collection: 'Space' }));
  const picks = await answered('S/8', 'Body'), p = approvedRelinks([await go(world(), picks)]), v = world(), all = await run(v.fig, relinkScript({ only: ['1:1'], given: { candidates, styles, picks, approved: p }, write: true }));
  ok('the picks a dry run listed are written', v.box.paddingTop === 8 && v.text.textStyleId === 'S:kb' && !row(all, 'screen-text').offered.length, all);
  const x = world(), other = await run(x.fig, relinkScript({ only: ['1:1'], given: { candidates, styles, picks, approved: {} }, write: true }));
  ok('a screen the dry run never listed: nothing written on it', !x.box.boundVariables && x.box.paddingTop === 7 && x.text.textStyleId === '' && other.rows.every((y) => !y.written), other);
  ok('…and a script holds only its own screens\' list', !relinkScript({ only: ['9:9'], given: { candidates, approved: listed }, write: true }).includes('paddingLeft|') && !relinkScript({ only: ['9:9'], given: { candidates, approved: listed }, write: true }).includes('S/24|Space'));
  ok('a repair\'s dry run is no relink\'s', approvedRelinks([{ rows: [{ id: '1:1', hash: 'x', changes: [] }] }]) === null);
}
{
  // (the move to another library, --to-library)
  const r = moveRules({ audited: [{ id: '1:1', candidates: [{ rule: 'screen-text' }] }, { id: '1:2', candidates: [] }, { name: 'unread' }] });
  ok('a move looks on every screen audited, whatever the audit found there', JSON.stringify(r) === '{"1:1":["screen-foreign","screen-text"],"1:2":["screen-foreign"]}', r);
  const got = (o) => ({ unread: [], variables: [], styles: [], ...o }), own = { candidates: [{ key: 'v1' }], styles: [{ key: 's1' }] };
  ok('tokens of another library are refused', /another library's/.test(tokensOf(own, got({ variables: ['x'], styles: ['y'] })) || ''));
  ok('…its own are taken, one kind in common being enough', tokensOf(own, got({ variables: ['v1'], styles: ['y'] })) === null);
  ok('…and nothing is claimed of a kind not read, or not published', tokensOf(own, got({ variables: ['x'], styles: ['s1'], unread: [{ kind: 'variables' }] })) === null && tokensOf(own, got({})) === null);
  ok('…but with the variables unread and no text style to compare, tokens no one can place are refused', [got({}), got({ styles: ['y'] })].every((g, i) => tokensOf({ ...own, styles: i ? [] : own.styles }, { ...g, unread: [{ kind: 'variables' }] })?.includes('cannot be told')));
  ok('…tokens whose every variable is hidden or a string too', tokensOf({ candidates: [], styles: [] }, got({ unread: [{ kind: 'variables' }] }), ['h1'])?.includes('cannot be told'));
  // (a product's tokens hold the old library's collections and styles beside its own: neither proves whose they are, nor is bound)
  const values = { m: { x: 4 } }, both = ownTokens({ collections: { a: { modes: ['m'], values, keys: { x: 'v1' } }, b: { remote: true, modes: ['m'], values, keys: { x: 'v2' } } }, textStyles: [{ key: 's1' }, { key: 's2', remote: true }] });
  ok('a collection or text style the library takes from another is not its own', JSON.stringify([keysOf(both), variablesOf(both).map((v) => v.key), both.textStyles]) === '[["v1"],["v1"],[{"key":"s1"}]]', both);
  const unread = { ...got({ unread: [{ kind: 'variables' }] }), components: [], named: [] };
  ok('variables Figma lists on no plan below Enterprise are known from the tokens of the library moved to', JSON.stringify(foreignGiven(unread, ['v1']).sources.variables) === '["v1"]' && !('variables' in foreignGiven(unread).sources) && foreignGiven({ ...unread, variables: ['v2'], unread: [] }, ['v1']).sources.variables[0] === 'v2');
  const w = world(), said = await run(w.fig, relinkScript({ only: ['1:1'], given: { candidates, styles, to: 'L' } }));
  ok('the run says the library it moves to, for the ranking after it', said.to === 'L' && offersOf(said, { variables: candidates, styles }).to === 'L', said);
  // (what Figma says of the file a write names: a stand-in's answer, a file of its own)
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'move-')), net = path.join(dir, 'net.mjs'); fs.writeFileSync(net, "globalThis.fetch = async () => ({ ok: true, status: 200, headers: { get: () => null }, json: async () => ({ document: {}, versions: [], meta: { components: [], styles: [], variables: {}, variableCollections: {} } }) });");
  const cmd = (...a) => spawnSync(process.execPath, ['--import', net, fileURLToPath(new URL('../scripts/session.mjs', import.meta.url)), '--screen', '1:1', ...a], { encoding: 'utf8', env: { ...process.env, FIGMA_TOKEN: 'none' } });
  const t = path.join(dir, 't.json'); fs.writeFileSync(t, JSON.stringify({ collections: {}, textStyles: styles }));
  const alone = cmd('--to-library', 'L'), beside = cmd('--relink', t, '--to-library', 'L', '--library', 'M'), bare = cmd('--relink', t, '--to-library', '--write');
  const wrong = path.join(dir, 'd.json'); fs.writeFileSync(wrong, JSON.stringify([{ file: 'COPY', rows: [{ id: '1:1', hash: 'x', changes: [] }] }]));
  const loose = cmd('--relink', t, '--write'), mixed = cmd('--relink', t, '--write', '--approved', wrong);
  ok('the command writes a relink only on its dry run\'s result', [loose, mixed].every((c) => c.status === 2) && /needs --approved/.test(loose.stderr) && /holds no relink run/.test(mixed.stderr), [loose.stderr, mixed.stderr]);
  fs.rmSync(dir, { recursive: true, force: true });
  ok('the command refuses a move with no tokens, beside another library, or with no key', [alone, beside, bare].every((c) => c.status === 2) && /goes with --relink/.test(alone.stderr) && /give no --library/.test(beside.stderr) && /needs the file key/.test(bare.stderr), [alone.stderr, beside.stderr, bare.stderr]);
}
console.log(`pass — ${n} of ${n} assertions`);
