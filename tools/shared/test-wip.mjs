#!/usr/bin/env node
// node tools/shared/test-wip.mjs — work never sits on one machine (wip.mjs, report a842a9c4): two clones of one
// origin; the laptop's stranded main parks itself on wip/<host>, the mini is told, and once merged it is deleted.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const top = fs.mkdtempSync(path.join(os.tmpdir(), 'wip-'));
process.env.TOOLKIT_STATE_DIR = path.join(top, 'state');   // hostTag keeps its name here, never in the real state folder
const { tagOf, stranded, park, parkProblem, others, mainOf } = await import('./wip.mjs');

let n = 0;
const ok = (name, cond) => { n++; assert.ok(cond, name); console.log('ok', name); };
// the user's own git config (signing, a hooks path) stays out of the throwaway repos
const env = { ...process.env, GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1', GIT_AUTHOR_NAME: 'x', GIT_AUTHOR_EMAIL: 'x@x', GIT_COMMITTER_NAME: 'x', GIT_COMMITTER_EMAIL: 'x@x' };
Object.assign(process.env, { GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1' });
const at = (d) => (...a) => execFileSync('git', ['-C', d, ...a], { encoding: 'utf8', env, stdio: ['ignore', 'pipe', 'ignore'] }).trim();
const clone = (to) => execFileSync('git', ['clone', '-q', origin, to], { env, stdio: 'ignore' });
const origin = path.join(top, 'origin.git'), mini = path.join(top, 'mini'), laptop = path.join(top, 'laptop');
const H = 60 * 60 * 1000, t0 = Date.now();
let clock = t0 + 2 * H;
const tick = () => (clock += 2 * H);
try {
  const { hostTag } = await import('./wip.mjs');
  fs.mkdirSync(process.env.TOOLKIT_STATE_DIR, { recursive: true });
  fs.writeFileSync(path.join(process.env.TOOLKIT_STATE_DIR, 'wip-host'), 'settled\n');
  ok('the machine\'s tag, once settled, is the one kept', hostTag() === 'settled');
  ok('a machine name becomes a branch name', tagOf('Javiers-MacBook-Air.local') === 'javiers-macbook-air' && tagOf('Mini') === 'mini');
  execFileSync('git', ['init', '-q', '--bare', '-b', 'main', origin], { env });
  clone(mini);
  at(mini)('checkout', '-q', '-B', 'main'); at(mini)('commit', '-q', '--allow-empty', '-m', 'one'); at(mini)('push', '-q', '-u', 'origin', 'main');
  clone(laptop);
  ok('main is origin\'s default branch, found whatever is checked out', mainOf(laptop) === 'main');
  fs.writeFileSync(path.join(laptop, 'a.txt'), 'laptop'); at(laptop)('add', 'a.txt'); at(laptop)('commit', '-q', '-m', 'laptop work');
  ok('an unpushed commit under an hour old is not parked yet', /under an hour/.test(park(laptop, { now: t0, host: 'laptop' }).why));
  // a feature branch checked out: main is still what is parked
  at(laptop)('checkout', '-q', '-b', 'feat'); at(laptop)('commit', '-q', '--allow-empty', '-m', 'feature only');
  const r = park(laptop, { now: clock, host: 'laptop' });
  ok('two hours on, main is parked on origin\'s wip/<host>, with a feature branch checked out', r.did === 'parked 1 commit(s) on wip/laptop' && at(origin)('rev-parse', 'wip/laptop') === at(laptop)('rev-parse', 'main'));
  at(laptop)('checkout', '-q', 'main');
  ok('…once: the same commit is not pushed again', /already parked/.test(park(laptop, { now: tick(), host: 'laptop' }).why));
  at(laptop)('commit', '-q', '--allow-empty', '-m', 'more');
  ok('a try within the hour of the last waits', /within the hour/.test(park(laptop, { now: clock - 2 * H + 60000, host: 'laptop' }).why));
  ok('…and the hour over, the new commit is parked too', park(laptop, { now: tick(), host: 'laptop' }).did === 'parked 2 commit(s) on wip/laptop');
  at(mini)('fetch', '-q');
  ok('the other machine is told: the parked branch and the changes main lacks', JSON.stringify(others(mini, { host: 'mini' })) === JSON.stringify([{ ref: 'origin/wip/laptop', count: 2 }]));
  ok('a machine is not told of its own parked branch', others(laptop, { host: 'laptop' }).length === 0);
  // a second clone on another machine of the same name: refused by the lease, never overwriting
  const twin = path.join(top, 'twin'); clone(twin);
  at(twin)('commit', '-q', '--allow-empty', '-m', 'twin work');
  const tw = park(twin, { now: tick(), host: 'laptop' });
  ok('a second clone under the same name is refused, and the parked copy kept', /holds work this main lacks, written by another clone/.test(tw.failed || '') && at(origin)('rev-parse', 'wip/laptop') === at(laptop)('rev-parse', 'main'));
  // the laptop rebases onto origin and pushes main itself: by patch, the parked branch is held, and deleted
  fs.writeFileSync(path.join(mini, 'b.txt'), 'mini'); at(mini)('add', 'b.txt'); at(mini)('commit', '-q', '-m', 'mini work'); at(mini)('push', '-q', 'origin', 'main');
  at(laptop)('pull', '-q', '--rebase'); at(laptop)('push', '-q', 'origin', 'main');
  ok('a rebased-then-pushed main leaves nothing stranded', stranded(laptop, { now: tick(), host: 'laptop' }).why === 'nothing unpushed');
  const del = park(laptop, { now: tick(), host: 'laptop' });
  ok('once origin\'s main holds its changes (rebased, not merged), wip/<host> is deleted', /^deleted wip\/laptop/.test(del.did || '') && !at(origin)('for-each-ref', 'refs/heads/wip/'));
  at(mini)('fetch', '-q', '--prune');
  ok('…and the other machine hears nothing more', others(mini, { host: 'mini' }).length === 0);
  // a branch deleted on origin by the other side, this clone's tracking ref left behind: no failure, no retry loop
  at(laptop)('commit', '-q', '--allow-empty', '-m', 'again'); park(laptop, { now: tick(), host: 'laptop' });
  at(laptop)('push', '-q', 'origin', 'main');
  at(origin)('update-ref', '-d', 'refs/heads/wip/laptop');
  const gone = park(laptop, { now: tick(), host: 'laptop' });
  ok('a branch already deleted on origin is let go, the tracking ref dropped', /already gone/.test(gone.did || '') && !at(laptop)('for-each-ref', 'refs/remotes/origin/wip/'));
  // the mark lost (a re-clone, a push that landed then timed out): its own earlier park is replaced, not refused
  at(laptop)('commit', '-q', '--allow-empty', '-m', 'park me'); park(laptop, { now: tick(), host: 'laptop' });
  fs.rmSync(path.join(laptop, '.git', 'toolkit-wip-tried'));
  at(laptop)('commit', '-q', '--allow-empty', '-m', 'and me');
  ok('a lost mark: this machine\'s own earlier park is replaced, since main holds it', park(laptop, { now: tick(), host: 'laptop' }).did === 'parked 2 commit(s) on wip/laptop');
  // squashed into origin's main on the other machine: no patch matches, the content does, so it is held and deleted
  fs.writeFileSync(path.join(laptop, 'c.txt'), 'c'); at(laptop)('add', 'c.txt'); at(laptop)('commit', '-q', '-m', 'c');
  park(laptop, { now: tick(), host: 'laptop' });
  at(mini)('fetch', '-q'); at(mini)('reset', '-q', '--hard', 'origin/main'); at(mini)('merge', '-q', '--squash', 'origin/wip/laptop'); at(mini)('commit', '-q', '-m', 'squashed'); at(mini)('push', '-q', 'origin', 'main');
  at(mini)('fetch', '-q');
  ok('a squash-merged wip branch is no longer named to the other machine', others(mini, { host: 'mini' }).length === 0);
  at(laptop)('fetch', '-q'); at(laptop)('reset', '-q', '--hard', 'origin/main');
  ok('…and its own machine deletes it', /^deleted wip\/laptop/.test(park(laptop, { now: tick(), host: 'laptop' }).did || ''));
  // a delete that fails stays said, even though nothing is unpushed
  at(laptop)('commit', '-q', '--allow-empty', '-m', 'last'); park(laptop, { now: tick(), host: 'laptop' }); at(laptop)('push', '-q', 'origin', 'main');
  at(laptop)('remote', 'set-url', '--push', 'origin', path.join(top, 'gone.git'));
  const df = park(laptop, { now: tick(), host: 'laptop' });
  park(laptop, { now: clock + 60000, host: 'laptop' });
  ok('a delete that fails is said with its own remedy, and not cleared by "nothing unpushed"', /could not delete wip\/laptop/.test(df.failed || '') && /^could not delete wip\/laptop.*delete it by hand \(git push origin --delete wip\/laptop\)/.test(parkProblem(laptop) || ''));
  at(laptop)('remote', 'set-url', '--push', 'origin', origin);
  at(origin)('update-ref', '-d', 'refs/heads/wip/laptop'); at(laptop)('fetch', '-q', '--prune');
  park(laptop, { now: tick(), host: 'laptop' });
  ok('…and once the branch is gone, it is no longer said', parkProblem(laptop) === null);
  // a push that fails is kept for closing to say, by its cause, and cleared once main is pushed by hand
  const lone = path.join(top, 'lone'); clone(lone);
  at(lone)('commit', '-q', '--allow-empty', '-m', 'stuck');
  at(lone)('remote', 'set-url', '--push', 'origin', path.join(top, 'gone.git'));
  const f = park(lone, { now: tick(), host: 'lone' });
  ok('a park whose push fails says its cause, and closing can read it', /could not park 1 unpushed commit\(s\) on wip\/lone: fatal: /.test(f.failed || '') && parkProblem(lone).startsWith(f.failed) && /push main once green/.test(parkProblem(lone)));
  at(lone)('remote', 'set-url', '--push', 'origin', origin); at(lone)('push', '-q', 'origin', 'main');
  park(lone, { now: tick(), host: 'lone' });
  ok('…and once main is pushed by hand, the failure is no longer said', parkProblem(lone) === null);
} finally { fs.rmSync(top, { recursive: true, force: true }); }
console.log(`${n}/${n} passed`);
