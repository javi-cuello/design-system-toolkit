// The bench land.mjs's end-to-end suites share (test-land.mjs, test-land-order.mjs, test-land-owed.mjs, test-land-projects.mjs): a scratch repo with its own remote and
// a stand-in bin/check that counts its runs, all in `tmp`, a temp folder the suite makes and removes. Asked for before
// land.mjs is read anywhere: the environment that keeps a land off this machine's own folders is set here first.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { gitIn as git } from './quiet-git.cjs';

export async function landBench(tmp) {
  // the projects and registered round-trip roots are this run's own (none unless a case names some): the outside print
  // reads every project's home, each uncommitted file's size and time included, and a real project written to (a live
  // draw) moved it under the test (2026-12-06)
  process.env.TOOLKIT_ROUND_TRIP_ROOTS = path.join(tmp, 'round-trip-roots');
  process.env.TOOLKIT_PROJECTS_ROOT = path.join(tmp, 'no-projects'); fs.mkdirSync(process.env.TOOLKIT_PROJECTS_ROOT);
  process.env.TOOLKIT_JUDGED_DIR = path.join(tmp, 'judged');
  // the plans are this run's own, none with a list left for later unless a case writes one: a land prints every plan's
  // stored reading (state-dir.mjs laterList), and the real plans' would make its output the machine's
  process.env.TOOLKIT_PLANS_DIR = path.join(tmp, 'plans');
  process.env.TOOLKIT_LOCK_SLOTS = '1'; // one run at a time, what these cases measure
  process.env.TOOLKIT_LAND_AFTER_POLL = '30'; process.env.TOOLKIT_LAND_AFTER_MAX = '300'; // (--after: polled fast, given up soon)
  delete process.env.TOOLKIT_LOCK_HELD; delete process.env.TOOLKIT_CHECK_FRESH;
  process.env.GIT_AUTHOR_NAME = process.env.GIT_COMMITTER_NAME = 't';
  process.env.GIT_AUTHOR_EMAIL = process.env.GIT_COMMITTER_EMAIL = 't@t';
  // its own state dir and session: a failed land's event (events.mjs) never reaches the session running these tests
  process.env.TOOLKIT_STATE_DIR = path.join(tmp, 'state'); process.env.CLAUDE_CODE_SESSION_ID = 'test-land-session';
  // bin/train measure, which a green land that empties the queue starts (report 30d8e619): a stub that records each call
  // (it runs in the background and may outlive the suite: it adds to a file that is there and never makes one, so `tmp` can go at any moment)
  const trainCalls = path.join(tmp, 'train-calls'); fs.writeFileSync(trainCalls, '');
  fs.writeFileSync(path.join(tmp, 'train-stub.mjs'), `import fs from 'node:fs'; fs.appendFileSync(${JSON.stringify(trainCalls)}, process.argv.slice(2).join(' ') + '\\n', { flag: fs.constants.O_WRONLY | fs.constants.O_APPEND });\n`);
  process.env.TOOLKIT_TRAIN_MJS = path.join(tmp, 'train-stub.mjs');
  const trainCalled = (how) => { try { return fs.readFileSync(trainCalls, 'utf8').split('\n').filter((l) => l === (how || 'measure')).length; } catch { return 0; } };
  const calledTo = async (n, how) => { for (const t0 = Date.now(); trainCalled(how) < n && Date.now() - t0 < 5000;) await new Promise((res) => setTimeout(res, 50)); return trainCalled(how); };
  const events = () => { try { return fs.readFileSync(path.join(tmp, 'state', 'toolkit-events.jsonl'), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)); } catch { return []; } };
  const { land, queued, judgeInForTest, readingsKept } = await import('./land.mjs');

  const remote = path.join(tmp, 'remote.git'), main = path.join(tmp, 'main'), count = path.join(tmp, 'runs');
  execFileSync('git', ['init', '-q', '--bare', '-b', 'main', remote]);
  execFileSync('git', ['clone', '-q', remote, main], { stdio: 'ignore' });
  fs.mkdirSync(path.join(main, 'bin'));
  // the fake check counts its runs and is red when any tracked file says BAD
  // a quick run (bin/land's before queuing) is counted apart, and red when a tracked file says QUICKBAD
  // --list prints the file at ${tmp}/list; --step <fn> <arg> is counted apart, and red when a tracked file says
  // STEPRED=<fn>:<arg>; a red full run records each STEP=<fn>:<arg> a tracked file names where land asks
  // (TOOLKIT_CHECK_RERUN_FILE), its summary counting them
  // a stand-in reading gate: where the tree holds tools/component-contract/reading-gate.mjs, a full run whose reader
  // files (READS) differ from origin/main's counts a reading in ${count}.read, and each reader state not seen before (the
  // counts' cache: a state read once, as a base or a change, is free after) in ${count}.cold; s_reading_gate's function is
  // declared so land.mjs reads its home from the check, as it does the real one's
  const READS = 'tools/component-contract/reader.mjs tools/parity/hosts.mjs';
  fs.writeFileSync(path.join(main, 'bin', 'check'), `#!/bin/sh\ncd "$(dirname "$0")/.."\ns_reading_gate() {\n    node tools/component-contract/reading-gate.mjs --check-registered\n}\ncase "$1" in --list) cat "${tmp}/list" 2>/dev/null; exit 0;; --step) shift; printf '%s\\n' "$*" >> "${count}.step"; if git grep -q "STEPRED=$1:$2" -- ':!bin'; then echo "  $2 FAIL"; exit 1; fi; if git grep -q "STEPHANG=$1:$2" -- ':!bin'; then printf 'the title of %s ' "$2"; echo "a warning" >&2; (sleep 45 & echo $! > "${tmp}/orphan.pid"); sleep 60 & echo $! > "${tmp}/hang.pid"; wait; fi; if git grep -q "STEPONCE=$1:$2" -- ':!bin' && [ "$(grep -c "$2" "${count}.step")" = 1 ]; then exit 1; fi; [ -z "$(cat)" ]; exit 0;; esac\ncase " $* " in *" --quick "*) echo quick >> "${count}.quick"; [ -n "$LAND_WAITS" ] && echo "measuring lock: waiting for $LAND_WAITS" >&2; if git grep -q QUICKBAD -- ':!bin'; then echo "every README and skill reads plainly   FAIL (0s)"; echo "  t.md: too long"; echo "== 1 FAILED (detail above each):"; echo "  - every README and skill reads plainly"; exit 1; fi; echo "green (quick)"; exit 0;; esac\nif [ -n "$WARM_SEEN" ]; then { kill -0 "$(cat "$WARM_SEEN.pid" 2>/dev/null)" 2>/dev/null && echo alive || echo gone; } >> "$WARM_SEEN"; fi\necho "run $(sed 's/.*"at":\\([0-9]*\\).*/\\1/' "$TOOLKIT_LOCK_DIR/toolkit-measure.holder.json" 2>/dev/null)" >> "${count}"\nif [ -n "$LAND_MOVE" ] && [ -f "$LAND_MOVE" ]; then rm "$LAND_MOVE"; echo moved > moved.txt; git add moved.txt; git commit -qm moved; fi\nif [ -n "$LAND_KILL" ] && [ -f "$LAND_KILL" ]; then rm "$LAND_KILL"; pkill -f "$TOOLKIT_LOCK_DIR/toolkit-measure.flock"; sleep 0.3; fi\nif [ -f tools/component-contract/reading-gate.mjs ]; then S=$(git ls-tree HEAD ${READS} | git hash-object --stdin); B=$(git ls-tree origin/main ${READS} | git hash-object --stdin); if [ "$S" != "$B" ]; then echo read >> "${count}.read"; for X in "$B" "$S"; do grep -qx "$X" "${count}.seen" 2>/dev/null || { echo "$X" >> "${count}.seen"; echo "$X" >> "${count}.cold"; }; done; fi; fi\nif git grep -q BAD -- ':!bin'; then N=0; for s in $(git grep -h -o 'STEP=[^ ]*' -- ':!bin' | sort -u); do N=$((N+1)); [ -n "$TOOLKIT_CHECK_RERUN_FILE" ] && printf '%s\\n' "\${s#STEP=}" | tr ':' '\\t' >> "$TOOLKIT_CHECK_RERUN_FILE"; done; [ $N -eq 0 ] && N=1; git grep -q EXTRA -- ':!bin' && N=$((N+1)); echo "== $N FAILED (BAD)"; exit 1; fi\necho "green"\n`, { mode: 0o755 });
  fs.writeFileSync(path.join(main, '.gitignore'), '.claude/\n');
  for (const f of ['a', 'b', 'c', 'd', 'e']) fs.writeFileSync(path.join(main, `${f}.txt`), `${f}\n`);
  git(main, 'add', '.'); git(main, 'commit', '-qm', 'base'); git(main, 'push', '-q', 'origin', 'main');
  const runs = () => (fs.existsSync(count) ? fs.readFileSync(count, 'utf8').split('\n').filter(Boolean).length : 0);
  const wt = (name) => { const d = path.join(main, '.claude', 'worktrees', name); git(main, 'worktree', 'add', '-q', '-b', `worktree-${name}`, d, 'origin/main'); return d; };
  const edit = (dir, file, text, msg) => { fs.writeFileSync(path.join(dir, file), text); git(dir, 'commit', '-qam', msg || `${file}: ${text.trim()}`); };
  const remoteHas = (file) => git(remote, 'show', `main:${file}`);
  const quiet = async (f) => { const log = console.log; const out = []; console.log = (l) => out.push(l); try { return { code: await f(), out: out.join('\n') }; } finally { console.log = log; } };
  return { trainCalled, calledTo, events, land, queued, judgeInForTest, readingsKept, remote, main, count, git, READS, runs, wt, edit, remoteHas, quiet };
}
