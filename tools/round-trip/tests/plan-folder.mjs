/* The round trip's plan folder, read by exit.mjs and the tests alike: ROUND_TRIP_PLAN, or the one kept beside the toolkit.
   Its own module, since the tests' case.mjs sets signal handlers exit.mjs must not take on. */
import os from 'node:os';
import path from 'node:path';

/* The home folder from the system's user record, never HOME, which any caller can set. */
export const HOME = os.userInfo().homedir;
export const PLAN = process.env.ROUND_TRIP_PLAN || path.join(HOME, 'Projects/toolkit-state/plans/round-trip-new');
/* The file where exit.mjs keeps, for the one test it runs, the nonce it also passes as ROUND_TRIP_KEEP_QUESTIONS: named by
   exit.mjs's own process id (the test's parent), removed when the test ends, so a variable set by hand matches no file. */
export const keepFile = (pid) => path.join(PLAN, `keep-questions-${pid}.nonce`);
