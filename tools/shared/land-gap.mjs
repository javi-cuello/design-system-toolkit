/*
 * tools/shared/land-gap.mjs — how far apart two commits on main may sit and still be one land, in seconds.
 * bin/land replays a batch's commits within moments of each other; work-metrics.mjs and
 * component-contract/reading-gate-replay.mjs both group main's history into lands by it.
 * Its own file, free of imports: reading-gate-replay.mjs sits in a folder skills take whole (bin/get),
 * and work-metrics.mjs imports the hooks, which would hand those skills every skill the hooks name.
 */
export const GAP = 120;
