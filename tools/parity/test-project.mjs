#!/usr/bin/env node
// node tools/parity/test-project.mjs — from the toolkit root. How a project's
// mappings are read: bases, and what each variant renders as.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { resolveBases, expand, unrenderedOf, scopeTargets, checkFacts, loadParity, pinnedBuild, componentKindsOf, componentMappings } from './project.mjs';
import * as ax from './ax.mjs';

let n = 0;
const ok = (name, cond) => { n++; assert.ok(cond, name); console.log('ok', name); };
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const V = (...names) => names.map((name) => ({ name, children: [] }));

const screens = resolveBases({
  home: { route: '/', nodes: { Main: 'main', Footer: 'footer' }, waivers: { 'Main.height': 'feed' } },
  scrolled: { base: 'home', page: { scroll: 'end' }, nodes: { Footer: false, Aside: 'aside' }, waivers: { 'Main.height': false } },
});
ok('a screen starts from its base, its own entries win, and false drops what it would inherit',
  screens.scrolled.route === '/' && screens.scrolled.nodes.Main === 'main' && !('Footer' in screens.scrolled.nodes)
  && screens.scrolled.nodes.Aside === 'aside' && !('Main.height' in screens.scrolled.waivers) && screens.home.waivers['Main.height'] === 'feed');
{ const raw = { solo: { nodes: { A: 'a', B: false } } }; resolveBases(raw);
  ok('resolving leaves the screens file as read: a `false` with no base stays in the caller\'s map', raw.solo.nodes.B === false); }
ok('a base that names itself through a cycle is refused', (() => { try { resolveBases({ a: { base: 'b' }, b: { base: 'a' } }); return false; } catch (e) { return /cycle/.test(e.message); } })());

const button = V('Size=lg, State=Rest', 'Size=lg, State=Hover', 'Size=sm, State=Rest', 'Size=sm, State=Hover', 'Size=xl, State=Rest');
const axes = { layers: { Label: '.label' }, axes: { Size: { lg: { size: 'lg' }, sm: { size: 'sm', layers: { Label: '.small' } } }, State: { Rest: {}, Hover: { pseudo: 'hover', on: '.box' } } } };
const r = expand(axes, button);
ok('axes expand every variant they declare, args and states included',
  r.size === 4 && r.get('Size=lg, State=Hover').pseudo === 'hover' && r.get('Size=lg, State=Hover').on === '.box' && r.get('Size=sm, State=Rest').args.size === 'sm');
ok('an axis value may name a layer\'s element where it draws it', r.get('Size=sm, State=Rest').layers.Label === '.small' && r.get('Size=lg, State=Rest').layers.Label === '.label'
  && !('layers' in r.get('Size=sm, State=Rest').args));
ok('a value nobody declared is unrendered, and gate 3 names it', unrenderedOf('button', axes, button, r).join() === 'button :: Size=xl, State=Rest');

const C = { state: { axis: 'State', rest: 'Rest', pseudo: { Hover: 'hover', Focus: 'focus-visible' } }, disabled: { axis: 'Disabled', off: 'False', on: 'True', arg: 'disabled' } };
const input = V('Disabled=False, Validation=None, State=Rest, Value=True', 'Disabled=False, Validation=None, State=Hover, Value=True',
  'Disabled=False, Validation=None, State=Focus, Value=True', 'Disabled=True, Validation=None, State=Rest, Value=True');
const list = { state: 'input', controls: { disabled: { type: 'boolean' } }, sample: { label: 'Label' }, nodes: { Field: '.f' },
  variants: [{ figma: 'Disabled=False, Validation=None, State=Rest, Value=True', props: { value: 'x' }, nodes: { Icon: null }, waivers: { 'Field.width': 'w' } }] };
const l = expand(list, input, C);
ok('a listed resting variant brings its state siblings, on the element the mapping names, with its own layers and waivers',
  l.get('Disabled=False, Validation=None, State=Hover, Value=True').pseudo === 'hover' && l.get('Disabled=False, Validation=None, State=Focus, Value=True').on === 'input'
  && l.get('Disabled=False, Validation=None, State=Focus, Value=True').layers.Icon === null && l.get('Disabled=False, Validation=None, State=Hover, Value=True').own['Field.width'] === 'w');
