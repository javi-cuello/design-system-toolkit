/*
 * What a file says of itself that makes it generated whole (toolkit-standard §D 0, principle C; C3's rule, generated-now.mjs):
 *
 *   BANNER, SCRIPT            → the line a generated file's banner is, and the script it names
 *   jsonHead(file, text)      → a JSON data file's head and what it claims ('recorded', 'heldBy', 'source' or ''), or null
 *   CASE                      → a test's case as a head names it, `<test file> "<case name>"`
 *   unsaid(head)              → what a recording's head leaves out, '' where it is whole
 *   opened(file)              → false for a binary file, which C3 does not open
 *   saysGenerated(file, text) → 'banner', 'heldBy' or 'recorded' where the file says a script wrote it whole, as C3 judges, else ''
 *
 * generated-now.mjs judges whether each claim is true. A generated block inside a file (generated-now.mjs recordsIn)
 * claims only its block, never the file. No import of the toolkit's, so a tool can take this file alone.
 */
import path from 'node:path';

export const SCRIPT = String.raw`[\w./-]+\.(?:mjs|cjs|js|py|sh)\b`;
export const BANNER = new RegExp(String.raw`^\s*(?://|/\*|<!--|#)\s*(?:Auto-generated|Generated|Regenerated|Written|Made)\b[^\n]*?\bby (?:the toolkit's )?(${SCRIPT})`);
// (what answers only while it runs; a page or a package can be fetched again, so is no recording, but for what the bridge to Figma registers, asked of it as it loads)
const LIVE = /^(figma|(?:chrome|figma-console-mcp) \d+(\.\d+)*)$/, BY = new RegExp(`^${SCRIPT}$`), is = (re, v) => typeof v === 'string' && re.test(v);
/* A test's case as a head names it: `<test file> "<case name>"`. */
export const CASE = /^(\S+) "(.+)"$/;
/* What the head of a recording, `"recorded": { by, on, from, checkedBy }`, leaves out or gets wrong, '' where it is whole. */
export function unsaid({ recorded: r, heldBy }) {
  const day = is(/^\d{4}-\d\d-\d\d$/, r?.on) ? new Date(r.on) : NaN;
  if (heldBy !== undefined) return 'recorded and heldBy: a file is made again or it is not';
  if (!is(BY, r?.by)) return `recorded: by "${r?.by}" is no script`;
  if (Number.isNaN(+day) || day.toISOString().slice(0, 10) !== r.on) return `recorded: on "${r.on}" is no date, as 2026-12-31`;
  if (!is(LIVE, r.from)) return `recorded: from "${r.from}" is neither figma nor chrome <version> nor figma-console-mcp <version>`;
  return is(CASE, r.checkedBy) ? '' : `recorded: checkedBy "${r.checkedBy}" is no <test file> "<case name>"`;
}
/* A JSON data file's head, as C3 reads it, and what it claims: 'recorded' where that head is whole, 'heldBy' or 'source' where it names either, else ''; null for
   any other file (a package or manifest, text that does not parse, or a list). */
export function jsonHead(file, text) {
  if (!file.endsWith('.json') || /(^|\/)(package|manifest)\.json$/.test(file)) return null;
  let head; try { head = JSON.parse(text); } catch { return null; }
  if (!head || typeof head !== 'object' || Array.isArray(head)) return null;
  return { head, claim: head.recorded !== undefined ? (unsaid(head) ? '' : 'recorded') : typeof head.heldBy === 'string' ? 'heldBy' : typeof head.source === 'string' ? 'source' : '' };
}
/* A file C3 does not open (itemsOf), so none makes a claim. */
const BINARY = /\.(png|jpg|gif|woff2?|ico|pdf|zip)$/;
export const opened = (file) => !BINARY.test(file);
/* What a file says of itself that makes it generated whole, in a way C3 compares: a banner naming a script other than
   itself on its first line (after a shebang, its second: no kind of file is guessed at), or 'heldBy'
   or a whole 'recorded' in a JSON file's head; '' where it says nothing. A head naming only its `source` is one C3 counts bad, never compared
   ("its source is not in the repo"), so it claims nothing here: a hand edit to it counts in full. C3 judges each (itemsOf); it also counts what a file does not say of itself (a
   contract.json beside its figma.json, a JSON a script writes by its path, a block), for which this says ''. */
export function saysGenerated(file, text) {
  if (!opened(file)) return '';
  const [first = '', second = ''] = text.split('\n', 2), by = BANNER.exec(first.startsWith('#!') ? second : first)?.[1];
  if (by && path.basename(by) !== path.basename(file)) return 'banner';
  const claim = jsonHead(file, text)?.claim;
  return claim === 'heldBy' || claim === 'recorded' ? claim : '';
}
