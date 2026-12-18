/* A step's ceiling and what is left of it: no import has side effects here, so a step's own tools (project-red.mjs,
   reading-gate.mjs) read it without check-parallel.mjs's signal handlers, which exit the importer on SIGINT. */
export const DEFAULT_CEILING_MS = 30 * 60 * 1000; // a step's ceiling: chosen 2026-12-05 after a step hung 5h20m at 0% CPU; the slowest steps take minutes
/* What is left of the running step's ceiling, a thirtieth kept to clean up (a minute of 30), in ms: the step's start and
   its ceiling as the scheduler set them in its env (TOOLKIT_STEP_STARTED, s; TOOLKIT_CHECK_STEP_CEILING_MS), the whole
   ceiling less the margin where no start is set. A part of a step that may run long (an outside library's reading, a
   red's replay) takes no more than this, so it is a skip said, never the step killed (2026-12-18: an outside reading
   given its own 30 minutes inside a 30-minute step killed a land's reading gate). */
export function stepLeftMs(now = Date.now()) {
  const ceiling = Number(process.env.TOOLKIT_CHECK_STEP_CEILING_MS) || DEFAULT_CEILING_MS, started = Number(process.env.TOOLKIT_STEP_STARTED) || 0;
  return (started ? ceiling - (now - started * 1000) : ceiling) - ceiling / 30;
}
