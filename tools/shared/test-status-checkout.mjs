#!/usr/bin/env node
// status.mjs --checkout on a made-up toolkit with a remote, a plan and a session of its own: what a stage's work left
// behind is listed, each thing by a line of its own, and the checkout is logged once nothing is left.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { ok, passed } from './fixtures/checks.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url)), tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'test-status-checkout-')));
const env = { ...process.env, TOOLKIT_REPORTS_FETCH: 'off' };
for (const k of ['CLAUDE_CODE_SESSION_ID', 'CLAUDE_CODE_BRIDGE_SESSION_ID']) delete env[k];
// a phase checkout (--checkout): a small toolkit with a remote, a plan of session "0ddba110", S0 exited and S1 current
{ const home = path.join(tmp, 'out'), M = path.join(home, 'main'), oState = path.join(home, 'state'), oRoot = path.join(home, 'projects'), sessions = path.join(home, 'sessions'), talks = path.join(home, 'talks', 'x');
  for (const d of [M, oState, oRoot, sessions, talks]) fs.mkdirSync(d, { recursive: true });
  const g = (dir, ...a) => { const r = spawnSync('git', ['-C', dir, '-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { encoding: 'utf8' }); assert.equal(r.status, 0, `git ${a.join(' ')}: ${r.stderr}`); return r.stdout.trim(); };
  // (its tools and pages are these, so a library is judged by the real check, and the mission is read)
  g(M, 'init', '-q', '-b', 'main'); for (const d of ['tools', 'knowledge', 'standards', 'bin']) { fs.symlinkSync(path.resolve(HERE, '../..', d), path.join(M, d)); g(M, 'add', d); } g(M, 'commit', '-q', '-m', 'base');
  g(home, 'init', '-q', '--bare', 'origin.git'); g(M, 'remote', 'add', 'origin', path.join(home, 'origin.git')); g(M, 'push', '-q', 'origin', 'main'); g(M, 'tag', 'green/2026-12-24T00-00-00Z');
  fs.writeFileSync(path.join(talks, '0ddba110.jsonl'), '{"bridgeSessionId":"cse_Out1"}\n');
  fs.writeFileSync(path.join(sessions, '1.json'), JSON.stringify({ sessionId: '0ddba110', pid: process.pid, name: 'round-trip' }));
  const file = path.join(home, 'toolkit-plan-0ddba110.md'), log = path.join(oState, 'toolkit-stage-exits.jsonl'), store = path.join(oState, 'reports.jsonl');
  const { principleList } = await import('../claude-hooks/moves.mjs'), rest = principleList().slice(1).map(({ id }) => `${id}: met — x.mjs:1`).join('\n');
  const write = (extra = '', review = 'A: met — x.mjs:1', others = rest) => fs.writeFileSync(file, `# Outs\nOwner: round-trip (session 0ddba110)\n## Stages\n| Stage | Goal | Measure | Exit | Needs | Unblocks | Impact | Size |\n|---|---|---|---|---|---|---|---|\n| S0 base | a | m | \`true\` | – | – | aim | 1 |\n| S1 next | b | m | \`false\` | S0 | – | aim | 1 |\n\n## Current stage: S1\n${extra}\n\n# Principles review of S0 at abcdef1 (2026-12-24)\n${review}\n${others}\n`);
  const oEnv = { ...env, TOOLKIT_STATE_DIR: oState, TOOLKIT_PROJECTS_ROOT: oRoot, TOOLKIT_PLANS_DIR: home, TOOLKIT_SESSIONS_DIR: sessions, TOOLKIT_TRANSCRIPTS: path.dirname(talks), TOOLKIT_ROUND_TRIP_ROOTS: path.join(home, 'no-roots'), TOOLKIT_STATUS_WAIVERS_ROOT: M };
  const out = (stages = 'S0', ...a) => { const r = spawnSync(process.execPath, [path.join(HERE, 'status.mjs'), '--checkout', ...[].concat(stages), '--plan', file, ...a], { encoding: 'utf8', env: oEnv }); return { ...r, all: (r.stdout + r.stderr).replace(/\n +/g, ' ') }; }; // (its wrapped lines joined)
  const exited = (o) => fs.writeFileSync(log, JSON.stringify({ stage: 'S0', code: 0, at: new Date(Date.now() + 1000).toISOString(), command: 'true', plan: file, title: 'Outs', ...o }) + '\n');
  const recorded = () => fs.existsSync(log) && fs.readFileSync(log, 'utf8').split('\n').filter((l) => /"kind":"checkout"/.test(l)).length;
  write(); fs.writeFileSync(store, '');
  const early = out();
  ok('a checkout before its stage exited prints the table and records nothing', early.status === 1 && /Main's check +│ clean/.test(early.all) && /S0: exit not logged: nothing recorded/.test(early.all) && !recorded(), early.all);
  exited({ checkout: 'owed' });
  // one branch left
  const W = path.join(M, '.claude', 'worktrees', 'leftover');
  g(M, 'branch', 'worktree-leftover'); g(M, 'worktree', 'add', '-q', W, 'worktree-leftover'); fs.writeFileSync(path.join(M, '.git', 'worktree-sessions.json'), JSON.stringify({ '0ddba110': ['leftover'], other: ['theirs'] }));
  fs.writeFileSync(path.join(W, 'a.txt'), 'a'); g(W, 'add', 'a.txt'); g(W, 'commit', '-q', '-m', 'left over'); g(M, 'branch', 'worktree-theirs', 'worktree-leftover'); g(M, 'worktree', 'remove', W);
  // (the main checkout holds no .claude folder of its own once the worktree is gone)
  fs.rmSync(path.join(M, '.claude'), { recursive: true, force: true });
  const left = out();
  ok('a finished stage with one branch left is refused and the branch named, another session\'s left out', left.status === 1 && /branch worktree-leftover/.test(left.all) && !/worktree-theirs/.test(left.all) && !recorded(), left.all);
  write('Carried: branch worktree-leftover to S0: it is long done');
  const done = out();
  ok('a leftover carried to a finished stage is refused', done.status === 1 && /worktree-leftover[^]*carried to S0, which is not/.test(done.all) && !recorded(), done.all);
  // a report held for no stage
  write('Carried: branch worktree-leftover to S1: its next step');
  const at = Date.now();
  fs.writeFileSync(store, [{ at, kind: 'open', v: 2, id: 'd0e0d0e1', tool: 't', where: 'w', repro: 'r', expected: 'e', actual: 'a', project: 'p', head: 'h' }, { at, kind: 'claim', id: 'd0e0d0e1', session: '0ddba110' }].map((e) => JSON.stringify(e)).join('\n') + '\n');
  const rep = out();
  ok('a finished stage with a report held for no stage is refused and the report named', rep.status === 1 && /report d0e0d0e1/.test(rep.all) && !recorded(), rep.all);
  write('Carried: branch worktree-leftover to S1: its next step\nReports of S0 (closed 2026-12-24): d0e0d0e1');
  const onIt = out();
  ok('…so is one on the closed list of the stage', onIt.status === 1 && /report d0e0d0e1/.test(onIt.all) && /0 open report\(s\) not on S0's list/.test(onIt.all) && !recorded(), onIt.all);
  write('Carried: branch worktree-leftover to S1: its next step\nReports of S0 (closed 2026-12-24): none');
  const shrunk = out();
  ok('…and one taken off that list while open is not read as handled', shrunk.status === 2 && /d0e0d0e1 was on S0's list and is still open/.test(shrunk.all) && !recorded(), shrunk.all);
  exited({ checkout: 'owed' });
  fs.appendFileSync(store, '{"at":1,"kind":"clo\n');
  const unsure = out();
  ok('…nor is a store not read whole, over a list', unsure.status === 2 && /1 line\(s\) of the report store, which may hold a report on S0's list/.test(unsure.all) && !recorded(), unsure.all);
  fs.writeFileSync(store, fs.readFileSync(store, 'utf8').replace('{"at":1,"kind":"clo\n', ''));
  const unlisted = out();
  ok('…while one never on it stays open, counted, and is no leftover of the stage', !/report d0e0d0e1/.test(unlisted.all) && /1 open report\(s\) not on S0's list stay open[^]*and 1 more: bin\/report list --open/.test(unlisted.all) && /Reports +│ clean/.test(unlisted.all), unlisted.all);
  exited({ checkout: 'owed' }); write('Carried: branch worktree-leftover to S1: its next step');
  fs.writeFileSync(store, '');
  // a line that could not be read
  fs.renameSync(path.join(talks, '0ddba110.jsonl'), path.join(talks, 'gone'));
  fs.writeFileSync(path.join(M, 'b.txt'), 'b'); g(M, 'add', 'b.txt'); g(M, 'commit', '-q', '-m', 'mine\n\nClaude-Session: https://claude.ai/code/session_Out1');
  const blind = out();
  ok('a line that could not be read refuses, and says why', blind.status === 2 && /Work not on main \(not read\)[^]*no transcript of session/.test(blind.all) && !recorded(), blind.all);
  fs.renameSync(path.join(talks, 'gone'), path.join(talks, '0ddba110.jsonl'));
  const unpushed = out();
  ok('a commit of its session not pushed is left, by its sha', unpushed.status === 1 && unpushed.all.includes(g(M, 'log', '-1', '--format=%h')), unpushed.all);
  g(M, 'push', '-q', 'origin', 'main');
  // a review's open point
  write('Carried: branch worktree-leftover to S1: its next step', 'A: not met — the second case');
  const point = out();
  ok('a review point not met, with no report and no stage, is left', point.status === 1 && /review point S0 A/.test(point.all), point.all);
  write('Carried: branch worktree-leftover to S1: its next step', 'A not met: the second case');
  const loose = out();
  ok('a review line that reads as no answer is not read as met', loose.status === 2 && /Review points \(not read\)[^]*S0's review, line/.test(loose.all) && !recorded(), loose.all);
  for (const [what, extra, review, others, say] of [
    ['a letter with no answer', '', undefined, '', /answers nothing for B, C/],
    ['a line of it that answers nothing', '', 'A: met — x.mjs:1\nTwo hacks are left', undefined, /Two hacks are left[^]*neither a letter's/],
    ['a letter answered in words of its own', '', 'A: met — x.mjs:1\nB fails: two hacks left', undefined, /S0's review, line[^]*B fails: two hacks left/],
    ['an answer under a heading after it', '', undefined, `${rest}\n# More\nB: not met — a hack`, /an answer in no review/],
    ['a second review of the stage', '# Principles review of S0 at abcdef1 (2026-12-25)\nA: not met — a hack\n# More', undefined, undefined, /a second review of S0/],
  ]) { write(extra, review, others); const r = out(); ok(`a review is not clean over ${what}`, r.status === 2 && /Review points \(not read\)/.test(r.all) && say.test(r.all) && !recorded(), r.all); }
  write('Carried: brnch worktree-leftover to S1: its next step\nDropped: abcdef2');
  const typo = out();
  ok('a Carried or Dropped line that does not read is said, never passed over', typo.status === 2 && /"Carried: brnch[^]*"Dropped: abcdef2"/.test(typo.all) && !recorded(), typo.all);
  write('<!-- Carried: branch worktree-leftover to S1: its next step -->');
  const hidden = out();
  ok('one inside a comment carries nothing', hidden.status === 1 && /branch leftover|branch worktree-leftover/.test(hidden.all), hidden.all);
  // carried to a stage still to run: passes, shown, recorded, and no reader takes the line for an exit
  write('Carried: branch worktree-leftover to S1: its next step', 'A: not met — the second case — S1');
  const late = out();
  ok('a commit landed after the exit is judged by main check too', late.status === 1 && /no whole check of main has passed with it/.test(late.all) && !recorded(), late.all);
  g(M, 'tag', 'green/2026-12-24T01-00-00Z');
  const pass = out();
  ok('a leftover carried to an open stage passes, is shown with its stage, and the checkout is recorded', pass.status === 0 && /carried to S1: branch worktree-leftover/.test(pass.all) && /carried to S1: review point S0 A/.test(pass.all) && recorded() === 1, pass.all);
  // each case below leaves one thing, and takes it away
  const has = (name, re, r = out()) => ok(name, r.status === 1 && re.test(r.all), r.all), clean = (name) => { const r = out(); ok(name, r.status === 0, r.all); };
  // where a leftover may go: another session's plan has stages of the same names
  const other = (f, id) => fs.writeFileSync(path.join(home, f), `# Other\n## Stages\n| Stage | Goal | Measure | Exit | Needs | Unblocks | Impact | Size |\n|---|---|---|---|---|---|---|---|\n| ${id} theirs | a | m | \`false\` | – | – | aim | 1 |\n\n## Current stage: ${id}\n`);
  other('state/toolkit-plan-ffff.md', 'S9'); other('shared.md', 'S8');
  const to = (s) => write(`Carried: branch worktree-leftover to ${s}: its next step`);
  to('S9'); has('a leftover carried to a stage of another session plan is refused', /worktree-leftover[^]*carried to S9, which is not/);
  to('S8'); clean('a leftover carried to a stage of a shared plan passes');
  to('S1'); const two = out(['S0,', 'S1']);
  ok('stages with a space between them are all checked out', /^S0, S1 checkout/.test(two.stdout), two.all);
  // a session the plan had before, by its logged exit
  const was = fs.readFileSync(log, 'utf8');
  fs.appendFileSync(log, JSON.stringify({ stage: 'S0', code: 1, at: '2026-12-20T00:00:00Z', plan: path.join(home, 'toolkit-plan-1dead110.md'), title: 'Outs' }) + '\n');
  fs.writeFileSync(path.join(talks, '1dead110.jsonl'), '{}\n');
  g(M, 'commit', '-q', '--allow-empty', '-m', 'before\n\nClaude-Session: https://claude.ai/code/session_Out2');
  const mute = out();
  ok('a session whose transcript names no id refuses, and says why', mute.status === 2 && /session 1dead110 names no id/.test(mute.all), mute.all);
  fs.rmSync(path.join(talks, '1dead110.jsonl'));
  const gone = out();
  ok('a session whose transcript is gone refuses, and names the plan line that settles it', gone.status === 2 && /"Signed: 1dead110 <id>: <reason>"/.test(gone.all.replace(/\s+/g, ' ')), gone.all);
  write('Carried: branch worktree-leftover to S1: its next step\nSigned: 1dead110 session_Out2: its transcript is gone');
  has('a commit of a session the plan had before is left', /commit [0-9a-f]+: toolkit, [^\n]*before/);
  g(M, 'reset', '-q', '--hard', 'HEAD~1');
  g(M, 'commit', '-q', '--allow-empty', '-m', 'twice\n\nClaude-Session: https://claude.ai/code/session_Out1\nClaude-Session: https://claude.ai/code/session_Else');
  has('a commit two sessions signed is left, whichever signed last', /commit [0-9a-f]+: toolkit, [^\n]*twice/); g(M, 'reset', '-q', '--hard', 'HEAD~1');
  to('S1'); fs.writeFileSync(log, was);
  // a plan taken up in the middle of its first stage: its work began at the path it left, in the session it had there
  { const seen = path.join(oState, 'toolkit-stage-current.jsonl'), kept = fs.readFileSync(seen, 'utf8'); fs.writeFileSync(log, '');
    fs.writeFileSync(seen, JSON.stringify({ plan: path.join(home, 'toolkit-plan-1dead110.md'), stage: 'S1', since: '2026-12-01', first: true, title: 'Outs' }) + '\n');
    const moved = out('S1'); fs.writeFileSync(seen, kept); fs.writeFileSync(log, was);
    ok('a plan that moved in the middle of its stage has the work of both its sessions, since the day it began', /^S1 checkout, work of session 0ddba110, 1dead110 since (?:2026-11-30|2026-12-01)T/.test(moved.stdout), moved.all); }
  // the session running the checkout is asked for its reports too
  fs.writeFileSync(store, [{ at, kind: 'open', v: 2, id: 'd0e0d0e2', tool: 't', where: 'w', repro: 'r', expected: 'e', actual: 'a', project: 'p', head: 'h' }, { at, kind: 'claim', id: 'd0e0d0e2', session: 'cafe0001' }].map((e) => JSON.stringify(e)).join('\n') + '\n');
  const ran = spawnSync(process.execPath, [path.join(HERE, 'status.mjs'), '--checkout', 'S0', '--plan', file], { encoding: 'utf8', env: { ...oEnv, CLAUDE_CODE_SESSION_ID: 'cafe0001' } });
  ok('a report the running session holds is left', ran.status === 1 && /report d0e0d0e2/.test(ran.stdout), ran.stdout + ran.stderr);
  // what could not be read is never none
  fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replace(/^Owner:.*\n/m, '')); const wasNamed = fs.readdirSync(sessions).map((f) => [path.join(sessions, f), fs.readFileSync(path.join(sessions, f), 'utf8')]); for (const [f] of wasNamed) fs.rmSync(f);
  const anon = out(); for (const [f, t] of wasNamed) fs.writeFileSync(f, t); to('S1');
  ok('an ended session no Owner line names refuses, and names the line', anon.status === 2 && /in the plan: "Owner: <name>"/.test(anon.all.replace(/\s+/g, ' ')), anon.all);
  const mute2 = (name, re) => { const r = out(); ok(name, r.status === 2 && re.test(r.all.replace(/\s+/g, ' ')), r.all); };
  fs.writeFileSync(store, '{"kind":"cla\n'); mute2('a report store with a torn line refuses, and says so', /1 line\(s\) of the report store/); fs.writeFileSync(store, '');
  const gates = path.join(oState, 'toolkit-gates-beef0001.json'); fs.writeFileSync(gates, '{"wrote":'); fs.writeFileSync(path.join(M, 'mine.txt'), 'm');
  mute2('a half written record of which files a session wrote refuses, and says so', /which files session beef0001 wrote/); fs.rmSync(gates); fs.rmSync(path.join(M, 'mine.txt'));
  const listed = oEnv.TOOLKIT_ROUND_TRIP_ROOTS; fs.writeFileSync(listed, path.join(home, 'not-there') + '\n');
  mute2('a projects root that is not there refuses, and names the list it is on', /a projects root: ENOENT.*no-roots/); fs.rmSync(listed);
  const exits = fs.readFileSync(log, 'utf8'); fs.appendFileSync(log, '{"stage":\n');
  mute2('a torn line of the stage exits log refuses, and says so', /1 line\(s\) of the stage exits log/); fs.writeFileSync(log, exits);
  const makers = path.join(M, '.git', 'worktree-sessions.json'), kept = fs.existsSync(makers) ? fs.readFileSync(makers) : null; fs.writeFileSync(makers, '{');
  mute2('a record of who made each worktree that cannot be read refuses, and says so', /which session made each worktree/); if (kept) fs.writeFileSync(makers, kept); else fs.rmSync(makers);
  // a stash, and a branch pushed and deleted here
  const loose1 = fs.readdirSync(M).find((f) => g(M, 'ls-files', f) === f); fs.appendFileSync(path.join(M, loose1), '\n'); g(M, 'stash', 'push', '-q', '-m', 'aside');
  has('a stash is left', /stash [0-9a-f]+: toolkit: [^\n]*aside/); g(M, 'stash', 'drop', '-q');
  g(M, 'checkout', '-q', '-b', 'gone-here'); fs.writeFileSync(path.join(M, 'far.txt'), 'f'); g(M, 'add', 'far.txt'); g(M, 'commit', '-q', '-m', 'far\n\nClaude-Session: https://claude.ai/code/session_Out1'); g(M, 'push', '-q', 'origin', 'gone-here'); g(M, 'checkout', '-q', 'main'); g(M, 'branch', '-qD', 'gone-here');
  has('a toolkit branch pushed and deleted here is left', /branch origin\/gone-here: 1 commit/); g(M, 'branch', '-q', 'gone-here', 'main');
  has('a branch pushed whose local one was moved back is left', /branch origin\/gone-here: 1 commit/); g(M, 'branch', '-qD', 'gone-here'); g(M, 'push', '-q', 'origin', ':gone-here');
  // a trial copy and a tag
  const copy = path.join(oRoot, 'temp', 'trial', 'worktree-tried'); fs.mkdirSync(copy, { recursive: true }); g(M, 'tag', 'keep-me');
  has('a trial copy is left', /copy worktree-tried: owner not known/); has('a tag of its session is left', /tag keep-me: delete it/);
  fs.rmSync(copy, { recursive: true }); g(M, 'tag', '-d', 'keep-me');
  // a project: its library, its worktrees, its files and its branches
  const shop = path.join(oRoot, 'shop'), parts = path.join(shop, 'figma-design-system', 'snapshot', 'components'), button = path.join(parts, 'button', 'figma.json');
  fs.mkdirSync(path.dirname(button), { recursive: true }); fs.writeFileSync(path.join(shop, 'figma-design-system', 'design-system-context.md'), '# Shop\n'); fs.writeFileSync(path.join(shop, 'kept.txt'), 'k');
  g(shop, 'init', '-q', '-b', 'main'); g(shop, 'add', '.'); g(shop, 'commit', '-q', '-m', 'base');
  g(home, 'init', '-q', '--bare', 'shop.git'); g(shop, 'remote', 'add', 'origin', path.join(home, 'shop.git')); g(shop, 'push', '-q', 'origin', 'main'); clean('a project with nothing left is clean');
  const ship = () => { g(shop, 'add', '.'); g(shop, 'commit', '-q', '-m', 'button'); g(shop, 'push', '-q', 'origin', 'main'); };
  fs.writeFileSync(button, '{"name":"button","variants":[{},{}]}'); ship();
  has('a library not what main derives is left, its component named', /library \S+: 1 contract\(s\) not what main derives: button/);
  fs.writeFileSync(button, '{'); ship();
  const torn = out();
  ok('a library that could not be judged refuses, and says why', torn.status === 2 && /Libraries \(not read\)[^]*JSON/.test(torn.all), torn.all);
  g(shop, 'mv', path.dirname(button), path.join(parts, 'bot\u00f3n')); ship();
  mute2('a component whose folder has an accent is judged too', /Libraries \(not read\)/);
  g(shop, 'rm', '-rq', 'figma-design-system/snapshot'); ship(); clean('a component gone from a library is not judged');
  fs.rmSync(path.join(shop, 'kept.txt')); has('a file deleted and not committed is left', /kept\.txt: uncommitted/); g(shop, 'checkout', '-q', '--', 'kept.txt');
  for (const f of ['a', 'b', 'c', 'd']) { fs.mkdirSync(path.join(shop, 'shots'), { recursive: true }); fs.writeFileSync(path.join(shop, 'shots', f), f); }
  has('four new files of one folder are one item, the folder', /shots\/: 4 files uncommitted, owner not known/); fs.rmSync(path.join(shop, 'shots'), { recursive: true });
  const side = path.join(home, 'side'); g(shop, 'worktree', 'add', '-q', '-b', 'side', side); fs.writeFileSync(path.join(side, 'new.txt'), 'n');
  has('a file uncommitted in a worktree of a project is left', /@side\/new\.txt: uncommitted/); fs.rmSync(path.join(side, 'new.txt'));
  g(side, 'commit', '-q', '--allow-empty', '-m', 'aside\n\nClaude-Session: https://claude.ai/code/session_Out1'); g(side, 'push', '-q', 'origin', 'side');
  has('a commit pushed to a branch the project does not ship from is left', /pushed and not on origin\/main: aside/); g(shop, 'worktree', 'remove', '--force', side); g(shop, 'branch', '-qD', 'side'); g(shop, 'push', '-q', 'origin', ':side'); clean('its branch gone, nothing is left');
  // the ways a commit hides: its branch deleted here, no trailer on it, no branch at all
  g(shop, 'checkout', '-q', '-b', 'kept'); g(shop, 'commit', '-q', '--allow-empty', '-m', 'unsigned'); g(shop, 'push', '-q', 'origin', 'kept'); g(shop, 'config', 'user.email', g(shop, 'log', '-1', '--format=%ae')); g(shop, 'checkout', '-q', 'main'); g(shop, 'branch', '-qD', 'kept');
  has('a commit with no trailer on a branch pushed and deleted here is left', /pushed and not on origin\/main: unsigned, owner not known/); g(shop, 'push', '-q', 'origin', ':kept');
  g(shop, 'worktree', 'add', '-q', '--detach', side); has('a clean worktree of a project made since the work began is left', /worktree \S+@side: owner not known/);
  g(side, 'commit', '-q', '--allow-empty', '-m', 'nowhere\n\nClaude-Session: https://claude.ai/code/session_Out1');
  has('a commit on no branch, in a worktree alone, is left', /not pushed: nowhere/); g(shop, 'worktree', 'remove', '--force', side);
  // reading a repo writes nothing in it, its index included
  fs.utimesSync(path.join(shop, 'kept.txt'), new Date(), new Date()); const index = () => fs.statSync(path.join(shop, '.git', 'index')).mtimeMs, had = index(); clean('nothing is left again'); ok('a checkout leaves the index of a repo it reads as it was', index() === had);
  // shipped from a branch its remote does not name, then with no remote at all
  g(shop, 'push', '-q', 'origin', 'main:develop'); g(shop, 'update-ref', '-d', 'refs/remotes/origin/main');
  mute2('a project whose shipping branch is not known refuses, and names the command that tells it', /ships from: run git remote set-head origin --auto/);
  g(shop, 'remote', 'remove', 'origin'); clean('a project kept on this machine alone is clean on its main');
  g(shop, 'checkout', '-q', '-b', 'aside'); g(shop, 'commit', '-q', '--allow-empty', '-m', 'local\n\nClaude-Session: https://claude.ai/code/session_Out1');
  has('a commit of a project with no remote, not on its main, is left', /not on its main: local/); g(shop, 'checkout', '-q', 'main'); g(shop, 'branch', '-qD', 'aside');
  fs.writeFileSync(path.join(shop, '.git', 'HEAD'), 'torn');
  const lost = out();
  ok('a project whose git does not answer refuses, never passed over', lost.status === 2 && /not read: git rev-parse/.test(lost.all), lost.all);
  // a checkout answers the exits before it, never one after
  const { loggedExits } = await import('../claude-hooks/stages.mjs'), twice = path.join(home, 'twice.jsonl');
  fs.writeFileSync(twice, [['1'], ['2', 'checkout'], ['3']].map(([d, kind]) => JSON.stringify({ stage: 'S0', code: 0, at: `2026-12-0${d}T00:00:00Z`, plan: file, title: 'Outs', ...(kind ? { kind } : { checkout: 'owed' }) })).join('\n') + '\n');
  ok('a stage exited again after its checkout owes one again', JSON.stringify(loggedExits(twice).map((e) => e.checkout)) === '[\"done\",\"owed\"]');
}

fs.rmSync(tmp, { recursive: true, force: true });
passed();
