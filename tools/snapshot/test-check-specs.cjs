#!/usr/bin/env node
/*
 * check-specs.cjs on a components folder written the way the store writes one
 * (a compact spec and the contract derived from it), then with each defect it
 * exists to catch planted in a copy. Run: node tools/snapshot/test-check-specs.cjs
 *
 * bin/check runs it on every project's stored specs; with no project (a fresh
 * clone, CI) nothing ran it, and on an empty folder it said "0 specs" and
 * exited 0 (review, 2026-10-31).
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { compact } = require('./spec.cjs');
const { checkSpecs } = require('./check-specs.cjs');
const contract = require('../component-contract/derive.cjs');
const { deriveOptionsFor } = require('./projects.cjs');

let n = 0;
const ok = (name, cond, why = '') => { n++; assert.ok(cond, `${name}${why ? `\n${why}` : ''}`); console.log('ok', name); };
const node = (name, type, props = {}, children) => ({ name, type, ...props, ...(children ? { children } : {}) });
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'check-specs-'));
// (the base trees and readings kept by againstBase go here, never the machine's own cache)
process.env.TOOLKIT_CHECK_SPECS_CACHE = path.join(root, 'cache');
process.on('exit', () => fs.rmSync(root, { recursive: true, force: true }));

// a two-variant component set, in the plugin's terms: a variant axis, a text property, a bound fill
const button = {
  name: 'Button', type: 'COMPONENT_SET',
  componentPropertyDefinitions: { Size: { type: 'VARIANT', defaultValue: 'md', variantOptions: ['md', 'lg'] }, 'Label#1:0': { type: 'TEXT', defaultValue: 'Label' } },
  variants: [
    node('Size=md', 'COMPONENT', { layoutMode: 'HORIZONTAL', paddingLeft: 12, paddingRight: 12, fills: [{ type: 'SOLID', variable: 'Colour/Action/primary' }] }, [node('Label', 'TEXT', { characters: 'Label', componentPropertyReferences: { characters: 'Label#1:0' } })]),
    node('Size=lg', 'COMPONENT', { layoutMode: 'HORIZONTAL', paddingLeft: 16, paddingRight: 16, fills: [{ type: 'SOLID', variable: 'Colour/Action/primary' }] }, [node('Label', 'TEXT', { characters: 'Label', componentPropertyReferences: { characters: 'Label#1:0' } })]),
  ],
};
const write = (dir, folder, spec, { contractOf = (s) => contract.derive(s, [s.name], deriveOptionsFor(dir)(folder)) } = {}) => { // (by the store's own options, as the check derives it)
  fs.mkdirSync(path.join(dir, folder), { recursive: true });
  fs.writeFileSync(path.join(dir, folder, 'figma.json'), JSON.stringify(spec, null, 2));
  const c = contractOf(spec);
  if (c) fs.writeFileSync(path.join(dir, folder, 'contract.json'), JSON.stringify(c, null, 2));
};
const folder = (name) => { const d = path.join(root, name); fs.mkdirSync(d); return d; };

const good = folder('good');
write(good, 'button', compact(button));
const clean = checkSpecs(good);
ok('a spec stored as the store stores it, with its contract, is clean', clean.specs === 1 && clean.variants === 2 && clean.bad.length === 0, JSON.stringify(clean.bad));

const full = folder('full');
write(full, 'button', button);
ok('a spec stored in full, not as a default and deltas, is named', checkSpecs(full).bad.some((b) => /stored in full/.test(b)));

const stale = folder('stale');
write(stale, 'button', compact(button), { contractOf: (s) => ({ ...contract.derive(s, [s.name], {}), name: 'Old name' }) });
ok('a contract that is not what its spec derives is named', checkSpecs(stale).bad.some((b) => /contract\.json is not what the spec derives/.test(b)));

const none = folder('none');
write(none, 'button', compact(button), { contractOf: () => null });
ok('a spec with no contract beside it is named', checkSpecs(none).bad.some((b) => /no contract\.json beside the spec/.test(b)));

const broken = folder('broken');
const c = compact(button);
c.variants[0].delta = { ...c.variants[0].delta, layoutMode: 'HORIZONTAL' };   // a delta repeating the default: it resolves, and the writer never writes it
write(broken, 'button', c, { contractOf: () => null });
const b = checkSpecs(broken).bad;
ok('a spec the writer would not have written (its round trip differs) is named', b.some((x) => /does not reproduce the file|second round trip/.test(x)), JSON.stringify(b));

// two variants of one name (a size drawn twice under one name, each padded its own): said by name, the library's to
// rename, never only as a variant the contract cannot rebuild
// (in the stored shape, as the snapshot walk records one: the variants placed side by side in the set)
const padded = (p, x) => ({ name: 'Size=md', type: 'COMPONENT', w: 40, h: 24, layout: 'HORIZONTAL', pad: [4, p, 4, p], gap: 0, align: 'MIN/MIN', sizing: 'HUG/HUG', place: { x, y: 20 }, children: [] });
const dupSpec = compact({ name: 'Button', props: { Size: ['md'] }, variants: [padded(12, 20), padded(16, 80)] });
const dup = folder('dup');
write(dup, 'button', dupSpec);
const d = checkSpecs(dup).bad;
ok('two variants of one name are said by that name as the library\'s to rename', d.some((x) => /2 variants named "Size=md" \(at 20,20 and 80,20\).*the library's to rename one/.test(x)), JSON.stringify(d));

// …and said where no contract can be derived from the spec at all (derive throwing: stood in for here)
const derive0 = contract.derive;
contract.derive = () => { throw new Error('stand-in'); };
let thrown; try { thrown = checkSpecs(dup).bad; } finally { contract.derive = derive0; }
ok('two variants of one name are said where no contract can be derived', thrown.some((x) => /2 variants named "Size=md"/.test(x)) && thrown.some((x) => /no contract can be derived/.test(x)), JSON.stringify(thrown));

// a stale contract beside a spec whose contract cannot rebuild: both said, neither hiding the other
const both = folder('both');
write(both, 'button', dupSpec, { contractOf: (s) => ({ ...contract.derive(s, [s.name], {}), name: 'Old name' }) });
const bb = checkSpecs(both).bad;
ok('a stale contract and a contract that cannot rebuild are both said', bb.some((x) => /contract\.json is not what the spec derives/.test(x)) && bb.some((x) => /does not rebuild/.test(x)), JSON.stringify(bb));

// a combination no walked tree measures (lg draws A but walks no tree with it off, where md's two booleans move the mark
// together): said on an unmeasured line of its own, a failure, never counted as a variant the contract does not rebuild
const fixed = (name, kids) => ({ name, type: 'COMPONENT', w: 200, h: 100, layout: 'HORIZONTAL', pad: [0, 0, 0, 0], gap: 0, align: 'MIN/MIN', sizing: 'FIXED/FIXED', children: kids });
const cell = (name, x) => ({ name, type: 'FRAME', w: 10, h: 10, x, y: 0, layout: 'HORIZONTAL', pad: [0, 0, 0, 0], gap: 0, align: 'MIN/MIN', sizing: 'FIXED/FIXED' });
const markAt = (x) => ({ ...cell('Mark', x), y: 50, absolute: true, constraints: 'MIN/MIN' });
const tree = (name, off, x) => fixed(name, [...['A', 'B'].filter((l) => l !== off).map((l, i) => cell(l, i * 10)), markAt(x)]);
const gapSpec = compact({ name: 'Bar', props: { 'Show a': 'BOOLEAN', 'Show b': 'BOOLEAN', Size: ['md', 'lg'] },
  links: { 'Show a': { kind: 'visible', layers: [['A']] }, 'Show b': { kind: 'visible', layers: [['B']] } },
  variants: [tree('Size=md', null, 100), tree('Size=md, Show a=False', 'A', 90), tree('Size=md, Show b=False', 'B', 80), tree('Size=lg', null, 100), tree('Size=lg, Show b=False', 'B', 80)] });
const gaps = folder('gaps');
write(gaps, 'bar', gapSpec, { contractOf: (x) => contract.derive(x, [x.name], {}) });
const g = checkSpecs(gaps).bad;
ok('a combination no walked tree measures is said on an unmeasured line, not counted as a variant not rebuilt',
  g.some((x) => /^bar: unmeasured: 1 combination\(s\) no walked tree measures, first .*mark, no tree flips showA/.test(x)) && !g.some((x) => /does not rebuild/.test(x)), JSON.stringify(g));

// a toolkit change that moves derive (bin/land re-derives the projects' contracts after its push): a contract the base's
// derive made is listed to re-derive, never red; one neither derive made (a hand edit, a store left stale) stays red,
// and so does a spec no contract can be derived from. The base here is HEAD, whose derive wrote these files.
const { againstBase } = require('./check-specs.cjs');
const moved = folder('moved');
write(moved, 'button', compact(button));
const handed = folder('handed');
write(handed, 'button', compact(button), { contractOf: (s) => ({ ...contract.derive(s, [s.name], {}), name: 'Hand edit' }) });
const derive1 = contract.derive;
contract.derive = (...a) => ({ ...derive1(...a), movedByTheChange: true });
let mv, hd, nd;
try { mv = againstBase(moved, 'HEAD', { contracts: true }); hd = againstBase(handed, 'HEAD', { contracts: true }); } finally { contract.derive = derive1; }
contract.derive = () => { throw new Error('stand-in'); };
try { nd = againstBase(moved, 'HEAD'); } finally { contract.derive = derive1; }
ok('a contract the base\'s derive made, which the change\'s derive rewrites, is listed to re-derive, not red', mv.bad.length === 0 && JSON.stringify(mv.rederive) === '["button"]', JSON.stringify(mv));
ok('a contract neither derive made (a hand edit) stays red', hd.rederive.length === 0 && hd.bad.some((x) => /^button: contract\.json is what neither this tree's derive nor its base's/.test(x)), JSON.stringify(hd));
ok('a spec no contract can be derived from stays red', nd.rederive.length === 0 && nd.bad.some((x) => /no contract can be derived/.test(x)), JSON.stringify(nd));
const same0 = againstBase(good, 'HEAD');
ok('a store the change does not move lists nothing and is clean', same0.bad.length === 0 && same0.rederive.length === 0, JSON.stringify(same0));
const nobase = againstBase(handed, 'no-such-rev');
ok('a base that cannot be read leaves a stale contract red, said', nobase.rederive.length === 0 && nobase.bad.some((x) => /base no-such-rev could not be read/.test(x)), JSON.stringify(nobase));
const j = spawnSync(process.execPath, [path.join(__dirname, 'check-specs.cjs'), handed, '--against', 'HEAD', '--contracts', '--json'], { encoding: 'utf8' });
let jo = null; try { jo = JSON.parse(j.stdout); } catch { /* said below */ }
ok('the command with --against --json gives the list and the failures, and fails on a hand edit', j.status === 1 && jo && jo[handed] && Array.isArray(jo[handed].rederive) && jo[handed].bad.length === 1, j.stdout + j.stderr);
// (report 5a57941e: a pipe takes 64 KB at a time, and the exit cut the rest: a large library's list was no JSON)
const wide = path.join(path.dirname(handed), 'wide'), many = Array.from({ length: 600 }, (_, i) => `b${String(i).padStart(3, '0')}-${'x'.repeat(200)}`);
for (const f of many) fs.cpSync(path.join(handed, 'button'), path.join(wide, f), { recursive: true });
const wj = spawnSync(process.execPath, [path.join(__dirname, 'check-specs.cjs'), wide, '--against', 'HEAD', '--contracts', '--json'], { encoding: 'utf8', maxBuffer: 1 << 26 });
let wo = null; try { wo = JSON.parse(wj.stdout); } catch { /* said below */ }
ok('a list past what a pipe takes at once reaches its reader whole', wj.stdout.length > 65536 && wo && wo[wide] && wo[wide].bad.length === many.length, `${wj.stdout.length} characters, ends ${JSON.stringify(wj.stdout.slice(-80))}`);
const lbl = spawnSync(process.execPath, [path.join(__dirname, 'check-specs.cjs'), good, '--against', 'HEAD', '--label', 'p'], { encoding: 'utf8' });
ok('the command with --against passes a store the change does not move', lbl.status === 0, lbl.stdout + lbl.stderr);