ok('and its disabled sibling wherever the axes sit in the name, with the sample words', l.get('Disabled=True, Validation=None, State=Rest, Value=True').args.disabled === true
  && l.get('Disabled=True, Validation=None, State=Rest, Value=True').args.label === 'Label' && l.get('Disabled=True, Validation=None, State=Rest, Value=True').args.value === 'x');
// Review 2026-10-02 round 2, R10: `unmeasured` kept `accepted: true` after
// the waivers gate refused it, because nothing checked an excuse's fields.
ok('an unmeasured excuse is a reason, or { reason, fix }; a field nothing reads is refused',
  unrenderedOf('modal', { unmeasured: { 'Size=lg, State=Rest': { reason: 'the scrim', accepted: true } } }, button, r).some((l) => /"accepted" is not an unmeasured field/.test(l))
  && unrenderedOf('modal', { unmeasured: { 'Size=lg, State=Rest': { reason: 'wired wrong', fix: true } } }, button, r).some((l) => /fix is 'figma', 'code', 'toolkit'/.test(l))
  && !unrenderedOf('modal', { unmeasured: { 'Size=lg, State=Rest': { reason: 'wired wrong', fix: 'figma' }, 'Size=sm, State=Rest': 'why' } }, button, r).some((l) => /field|fix is|no reason/.test(l)));
// R8: `bin/parity contact --shots`, documented, answered "no such target".
{
  const T = [{ name: 'contact--1-1-initial', folder: 'contact--1-1-initial', family: 'contact' }, { name: 'contact--1-1-initial--402', folder: 'contact--1-1-initial--402', family: 'contact' },
    { name: 'contacts-list', folder: 'contacts-list', family: 'contacts-list' }, { name: '1-1-people', folder: '1-1-people', family: 'contacts-list' }];
  const s = (...w) => { const x = scopeTargets(T, w); return [x.targets.map((t) => t.name).join(), x.unknown.join()]; };
  ok('a word scopes a run to the target it names, or else to its family; a word naming neither is unknown',
    eq(s('contact'), ['contact--1-1-initial,contact--1-1-initial--402', '']) && eq(s('contacts-list'), ['contacts-list', ''])
    && eq(s('contact--1-1-initial'), ['contact--1-1-initial', '']) && eq(s('cont'), ['', 'cont']));
}
// R15: hosts.mjs has an app host, and checkFacts refused it by name.
ok('a project whose every page is a route may name the app host, and then owes the app\'s facts and a route on every mapping',
  checkFacts({ parity: { host: { kind: 'app' }, tiers: ['light'], mappings: { screens: {} }, app: { base: 'http://x', shell: 'main' } } }, true, []).length === 0
  && checkFacts({ parity: { host: { kind: 'app' }, tiers: ['light'], mappings: { screens: {} } } }, false, []).some((l) => /parity\.app\.base/.test(l))
  && checkFacts({ parity: { host: { kind: 'app' }, tiers: ['light'], mappings: { screens: {} }, app: { base: 'http://x', shell: 'main' } } }, true, ['badge']).some((l) => /route on every mapping/.test(l)));
