#!/usr/bin/env node
/*
 * Does every project's built Parity › Visual page (<project home>/site/parity/visual/index.html) hold the rules a
 * person set for it on 2026-10-06, and say every gap its parity report holds?
 *
 *   node tools/docs-site/check-parity-pages.mjs     exit 0: every built page holds; 1: a problem, each on its own line
 *
 * It reads a project's live built site and report, its own state (a report newer than the site the service last built,
 * an unreadable report), so bin/check runs it as a warning, never a failure: one project's state never blocks a toolkit
 * land (toolkit-standard §D 6). test-parity-pages.mjs runs this script on a fixture root. TOOLKIT_PROJECTS_ROOT moves
 * the root, as for every contract read.
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const { homes } = createRequire(import.meta.url)('../snapshot/projects.cjs');

/* One project's built pages, judged: { lines, problems, checked } (checked false: no page, or no table yet, said). */
function project(label, home) {
  const out = { lines: [], problems: [], checked: false };
  const f = path.join(home, 'site', 'parity', 'visual', 'index.html');
  if (!fs.existsSync(f)) return out;
  const html = fs.readFileSync(f, 'utf8');
  // a page with no table of differences has nothing to hold to these rules: said, not counted
  if (!/<table class="table diffs"/.test(html)) { out.lines.push(`-- ${label}: its Visual page has no table yet (no code audit run), so nothing was checked there`); return out; }
  out.checked = true;
  const fail = (what) => out.problems.push(`${label}: ${what}`);
  const tables = [...html.matchAll(/<table class="table diffs"[^>]*>([\s\S]*?)<\/table>/g)].map((m) => m[1]);
  const rows = tables.flatMap((t) => [...t.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)].map((m) => m[1]).filter((r) => /<td/.test(r)));
  // the row's header cell (What) and its data cells, in column order
  const cells = (r) => [...r.matchAll(/<t[hd][^>]*>([\s\S]*?)<\/t[hd]>/g)].map((m) => m[1]);
  const text = (h) => h.replace(/<[^>]+>/g, '').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
  if (rows.some((r) => /\b(rgba?|color)\(/.test(text(r)))) fail('a colour in the tables is written as rgb(), rgba() or color()');
  // a differing row's Code cell: the value, then the token or text style it uses, or why there is none
  const differing = rows.filter((r) => /Code differs|Code looks the same/.test(r));
  // a second line with words in it, not a line break alone
  const bare = differing.filter((r) => { const c = cells(r)[3] || ''; return !/<br[^>]*>\s*<span[^>]*>[^<\s][^<]*/.test(c) && !/>0<\/code>/.test(c); });
  if (bare.length) fail(`${bare.length} of ${differing.length} differing code values say no token, text style or why there is none: ${bare.map((r) => text(cells(r)[0])).join(', ')}`);
  // the rule as built: the five data columns share one width, Details is narrower than it
  // the page's own CSS and the stylesheets it links, as the browser reads them
  const site = path.join(home, 'site');
  const linked = [...html.matchAll(/<link[^>]+rel="stylesheet"[^>]+href="\/([^"]+\.css)"/g)].map((m) => path.join(site, m[1])).filter((x) => fs.existsSync(x));
  const css = [html, ...linked.map((x) => fs.readFileSync(x, 'utf8'))].join('\n').replace(/\[data-astro-cid-[^\]]+\]/g, '');
  // the last rule naming the column itself (not a descendant of it) and its own inline-size, as the browser applies it
  const widths = Object.fromEntries(['what', 'where', 'design', 'code', 'verdict', 'details'].map((k) => [k, ([...css.matchAll(new RegExp(`\\.diffs__${k}(?=[\\s,{])[^{]*\\{[^}]*?(?<![\\w-])inline-size:\\s*([\\d.]+)%`, 'g'))].pop() || [])[1]]));
  if (!(['what', 'where', 'design', 'code', 'verdict'].every((k) => widths[k] && widths[k] === widths.what) && widths.details && +widths.details < +widths.what)) fail(`not five columns of one width and a narrower Details (${JSON.stringify(widths)})`);
  if (/values-dialog[\s\S]*?<mark/.test(html)) fail('the values dialog marks something on Parity');
  // nothing left out of the comparison goes unsaid: each gap the report holds is a row on the page
  const reportFile = path.join(home, 'parity', 'report.json');
  let gaps = 0;
  if (fs.existsSync(reportFile)) {
    try { gaps = Object.values(JSON.parse(fs.readFileSync(reportFile, 'utf8')).components || {}).filter((c) => !c.draft && !c.error).reduce((n, c) => n + (c.notCompared || []).length, 0); }
    catch (e) { gaps = null; fail(`its parity report does not parse (${e.message}), so the values not compared were not counted`); }
  }
  // rows that read the same are one row with a count, so the page's rows and counts add up to the report's
  const shownGaps = [...html.matchAll(/<tr[^>]*>(?:(?!<\/tr>)[\s\S])*?>Not compared<(?:(?!<\/tr>)[\s\S])*?<\/tr>/g)].reduce((n, m) => n + (+((m[0].match(/×(\d+)/) || [])[1] || 1)), 0);
  if (gaps !== null && shownGaps !== gaps) fail(`${shownGaps} values not compared on the page, ${gaps} in the report (a report newer than the built site, or a row missing)`);
  if (/labelText|valueText|titleText/.test(html)) fail('a combination lists a text prop');
  // one wording on every Parity page: a difference is said of the code against Figma, a thing one side has alone is
  // "Only in Figma" or "Only in code"; the retired words read as comparing both ways
  const retired = /\b(Not in code|Missing in code|Same on screen|Named differently|Code has more|Code lacks it|Code adds it)\b/;
  const pages = ['', 'overview', 'tokens', 'properties', 'visual'].map((p) => path.join(home, 'site', 'parity', p, 'index.html')).filter((x) => fs.existsSync(x));
  const stale = pages.filter((x) => retired.test(fs.readFileSync(x, 'utf8').replace(/<script[\s\S]*?<\/script>/g, '')));
  if (stale.length) fail(`a Parity page uses a retired verdict word: ${stale.map((x) => path.relative(home, x)).join(', ')}`);
  out.lines.push(`   ${label}: ${rows.length} rows, ${differing.length} differing, ${gaps ?? '?'} not compared, ${pages.length} pages`);
  return out;
}

export function checkProjects() {
  const all = homes();
  const out = { lines: [], problems: [], checked: 0 };
  for (const { name, home } of all) {
    const r = project(name, home);
    out.lines.push(...r.lines); out.problems.push(...r.problems); if (r.checked) out.checked++;
  }
  return out;
}

const self = (() => { try { return fs.realpathSync(fileURLToPath(import.meta.url)) === fs.realpathSync(process.argv[1]); } catch { return false; } })();
if (self) {
  const r = checkProjects();
  for (const l of r.lines) console.log(l);
  if (!r.checked) console.log('skip: no project has a built Parity page with a table, so no page was checked');
  for (const p of r.problems) console.log(p);
  console.log(`${r.checked} built Parity pages checked, ${r.problems.length} problems`);
  process.exit(r.problems.length ? 1 : 0);
}
