/*
 * A project's own steps (`after` in its snapshot.config.json: { label, run, required? }), run in its repo: the one
 * runner, for a delivery (deliver.cjs, after a snapshot) and a land (shared/land-projects.mjs, after it re-derives contracts).
 * Tested by test-router.mjs and shared/test-land-contracts.mjs.
 */
const { spawn } = require('child_process');

// what the steps of one delivery may take together, and all of a land's work after its push, over every project: a
// check step's own ceiling (land.mjs STEP_MS). TOOLKIT_AFTER_STEPS_MS is the tests'
const stepsMs = () => +process.env.TOOLKIT_AFTER_STEPS_MS || 1800000;

/* One step: { status, out, first, last, why }, `first` and `last` empty where it was stopped for its time: the stop is why. `first` its summary, its label dropped, `last` its last line, `why` how it
   ended where it failed. It runs in a group of its own, killed whole past `timeout`, its pipes closed: a child
   that left the group and holds them keeps no one waiting. */
const runStep = (step, repo, { env, timeout, held }) => new Promise((done) => {
  // (held before it starts: a signal between the two ended the router and left the step running, report 7b3f1ea1)
  let child, text = '', late = false;
  const kill = () => { if (child?.pid) try { process.kill(-child.pid, 'SIGKILL'); } catch { /* the group is gone */ } }, ended = held?.(kill);
  child = spawn(step.run, { cwd: repo, shell: true, env, detached: true });
  const timer = setTimeout(() => { late = true; kill(); child.stdout.destroy(); child.stderr.destroy(); }, timeout);
  const end = (status) => {
    clearTimeout(timer); ended?.();
    const out = text.trimEnd(), lines = late ? [] : out.split('\n').map((l) => l.trim()).filter(Boolean);
    // (a step stopped for its time is no pass, though the shell itself had already ended well)
    done({ status: late ? null : status, out, first: (lines[0] || '').startsWith(`${step.label}:`) ? lines[0].slice(step.label.length + 1).trim() : lines[0] || '', last: lines.at(-1) || '', why: late ? `stopped after ${Math.ceil(timeout / 1000)} s, the time its steps had left` : `exit ${status}` });
  };
  child.stdout.on('data', (c) => { text += c; });
  child.stderr.on('data', (c) => { text += c; });
  child.on('close', end);
  child.on('error', (e) => { text = e.message; end(1); });
});

/* The steps in order, each awaited, so a caller's other work goes on beside a slow one. Together they
   end by `until`, a time. `after(step, result)` is told of each; `held(kill)`, where given, is told what kills
   the step running and returns what lets it go (shared/owned-run.mjs endsWithMe). Stops at a required step that fails: { step, ...result } of it,
   else null. */
async function runSteps(steps, repo, { env = process.env, until = Date.now() + stepsMs(), after = () => {}, held } = {}) {
  for (const step of steps) {
    const result = await runStep(step, repo, { env, timeout: Math.max(1, until - Date.now()), held });
    after(step, result);
    if (result.status !== 0 && step.required) return { step, ...result };
  }
  return null;
}

module.exports = { runSteps, stepsMs };