// A third project adopts the engine with facts alone: a config, a token
// snapshot, a component spec and a mapping file — no code of its own.
{
  const { mkdtempSync, mkdirSync, writeFileSync } = await import('node:fs');
  const { join } = await import('node:path');
  const { tmpdir } = await import('node:os');
  const { loadProject } = await import('./project.mjs');
  const repo = mkdtempSync(join(tmpdir(), 'third-project-'));
  mkdirSync(join(repo, 'design/components/badge'), { recursive: true });
  // Review 2026-10-02 item 10: this fixture wrote `host: 'fragments'`, a
  // string, which loaded and then threw `no host "undefined"` in session().
  const config = {
    paths: { tokens: 'design/figma.json', components: 'design/components', screens: 'design/screens' },
    parity: { host: { kind: 'fragments', base: 'http://localhost:1', url: '/c/{component}' }, tiers: ['light'], mappings: { components: { json: 'design/parity.json' } } },
  };
  writeFileSync(join(repo, 'snapshot.config.json'), JSON.stringify(config));
  writeFileSync(join(repo, 'design/figma.json'), JSON.stringify({ collections: {} }));
  writeFileSync(join(repo, 'design/components/badge/figma.json'), JSON.stringify({
    name: 'Badge', default: { name: 'Size=md', type: 'COMPONENT', w: 40, h: 20, children: [] }, variants: [],
  }));
  writeFileSync(join(repo, 'design/parity.json'), JSON.stringify({ badge: { root: 'ds-badge', variants: { 'Size=md': {} } } }));
  const p = await loadProject(repo);
  ok('a third project with only a config, a snapshot and a mapping loads: one target, nothing orphaned or unrendered',
    p.targets.length === 1 && p.targets[0].name === 'badge' && p.orphans.length === 0 && p.targets[0].unrendered.length === 0);
  // the release that walked each component, by the file the index says it came from: what the overrides gate reads an absence by
  {
    const files = { 'design/figma.json': { _meta: { plugin: '0.140.0', sources: { one: { plugin: '0.140.0' }, two: { plugin: '0.49.0' } } }, collections: {} }, 'index.json': { components: { badge: { name: 'Badge', file: 'one' } } } };
    const was = fs.readFileSync(join(repo, 'design/figma.json'), 'utf8');
    for (const [f, x] of Object.entries(files)) writeFileSync(join(repo, f), JSON.stringify(x));
    const own = (await loadProject(repo)).walked;
    fs.rmSync(join(repo, 'index.json'));
    const oldest = (await loadProject(repo)).walked;
    writeFileSync(join(repo, 'design/figma.json'), was);
    ok('each component\'s walk release is its own file\'s, the oldest where the index names no file, and none where none is stated',
      own?.get('Badge') === '0.140.0' && oldest?.get('Badge') === '0.49.0' && (await loadProject(repo)).walked.get('Badge') === null);
  }
  // report b6ec24af: a state the mapping writes in the design's word is the pseudo-class the settings give it
  {
    const file = join(repo, 'design/parity.json'), was = fs.readFileSync(file, 'utf8');
    writeFileSync(file, JSON.stringify({ badge: { root: 'ds-badge', axes: { Size: { md: { pseudo: 'Focus', on: 'a' } } } } }));
    const held = (await loadProject(repo)).targets[0].variants.get('Size=md').pseudo;
    writeFileSync(file, JSON.stringify({ badge: { root: 'ds-badge', axes: { Size: { md: { pseudo: 'Fokus', on: 'a' } } } } }));
    const unsaid = (await loadProject(repo)).targets[0].variants.get('Size=md').pseudo;
    // (2026-12-24, a review: focus a pointer gives was forced with the ring keyboard focus brings)
    const spec = join(repo, 'design/components/badge/figma.json'), drawn = fs.readFileSync(spec, 'utf8');
    writeFileSync(spec, JSON.stringify({ ...JSON.parse(drawn), variants: [{ name: 'Size=md' }, { name: 'Size=lg' }] }));
    const plainOf = async (Size) => { writeFileSync(file, JSON.stringify({ badge: { root: 'ds-badge', axes: { Size } } })); return [...(await loadProject(repo)).targets[0].variants.values()].map((r) => `${r.pseudo || 'rest'}:${!!r.plain}`).sort().join(); };
    const apart = await plainOf({ md: { pseudo: 'focus', on: 'a' }, lg: { pseudo: 'Focus', on: 'a' } }), alone = await plainOf({ md: { pseudo: 'focus', on: 'a' }, lg: {} });
    // (2026-12-24, a third review: a keyboard state the mapping leaves out was no state of the design's)
    writeFileSync(spec, JSON.stringify({ ...JSON.parse(drawn), variants: [{ name: 'Size=md' }, { name: 'Size=Focus' }] }));
    const left = await plainOf({ md: { pseudo: 'focus', on: 'a' }, Focus: {} }), named = await plainOf({ md: {}, Focus: { pseudo: 'focus', on: 'a' } });
    ok('…and where the design draws it in a state the mapping leaves out, never by the state the mapping itself forces', left === 'focus:true,rest:false' && named === 'focus:false,rest:false', [left, named]);
    writeFileSync(spec, drawn);
    ok('pointer focus is held by itself where the mapping draws keyboard focus apart, and only there', apart === 'focus-visible:false,focus:true' && alone === 'focus:false,rest:false', [apart, alone]);
    writeFileSync(file, was);
    ok('a state a mapping writes in the design\'s word is held as the settings\' pseudo-class, and one they do not name stays as written', held === 'focus-visible' && unsaid === 'Fokus');
  }
  // report 07ea8fa8: keyboard focus drawn by a boolean (variants.stateValues, made stateFolds) was no state of the design's
  {
    const root = mkdtempSync(join(tmpdir(), 'ruled-ring-')), home = join(root, 'ring'), own = join(home, 'figma-design-system'), src = 'https://www.w3.org/TR/selectors-4/#the-focus-visible-pseudo';
    const put = (f, x) => { mkdirSync(path.dirname(join(home, f)), { recursive: true }); writeFileSync(join(home, f), typeof x === 'string' ? x : JSON.stringify(x)); };
    const was = process.env.TOOLKIT_PROJECTS_ROOT;
    process.env.TOOLKIT_PROJECTS_ROOT = root;
    try {
      put('snapshot.config.json', { toolkit: path.resolve(import.meta.dirname, '..', '..'), project: 'ring', paths: { tokens: 'figma-design-system/snapshot/tokens.json', components: 'figma-design-system/snapshot/components', screens: 'figma-design-system/snapshot/screens' }, parity: { ...config.parity, mappings: { components: { json: 'parity.json' } } } });
      put('figma-design-system/snapshot/tokens.json', { collections: {} });
      const at = 'figma-design-system/snapshot/components/btn/';
      const contract = (standing) => put(`${at}contract.json`, { contract: 1, component: 'Btn', props: { showRing: { type: 'boolean', default: standing, figma: 'Show ring' }, state: { type: 'enum', role: 'interaction', values: ['rest', 'focused'], figmaValues: ['Rest', 'Focused'], pointer: ['focused'], default: 'rest', figma: 'State' } }, anatomy: { root: { kind: 'container' } }, variants: [] });
      contract(false);
      const plains = async (ring, names, axes) => {
        const stateValues = { '*': { 'State=Focused': { pseudo: ':focus', source: src }, ...(ring && { 'Show ring=True': { pseudo: ':focus-visible', source: src } }) } };
        writeFileSync(join(own, 'design-system-context.md'), `# p\n\n\`\`\`json audit-settings\n${JSON.stringify({ libraries: { K: { name: 'P', variants: { stateAxis: 'State', stateValues } } } })}\n\`\`\`\n\n\`\`\`json snapshot-routing\n${JSON.stringify({ repo: home, files: { library: [{ key: 'K', roles: ['tokens', 'components'] }] } })}\n\`\`\`\n`);
        put(`${at}figma.json`, { name: 'Btn', variants: names.map((name) => ({ name })) });
        put('parity.json', { btn: { root: 'ds-btn', axes } });
        return [...(await loadProject(home)).targets[0].variants].filter(([, r]) => r.pseudo).map(([name, r]) => `${name}:${r.pseudo}:${!!r.plain}`).join(' | ');
      };
      const State = { Rest: {}, Focused: { pseudo: 'focus', on: 'a' } }, bare = ['State=Rest', 'State=Focused'], both = ['State=Focused, Show ring=False', 'State=Focused, Show ring=True'];
      const name = 'pointer focus is held by itself where a ruled boolean draws keyboard focus and the mapping leaves it out';
      const got = [await plains(true, bare, { State }), await plains(true, both, { State, 'Show ring': { False: {} } }), await plains(false, bare, { State })];
      ok(name, eq(got, ['State=Focused:focus:true', 'State=Focused, Show ring=False:focus:true', 'State=Focused:focus:false']));
      ok('…never the variant that draws the boolean, which the mapping itself forces: its ring is the design\'s',
        await plains(true, both, { State, 'Show ring': { False: {}, True: {} } }) === 'State=Focused, Show ring=False:focus:true | State=Focused, Show ring=True:focus:false');
      ok('…in lower case too', await plains(true, both.map((v) => v.replace('ring=T', 'ring=t').replace('ring=F', 'ring=f')), { State, 'Show ring': { false: {}, true: {} } }) === 'State=Focused, Show ring=false:focus:true | State=Focused, Show ring=true:focus:false');
      contract(true);
      ok('…nor any variant where the boolean is no axis and stands on by default', await plains(true, bare, { State }) === 'State=Focused:focus:false');
    } finally { if (was === undefined) delete process.env.TOOLKIT_PROJECTS_ROOT; else process.env.TOOLKIT_PROJECTS_ROOT = was; fs.rmSync(root, { recursive: true, force: true }); }
  }
  const { session } = await import('./session.mjs');
  const S = await session(p, { page: true, app: false, browser: false, say: () => {} });
  ok('and its pages come up through the session and the host it names, no browser asked',
    typeof S.PAGE.fragment === 'function' && S.PAGE.scope('k') === '[data-parity="k"]' && S.ROUTES === null);
  S.close();
  // Review 2026-10-02 item 23: a missing fact was a TypeError mid-run
  const refused = async (parity, paths = config.paths) => {
    writeFileSync(join(repo, 'snapshot.config.json'), JSON.stringify({ paths, parity: { mappings: config.parity.mappings, ...parity } }));
    try { await loadProject(repo); return ''; } catch (e) { return e.message; }
  };
  ok('a config missing what a run needs is refused at load, each key named',
    /parity\.host\.kind/.test(await refused({ tiers: ['light'] }))
    && /parity\.host\.url/.test(await refused({ host: { kind: 'fragments', base: 'x' }, tiers: ['light'] }))
    && /paths\.storybook\.themeGlobal/.test(await refused({ host: { kind: 'storybook', frameGlobal: 'f', base: 'x' }, tiers: ['light'] }))
    && /parity\.tiers/.test(await refused({ host: config.parity.host })));
  // Review 2026-10-02 item 42: an unknown flag ran a full run in silence, and
  // a run with nothing to measure exited 0
  const { spawnSync } = await import('node:child_process');
  const run = (...args) => spawnSync(process.execPath, [new URL('./run.mjs', import.meta.url).pathname, '--repo', repo, ...args], { encoding: 'utf8' });
  writeFileSync(join(repo, 'snapshot.config.json'), JSON.stringify(config));
  const typo = run('--acept');
  writeFileSync(join(repo, 'design/parity.json'), '{}');
  const empty = run();
  ok('an option nobody reads is refused, and a run with nothing to measure is red',
    typo.status === 2 && /no such option: --acept/.test(typo.stdout) && empty.status === 1 && /nothing to measure/.test(empty.stdout));
  writeFileSync(join(repo, 'design/parity.json'), JSON.stringify({ badge: { root: 'ds-badge', route: '/badge', variants: { 'Size=md': {} } } }));
  ok('and a route with no app to open it on names parity.app.base and shell', /parity\.app\.base[\s\S]*parity\.app\.shell/.test(await refused(config.parity)));
}

