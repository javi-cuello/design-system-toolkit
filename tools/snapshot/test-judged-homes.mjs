#!/usr/bin/env node
// node tools/snapshot/test-judged-homes.mjs — what a toolkit land judges (projects.cjs judgedHomes): round-trip's reference
// copies alone, each label once, never the projects root's own checkouts nor a public root's libraries; and the one root
// a land reads them in (trial.cjs freeze): each copy at its commit, a copy's uncommitted edit never in it, its routing
// pointing inside it, and a roots file beside it naming the public roots alone (project-separation PS2); every freeze a
// fresh root in a run folder of its own, never one reused, named for its owner and removed by release or, its owner gone,
// by the next freeze's sweep; a failed re-derive said; a re-derive past the budget stopped whole and nothing left; and its
// re-derive writing nowhere but the frozen root; round-trip's accepted readings kept in each copy as committed, counted in
// its line (PS5).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { notBuilt } from '../shared/built.mjs';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'judged-homes-')));
let n = 0;
const ok = (name, cond, why = '') => { n++; assert.ok(cond, `${name}${why ? `\n${why}` : ''}`); console.log('ok  ' + name); };
const readText = (f) => { try { return fs.readFileSync(f, 'utf8'); } catch { return null; } };
const git = (dir, ...a) => spawnSync('git', ['-C', dir, '-c', 'user.email=t@t', '-c', 'user.name=t', ...a], { encoding: 'utf8' });
const project = (root, label) => {
  const h = path.join(root, label, 'figma-design-system'); fs.mkdirSync(h, { recursive: true });
  fs.writeFileSync(path.join(root, label, 'snapshot.config.json'), JSON.stringify({ toolkit: ROOT, project: label }));
  fs.writeFileSync(path.join(h, 'design-system-context.md'), `# ${label}\n\n\`\`\`json snapshot-routing\n{ "repo": "${path.join(root, label)}", "files": { "library": { "key": "ZqZqZqZqZq12", "roles": ["components"] } } }\n\`\`\`\n`);
};
try {
  const def = path.join(tmp, 'projects'), copies = path.join(tmp, 'copies'), more = path.join(tmp, 'more'), pub = path.join(tmp, 'public'), rf = path.join(tmp, 'roots');
  for (const l of ['a', 'b', 'c']) project(def, l);
  // (the copies: one repo holding two projects, as round-trip's does; a second root holding one of them again)
  project(copies, 'a'); project(copies, 'z'); git(copies, 'init', '-q', '-b', 'main'); git(copies, 'add', '-A'); git(copies, 'commit', '-qm', 'copies');
  project(more, 'a'); project(more, 'y'); git(more, 'init', '-q', '-b', 'main'); git(more, 'add', '-A'); git(more, 'commit', '-qm', 'more');
  project(pub, 'b'); fs.writeFileSync(path.join(pub, '.round-trip-public'), '');
  fs.writeFileSync(rf, `${copies}\n${more}\n${pub}\n${def}\n${path.join(tmp, 'gone')}\n`);
  const env = { ...process.env, TOOLKIT_PROJECTS_ROOT: def, TOOLKIT_ROUND_TRIP_ROOTS: rf, TOOLKIT_JUDGED_DIR: path.join(tmp, 'judged'), TOOLKIT_FREEZE_OWNER: String(process.pid) };
  const node = (code) => spawnSync(process.execPath, ['-e', code], { encoding: 'utf8', env });
  const homes = JSON.parse(node(`console.log(JSON.stringify(require(${JSON.stringify(path.join(ROOT, 'tools/snapshot/projects.cjs'))}).judgedHomes()))`).stdout);
  ok('the copies\' labels alone, each once, the first root to hold one judging it', homes.map((h) => `${h.name}@${path.basename(h.root)}`).join() === 'a@copies,z@copies,y@more', JSON.stringify(homes));
  ok('…never the projects root, registered or not, nor a public root\'s library', !homes.some((h) => h.root === def || h.root === pub));
  // (projects.cjs roots --public, which bin/land's re-derive reads: the registered roots holding the public mark alone,
  // never one marked but not registered, a root registered but not there, nor the private ones)
  { const unreg = path.join(tmp, 'unregistered'); fs.mkdirSync(unreg); fs.writeFileSync(path.join(unreg, '.round-trip-public'), '');
    const listed = spawnSync(process.execPath, [path.join(ROOT, 'tools/snapshot/projects.cjs'), 'roots', '--public'], { encoding: 'utf8', env });
    ok('roots --public lists the registered public roots alone, one per line', listed.status === 0 && listed.stdout === `${pub}\n`, JSON.stringify(listed.stdout + listed.stderr));
    fs.rmSync(unreg, { recursive: true }); }

  const freeze = () => { const r = spawnSync(process.execPath, [path.join(ROOT, 'tools/shared/trial.cjs'), 'freeze'], { encoding: 'utf8', env }); return { root: r.stdout.trim(), line: r.stderr.trim(), status: r.status }; };
  const f1 = freeze();
  ok('freeze: one root holding each judged label, a git repo of its own', f1.status === 0 && ['a', 'z', 'y'].every((l) => fs.existsSync(path.join(f1.root, l, 'figma-design-system', 'design-system-context.md'))) && !fs.existsSync(path.join(f1.root, 'b')) && git(f1.root, 'rev-parse', 'HEAD').status === 0, JSON.stringify(f1));
  const aDoc = fs.readFileSync(path.join(f1.root, 'a', 'figma-design-system', 'design-system-context.md'), 'utf8');
  ok('…each copy\'s routing points inside the frozen root, never at the copy it came from', aDoc.includes(`"repo": "${path.join(f1.root, 'a')}"`), `${f1.root}\n${aDoc}`);
  ok('…the roots file beside it names the public roots alone', fs.readFileSync(`${f1.root}.roots`, 'utf8') === `${pub}\n`);
  const sha = git(copies, 'rev-parse', 'HEAD').stdout.trim();
  ok('…its line names each copy\'s commit and how many projects no copy holds, never a label', f1.line.includes(sha.slice(0, 8)) && /2 project\(s\) with no reference copy not judged/.test(f1.line) && !/\b[abcyz]\b/.test(f1.line.replace(/[0-9a-f]{8}/g, '')), f1.line);
  fs.appendFileSync(path.join(copies, 'a', 'figma-design-system', 'design-system-context.md'), 'an uncommitted edit\n');
  const f2 = freeze();
  ok('every freeze a fresh root, never one reused, a copy\'s uncommitted edit not in it', f2.status === 0 && f2.root !== f1.root && fs.existsSync(f1.root) && !fs.readFileSync(path.join(f2.root, 'a', 'figma-design-system', 'design-system-context.md'), 'utf8').includes('an uncommitted edit'), JSON.stringify([f1, f2]));
  ok('…in a run folder of its own named for its owner, its roots file inside it', path.basename(path.dirname(f2.root)).startsWith(`frozen-${process.pid}-`) && path.dirname(path.dirname(f2.root)) === path.join(tmp, 'judged') && fs.existsSync(`${f2.root}.roots`), f2.root);
  git(copies, 'commit', '-qam', 'the edit');
  const f3 = freeze();
  ok('a copy\'s new commit is in the next freeze', f3.root !== f1.root && fs.readFileSync(path.join(f3.root, 'a', 'figma-design-system', 'design-system-context.md'), 'utf8').includes('an uncommitted edit'));
  ok('…a copy with no project-green tag is taken at its commit, its line saying so with the commit\'s age', /\b[0-9a-f]{8} \(no project-green tag: its commit, 0 day\(s\) old\)/.test(f3.line), f3.line);
  // (PS5: a copy whose repo carries project-green tags, its project's push hooks', is taken at the newest one whose commit
  // origin's default branch holds, never at a newer commit no green push vouched for, a tag of another form, nor a tag on
  // a commit origin's default branch never reached: a refused push or one to another remote leaves such)
  const tagged = git(copies, 'rev-parse', 'HEAD').stdout.trim(), dead0 = spawnSync('true').pid;
  git(copies, 'tag', 'project-green/20261201T000000Z'); git(copies, 'tag', 'project-green/20261130T000000Z', 'HEAD~1');
  fs.appendFileSync(path.join(copies, 'a', 'figma-design-system', 'design-system-context.md'), 'after the tag\n'); git(copies, 'commit', '-qam', 'after the tag');
  git(copies, 'tag', 'project-green/zz-by-hand');
  spawnSync('git', ['init', '-q', '--bare', '-b', 'main', path.join(tmp, 'copies.git')]);
  git(copies, 'remote', 'add', 'origin', path.join(tmp, 'copies.git')); git(copies, 'push', '-q', 'origin', 'main');
  git(copies, 'checkout', '-qb', 'side'); fs.appendFileSync(path.join(copies, 'a', 'figma-design-system', 'design-system-context.md'), 'on a side branch\n'); git(copies, 'commit', '-qam', 'side');
  git(copies, 'tag', 'project-green/20261202T000000Z'); git(copies, 'checkout', '-q', 'main');
  const fg = freeze(), aG = fs.readFileSync(path.join(fg.root, 'a', 'figma-design-system', 'design-system-context.md'), 'utf8');
  ok('a copy is taken from its repo\'s newest project-green tag on origin\'s default branch, not a newer untagged commit, a hand-named tag nor a tag off that branch', fg.status === 0 && aG.includes('an uncommitted edit') && !aG.includes('after the tag') && !aG.includes('on a side branch'), JSON.stringify(fg));
  ok('…its line names the commit, the tag and how far it lags the default branch', fg.line.includes(`${tagged.slice(0, 8)} (project-green/20261201T000000Z, 1 commit(s) behind main)`), fg.line);
  const note = spawnSync(process.execPath, ['-e', `const T = require(${JSON.stringify(path.join(ROOT, 'tools/shared/trial.cjs'))}); console.log(T.judgedNote({ sha: '${tagged}', def: 'main', tag: 'project-green/20261201T000000Z', behind: 1, head: 'side' }))`], { encoding: 'utf8', env }).stdout.trim();
  ok('…and a judged repo\'s note names its default branch and its tag apart', note.includes('project-green/20261201T000000Z') && /\bmain\b/.test(note) && !/branch project-green/.test(note), note);
  // (PS5, origin read: a tag another clone pushed, which this repo never fetched, is the copy's commit, read from origin
  // with nothing written into the project repo: its refs and objects as they were; a newer tag off origin's main, pushed
  // alone, refused; an origin that cannot be reached falls back to the repo's own tags, said)
  { const other = path.join(tmp, 'other'), gd = path.join(copies, '.git'), readOr = (f) => { try { return fs.readFileSync(f, 'utf8'); } catch { return null; } };
    const logs = (d) => (fs.existsSync(d) ? fs.readdirSync(d, { recursive: true }).sort().map((f) => [f, fs.statSync(path.join(d, f)).isFile() ? readOr(path.join(d, f)) : null]) : []);
    const seen = () => [git(copies, 'for-each-ref').stdout, git(copies, 'count-objects', '-v').stdout, fs.existsSync(path.join(gd, 'FETCH_HEAD')), readOr(path.join(gd, 'config')), readOr(path.join(gd, 'packed-refs')), readOr(path.join(gd, 'HEAD')), logs(path.join(gd, 'logs'))];
    const keyOf = () => spawnSync(process.execPath, [path.join(ROOT, 'tools/shared/trial.cjs'), 'key'], { encoding: 'utf8', env }).stdout.trim();
    const metaKey = (root) => JSON.parse(fs.readFileSync(path.join(root, '.git', 'toolkit-frozen.json'), 'utf8')).key;
    const alive = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };
    const origins = () => fs.readdirSync(path.join(tmp, 'judged')).filter((e) => /^run-\d+-origin-/.test(e));
    spawnSync('git', ['clone', '-q', path.join(tmp, 'copies.git'), other]);
    fs.appendFileSync(path.join(other, 'a', 'figma-design-system', 'design-system-context.md'), 'pushed from another clone\n'); git(other, 'commit', '-qam', 'another clone');
    git(other, 'push', '-q', 'origin', 'main'); git(other, 'tag', 'project-green/20261203T000000Z'); git(other, 'push', '-q', 'origin', 'refs/tags/project-green/20261203T000000Z');
    const pushed = git(other, 'rev-parse', 'HEAD').stdout.trim();
    git(other, 'checkout', '-qb', 'off'); fs.appendFileSync(path.join(other, 'a', 'figma-design-system', 'design-system-context.md'), 'off origin main\n'); git(other, 'commit', '-qam', 'off');
    git(other, 'tag', 'project-green/20261204T000000Z'); git(other, 'push', '-q', 'origin', 'refs/tags/project-green/20261204T000000Z');
    const was = seen(), fo = freeze(), aO = fs.readFileSync(path.join(fo.root, 'a', 'figma-design-system', 'design-system-context.md'), 'utf8');
    ok('a tag pushed to origin and never fetched here is the copy\'s commit, a newer tag off origin\'s main refused', fo.status === 0 && aO.includes('pushed from another clone') && !aO.includes('off origin main'), JSON.stringify(fo));
    ok('…its line names the tag and that it came from origin', fo.line.includes(`${pushed.slice(0, 8)} (project-green/20261203T000000Z, newer on origin than this clone's tags)`), fo.line);
    ok('…the project repo\'s refs and objects byte-identical before and after the freeze, no FETCH_HEAD', JSON.stringify(seen()) === JSON.stringify(was), JSON.stringify([was, seen()]));
    ok('…and the objects it fetched kept outside the project, removed once the freeze ends', !fs.readdirSync(path.join(tmp, 'judged')).some((e) => e.startsWith('run-')), fs.readdirSync(path.join(tmp, 'judged')).join(' '));
    // (a run is recorded under the key the freeze judged, which it writes where TOOLKIT_JUDGED_KEY_FILE says; and the key a
    // run is looked up by reads origin as the freeze does (review 2026-12-16): read from this clone's tags alone, it stayed
    // the same after another clone pushed a newer tag, so the green of the older copy was replayed)
    const kf = path.join(tmp, 'judged-key'), fk = spawnSync(process.execPath, [path.join(ROOT, 'tools/shared/trial.cjs'), 'freeze'], { encoding: 'utf8', env: { ...env, TOOLKIT_JUDGED_KEY_FILE: kf } });
    ok('a freeze writes the key it froze, its owner first, where TOOLKIT_JUDGED_KEY_FILE says', fk.status === 0 && readOr(kf) === `${process.pid} ${metaKey(fk.stdout.trim())}\n`, fs.existsSync(kf) ? fs.readFileSync(kf, 'utf8') : fk.stderr);
    const kOn = keyOf();
    ok('…the cache key is the origin-read freeze\'s: a tag another clone pushed moves it, never a green of the older copy replayed', /^[0-9a-f]{16}$/.test(kOn) && kOn === metaKey(fo.root), `${kOn} ${metaKey(fo.root)}`);
    git(copies, 'remote', 'set-url', 'origin', path.join(tmp, 'gone.git'));
    const fu = freeze();
    ok('an origin that cannot be reached: the repo\'s own tags read, said', fu.status === 0 && fu.line.includes(`${tagged.slice(0, 8)} (project-green/20261201T000000Z, 1 commit(s) behind main; origin not read, this clone's tags taken:`), fu.line);
    ok('…and with origin unreachable, the cache key is that freeze\'s, the clone\'s own tags', keyOf() === metaKey(fu.root) && metaKey(fu.root) !== kOn, `${kOn} ${keyOf()} ${metaKey(fu.root)}`);
    // (origin-read review: origin over ssh never prompts, batch mode and a connect timeout added to the ssh it would run, no
    // credential dialog; a read past the bound stopped with every process it started; the clone's tags then taken, said.
    // A stand-in ssh serving the bare repo itself, or hanging from its HANG_FROM-th call with a child of its own)
    const fake = path.join(tmp, 'fake-ssh'), slog = path.join(tmp, 'ssh.log'), scount = path.join(tmp, 'ssh.count'), spid = path.join(tmp, 'ssh.pid');
    fs.writeFileSync(fake, `#!/bin/sh\ncase " $* " in *" -G "*) exit 1 ;; esac\necho "$* GCM=$GCM_INTERACTIVE" >> '${slog}'\nn=$(cat '${scount}' 2>/dev/null || echo 0); n=$((n+1)); echo $n > '${scount}'\nif [ "$n" -ge "$HANG_FROM" ]; then sleep 30 & echo $! > '${spid}'; wait; fi\nfor a; do last=$a; done\neval "exec $(echo "$last" | sed 's/^git-upload-pack/git upload-pack/')"\n`, { mode: 0o755 });
    git(copies, 'remote', 'set-url', 'origin', `ssh://fakehost${path.join(tmp, 'copies.git')}`);
    const sshEnv = (hang, ms) => { for (const f of [slog, scount, spid]) fs.rmSync(f, { force: true }); return { ...env, GIT_SSH_COMMAND: fake, HANG_FROM: String(hang), TOOLKIT_ORIGIN_TIMEOUT_MS: String(ms) }; };
    { const t0 = Date.now(), r = spawnSync(process.execPath, [path.join(ROOT, 'tools/shared/trial.cjs'), 'freeze'], { encoding: 'utf8', env: sshEnv(1, 1500) });
      await new Promise((res) => setTimeout(res, 300));
      const logged = fs.existsSync(slog) ? fs.readFileSync(slog, 'utf8') : '', sleeper = fs.existsSync(spid) ? +fs.readFileSync(spid, 'utf8') : 0;
      ok('an ls-remote past its bound: stopped, the clone\'s tags taken, said', r.status === 0 && r.stderr.includes(`${tagged.slice(0, 8)} (project-green/20261201T000000Z, 1 commit(s) behind main; origin not read, this clone's tags taken: timed out after 1.5 s)`) && Date.now() - t0 < 20000, r.stderr);
      ok('…ssh run in batch mode with a connect timeout and no credential dialog', /-o BatchMode=yes -o ConnectTimeout=10 /.test(logged) && /GCM=never/.test(logged), logged);
      ok('…and every process it started stopped, ssh\'s own child too', sleeper > 0 && !alive(sleeper), `sleeper ${sleeper}`); }
    // (a freeze stopped by SIGTERM while it fetches origin's tip: the scratch removed, the signal raised again)
    { const t = spawn(process.execPath, [path.join(ROOT, 'tools/shared/trial.cjs'), 'freeze'], { env: sshEnv(2, 4000), stdio: 'ignore' });
      for (let i = 0; i < 200 && !(origins().length && fs.existsSync(spid)); i++) await new Promise((res) => setTimeout(res, 25));
      const had = origins().length;
      t.kill('SIGTERM');
      const sig = await new Promise((res) => t.on('exit', (code, signal) => res(signal || code)));
      await new Promise((res) => setTimeout(res, 300));
      const sleeper = fs.existsSync(spid) ? +fs.readFileSync(spid, 'utf8') : 0;
      ok('a freeze stopped by SIGTERM mid-fetch removes its scratch and dies by that signal', had === 1 && sig === 'SIGTERM' && !origins().length, JSON.stringify({ had, sig, left: origins() }));
      ok('…its fetch stopped with every process it started', sleeper > 0 && !alive(sleeper), `sleeper ${sleeper}`); }
    // (review 2026-12-16: origin read once per run: the key a full check looks up by and the freeze after it share their
    // reads through TOOLKIT_ORIGIN_READS (check-cache.mjs names the file), so the freeze asks origin nothing the key asked
    // and judges what the key named)
    { const reads = path.join(tmp, 'origin-reads.json'), e = { ...sshEnv(1000, 20000), TOOLKIT_ORIGIN_READS: reads };
      const calls = () => (fs.existsSync(slog) ? fs.readFileSync(slog, 'utf8').split('\n').filter(Boolean).length : 0);
      const k = spawnSync(process.execPath, [path.join(ROOT, 'tools/shared/trial.cjs'), 'key'], { encoding: 'utf8', env: e }).stdout.trim(), afterKey = calls();
      const f = spawnSync(process.execPath, [path.join(ROOT, 'tools/shared/trial.cjs'), 'freeze'], { encoding: 'utf8', env: e });
      ok('a freeze after the key in one run reads origin no second time, and judges what the key named', afterKey > 0 && calls() === afterKey && f.status === 0 && metaKey(f.stdout.trim()) === k, JSON.stringify({ afterKey, now: calls(), k, f: f.stderr }));
      for (const g of Object.values(readOr(reads) ? JSON.parse(readOr(reads)) : {})) if (g && g.from) fs.rmSync(g.from, { recursive: true, force: true });
      fs.rmSync(reads, { force: true }); }
    // (origin answers but lists no default branch: the clone's own tags taken, said why)
    spawnSync('git', ['init', '-q', '--bare', '-b', 'main', path.join(tmp, 'empty.git')]);
    git(copies, 'remote', 'set-url', 'origin', path.join(tmp, 'empty.git'));
    const fe = freeze();
    ok('an origin with no default branch: the repo\'s own tags read, said', fe.status === 0 && fe.line.includes(`${tagged.slice(0, 8)} (project-green/20261201T000000Z, 1 commit(s) behind main; origin not read, this clone's tags taken: origin lists no branch main)`), fe.line);
    git(copies, 'remote', 'set-url', 'origin', path.join(tmp, 'copies.git'));
    // ("newer on origin" said only of a tag origin lists: a tag of this clone's own, on a commit its stale origin refs lack
    // but origin's tip holds, is taken and never called origin's)
    git(copies, 'fetch', '-q', '--no-tags', 'origin', 'main'); git(copies, 'merge', '-q', '--ff-only', 'origin/main');
    fs.appendFileSync(path.join(copies, 'a', 'figma-design-system', 'design-system-context.md'), 'local only\n'); git(copies, 'commit', '-qam', 'local only');
    git(copies, 'push', '-q', path.join(tmp, 'copies.git'), 'main'); git(copies, 'update-ref', 'refs/remotes/origin/main', pushed);
    git(copies, 'tag', 'project-green/20261205T000000Z');
    const localOnly = git(copies, 'rev-parse', 'HEAD').stdout.trim(), fl = freeze();
    ok('a tag of this clone\'s own that origin\'s tip holds is taken, never said to be newer on origin', fl.status === 0 && fl.line.includes(`${localOnly.slice(0, 8)} (project-green/20261205T000000Z)`), fl.line);
    // (an origin read's scratch a SIGKILL left goes by its age, past twice the freeze's budget, whoever holds its pid)
    const oldS = path.join(tmp, 'judged', `run-${process.pid}-origin-old`), newS = path.join(tmp, 'judged', `run-${dead0}-origin-new`);
    for (const d of [oldS, newS]) fs.mkdirSync(d, { recursive: true });
    const day = Date.now() / 1000 - 86400; fs.utimesSync(oldS, day, day);
    freeze();
    ok('the sweep takes an old origin scratch though its pid lives, and keeps a fresh one though its pid is gone', !fs.existsSync(oldS) && fs.existsSync(newS), fs.readdirSync(path.join(tmp, 'judged')).join(' '));
    fs.rmSync(newS, { recursive: true, force: true }); }
  git(copies, 'branch', '-qD', 'side'); git(copies, 'remote', 'remove', 'origin');
  for (const t of ['project-green/20261201T000000Z', 'project-green/20261130T000000Z', 'project-green/20261202T000000Z', 'project-green/20261205T000000Z', 'project-green/zz-by-hand']) git(copies, 'tag', '-d', t);
  // (origin unread and no tag in the clone: the copy at its commit, and its line still says origin was not read)
  git(copies, 'remote', 'add', 'origin', path.join(tmp, 'gone.git'));
  { const fn = freeze();
    ok('origin unread and no project-green tag here: the line still says origin was not read', fn.status === 0 && /\b[0-9a-f]{8} \(no project-green tag: its commit, 0 day\(s\) old; origin not read: /.test(fn.line), fn.line); }
  git(copies, 'remote', 'remove', 'origin');
  // (a copy whose routing does not parse is frozen as its folder alone: its own red is its steps' to say)
  fs.writeFileSync(path.join(copies, 'z', 'figma-design-system', 'design-system-context.md'), `# z\n\n\`\`\`json snapshot-routing\n{ "repo": "${path.join(copies, 'z')}", not json\n\`\`\`\n`); git(copies, 'commit', '-qam', 'z broken');
  const f4 = freeze();
  ok('a copy whose routing does not parse is frozen as its folder, its own path pointed at the frozen one, the rest as ever', f4.status === 0 && fs.readFileSync(path.join(f4.root, 'z', 'figma-design-system', 'design-system-context.md'), 'utf8').includes(`{ "repo": "${path.join(f4.root, 'z')}", not json`) && fs.existsSync(path.join(f4.root, 'a', 'figma-design-system')), JSON.stringify(f4));
  // (a copy left on another branch is frozen at its default branch's tip, the commit its line names, never the branch's work)
  git(more, 'checkout', '-q', '-b', 'side'); fs.appendFileSync(path.join(more, 'y', 'figma-design-system', 'design-system-context.md'), 'side work\n'); git(more, 'commit', '-qam', 'side');
  const f5 = freeze(), mainSha = git(more, 'rev-parse', 'main').stdout.trim();
  ok('a copy checked out on another branch is frozen at its default branch\'s tip, and its line names that commit', f5.status === 0 && !fs.readFileSync(path.join(f5.root, 'y', 'figma-design-system', 'design-system-context.md'), 'utf8').includes('side work') && f5.line.includes(mainSha.slice(0, 8)), JSON.stringify(f5));
  // (a copy root that is no repo has no commit to freeze at: left out and counted, never a failed freeze)
  const bare = path.join(tmp, 'bare'); project(bare, 'w'); fs.appendFileSync(rf, `${bare}\n`);
  { // (an archived copy, snapshot-standard 18, is neither frozen nor counted: even one with no commit)
    const docW = path.join(bare, 'w', 'figma-design-system', 'design-system-context.md'), wWas = fs.readFileSync(docW, 'utf8');
    fs.writeFileSync(docW, `${wWas}\n\`\`\`json project\n{ "name": "W", "phase": "archived" }\n\`\`\`\n`);
    const fa = freeze();
    fs.writeFileSync(docW, wWas);
    ok('an archived copy with no commit is neither frozen nor counted as not frozen', fa.status === 0 && !fs.existsSync(path.join(fa.root, 'w')) && !/not frozen/.test(fa.line), JSON.stringify(fa));
  }
  const f6 = freeze();
  ok('a copy with no commit is left out and counted, the rest frozen', f6.status === 0 && !fs.existsSync(path.join(f6.root, 'w')) && /1 reference copy\(ies\) not frozen/.test(f6.line) && fs.existsSync(path.join(f6.root, 'a')), JSON.stringify(f6));
  const base = git(ROOT, 'rev-parse', 'HEAD').stdout.trim(), JD = path.join(tmp, 'judged'), dead = spawnSync('true').pid;
  const freezeAt = (b, more = {}) => { const r = spawnSync(process.execPath, [path.join(ROOT, 'tools/shared/trial.cjs'), 'freeze', b], { encoding: 'utf8', env: { ...env, ...more } }); return { root: r.stdout.trim(), line: r.stderr.trim(), status: r.status }; };
  // (release <owner>: every run folder that owner froze removed, another owner's kept: a land's and bin/check's way out)
  const mine = freezeAt(base, { TOOLKIT_FREEZE_OWNER: String(dead) }), other = freezeAt(base);
  spawnSync(process.execPath, [path.join(ROOT, 'tools/shared/trial.cjs'), 'release', String(dead)], { encoding: 'utf8', env });
  ok('release removes every run folder its owner froze, another owner\'s kept', mine.status === 0 && !fs.existsSync(path.dirname(mine.root)) && fs.existsSync(other.root), JSON.stringify([mine, other, fs.readdirSync(JD)]));
  // (a re-derive that failed: said, and judged as a skip; a copy holding a store, so there is one to re-derive)
  const live = spawnSync(process.execPath, ['-e', `process.stdout.write(require(${JSON.stringify(path.join(ROOT, 'tools/snapshot/projects.cjs'))}).layout(null, 'a').paths.components)`], { encoding: 'utf8', env: { ...env, TOOLKIT_PROJECTS_ROOT: copies } }).stdout;
  fs.mkdirSync(path.join(live, 'x'), { recursive: true });
  fs.writeFileSync(path.join(live, 'x', 'figma.json'), JSON.stringify({ name: 'X', type: 'COMPONENT_SET', variants: [{ name: 'Size=md', type: 'COMPONENT' }] }));
  git(copies, 'add', '-A'); git(copies, 'commit', '-qm', 'a store');
  const b1 = freezeAt('f'.repeat(40));
  ok('a root whose re-derive failed is said so', b1.status === 0 && /not re-derived under the base/.test(b1.line), JSON.stringify(b1));
  const said = spawnSync(process.execPath, [path.join(ROOT, 'tools/shared/trial.cjs'), 'judged', b1.root], { encoding: 'utf8', env });
  ok('…and what it judges is a skip, said why', said.status === 77 && /^skip: .*not re-derived/m.test(said.stdout), said.stdout + said.stderr);
  { // (an archived copy's store, snapshot-standard 18, is re-derived by no freeze: the same failing base re-derives nothing)
    const docA = path.join(copies, 'a', 'figma-design-system', 'design-system-context.md'), docWas = fs.readFileSync(docA, 'utf8');
    fs.writeFileSync(docA, `${docWas}\n\`\`\`json project\n{ "name": "A", "phase": "archived" }\n\`\`\`\n`); git(copies, 'commit', '-qam', 'a archived');
    const shelved = freezeAt('f'.repeat(40));
    fs.writeFileSync(docA, docWas); git(copies, 'commit', '-qam', 'a live again');
    ok('an archived copy\'s store is not re-derived: a base that cannot derive leaves its root whole', shelved.status === 0 && !/not re-derived/.test(shelved.line), JSON.stringify(shelved));
  }
  // (PS5: round-trip's accepted readings kept in the copy and read again after each refresh, said in the freeze's line)
  const accA = path.join(copies, 'a', 'figma-design-system', 'round-trip', 'accepted.json'), accAt = (root) => readText(path.join(root, 'a', 'figma-design-system', 'round-trip', 'accepted.json'));
  fs.mkdirSync(path.dirname(accA), { recursive: true }); fs.writeFileSync(accA, JSON.stringify({ self: { X: { rows: 1 } } }));
  git(copies, 'add', '-A'); git(copies, 'commit', '-qm', 'a accepts');
  const r1 = freezeAt(git(ROOT, 'rev-parse', 'HEAD').stdout.trim());
  ok('a copy\'s accepted readings are kept in the frozen copy as committed, and the line counts them', r1.status === 0 && accAt(r1.root) === readText(accA) && /; accepted readings kept in 1 home\(s\) as committed/.test(r1.line), JSON.stringify(r1));
  fs.writeFileSync(accA, JSON.stringify({ self: { X: { rows: 2 } } })); git(copies, 'commit', '-qam', 'a accepts again');
  const r2 = freezeAt(git(ROOT, 'rev-parse', 'HEAD').stdout.trim());
  ok('…a refresh to a newer commit carries its newer acceptance, said again', r2.status === 0 && accAt(r2.root) === readText(accA) && /accepted readings kept in 1 home\(s\) as committed/.test(r2.line), JSON.stringify(r2));
  fs.writeFileSync(accA, '{ not json'); git(copies, 'commit', '-qam', 'a breaks its acceptance');
  const r3 = freezeAt(git(ROOT, 'rev-parse', 'HEAD').stdout.trim());
  ok('…one that does not parse is said, never counted as kept', r3.status === 0 && /accepted readings kept in 0 home\(s\) as committed, 1 that does not parse/.test(r3.line), JSON.stringify(r3));
  fs.writeFileSync(accA, JSON.stringify({ self: { X: { rows: 2 } } })); git(copies, 'commit', '-qam', 'a mends its acceptance');
  // (the sweep: a run folder whose owner is gone, a freeze's or a judged run's, goes at the next freeze; a live owner's
  // stays; a root left by the reusing freeze before it goes once two days old)
  const killed = path.join(JD, `frozen-${dead}-abc`), runDir = path.join(JD, `run-${dead}-abc`), legacy = path.join(JD, '0123456789abcdef');
  for (const d of [killed, runDir, legacy]) fs.mkdirSync(path.join(d, 'a'), { recursive: true });
  fs.writeFileSync(`${legacy}.roots`, ''); fs.writeFileSync(`${legacy}.making`, String(dead));
  const old = Date.now() / 1000 - 3 * 86400; for (const p of [legacy, `${legacy}.roots`, `${legacy}.making`]) fs.utimesSync(p, old, old);
  const h2 = freezeAt(base);
  ok('the sweep takes a dead owner\'s run folders and an old reused root with its side files, keeping a live owner\'s', h2.status === 0 && ![killed, runDir, legacy, `${legacy}.roots`, `${legacy}.making`].some((p) => fs.existsSync(p)) && fs.existsSync(other.root) && fs.existsSync(h2.root), JSON.stringify([h2, fs.readdirSync(JD)]));
  // (review 2026-12-15: a manual freeze is owned by its own process, not the shell; a dead owner's pid reused by a live
  // process, a frozen folder two days old, and a folder whose re-derive group still runs)
  { const own = freezeAt(base, { TOOLKIT_FREEZE_OWNER: '' }), ow = JSON.parse(fs.readFileSync(path.join(path.dirname(own.root), '.owner'), 'utf8'));
    ok('a freeze with no TOOLKIT_FREEZE_OWNER is owned by its own process, with its start time recorded', own.status === 0 && path.basename(path.dirname(own.root)).startsWith(`frozen-${ow.pid}-`) && ow.pid !== process.pid && typeof ow.start === 'string', JSON.stringify([own, ow]));
    const reused = path.join(JD, `frozen-${process.pid}-reused`), stale = path.join(JD, `frozen-${process.pid}-stale`), busy = path.join(JD, `frozen-${dead}-busy`), mineNow = path.join(JD, `frozen-${process.pid}-mine`);
    for (const d of [reused, stale, busy, mineNow]) fs.mkdirSync(path.join(d, 'copies'), { recursive: true });
    fs.writeFileSync(path.join(reused, '.owner'), JSON.stringify({ pid: process.pid, start: 'Mon Jan  1 00:00:00 2001' }));
    const st = spawnSync('ps', ['-o', 'lstart=', '-p', String(process.pid)], { encoding: 'utf8' }).stdout.trim();
    fs.writeFileSync(path.join(mineNow, '.owner'), JSON.stringify({ pid: process.pid, start: st }));
    const old2 = Date.now() / 1000 - 3 * 86400; fs.utimesSync(stale, old2, old2);
    const grp = spawn('sleep', ['30'], { detached: true, stdio: 'ignore' });
    fs.writeFileSync(path.join(busy, '.rederive-pgid'), JSON.stringify({ pgid: grp.pid }));
    freezeAt(base);
    const seenAfter = { reused: fs.existsSync(reused), stale: fs.existsSync(stale), busy: fs.existsSync(busy), mine: fs.existsSync(mineNow) };
    ok('the sweep takes a live owner\'s folder when the pid is another process\'s (start time differs) or it is two days old, keeps a true live owner\'s', !seenAfter.reused && !seenAfter.stale && seenAfter.mine, JSON.stringify(seenAfter));
    ok('…and keeps a dead owner\'s folder while its re-derive group runs, taking it once the group ends', seenAfter.busy && (process.kill(-grp.pid, 'SIGKILL'), await new Promise((r) => setTimeout(r, 200)), freezeAt(base), !fs.existsSync(busy)), JSON.stringify(seenAfter));
    fs.rmSync(mineNow, { recursive: true, force: true });
    // (a re-derive whose run folder is gone writes nothing: check-specs stops at once)
    const gone = spawnSync(process.execPath, ['-e', `process.exit(0)`]), cs = spawnSync(process.execPath, ['-e', `const c = require(${JSON.stringify(path.join(ROOT, 'tools/snapshot/check-specs.cjs'))}); console.log(JSON.stringify(c.rederiveAt([${JSON.stringify(path.join(h2.root, 'a'))}], 'HEAD', { root: ${JSON.stringify(h2.root)} })))`], { encoding: 'utf8', env: { ...env, TOOLKIT_REDERIVE_RUN: path.join(JD, 'frozen-0-nothere') } });
    ok('a re-derive whose run folder is gone stops, writing nothing', /its frozen root was removed/.test(cs.stdout) && gone.status === 0, cs.stdout + cs.stderr); }
  // (L5: judged-run builds its site under the frozen copies' folder, where the sweep owns what a ceiling's SIGKILL leaves)
  const jr = spawn(process.execPath, [path.join(ROOT, 'tools/shared/judged-run.mjs'), 'a', '--build-site', '--', 'true'], { env, stdio: 'ignore', detached: true });
  let seen = null;
  for (let i = 0; i < 400 && !seen; i++) { await new Promise((r) => setTimeout(r, 25)); seen = fs.readdirSync(JD).find((e) => e.startsWith(`run-${jr.pid}-`)) || null; if (jr.exitCode !== null) break; }
  try { process.kill(-jr.pid, 'SIGKILL'); } catch { /* gone */ }
  await new Promise((r) => (jr.exitCode !== null || jr.signalCode ? r() : jr.on('exit', r)));
  ok('judged-run --build-site builds into a run folder under the frozen copies\' folder', !!seen, fs.readdirSync(JD).join(' '));
  if (seen) { freezeAt(base); ok('…and a run killed there leaves it for the next freeze, which removes it', !fs.existsSync(path.join(JD, seen))); }
  // (PS2 re-review M1: a re-derive past the freeze's budget is stopped with every process it started, and no root returned:
  // a toolkit repo whose base's write.cjs never ends, and starts a child of its own)
  const tk = path.join(tmp, 'toolkit-copy');
  for (const d of ['tools', 'standards']) fs.cpSync(path.join(ROOT, d), path.join(tk, d), { recursive: true, filter: notBuilt });
  const before = new Set(fs.readdirSync(JD));
  git(tk, 'init', '-q', '-b', 'main'); git(tk, 'add', '-A'); git(tk, 'commit', '-qm', 'tk');
  const pidFile = path.join(tmp, 'orphan.pid');
  fs.writeFileSync(path.join(tk, 'tools/component-contract/write.cjs'), `const { spawn } = require('child_process'); const k = spawn(process.execPath, ['-e', 'setInterval(() => {}, 1000)'], { stdio: 'ignore' }); require('fs').writeFileSync(${JSON.stringify(pidFile)}, String(k.pid)); setInterval(() => {}, 1000);\n`);
  git(tk, 'commit', '-qam', 'a write.cjs that never ends');
  const hang = git(tk, 'rev-parse', 'HEAD').stdout.trim();
  const t0 = Date.now(), hr = spawnSync(process.execPath, [path.join(tk, 'tools/shared/trial.cjs'), 'freeze', hang], { encoding: 'utf8', env: { ...env, TOOLKIT_FREEZE_BUDGET_S: '40', TOOLKIT_CHECK_SPECS_CACHE: path.join(tmp, 'specs-cache') }, timeout: 90000 });
  const kid = fs.existsSync(pidFile) ? +fs.readFileSync(pidFile, 'utf8') : 0;
  await new Promise((r) => setTimeout(r, 300));
  const kidAlive = kid > 0 && (() => { try { process.kill(kid, 0); return true; } catch { return false; } })();
  if (kidAlive) process.kill(kid, 'SIGKILL');
  ok('a re-derive past the budget fails the freeze, said why, within its budget', hr.status === 2 && /ran over/.test(hr.stderr) && Date.now() - t0 < 60000, `${hr.status} ${hr.signal} ${hr.stderr} ${Date.now() - t0} ms`);
  ok('…every process it started stopped: the write.cjs\'s own child is gone', kid > 0 && !kidAlive, `child ${kid}`);
  ok('…and no root returned nor any folder left', !hr.stdout.trim() && fs.readdirSync(JD).every((e) => before.has(e)), fs.readdirSync(JD).join(' '));
  // (PS5: a re-derive's failure said in the land line names no copy's folder, which carries its label: a private label is
  // never printed in a land's line)
  // (review 2026-12-16: a copy's folder followed by `.`, `]` or a backtick, and a multi-system stand-in, labelled
  // `<repo>-<system>` while its copy's folder is `<repo>`, masked too; the punctuation kept)
  { const m = path.join(copies, 'm', 'figma-design-system', 's1'); fs.mkdirSync(m, { recursive: true });
    fs.writeFileSync(path.join(m, 'design-system-context.md'), `# m-s1\n\n\`\`\`json snapshot-routing\n{ "repo": "${path.join(copies, 'm')}", "files": { "library": { "key": "MsMsMsMsMs12", "roles": ["components"] } } }\n\`\`\`\n`);
    fs.writeFileSync(path.join(copies, 'm', 'snapshot.config.json'), JSON.stringify({ toolkit: ROOT, project: 'm' }));
    git(copies, 'add', '-A'); git(copies, 'commit', '-qm', 'a multi-system stand-in'); }
  fs.writeFileSync(path.join(tk, 'tools/component-contract/write.cjs'), "const s = process.argv[2], r = require('path').dirname(require('path').dirname(s)); console.error(`no project registers ${s}; see ${r}/a. [${r}/m] \\`${r}/m\\` ${r}/_repos/m-s1/x ${r}`); process.exit(2);\n");
  git(tk, 'commit', '-qam', 'a write.cjs that fails naming its store');
  { const fails = git(tk, 'rev-parse', 'HEAD').stdout.trim(), fr = spawnSync(process.execPath, [path.join(tk, 'tools/shared/trial.cjs'), 'freeze', fails], { encoding: 'utf8', env: { ...env, TOOLKIT_CHECK_SPECS_CACHE: path.join(tmp, 'specs-cache') } });
    const froot = fr.stdout.trim();
    ok('the multi-system stand-in is frozen under its repo\'s folder', fr.status === 0 && fs.existsSync(path.join(froot, 'm', 'figma-design-system', 's1', 'design-system-context.md')), `${froot}\n${fr.stderr}`);
    ok('a re-derive that fails naming a copy\'s folder is said with the folder masked: no copy\'s label, no frozen root path', fr.status === 0 && /not re-derived under the base \(.*no project registers <a copy>\/components/.test(fr.stderr) && !fr.stderr.includes(`${froot}${path.sep}a`) && !fr.stderr.includes(JD), fr.stderr);
    ok('…followed by `.`, `]` or a backtick, a multi-system copy\'s folder and a repo under _repos too, the punctuation kept', fr.stderr.includes('see <a copy>. [<a copy>] `<a copy>` <a copy>/x <the frozen root>') && !/\bm-s1\b|\/m\b|\/a\b/.test(fr.stderr), fr.stderr); }
  // (review 2026-12-15, finding 1: a freeze out of time while copying says "ran over" too, the word bin/land reads, and stops copying)
  { const beforeCopy = new Set(fs.readdirSync(JD)), late = freezeAt(base, { TOOLKIT_FREEZE_BUDGET_S: '0.001' });
    ok('a freeze out of time while copying exits 2 saying "ran over", no root and no folder left', late.status === 2 && /ran over/.test(late.line) && !late.root && fs.readdirSync(JD).every((e) => beforeCopy.has(e)), JSON.stringify(late)); }
  // (the re-derive writes the frozen root alone: a store outside it, or a root outside the frozen copies' folder, refused)
  const outside = spawnSync(process.execPath, [path.join(ROOT, 'tools/snapshot/check-specs.cjs'), '--rederive-at', base, live], { encoding: 'utf8', env: { ...env, TOOLKIT_PROJECTS_ROOT: h2.root } });
  ok('a store outside the frozen root is refused, nothing written (a TOOLKIT_WORKTREE pointing at a live checkout among them)', /refused: .* lies outside the frozen root/.test(outside.stdout) && !fs.existsSync(path.join(live, 'x', 'contract.json')), outside.stdout + outside.stderr);
  const notFrozen = spawnSync(process.execPath, [path.join(ROOT, 'tools/snapshot/check-specs.cjs'), '--rederive-at', base, live], { encoding: 'utf8', env: { ...env, TOOLKIT_PROJECTS_ROOT: copies } });
  ok('…and so is a root that is no frozen root', /refused: .* is not a frozen root/.test(notFrozen.stdout) && !fs.existsSync(path.join(live, 'x', 'contract.json')), notFrozen.stdout + notFrozen.stderr);
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }
console.log(`${n}/${n} passed`);
