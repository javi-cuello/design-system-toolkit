#!/usr/bin/env node
// node tools/docs-site/test-empty-build.mjs — a project with no component specs yet (a tokens snapshot, no
// components library taken) builds, and its Components page says there are none. It crashed the build on
// `componentGroups[0].groups` until 2026-11-01. A made-up project in a temp root, built with DOCS_OUT into the
// run's own folder; skips (77) without the site's packages.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
if (!fs.existsSync(path.join(HERE, 'node_modules', 'astro', 'package.json'))) { console.log('skip: no Astro in tools/docs-site (pnpm install --frozen-lockfile there); nothing ran'); process.exit(77); }
let n = 0;
const ok = (name, cond, why = '') => { n++; assert.ok(cond, `${name}${why ? `\n${why}` : ''}`); console.log('ok', name); };

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'docs-empty-'));
process.on('exit', () => fs.rmSync(root, { recursive: true, force: true }));
const home = path.join(root, 'empty', 'figma-design-system');
fs.mkdirSync(path.join(home, 'snapshot'), { recursive: true });
const tokens = JSON.parse(fs.readFileSync(path.join(HERE, '..', 'contract-editor', 'sample', 'tokens.json'), 'utf8'));
for (const t of tokens.textStyles || []) t.bound ||= {};
fs.writeFileSync(path.join(home, 'snapshot', 'tokens.json'), JSON.stringify(tokens));
const block = (tag, v) => '```json ' + tag + '\n' + JSON.stringify(v, null, 2) + '\n```\n';
fs.writeFileSync(path.join(home, 'design-system-context.md'), '# Empty\n\n' + block('snapshot-routing', { files: { library: { key: 'EMPTYKEY0000000', id: 'fempty', roles: ['components', 'tokens'] } } }));
const out = path.join(root, 'site');

const r = spawnSync(process.execPath, [path.join(HERE, 'build.mjs')], { cwd: HERE, encoding: 'utf8', env: { ...process.env, DOCS_PROJECT: 'empty', DOCS_OUT: out, TOOLKIT_PROJECTS_ROOT: root } }); // projects-path: the run's own root
ok('a project with no component specs builds', r.status === 0, `${r.stdout}\n${r.stderr}`.split('\n').filter((l) => /error|Error/.test(l)).slice(0, 8).join('\n'));
const page = fs.readFileSync(path.join(out, 'components', 'index.html'), 'utf8');
ok('its Components page says there are none, with no empty filter', /Components land here/.test(page) && !/Filter 0 components/.test(page));
const llms = fs.readFileSync(path.join(out, 'llms.txt'), 'utf8');
ok('its llms.txt names the project and says it has no components yet', /^# \S/.test(llms) && /None yet/.test(llms) && /\/api\/index\.json/.test(llms), llms.slice(0, 300));

// the Audits page as built: what the last checks could not read is a line outside the queue's pane, so an empty queue
// still says it, and its button opens the dialog that holds the list
const audits = fs.readFileSync(path.join(out, 'audits', 'index.html'), 'utf8'), tagAt = (id) => audits.search(new RegExp(`<[^>]*\\bid="${id}"`));
const tabs = audits.search(/<[^>]*class="[^"]*\bstatus-tabs\b/), line = tagAt('unread'), box = audits.slice(tagAt('unreadDialog')).split('</dialog>')[0];
ok('its Audits page has the line for what was not read after the tabs and before the queue, hidden until there is some', tabs > 0 && tabs < line && line < tagAt('queuePane') && /^<p[^>]*\bhidden\b/.test(audits.slice(line)), [tabs, line, tagAt('queuePane')].join());
ok('…and its button opens the dialog that holds the list', /^<p[\s\S]*?<button[^>]*popovertarget="unreadDialog"[^>]*>See which<\/button>/.test(audits.slice(line, audits.indexOf('</p>', line))) && /^<dialog/.test(box) && /id="unreadList"/.test(box), box.slice(0, 300));

