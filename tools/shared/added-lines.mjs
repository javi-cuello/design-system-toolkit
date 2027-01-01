/*
 * A unified diff's added lines, read by loose-ends.mjs (which re-exports it for its own callers), bin/ship's reader
 * (read.mjs) and css-lint. It imports nothing, so a tool may load it alone.
 */
/* Its added lines: [{ file, line, text }]. `-U0` or any context; a deleted file adds nothing. */
export function addedLines(diff) {
  const out = [];
  let file = null, n = 0, prev = '';
  for (const l of String(diff).split('\n')) {
    // (a file header is "+++ " right after its "--- " line: an added line whose text starts "++ " is an added line; git ends a path with a space in it by a tab)
    const header = l.startsWith('+++ ') && prev.startsWith('--- ');
    prev = l;
    if (header) { file = l === '+++ /dev/null' ? null : l.slice(4).replace(/^b\/|\t$/g, ''); continue; }
    if (l.startsWith('--- ') || l.startsWith('diff --git')) continue;
    const h = l.match(/^@@ -\d+(?:,\d+)? \+(\d+)(?:,\d+)? @@/);
    if (h) { n = Number(h[1]); continue; }
    if (!file) continue;
    if (l.startsWith('+')) out.push({ file, line: n++, text: l.slice(1) });
    else if (l.startsWith(' ')) n++;
  }
  return out;
}
