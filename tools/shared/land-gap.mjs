/*
 * tools/shared/land-gap.mjs — which commits on main are one land.
 * bin/land replays a batch's commits within moments of each other, so first-parent commits whose committer times sit
 * within GAP seconds of the one before are one land. work-metrics.mjs and component-contract/reading-gate-replay.mjs
 * both group main's history by groupLands. Its own file, free of imports: reading-gate-replay.mjs sits in a folder
 * skills take whole (bin/get), and work-metrics.mjs imports the hooks, which would hand those skills every skill
 * the hooks name.
 */
export const GAP = 120;

/* rows: commits, each with `ct` (committer time, seconds), oldest first where times tie (git log's order reversed).
   Returns the lands, oldest first, each its commits oldest first. */
export function groupLands(rows) {
  const out = [];
  for (const r of [...rows].sort((a, b) => a.ct - b.ct)) {
    const g = out[out.length - 1];
    if (g && r.ct - g[g.length - 1].ct <= GAP) g.push(r); else out.push([r]);
  }
  return out;
}