// bin/check's page structure judges the site as this tree builds it, never the live one beside the project: a stale
// live site printing "[object Object]" is not what it reads, and its first line names the project's commit
// (2026-12-08, reports cf75b5fe and 9cb080b3)
fs.mkdirSync(path.join(home, 'site'), { recursive: true });
fs.writeFileSync(path.join(home, 'site', 'index.html'), '<!doctype html><title>t</title><main><h1>T</h1><p>[object Object]</p></main>');
spawnSync('git', ['init', '-q', path.join(root, 'empty')]);
spawnSync('git', ['-C', path.join(root, 'empty'), '-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-q', '--allow-empty', '-m', 'x']);
const head = spawnSync('git', ['-C', path.join(root, 'empty'), 'rev-parse', '--short', 'HEAD'], { encoding: 'utf8' }).stdout.trim();
const s = spawnSync(process.execPath, [path.join(HERE, 'check-structure.mjs'), '--project', 'empty'], { cwd: HERE, encoding: 'utf8', env: { ...process.env, TOOLKIT_PROJECTS_ROOT: root } }); // projects-path: the run's own root
const said = `${s.stdout}${s.stderr}`;
ok('page structure names the project\'s commit it read', said.split('\n')[0] === `empty at ${head} with uncommitted changes, its site built from this tree`, said.slice(0, 400));
ok('and never reads the stale live site', !/object Object/.test(said) && /clean: \d+ page types|structure finding/.test(said), said.slice(-600));

// an archived project (snapshot-standard 18) builds as one no longer designed or built: its overview and Progress page
// say Archived, and it has no Parity tab and no design progress
{
  const shelf = path.join(root, 'shelf', 'figma-design-system');
  fs.mkdirSync(path.join(shelf, 'snapshot'), { recursive: true });
  fs.writeFileSync(path.join(shelf, 'snapshot', 'tokens.json'), JSON.stringify(tokens));
  fs.writeFileSync(path.join(shelf, 'design-system-context.md'), '# Shelf\n\n' + block('project', { name: 'Shelf', phase: 'archived' }) + '\n' + block('snapshot-routing', { files: { library: { key: 'SHELFKEY000000', id: 'fshelf', roles: ['components', 'tokens'] } } }));
  const at = path.join(root, 'shelf-site');
  const b = spawnSync(process.execPath, [path.join(HERE, 'build.mjs')], { cwd: HERE, encoding: 'utf8', env: { ...process.env, DOCS_PROJECT: 'shelf', DOCS_OUT: at, TOOLKIT_PROJECTS_ROOT: root } }); // projects-path: the run's own root
  ok('an archived project builds', b.status === 0, `${b.stdout}\n${b.stderr}`.split('\n').filter((l) => /error|Error/.test(l)).slice(0, 8).join('\n'));
  const overview = fs.readFileSync(path.join(at, 'index.html'), 'utf8');
  ok('…its overview says Archived, and it has no Parity tab', /Shelf · Archived/.test(overview) && !/href="[^"]*\/parity[^"]*"[^>]*>\s*Parity/.test(overview), overview.match(/eyebrow[^<]*/)?.[0]);
  const progress = fs.readFileSync(path.join(at, 'overview', 'progress', 'index.html'), 'utf8');
  ok('…and its Progress page says it is archived, its design progress not tracked', /This library is archived: design progress is no longer tracked/.test(progress));
}

