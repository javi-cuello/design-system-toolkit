/* What a test that copies the toolkit's own tree leaves out: what a build writes, never the source. During a land the
   docs-site step writes and removes its .astro and .build.lock (tools/docs-site/.gitignore) while other suites copy
   tools/, and a copy that lists a folder then finds a file gone fails with ENOENT (2026-12-18: test-offline-figma on
   .astro/.prerender, test-reading-gate on .build.lock). One filter, for every such copy. */
const BUILT = /[\\/](?:node_modules|\.astro|\.build\.lock|\.DS_Store)(?:[\\/]|$)/;

/* A cpSync filter: true for a path to copy. */
export const notBuilt = (p) => !BUILT.test(p);
