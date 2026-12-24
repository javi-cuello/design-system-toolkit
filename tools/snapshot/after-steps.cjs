/*
 * A project's own steps (`after` in its snapshot.config.json: { label, run, required? }), run in its repo: the one
 * runner, for a delivery (deliver.cjs, after a snapshot) and a land (shared/land.mjs, after it re-derives contracts).
 * Tested by test-router.mjs and shared/test-land-contracts.mjs.
 */
const { spawn } = require('child_process');

/* One step: { status, out, first, last, why }. `first` its summary, its label dropped, `last` its last line, `why` how it
   ended where it failed. With `timeout`, it runs in a group of its own, killed whole past it, its pipes closed: a child
   that left the group and holds them keeps no one waiting. */
const runStep = (step, repo, { env, timeout }) => new Promise((done) => {
  const child = spawn(step.run, { cwd: repo, shell: true, env, detached: !!timeout });
  let text = '', late = false;
  const timer = timeout && setTimeout(() => { late = true; try { process.kill(-child.pid, 'SIGKILL'); } catch { /* the group is gone */ } child.stdout.destroy(); child.stderr.destroy(); }, timeout);
  const end = (status) => {
    clearTimeout(timer);
    const out = text.trimEnd(), lines = out.split('\n').map((l) => l.trim()).filter(Boolean);
    done({ status, out, first: (lines[0] || '').replace(new RegExp(`^${step.label}:\\s*`), ''), last: lines.at(-1) || '', why: late ? `stopped after ${Math.ceil(timeout / 1000)} s, the time its steps had left` : `exit ${status}` });
  };
  child.stdout.on('data', (c) => { text += c; });
  child.stderr.on('data', (c) => { text += c; });
  child.on('close', end);
  child.on('error', (e) => { text = e.message; end(1); });
});

/* The steps in order, each awaited, so a caller's other work goes on beside a slow one. `timeout`: what they may
   take together. `after(step, result)` is told of each. Stops at a required step that fails: { step, ...result } of it,
   else null. */
async function runSteps(steps, repo, { env = process.env, timeout = 0, after = () => {} } = {}) {
  const end = Date.now() + timeout;
  for (const step of steps) {
    const result = await runStep(step, repo, { env, timeout: timeout && Math.max(1, end - Date.now()) });
    after(step, result);
    if (result.status !== 0 && step.required) return { step, ...result };
  }
  return null;
}

module.exports = { runSteps };
