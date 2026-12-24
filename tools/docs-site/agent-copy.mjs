// What a built site says to agents beyond its pages, written by build.mjs once
// Astro has succeeded: each page's Markdown beside its HTML, and in
// api/index.json what the data was built from. tools/project-check's agentCopy
// gate reads a copied api/ with the same `apiFiles`, so a copy and a build are
// compared by one rule.
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, sep } from 'node:path';
import { spawnSync } from 'node:child_process';
import { decode, textOf } from '../system-mcp/page-text.mjs';

const under = (dir, ext) => readdirSync(dir, { recursive: true, withFileTypes: true }).filter((f) => f.isFile() && f.name.endsWith(ext))
  .map((f) => join(f.parentPath, f.name).slice(join(dir, sep).length).split(sep).join('/')).sort();
// an object's keys in one order, whoever wrote it: the same data is the same text
const canonical = (_, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1))) : v);
const sha = (text) => createHash('sha256').update(text).digest('hex');

/**
 * Each file of an api/ folder and its content's hash, in path order. JSON is hashed as data, so a copy a formatter
 * re-indented or re-ordered is the same; index.json without its `snapshot` block, which says where the data came from.
 */
export function apiFiles(api) {
  return new Map(under(api, '.json').map((f) => {
    const text = readFileSync(join(api, f), 'utf8');
    let data; try { data = JSON.parse(text); } catch { return [f, sha(text)]; } // broken JSON differs from any that reads
    if (f === 'index.json') delete data.snapshot;
    return [f, sha(JSON.stringify(data, canonical))];
  }));
}
/** One hash over every api file: it moves only when the data does. */
export const apiHash = (api) => sha([...apiFiles(api)].map((f) => f.join(' ')).join('\n'));

/** What a project's repo is at: its commit when the tree is that commit, else null and `tree` saying why. */
export function builtFrom(repo) {
  // (git is asked about this folder, whatever a hook's variables name: under GIT_DIR, -C would read the hook's repo)
  const env = { ...Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^GIT_(DIR|WORK_TREE|INDEX_FILE|COMMON_DIR|OBJECT_DIRECTORY|PREFIX)$/.test(k))), LC_ALL: 'C' };
  const head = spawnSync('git', ['-C', repo, 'rev-parse', '--short', 'HEAD'], { encoding: 'utf8', env });
  // git's own words are not published (they name this machine's folders): only whether it said there is no repo
  if (head.status !== 0) return { commit: null, tree: /not a git repository/.test(head.stderr || '') ? 'in no git repo' : 'commit not read' };
  // the whole repo: the site reads tokens, previews and icons outside the project's folder too
  const at = head.stdout.trim(), status = spawnSync('git', ['-C', repo, 'status', '--porcelain', '--untracked-files=normal'], { encoding: 'utf8', env });
  if (status.status !== 0) return { commit: null, tree: `at ${at}, its changes not read` };
  return !status.stdout.trim() ? { commit: at, tree: `at ${at}` } : { commit: null, tree: `at ${at} with uncommitted changes` };
}

const TWIN = /<link rel="alternate" type="text\/markdown" href="([^"]*)"/;
/**
 * Writes the copy into a built site. A page gets its Markdown when its head links one (layouts/Base.astro): that
 * leaves out the pages drawn by script, and the Storybook and previews copied in, which are not this site's pages.
 * llms.txt then lists each page it does not link already.
 */
export function writeAgentCopy(site, from) {
  const index = join(site, 'llms.txt');
  const listed = readFileSync(index, 'utf8'), others = [];
  for (const f of under(site, '.html')) {
    const html = readFileSync(join(site, f), 'utf8');
    const href = (html.match(TWIN) || [])[1];
    if (!href) continue;
    writeFileSync(join(site, f.replace(/\.html$/, '.md')), `${textOf(html)}\n`);
    const title = decode((html.match(/<title>([^<]*)<\/title>/) || [])[1] || href);
    if (!listed.includes(`](${href})`)) others.push(`- [${title.replace(/[\\[\]]/g, '\\$&')}](${href})`);
  }
  if (others.length) writeFileSync(index, `${listed.trimEnd()}\n\n## Other pages\n\n${others.join('\n')}\n`);
  const api = join(site, 'api'), at = join(api, 'index.json'), data = JSON.parse(readFileSync(at, 'utf8'));
  Object.assign(data.snapshot, from, { hash: apiHash(api) });
  writeFileSync(at, JSON.stringify(data, null, 1));
}
