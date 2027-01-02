/*
 * The speculation tree (plan wow, W1.10; Uber's SubmitQueue): with requests r1..rk in flight, oldest first, each piece is
 * checked on main plus every combination of the pieces ahead of it, so a red ahead never forces a check again. Closes go in
 * order: r_i closes on the tip whose set is the ones ahead that merged, plus itself. Pure logic: no git, no workflow.
 */

const key = (set) => set.join(',');

// For ordered request numbers, the tips to check: { n, set }, set the sorted numbers included, n the piece it decides; 2^k − 1.
export const tips = (requests) => requests.flatMap((n, i) => {
  const ahead = requests.slice(0, i);
  return Array.from({ length: 2 ** i }, (_, mask) => ({ n, set: [...ahead.filter((_, b) => mask & (1 << b)), n].sort((a, b) => a - b) }));
});

// Parts per check: the jobs GitHub runs at once (cap) shared among the checks in flight, never over most, never under one.
export const partsFor = (checks, cap = 20, most = 10) => Math.min(most, Math.max(1, Math.floor(cap / checks)));

// What can close now, in order: { n, act: 'merge' | 'refuse' | 'wait', set }, stopping at the first wait.
export const closing = (requests, verdicts) => {
  const merged = [], out = [];
  for (const n of requests) {
    const set = [...merged, n].sort((a, b) => a - b), v = verdicts[key(set)];
    const act = v === 'green' ? 'merge' : v === 'red' ? 'refuse' : 'wait';
    out.push({ n, act, set });
    if (act === 'wait') break;
    if (act === 'merge') merged.push(n);
  }
  return out;
};