// a library built elsewhere: its parity facts in its context document, its mappings in the project's home
{
  const compared = { project: 'x', compared: true, parity: { host: { kind: 'storybook', build: { run: 'build -o {out}', dir: 'apps/sb' } }, tiers: ['Light'], mappings: { components: { json: 'parity/mappings.json' } } } };
  ok('a library compared needs no frame or theme global, and has one tier', checkFacts(compared).length === 0
    && checkFacts({ ...compared, parity: { ...compared.parity, tiers: ['Light', 'Dark'] } }).some((m) => /one tier/.test(m))
    && checkFacts({ ...compared, compared: false, paths: {} }).some((m) => /frameGlobal/.test(m)));
  const pinned = (host) => checkFacts({ ...compared, parity: { ...compared.parity, host: { kind: 'storybook', ...host } } });
  ok('a library compared may be read from a build pinned on disk (host.dir) with the tag it was built from, never from an address someone else serves; a governed one names no dir',
    pinned({ dir: '/some/build', tag: 'v1' }).length === 0 && pinned({ dir: '/some/build' }).some((m) => /host\.tag/.test(m)) && pinned({ base: 'https://stories.example.org' }).some((m) => /host\.dir/.test(m))
    && checkFacts({ ...compared, compared: false, paths: { storybook: { themeGlobal: 't' } }, parity: { ...compared.parity, host: { kind: 'storybook', dir: '/b', frameGlobal: 'f' } } }).some((m) => /host\.dir is for a library compared/.test(m)));
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'parity-compared-'));
  const home = path.join(root, 'acme', 'figma-design-system');
  fs.mkdirSync(path.join(home, 'snapshot', 'components', 'chip'), { recursive: true });
  fs.mkdirSync(path.join(home, 'parity'));
  fs.writeFileSync(path.join(home, 'snapshot', 'components', 'chip', 'figma.json'), JSON.stringify({ name: 'Chip', props: { Size: ['Md'] }, variants: [{ name: 'Size=Md', type: 'COMPONENT', children: [] }] }));
  fs.writeFileSync(path.join(home, 'parity', 'mappings.json'), JSON.stringify({ chip: { storyId: 'chip--playground' }, gone: { storyId: 'gone--x' } }));
  const settings = { libraries: { KEYA: { framework: 'mui', code: { repo: '~/elsewhere', components: 'src', parity: compared.parity } } } };
  fs.writeFileSync(path.join(home, 'design-system-context.md'), '# acme\n\n```json snapshot-routing\n' + JSON.stringify({ files: { library: [{ key: 'KEYA', id: 'IDA', roles: ['components', 'tokens'] }] } }) + '\n```\n\n```json audit-settings\n' + JSON.stringify(settings) + '\n```\n');
  const before = process.env.TOOLKIT_PROJECTS_ROOT;
  process.env.TOOLKIT_PROJECTS_ROOT = root;
  try {
    const p = await loadParity('acme');
    ok('a library compared is read from its context document: its code, its one tier, its mappings in the project\'s home, built where the docs site serves it',
      p.mode === 'compared' && p.repo.endsWith('/elsewhere') && p.targets.length === 1 && p.targets[0].mapping.storyId === 'chip--playground'
      && p.storybookOut === path.join(home, 'storybook') && p.lib.frameworkProfile.instance === 'Mui{Name}-root');
    const pinnedAt = { ...settings.libraries.KEYA, code: { ...settings.libraries.KEYA.code, parity: { ...compared.parity, host: { kind: 'storybook', dir: '~/builds/sb', tag: 'v1' } } } };
    fs.writeFileSync(path.join(home, 'design-system-context.md'), '# acme\n\n```json snapshot-routing\n' + JSON.stringify({ files: { library: [{ key: 'KEYA', id: 'IDA', roles: ['components', 'tokens'] }] } }) + '\n```\n\n```json audit-settings\n' + JSON.stringify({ libraries: { KEYA: pinnedAt } }) + '\n```\n');
    ok('a pinned build is where the run reads the stories from', (await loadParity('acme')).storybookOut === path.join(os.homedir(), 'builds', 'sb'));
    const sb = path.join(home, '..', 'sb'); fs.mkdirSync(sb); fs.writeFileSync(path.join(sb, 'index.json'), '{"v":5}'); fs.writeFileSync(path.join(sb, '.parity-tag'), 'v1\n');
    ok('a folder with the stories\' list and no page is no build', pinnedBuild({ dir: '../sb', tag: 'v1' }, path.join(home, 'x.md')).index === null);
    fs.writeFileSync(path.join(sb, 'iframe.html'), '');
    const b = pinnedBuild({ dir: '../sb', tag: 'v1' }, path.join(home, 'design-system-context.md'));
    ok('a relative dir is read against the context document; the build says its tag, its stamp and its stories\' hash',
      b.dir === sb && b.tag === 'v1' && b.stamp === 'v1' && /^[0-9a-f]{16}$/.test(b.index) && pinnedBuild({ dir: '../none', tag: 'v1' }, path.join(home, 'x.md')).index === null);
    fs.writeFileSync(path.join(sb, 'iframe.html'), '<script src="main.1a.js">'); const first = pinnedBuild({ dir: '../sb', tag: 'v1' }, path.join(home, 'x.md')).index; fs.writeFileSync(path.join(sb, 'iframe.html'), '<script src="main.2b.js">');
    ok('a build of other code with the same stories is another build', first !== b.index && pinnedBuild({ dir: '../sb', tag: 'v1' }, path.join(home, 'x.md')).index !== first);
    ok('a mapping for a component the snapshot does not hold is said, never measured', p.orphans.length === 1 && /gone/.test(p.orphans[0]));
    // gap 2: a library whose code is compared (code.repo) sent the self leg down the compared path, which needs the
    // code's mappings; the self leg renders none of the code, so it loads with its mappings unreadable
    fs.writeFileSync(path.join(home, 'parity', 'mappings.json'), '{ not json');
    const s = await loadParity('acme', { self: true });
    ok('the self leg of a library whose code is compared loads as the self leg, its tier from the context document, nothing of the code read',
      s.mode === 'self' && s.parity.tiers[0] === 'Light' && !('targets' in s) && !('repo' in s));
  } finally { if (before === undefined) delete process.env.TOOLKIT_PROJECTS_ROOT; else process.env.TOOLKIT_PROJECTS_ROOT = before; fs.rmSync(root, { recursive: true, force: true }); }
}

