// Each linked package folder's pnpm-workspace.yaml names this file; dep-links.mjs holds the guard. pnpm keeps this
// file's checksum in each lockfile (pnpmfileChecksum), so an edit here needs a new one in all of them: edit the guard.
module.exports = { hooks: { updateConfig: async (config) => (await import('./dep-links.mjs')).guardLinked(config) } };
