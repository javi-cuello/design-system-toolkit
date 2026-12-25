/* What a hook's answer on stdout says, read as Claude Code reads it: for the suites that run hooks.mjs whole
   (test-hooks.mjs, test-hooks-loop.mjs). */
// what a Stop hook asks for, null where it lets the turn end
export const blocked = (out) => JSON.parse(out.stdout || '{}').decision === 'block' ? JSON.parse(out.stdout).reason : null;