// what a component's page cannot state is named in its data, with nothing written in its place (toolkit-standard §D 15):
// one component with every fact stated, one with its description, its contract and its parity entry removed
{
  const store = path.join(root, 'gaps', 'figma-design-system');
  const put = (at, v) => { fs.mkdirSync(path.dirname(path.join(store, at)), { recursive: true }); fs.writeFileSync(path.join(store, at), typeof v === 'string' ? v : JSON.stringify(v)); };
  const spec = (name, id) => ({ name, id, page: `❖ ${name}`, props: { Label: { type: 'TEXT', default: name } }, default: { name, type: 'COMPONENT', width: 80, height: 40 }, variants: [] });
  const contract = JSON.parse(fs.readFileSync(path.join(HERE, '..', 'contract-editor', 'sample', 'components', 'badge', 'contract.json'), 'utf8'));
  put('snapshot/tokens.json', tokens);
  put('snapshot/components/badge/figma.json', { ...spec('Badge', '1:1'), description: 'Shows a short status.' });
  put('snapshot/components/badge/contract.json', contract);
  put('snapshot/components/button/figma.json', spec('Button', '1:2'));
  // a contract whose own reading named gaps: a default it could not say, and a layer matched by nothing
  const { default: _, ...untold } = contract.props.label;
  put('snapshot/components/tag/figma.json', { ...spec('Tag', '1:3'), description: 'Labels a thing.' });
  put('snapshot/components/tag/contract.json', { ...contract, component: 'Tag', props: { ...contract.props, label: untold, tone: { type: 'enum', figma: 'Tone', values: [], default: 'calm' } }, unstated: { gaps: [{ at: 'props.label.default', kind: 'text-default', why: 'the walk records no default' }, { at: 'icon.content', kind: 'slot-property', why: 'the walk records no slot property' }], assisted: {} } });
  put('parity/parity.json', { components: { tag: { status: 'match', failed: 0, diffs: [] }, badge: { status: 'match', failed: 0, diffs: [] } } });
  // a repo's own paths: only those name a parity record
  const home = 'figma-design-system';
  put('../snapshot.config.json', { toolkit: path.join(HERE, '..', '..'), project: 'gaps', paths: { tokens: `${home}/snapshot/tokens.json`, components: `${home}/snapshot/components`, index: `${home}/snapshot/index.json`, parity: `${home}/parity/parity.json` } });
  put('design-system-context.md', '# Gaps\n\n' + block('project', { name: 'Gaps', phase: 'maintenance' }) + '\n' + block('snapshot-routing', { repo: path.join(root, 'gaps'), files: { library: { key: 'GAPSKEY0000000', id: 'fgaps', roles: ['components', 'tokens'] } } }));
  const at = path.join(root, 'gaps-site');
  const b = spawnSync(process.execPath, [path.join(HERE, 'build.mjs')], { cwd: HERE, encoding: 'utf8', env: { ...process.env, DOCS_PROJECT: 'gaps', DOCS_OUT: at, TOOLKIT_PROJECTS_ROOT: root } }); // projects-path: the run's own root
  ok('a project with facts missing builds', b.status === 0, `${b.stdout}\n${b.stderr}`.slice(-1500));
  const data = (slug) => JSON.parse(fs.readFileSync(path.join(at, 'api', 'components', `${slug}.json`), 'utf8')).components[0];
  const badge = data('badge'), button = data('button');
  const gap = (c, kind) => (c.unstated?.gaps || []).filter((g) => g.kind === kind).map((g) => g.at).join();
  ok('a component with every fact stated has no gaps', badge.unstated === undefined, JSON.stringify(badge.unstated));
  ok('a description missing from the snapshot is a gap, and none is written', gap(button, 'description') === 'button' && button.guidance.empty === true, JSON.stringify(button));
  ok('a contract that is not stored is a gap, and no property is written', gap(button, 'contract') === 'button' && button.props.length === 0, JSON.stringify(button));
  const tag = data('tag'), pageOf = (slug) => { const list = fs.readdirSync(at, { recursive: true }).filter((f) => f.endsWith(`${slug}/index.html`)); return list.map((f) => fs.readFileSync(path.join(at, f), 'utf8')).join(''); };
  ok("a contract's own gaps are its page's, a missing default said once", (tag.unstated?.gaps || []).filter((g) => /slot-property/.test(g.kind)).length === 1 && (tag.unstated?.gaps || []).filter((g) => /default$/.test(g.kind)).length === 1, JSON.stringify(tag.unstated));
  ok('…and the page says "Not recorded" for that default, where a page with every default does not', /Not recorded/.test(pageOf('tag')) && pageOf('badge') !== '' && !/Not recorded/.test(pageOf('badge')), pageOf('tag').match(/<tbody>[\s\S]*?<\/tbody>/)?.[0]);
  ok('…and a variant whose options are not recorded says so in their own cell', /Not recorded/.test(pageOf('tag').match(/<th scope="row"[^>]*>Tone<\/th>\s*<td[^>]*>[^<]*<\/td>\s*<td[^>]*>(.*?)<\/td>/s)?.[1] || ''), pageOf('tag').match(/Tone<\/th>[\s\S]{0,300}/)?.[0]);
  ok("a component missing from the code's parity record is a gap, and no verdict is written", gap(button, 'parity') === 'button' && button.parity === null && JSON.stringify(button.unstated.assisted) === '{}', JSON.stringify(button));
}