// the accessibility leg's kind (run.mjs: ax.kindOf(target, ax.blocks(), componentKindsOf(project))): the context
// document's Component kinds row before the target's name; a row naming a kind the knowledge base lacks is null
{
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'parity-kinds-'));
  const doc = path.join(dir, 'design-system-context.md');
  fs.writeFileSync(doc, '# P\n\n#### Component kinds\n\n| Set | Kind |\n|---|---|\n| Icon button | button |\n| Checkbox | switch |\n| Tabs | color-picker |\n');
  const kinds = componentKindsOf({ where: { doc } });
  ok('accessibility kind: a target named as no page takes its Component kinds row (by its folder\'s slug)', ax.kindOf('icon-button', ax.blocks(), kinds) === 'button');
  ok('accessibility kind: the row outranks a name that is a page', ax.kindOf('checkbox', ax.blocks(), kinds) === 'switch');
  ok('accessibility kind: a row naming a kind the knowledge base lacks is null, never the name\'s own page (tabs)', ax.kindOf('tabs', ax.blocks(), kinds) === null);
  ok('accessibility kind: no context document, no rows: the name alone', componentKindsOf({ where: { doc: path.join(dir, 'none.md') } }) === null && componentKindsOf({}) === null && ax.kindOf('checkbox', ax.blocks(), null) === 'checkbox');
  fs.rmSync(dir, { recursive: true, force: true });
}

