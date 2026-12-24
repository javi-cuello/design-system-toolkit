// A built site's Markdown for agents, written by build.mjs once Astro has
// succeeded: each page's beside its HTML.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, sep } from 'node:path';
import { decode, textOf } from '../system-mcp/page-text.mjs';

const under = (dir, ext) => readdirSync(dir, { recursive: true, withFileTypes: true }).filter((f) => f.isFile() && f.name.endsWith(ext))
  .map((f) => join(f.parentPath, f.name).slice(join(dir, sep).length).split(sep).join('/')).sort();

const TWIN = /<link rel="alternate" type="text\/markdown" href="([^"]*)"/;
/**
 * Writes the copy into a built site. A page gets its Markdown when its head links one (layouts/Base.astro): that
 * leaves out the pages drawn by script, and the Storybook and previews copied in, which are not this site's pages.
 * llms.txt then lists each page it does not link already.
 */
export function writeAgentCopy(site) {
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
}