// what a built site says to agents (2026-12-24, reports 9611eb7b and 6479b01f): each page's Markdown beside its HTML,
// and in api/index.json the project's commit and a hash of the data, both the build's own to write
{
  const at = path.join(root, 'gaps-site'), read = (f) => fs.readFileSync(path.join(at, f), 'utf8'), has = (f) => fs.existsSync(path.join(at, f));
  const pages = fs.readdirSync(at, { recursive: true }).filter((f) => f.endsWith('.html'));
  const twin = (f) => (read(f).match(/<link rel="alternate" type="text\/markdown" href="\/([^"]*)"/) || [])[1];
  const drawn = pages.filter((f) => !twin(f)).sort();
  ok('every built page links its Markdown, the audit dashboard and the 404 page alone excepted', drawn.join() === '404.html,audits/index.html' && pages.length > 6, drawn.join());
  const wrong = pages.filter((f) => twin(f) && (twin(f) !== f.replace(/html$/, 'md') || !has(twin(f)) || !/^# \S/m.test(read(twin(f)))));
  ok('…and each is there beside its HTML, with the page heading in it', !wrong.length && !has('audits/index.md') && !has('404.md'), wrong.join());
  const index = read('llms.txt'), links = [...index.matchAll(/\]\(\/([^)]*\.md)\)/g)].map((m) => m[1]);
  ok('llms.txt links each Markdown page once', links.length === new Set(links).size && links.slice().sort().join() === pages.map(twin).filter(Boolean).sort().join(), index);
  const badge = read(links.find((f) => /badge/.test(f)));
  ok('a component page keeps its tables and links as Markdown', /^\| Property \| .*\|\n\| --- \|/m.test(badge) && /\[[^\]]+\]\([^)]+\)/.test(badge) && !/<\/?(td|div|span|table)\b/.test(badge), badge.slice(0, 1500));

  const snap = (dir) => JSON.parse(fs.readFileSync(path.join(dir, 'api', 'index.json'), 'utf8')).snapshot;
  const first = snap(at);
  ok('outside a git repo the data says so, with no commit', first.commit === null && first.tree === 'in no git repo', JSON.stringify(first));
  ok('…and a hash of the data', /^[0-9a-f]{64}$/.test(first.hash), first.hash);
  const repo = path.join(root, 'gaps'), git = (...a) => spawnSync('git', ['-C', repo, '-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { encoding: 'utf8' }).stdout.trim();
  const again = (name) => { const to = path.join(root, name); const r2 = spawnSync(process.execPath, [path.join(HERE, 'build.mjs')], { cwd: HERE, encoding: 'utf8', env: { ...process.env, DOCS_PROJECT: 'gaps', DOCS_OUT: to, TOOLKIT_PROJECTS_ROOT: root } }); assert.equal(r2.status, 0, `${r2.stdout}\n${r2.stderr}`.slice(-1500)); return snap(to); }; // projects-path: the run's own root
  git('init', '-q'); git('add', '-A'); git('commit', '-qm', 'x');
  const clean = again('gaps-clean'), sha = git('rev-parse', '--short', 'HEAD');
  ok('a committed project names its commit, and the same data keeps its hash', clean.commit === sha && clean.tree === `at ${sha}` && clean.hash === first.hash, JSON.stringify([first, clean]));
}
console.log(`${n}/${n} passed`);