// The base's answer is positive: its own derive's contract for each folder, compared with the file, never "its check
// said nothing" (review, 2026-12-01: an old base's check that skipped a folder would let a hand edit through). A stand-in
// toolkit repo: two commits whose derive makes {made: 'base'} then {made: 'main'}, and whose check-specs says nothing
// of anything.
const fake = folder('fake-toolkit');
const fg = (...a) => require('node:child_process').execFileSync('git', ['-C', fake, ...a], { encoding: 'utf8', env: { ...process.env, GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t' } }).trim();
const plant = (made) => {
  for (const [rel, text] of Object.entries({
    'tools/component-contract/derive.cjs': `module.exports = { derive: (spec) => ({ made: ${JSON.stringify(made)}, name: spec.name }) };\n`,
    'tools/snapshot/projects.cjs': 'module.exports = { deriveOptionsFor: () => () => ({}) };\n',
    'tools/snapshot/check-specs.cjs': 'module.exports = { checkSpecs: () => ({ bad: [] }) };\n',
    'standards/x.json': '{}\n' })) { fs.mkdirSync(path.dirname(path.join(fake, rel)), { recursive: true }); fs.writeFileSync(path.join(fake, rel), text); }
  fg('add', '.'); fg('commit', '-qm', made); return fg('rev-parse', 'HEAD');
};
fg('init', '-q');
const baseSha = plant('base'), mainSha = plant('main');
const store = (name, contractOf) => { const d = folder(name); write(d, 'button', compact(button), { contractOf }); return d; };
const byBase = store('by-base', (s) => ({ made: 'base', name: s.name }));
const byHand = store('by-hand', (s) => ({ made: 'hand', name: s.name }));
const byMain = store('by-main', (s) => ({ made: 'main', name: s.name }));
const all = againstBase([byBase, byHand, byMain], baseSha, { contracts: true, repo: fake, main: mainSha });
ok('several stores are read in one call, each with its own answer', Object.keys(all).length === 3, JSON.stringify(Object.keys(all)));
ok('a contract the base\'s own derive makes, positively compared, is listed to re-derive', JSON.stringify(all[byBase].rederive) === '["button"]' && all[byBase].bad.length === 0, JSON.stringify(all[byBase]));
ok('a contract the base\'s derive does not make stays red, though the base\'s check says nothing', all[byHand].rederive.length === 0 && all[byHand].bad.some((x) => /^button: contract\.json is what neither/.test(x)), JSON.stringify(all[byHand]));
ok('a contract origin/main\'s derive makes is named so: rebase, not a hand edit', all[byMain].rederive.length === 0 && all[byMain].bad.some((x) => /^button: contract\.json was made by origin\/main's derive.*rebase on origin\/main/.test(x)), JSON.stringify(all[byMain]));
ok('the base is taken out once per commit, kept by its sha', fs.existsSync(path.join(root, 'cache', 'trees', baseSha)));
const again = againstBase(byBase, baseSha, { contracts: true, repo: path.join(root, 'no-repo-here'), main: baseSha });
ok('…and read from there again, the repo not asked', JSON.stringify(again.rederive) === '["button"]', JSON.stringify(again));
ok('a --contracts reading of a store unchanged since is the one kept, not derived again', again.reused === true, JSON.stringify(again));
fs.writeFileSync(path.join(byBase, 'button', 'contract.json'), JSON.stringify({ made: 'hand' }));
const moved2 = againstBase(byBase, baseSha, { contracts: true, repo: fake, main: baseSha });
ok('…and a store changed since is read anew', !moved2.reused && moved2.rederive.length === 0 && moved2.bad.length === 1, JSON.stringify(moved2));
// a derive stopped at its limit is no answer: said for that store, never read as nothing to re-derive, nothing kept
{ const slow = (made) => { const at = path.join(fake, 'tools/component-contract/derive.cjs'), was = fs.readFileSync(at, 'utf8');
    fs.writeFileSync(at, `Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 60000);\n${was}// ${made}\n`); fg('commit', '-qam', made); return fg('rev-parse', 'HEAD'); };
  const slowSha = slow('slow'), late = store('late', (s) => ({ made: 'base', name: s.name }));
  process.env.TOOLKIT_DERIVE_AT_MS = '500';
  const ask = (base, main) => againstBase(late, base, { contracts: true, repo: fake, main }), first = ask(slowSha, slowSha), second = ask(slowSha, slowSha);
  ok('a base derive stopped at its limit is no answer for the store', /its derive ran over 0\.5 s and was stopped/.test(first.none || '') && first.rederive.length === 0 && first.bad.some((x) => /^no answer: /.test(x)), JSON.stringify(first));
  ok('…and nothing of it is kept', !second.reused && !!second.none, JSON.stringify(second));
  // origin/main's derive stopped: what the base answers holds, the rest is said as not known, and not kept either
  fs.writeFileSync(path.join(late, 'button', 'contract.json'), JSON.stringify({ made: 'hand' }));
  process.env.TOOLKIT_DERIVE_AT_MS = '3000'; // (the base's own derive answers well within it)
  const hand = ask(baseSha, slowSha), hand2 = ask(baseSha, slowSha);
  delete process.env.TOOLKIT_DERIVE_AT_MS;
  ok('origin/main\'s derive stopped is said, and nothing kept', hand.bad.some((x) => /no answer from origin\/main's derive \(its derive ran over 3 s/.test(x)) && !hand2.reused, JSON.stringify([hand, hand2])); }
// a full reading (bin/check's) is kept too, for land's --contracts reading after its push; and the key holds what the
// derive options read beside the store (its tokens' dtcg files) and the projects root they are resolved under
const keyed = store('keyed', (s) => ({ made: 'base', name: s.name }));
againstBase(keyed, baseSha, { repo: fake, main: baseSha });
ok('a full reading is kept for a --contracts one', againstBase(keyed, baseSha, { contracts: true, repo: fake, main: baseSha }).reused === true);
fs.mkdirSync(path.join(root, 'dtcg'), { recursive: true }); fs.writeFileSync(path.join(root, 'dtcg', 'colour.json'), '{}\n');
ok('a dtcg file beside the store changed is read anew', !againstBase(keyed, baseSha, { contracts: true, repo: fake, main: baseSha }).reused);
const root0 = process.env.TOOLKIT_PROJECTS_ROOT;
process.env.TOOLKIT_PROJECTS_ROOT = folder('another-root');
const underOther = againstBase(keyed, baseSha, { contracts: true, repo: fake, main: baseSha });
if (root0 === undefined) delete process.env.TOOLKIT_PROJECTS_ROOT; else process.env.TOOLKIT_PROJECTS_ROOT = root0;
ok('…and so is one under another projects root', !underOther.reused, JSON.stringify(underOther));
// one store reached through a link and by its own path is one reading
const viaLink = store('via-link', (s) => ({ made: 'base', name: s.name })), linked = path.join(root, 'via-link-link');
fs.symlinkSync(viaLink, linked);
againstBase(linked, baseSha, { contracts: true, repo: fake, main: baseSha });
ok('a store read through a link is kept by its real path', againstBase(viaLink, baseSha, { contracts: true, repo: fake, main: baseSha }).reused === true);
const ins = spawnSync(process.execPath, [path.join(__dirname, 'check-specs.cjs'), '--inputs'], { encoding: 'utf8' });
ok('--inputs lists the files the derive reads, standards settings included', ins.status === 0 && ins.stdout.split('\n').includes('tools/component-contract/derive.cjs') && ins.stdout.split('\n').includes('standards/audit-settings.json') && !ins.stdout.includes('to-figma.mjs') && !ins.stdout.includes('write.cjs') && !ins.stdout.includes('check-specs.cjs'), ins.stdout + ins.stderr);
const multi = spawnSync(process.execPath, [path.join(__dirname, 'check-specs.cjs'), good, handed, '--against', 'HEAD', '--contracts', '--json'], { encoding: 'utf8' });
let mo = null; try { mo = JSON.parse(multi.stdout); } catch { /* said below */ }
ok('the command takes several stores and answers each by its folder', mo && mo[good] && mo[handed] && mo[handed].bad.length === 1 && multi.status === 1, multi.stdout + multi.stderr);

// a project whose repo holds commits its upstream does not is named by the check, never failed: its session's to push
{ const repo = folder('ahead'), origin = path.join(root, 'ahead.git');
  const run = (...a) => require('node:child_process').execFileSync('git', a, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t' } });
  run('init', '-q', '--bare', '-b', 'main', origin); run('-C', repo, 'init', '-q', '-b', 'main'); run('-C', repo, 'remote', 'add', 'origin', origin);
  const comps = path.join(repo, 'snapshot', 'components');
  write(comps, 'button', compact(button));
  run('-C', repo, 'add', '.'); run('-C', repo, 'commit', '-qm', 'start'); run('-C', repo, 'push', '-q', '-u', 'origin', 'main');
  const said = () => spawnSync(process.execPath, [path.join(__dirname, 'check-specs.cjs'), comps, '--against', 'HEAD', '--label', 'p'], { encoding: 'utf8' });
  ok('a store level with its upstream is not named', !/not on its upstream/.test(said().stdout), said().stdout);
  fs.writeFileSync(path.join(repo, 'x.txt'), 'x'); run('-C', repo, 'add', 'x.txt'); run('-C', repo, 'commit', '-qm', 'Contracts re-derived after x');
  const s = said();
  ok('a store whose repo is ahead of its upstream is named, not failed', s.status === 0 && /p: 1 commit\(s\) not on its upstream origin\/main/.test(s.stdout), s.stdout + s.stderr); }

// a project a session left on a side branch is judged at its default branch's tip (trial.cjs judgedAt), said in a line,
// never at the side branch's store; on its default branch, its own uncommitted work is judged as it stands. 2026-12-11:
// one project left on a local branch refused every toolkit land for 2.5 h.
{ const projRoot = folder('judged-root'), repo = path.join(projRoot, 'p');
  const run = (...a) => require('node:child_process').execFileSync('git', ['-C', repo, ...a], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t' } }).trim();
  const homeDir = path.join(repo, 'figma-design-system'), comps = path.join(homeDir, 'snapshot', 'components');
  fs.mkdirSync(homeDir, { recursive: true }); fs.writeFileSync(path.join(homeDir, 'design-system-context.md'), '# p\n');
  write(comps, 'button', compact(button));
  run('init', '-q', '-b', 'main'); run('add', '.'); run('commit', '-qm', 'start');
  const handEdit = () => fs.writeFileSync(path.join(comps, 'button', 'contract.json'), JSON.stringify({ ...JSON.parse(fs.readFileSync(path.join(comps, 'button', 'contract.json'), 'utf8')), name: 'Hand edit' }));
  run('checkout', '-q', '-b', 'local/redraw'); handEdit(); run('commit', '-qam', 'WIP, not for push');
  const said = () => spawnSync(process.execPath, [path.join(__dirname, 'check-specs.cjs'), comps, '--against', 'HEAD', '--label', 'p'], { encoding: 'utf8', env: { ...process.env, TOOLKIT_PROJECTS_ROOT: projRoot } });
  const side = said();
  ok('a store whose checkout is on a side branch is checked at its default branch\'s tip, said in a line', side.status === 0 && /^ {2}p: judged at its default branch main \([0-9a-f]{8}\), not the checkout's local\/redraw$/m.test(side.stdout), side.stdout + side.stderr);
  ok('…and its checkout is left as it was', run('symbolic-ref', '--short', 'HEAD') === 'local/redraw' && run('status', '--porcelain') === '');
  run('checkout', '-q', 'main'); handEdit();
  const own = said();
  ok('…while on its default branch its uncommitted work is judged as it stands: the hand edit red', own.status === 1 && !/judged at its default branch/.test(own.stdout), own.stdout + own.stderr);
  // (a project its default branch does not hold yet, made on the side branch: no copy at that tip, so checked as checked
  // out, said, never a red of its own)
  const q = path.join(projRoot, 'q'), qrun = (...a) => require('node:child_process').execFileSync('git', ['-C', q, ...a], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t' } }).trim();
  fs.mkdirSync(q); fs.writeFileSync(path.join(q, 'README'), 'q\n'); qrun('init', '-q', '-b', 'main'); qrun('add', '.'); qrun('commit', '-qm', 'start');
  qrun('checkout', '-q', '-b', 'local/new');
  const qComps = path.join(q, 'figma-design-system', 'snapshot', 'components');
  fs.writeFileSync(path.join(fs.mkdirSync(path.join(q, 'figma-design-system'), { recursive: true }) || path.join(q, 'figma-design-system'), 'design-system-context.md'), '# q\n');
  write(qComps, 'button', compact(button)); qrun('add', '.'); qrun('commit', '-qm', 'WIP');
  const qs = spawnSync(process.execPath, [path.join(__dirname, 'check-specs.cjs'), qComps, '--against', 'HEAD', '--label', 'q'], { encoding: 'utf8', env: { ...process.env, TOOLKIT_PROJECTS_ROOT: projRoot } });
  ok('…and one its default branch does not hold is checked as checked out, said, never a red of its own', qs.status === 0 && /^ {2}q: not taken at its default branch, checked as checked out/m.test(qs.stdout), qs.stdout + qs.stderr); }

// bin/check's own step, its function body as bin/check holds it, run under bin/check-lib.sh's helpers: ok on a clean
// store and nothing after it, FAIL on a red one (review, 2026-12-01: its `&& { ok; … | grep …; } ||` took grep's exit,
// so a clean store printed ok and then FAIL, and every land would have gone red; a test of the script alone never ran
// the step that calls it)
{ const top = path.join(__dirname, '..', '..');
  const src = fs.readFileSync(path.join(top, 'bin', 'check'), 'utf8');
  const at = src.indexOf('s_specs() {'), fn = src.slice(at, src.indexOf('\n}\n', at) + 3);
  const step = (home) => spawnSync('sh', ['-c', `. bin/check-lib.sh\nFAIL=0\n${fn}\ns_specs p "$1"\necho "FAIL=$FAIL"`, 'sh', home], { cwd: top, encoding: 'utf8' });
  // (the step is handed the store itself, wherever its layout keeps it: here a folder named like no canonical one)
  const home = (name, contractOf) => { const s = path.join(folder(name), 'src', 'ds'); write(s, 'button', compact(button), contractOf ? { contractOf } : {}); return s; };
  const green = step(home('step-green'));
  ok('bin/check\'s stored-specs step passes a clean store: ok, no FAIL', /stored specs: p\s+ok/.test(green.stdout) && !/FAIL \(/.test(green.stdout) && /FAIL=0/.test(green.stdout), green.stdout + green.stderr);
  // (a TOOLKIT_CHECK_BASE that is not a commit judges nothing: the step fails, never runs with no base and says ok;
  // gate-base.mjs checkBase, the base's one owner, reads it only at main's own clean tip: so the step runs in a repository
  // whose HEAD is its origin/main, this toolkit's bin and tools linked in and kept out of its status)
  const tip = path.join(root, 'at-main-tip');
  const tg = (...a) => require('node:child_process').execFileSync('git', ['-C', tip, ...a], { encoding: 'utf8', env: { ...process.env, GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t' } }).trim();
  fs.mkdirSync(tip); tg('init', '-q'); tg('commit', '-q', '--allow-empty', '-m', 'tip'); tg('update-ref', 'refs/remotes/origin/main', 'HEAD');
  for (const d of ['bin', 'tools']) fs.symlinkSync(path.join(top, d), path.join(tip, d));
  fs.appendFileSync(path.join(tip, '.git', 'info', 'exclude'), '/bin\n/tools\n');
  const noBase = spawnSync('sh', ['-c', `. bin/check-lib.sh\nFAIL=0\n${fn}\ns_specs p "$1"\necho "FAIL=$FAIL"`, 'sh', home('step-no-base')], { cwd: tip, encoding: 'utf8', env: { ...process.env, TOOLKIT_CHECK_BASE: 'no-such-commit' } });
  ok('…and fails, never passes or skips, where TOOLKIT_CHECK_BASE is not a commit', /stored specs: p\s+FAIL/.test(noBase.stdout) && /not a commit/.test(noBase.stdout) && /FAIL=1/.test(noBase.stdout), noBase.stdout + noBase.stderr);
  const red = step(home('step-red', (s) => ({ ...contract.derive(s, [s.name], {}), name: 'Hand edit' })));
  ok('…and fails a red one', /stored specs: p\s+FAIL/.test(red.stdout) && /FAIL=1/.test(red.stdout), red.stdout + red.stderr);
  // (with CI set too, where a skip is a failure: the archived note was a skip, red on main's CI only, 2026-12-16)
  for (const ci of ['', '1']) {
    const shelved = spawnSync('sh', ['-c', `. bin/check-lib.sh\nFAIL=0\n${fn}\ns_specs p "$1"\necho "FAIL=$FAIL"`, 'sh', "archived (its context document's phase): not checked or re-derived"], { cwd: top, encoding: 'utf8', env: { ...process.env, CI: ci } });
    ok(`…and says an archived project's note not applicable, never a FAIL${ci ? ', in CI too' : ''}`, /not applicable: archived/.test(shelved.stdout) && !/FAIL \(/.test(shelved.stdout) && /FAIL=0/.test(shelved.stdout), shelved.stdout + shelved.stderr); } }

// the command: nothing to check is a failure, never "0 specs" and a pass
const cli = (dir) => spawnSync(process.execPath, [path.join(__dirname, 'check-specs.cjs'), dir], { encoding: 'utf8' });
ok('the command passes a clean folder and says how much it read', cli(good).status === 0 && /^1 specs, 2 variants/.test(cli(good).stdout));
ok('the command fails a folder with a defect', cli(full).status === 1);
const empty = folder('empty');
const e = cli(empty);
ok('the command fails a folder that holds no spec: nothing checked is not clean', e.status === 1 && /no spec/.test(e.stdout + e.stderr), e.stdout + e.stderr);
ok('…and a folder that is not there', cli(path.join(root, 'nowhere')).status === 1);
console.log(`${n}/${n} passed`);