// componentMappings: each component's mapping by folder alone, no specs or tokens (to-code's sheet for markup written by
// hand); none declared, none; two for one folder refused (review, S2 NG-e)
{
  const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'parity-mappings-'));
  try {
    fs.writeFileSync(path.join(repo, 'snapshot.config.json'), JSON.stringify({ paths: { components: 'c' } }));
    const none = await componentMappings(repo);
    fs.writeFileSync(path.join(repo, 'snapshot.config.json'), JSON.stringify({ paths: { components: 'c' }, parity: { mappings: { components: { json: 'm.json' } } } }));
    fs.writeFileSync(path.join(repo, 'm.json'), JSON.stringify({ btn: { layers: { Label: '.b__label', $root: '.b' } } }));
    const one = await componentMappings(repo);
    fs.writeFileSync(path.join(repo, 'm.json'), JSON.stringify({ btn: { layers: {} }, 'btn--alt': { screen: 'btn', layers: {} } }));
    ok('componentMappings: none declared, none; each by its folder, normalised ($root the root)', none.size === 0 && one.get('btn').root === '.b' && one.get('btn').layers.Label === '.b__label');
    const two = await componentMappings(repo).then(() => '', (e) => e.message);
    ok('componentMappings: two mappings for one folder are refused, never the last taken', /two component mappings claim the folder "btn"/.test(two));
  } finally { fs.rmSync(repo, { recursive: true, force: true }); }
}

console.log(`${n}/${n} passed`);
