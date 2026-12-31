/* Gate cost (toolkit-standard §D 28, Bounded work): each refusal the gates make, and what its retry did, one JSON line each
   in <state>/toolkit-refusals.jsonl. A retry is form-only when it is the same tool on the same target (the file an edit
   names, or a shell command with its quoted text and heredoc bodies dropped, so a reworded message or trailer is the
   same target) within RETRY_MS of the refusal, and its input differs (an Edit or Write: its old and new text or content
   the same apart from whitespace): the gate cost a round trip and changed nothing of the work. bin/review ranks the gates by that rate (gateCostLines), the costliest first. */
import fs from 'node:fs';
import path from 'node:path';
import { stateDir, appendJsonl } from './state-dir.mjs';
import { HEREDOC } from './heredoc.mjs';

// 10 minutes: the window the person's ruling of 2026-12-19 sets for an agent's whole run is 15 (deadline.mjs), so a
// retry of the same call past two thirds of it is new work, not a reworded retry
export const RETRY_MS = 10 * 60_000;
export const LEDGER = () => path.join(stateDir(), 'toolkit-refusals.jsonl');

// which gate refused, read from the refusal's own words; one name per gate, 'other' for the rest
const GATES = [
  ['push-review', /^Not pushed/], ['plan', /planned before it is built/], ['appetite', /appetite/i], ['unlanded', /commits of its own main lacks/],
  ['review-cap', /review cap|Root-cause round/i], ['root-cause', /root cause/i], ['main', /main checkout|bin\/worktree|into main/i],
];
// 300 characters: every refusal names its gate in its first sentence, which fits; reading less keeps a long brief's text out
const HEAD = 300;
export const gateOf = (reason) => (GATES.find(([, re]) => re.test(String(reason).slice(0, HEAD))) || ['other'])[0];

// the call's target: the file an edit names, an agent's type, or a command with every quoted string and heredoc body dropped
export function target(call) {
  const i = call?.input || {};
  if (call?.name === 'Bash') return String(i.command || '').replace(HEREDOC, '<<').replace(/'[^']*'|"(?:\\.|[^"\\])*"/g, '""').replace(/\s+/g, ' ').trim();
  if (call?.name === 'Agent' || call?.name === 'Task') return `agent:${i.subagent_type || ''}`;
  return String(i.file_path || i.notebook_path || '');
}

// an edit's work is its text: a retry that changed it beyond whitespace changed the work, not its form
const EDITS = new Set(['Edit', 'Write', 'MultiEdit', 'NotebookEdit']);
const body = (i = {}) => [i.old_string, i.new_string, i.content, i.new_source, i.edits && JSON.stringify(i.edits)].map((x) => String(x ?? '').replace(/\s+/g, ' ').trim()).join('\0');
export const formOnly = (tool, was, now) => EDITS.has(tool) ? body(was) === body(now) : JSON.stringify(was) !== JSON.stringify(now || {});

/* One gate verdict on a call: a refusal is kept in st.refusals and logged, with the plan and its open piece's start
   (`piece`: { plan, at }) where one is open, so stages.mjs lessonGaps counts a piece's refusals at its close; a later call matching a kept refusal (same tool,
   same target, within RETRY_MS) logs that refusal's retry, form-only when its input differs, and drops it. */
export function note(st, call, reason, now = Date.now(), log = (r) => appendJsonl(LEDGER(), r), piece = null) {
  if (!call?.name) return;
  st.refusals = (st.refusals || []).filter((r) => now - r.at <= RETRY_MS);
  if (call.id && st.refusals.some((r) => r.id === call.id)) return; // the same call judged again is no retry
  const t = target(call);
  try {
    const k = st.refusals.findIndex((r) => r.tool === call.name && r.target === t);
    if (k >= 0) {
      const r = st.refusals.splice(k, 1)[0];
      log({ kind: 'retry', at: new Date(now).toISOString(), gate: r.gate, tool: r.tool, formOnly: formOnly(r.tool, r.input, call.input), passed: !reason });
    }
    if (reason) {
      const gate = gateOf(reason);
      st.refusals.push({ id: call.id, at: now, gate, tool: call.name, target: t, input: call.input || {} });
      log({ kind: 'refusal', at: new Date(now).toISOString(), gate, tool: call.name, ...(piece ? { plan: piece.plan, piece: piece.at } : {}) });
    }
  } catch { /* a ledger that cannot be written never changes a verdict */ }
}

// the gates ranked by form-only retry rate, the costliest first
export function gateCost(text) {
  const by = {};
  for (const l of String(text || '').split('\n')) {
    let r; try { r = JSON.parse(l); } catch { continue; }
    if (!r?.gate) continue;
    const g = (by[r.gate] ||= { gate: r.gate, refusals: 0, formOnly: 0 });
    if (r.kind === 'refusal') g.refusals++; else if (r.kind === 'retry' && r.formOnly) g.formOnly++;
  }
  return Object.values(by).map((g) => ({ ...g, rate: g.refusals ? g.formOnly / g.refusals : 0 })).sort((a, b) => b.rate - a.rate || b.refusals - a.refusals);
}
export const gateCostLines = (file = LEDGER()) => {
  const rows = gateCost(fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '');
  return rows.length ? rows.map((g) => `gate cost: ${g.gate} ${Math.round(g.rate * 100)}% form-only retries (${g.formOnly} of ${g.refusals} refusals)`) : ['gate cost: no refusals logged'];
};
