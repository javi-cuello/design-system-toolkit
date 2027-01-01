/*
 * A unified diff's added lines, read by loose-ends.mjs (which re-exports it for its own callers), bin/ship's reader
 * (read.mjs) and css-lint. It imports nothing, so a tool may load it alone.
 */
const pathOf = (l, side) => (l.slice(4) === '/dev/null' ? null : l.slice(4).replace(side === 'a' ? /^a\/|\t$/g : /^b\/|\t$/g, ''));
/* Its files: [{ from, to, hunks: [{ start, count, lines }] }], `from`/`to` null for /dev/null; `start`/`count` are the new side's.
   A hunk is read by its @@ counts, so inside it every `+`/`-` line is content whatever follows (a line `-- x` made `++ y` reads
   `--- x`/`+++ y` in -U0); headers are read only between hunks. Git ends a path with a space in it by a tab. */
export function diffFiles(diff) {
  const files = [];
  let cur = null, hunk = null, oldLeft = 0, newLeft = 0, from;
  for (const l of String(diff).split('\n')) {
    if (hunk && (oldLeft > 0 || newLeft > 0)) {
      if (l.startsWith('\\')) continue; // (\ No newline at end of file)
      hunk.lines.push(l);
      if (l.startsWith('+')) newLeft--; else if (l.startsWith('-')) oldLeft--; else { oldLeft--; newLeft--; }
      continue;
    }
    hunk = null;
    if (l.startsWith('diff --git')) { cur = null; from = undefined; continue; }
    if (l.startsWith('--- ')) { from = pathOf(l, 'a'); continue; }
    if (l.startsWith('+++ ') && from !== undefined) { cur = { from, to: pathOf(l, 'b'), hunks: [] }; files.push(cur); from = undefined; continue; }
    const h = l.match(/^@@ -\d+(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/);
    if (h && cur) { oldLeft = h[1] === undefined ? 1 : Number(h[1]); newLeft = h[3] === undefined ? 1 : Number(h[3]); hunk = { start: Number(h[2]), count: newLeft, lines: [] }; cur.hunks.push(hunk); }
  }
  return files;
}
/* Its added lines: [{ file, line, text }]. `-U0` or any context; a deleted file adds nothing. */
export function addedLines(diff) {
  const out = [];
  for (const { to, hunks } of diffFiles(diff)) {
    if (!to) continue;
    for (const { start, lines } of hunks) {
      let n = start;
      for (const l of lines) if (l.startsWith('+')) out.push({ file: to, line: n++, text: l.slice(1) }); else if (!l.startsWith('-')) n++;
    }
  }
  return out;
}
