/*
 * tools/shared/green-tags.cjs — the one form of the tags that say a commit was checked green, and their reading.
 *
 * `green/<UTC time>`: bin/land's, on each toolkit tip it checked whole (land.mjs; pin.mjs greenTag), the only commits a
 * project may pin (PS4). `project-green/<UTC time>`: a project's, on each green push of its default branch, written by
 * its own pre-push gate (project-check/pre-push.mjs, PS5), the only commits a copy of the project is taken from
 * (trial.cjs freeze, project-check/upgrade-notices.mjs). The time is UTC to the second, so names sort by time; a name
 * of another form (one pushed by hand) is never read as one, however it sorts. CommonJS, so trial.cjs requires it;
 * pin.mjs loads it only after a hand-off. Tested by project-check/test-pin.mjs and test-pre-push.mjs.
 */
const GREEN = 'green/';
const PROJECT_GREEN = 'project-green/';
const STAMP = /^\d{8}T\d{6}Z$/;

/* `prefix` and the UTC time to the second: green/20261216T120000Z. */
const tagAt = (prefix, at = new Date()) => prefix + at.toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');

/* The tags of `prefix` in tagAt's form, newest first ([{ tag, sha }], sha the commit), from lines of `<sha> <ref>` as
   `git ls-remote --tags` and `git show-ref -d --tags` print them: an annotated tag's commit is its `^{}` line. */
function tagsOf(out, prefix) {
  const at = new Map();
  for (const l of String(out || '').split('\n').filter(Boolean)) {
    const [sha, ref = ''] = l.trim().split(/\s+/), name = ref.replace(/^refs\/tags\//, ''), tag = name.replace(/\^\{\}$/, '');
    if (ref.startsWith('refs/tags/') && tag.startsWith(prefix) && STAMP.test(tag.slice(prefix.length)) && (name !== tag || !at.has(tag))) at.set(tag, sha);
  }
  return [...at].map(([tag, sha]) => ({ tag, sha })).sort((a, b) => b.tag.localeCompare(a.tag));
}

/* The time a tag names, in ms, or null where it is not of tagAt's form. */
const timeOf = (tag) => { const m = /(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)(\d\d)Z$/.exec(tag); return m ? Date.UTC(+m[1], m[2] - 1, +m[3], +m[4], +m[5], +m[6]) : null; };

module.exports = { GREEN, PROJECT_GREEN, tagAt, tagsOf, timeOf };
