/*
 * What a file says of itself that makes it generated whole (toolkit-standard §D 0, principle C; C3's rule, generated-now.mjs):
 *
 *   BANNER, SCRIPT            → the line a generated file's banner is, and the script it names
 *   jsonHead(file, text)      → a JSON data file's head and what it claims ('heldBy', 'source' or ''), or null
 *   opened(file)              → false for a binary file, which C3 does not open
 *   saysGenerated(file, text) → 'banner' or 'heldBy' where the file says it is generated whole, as C3 compares, else ''
 *
 * generated-now.mjs judges whether each claim is true; the door counts a file that makes one apart from a piece's size
 * (pick.mjs), so a false one is C3's red at the door's full check. A generated block inside a file (generated-now.mjs
 * recordsIn) claims only its block, so it never takes its file out of the size. Kept apart from generated-now.mjs, with
 * no import of the toolkit's, so the door's own tools (turn.mjs TOOLS) take this file alone.
 */
import path from 'node:path';

export const SCRIPT = String.raw`[\w./-]+\.(?:mjs|cjs|js|py|sh)\b`;
export const BANNER = new RegExp(String.raw`^\s*(?://|/\*|<!--|#)\s*(?:Auto-generated|Generated|Regenerated|Written|Made)\b[^\n]*?\bby (?:the toolkit's )?(${SCRIPT})`);
/* A JSON data file's head, as C3 reads it, and what it claims: 'heldBy' or 'source' where it names either, else ''; null for
   any other file (a package or manifest, text that does not parse, or a list). */
export function jsonHead(file, text) {
  if (!file.endsWith('.json') || /(^|\/)(package|manifest)\.json$/.test(file)) return null;
  let head; try { head = JSON.parse(text); } catch { return null; }
  if (!head || typeof head !== 'object' || Array.isArray(head)) return null;
  return { head, claim: typeof head.heldBy === 'string' ? 'heldBy' : typeof head.source === 'string' ? 'source' : '' };
}
/* A file C3 does not open (itemsOf), so none makes a claim. */
const BINARY = /\.(png|jpg|gif|woff2?|ico|pdf|zip)$/;
export const opened = (file) => !BINARY.test(file);
/* What a file says of itself that makes it generated whole, in a way C3 compares: a banner naming a script other than
   itself on its first line (after a shebang, its second: no kind of file is guessed at), or 'heldBy'
   in a JSON file's head; '' where it says nothing. A head naming only its `source` is one C3 counts bad, never compared
   ("its source is not in the repo"), so it claims nothing here: a hand edit to it counts in full. C3 judges each (itemsOf); it also counts what a file does not say of itself (a
   contract.json beside its figma.json, a JSON a script writes by its path, a block), for which this says ''. */
export function saysGenerated(file, text) {
  if (!opened(file)) return '';
  const [first = '', second = ''] = text.split('\n', 2), by = BANNER.exec(first.startsWith('#!') ? second : first)?.[1];
  if (by && path.basename(by) !== path.basename(file)) return 'banner';
  return jsonHead(file, text)?.claim === 'heldBy' ? 'heldBy' : '';
}
