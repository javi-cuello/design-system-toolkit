/*
 * tools/ui-check/trouble.mjs — whether a page crashed while a check ran it, read from what the browser said
 * (tools/shared/cdp.mjs attach collects it, each line naming the script it came from; navigate clears it). An uncaught
 * exception, or a console error, which is what a framework's error boundary logs when it draws "Sorry, there is a
 * problem" in the page's place: such a page is not the page the check was asked about, so it is not judged (report
 * e8864f15: two forms that crashed on load shipped with check.mjs and axe.mjs both clean).
 *
 * Every line counts, whoever's script: telling the page's own from a widget's by origin missed a site whose bundle
 * sits on a CDN, which is the crash again. A known widget's error, or a dev server's warnings (every framework
 * warning is a console error there; audit a production build where you can), is left out by `allow`, a pattern the
 * caller names beside the call.
 */
export const crashed = (trouble, allow) => trouble.filter((t) => /^(exception|console\.error):/.test(t) && !(allow && allow.test(t)));
/** `--allow <regex>` taken out of a command line, read before any other flag; a missing, empty or broken pattern is a
    usage error (exit 2), since an empty one would let every crash through. */
export function allowFrom(args) {
  const i = args.indexOf('--allow');
  if (i < 0) return null;
  const [, x] = args.splice(i, 2);
  try { if (!x || x.startsWith('--')) throw new Error('no pattern given'); return new RegExp(x); } catch (e) { console.error(`--allow: not a pattern: ${e.message}`); process.exit(2); }
}
export const crashNote = (lines, when) => `the page failed ${when}, so it was not checked: ${lines[0]}${lines.length > 1 ? ` (and ${lines.length - 1} more)` : ''}`;
