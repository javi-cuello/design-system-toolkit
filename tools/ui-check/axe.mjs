#!/usr/bin/env node
/*
 * tools/ui-check/axe.mjs — axe-core's WCAG A and AA rules, run on rendered pages in
 * the headless browser the parity engine already drives (tools/shared/cdp.mjs).
 *
 *   node tools/ui-check/axe.mjs <url> [<url> …] [--disable <rule,rule>] [--allow <regex>]
 *
 * Each page is checked in the light and the dark colour scheme. Exit 0 clean, 1 violations, 2 a page that could
 * not be checked, a page that crashed as it ran included (trouble.mjs).
 *
 * axe-core is vendored in vendor/ at a pinned version and injected into the
 * page under test, never loaded by a project: it is a test instrument, so a
 * project gains no dependency by calling this. Its rules cover what a script
 * can decide about accessibility — names, roles, contrast, landmarks, ARIA
 * validity; tools/ui-check/check.mjs holds pages to design-standard, and neither
 * replaces looking at the page with a screen reader.
 *
 * `--disable` turns off a rule for a run, for a finding a project has ruled
 * on; the caller says which and why, beside the call.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { launch, newPage, attach, navigate, call, findChrome, media } from '../shared/cdp.mjs';
import { crashed, crashNote, allowFrom } from './trouble.mjs';

import { realpathSync } from 'node:fs';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const AXE = fs.readFileSync(path.join(HERE, 'vendor/axe.min.js'), 'utf8');
const CHROME = findChrome();
// WCAG 2.2 A and AA as axe tags them; best-practice rules are left out,
// because they are advice and this exit code blocks a push
export const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

/* In the page: run axe and return its violations as plain data. */
async function run(tags, disabled) {
  const rules = Object.fromEntries(disabled.map((id) => [id, { enabled: false }]));
  const r = await window.axe.run(document, { runOnly: { type: 'tag', values: tags }, rules, resultTypes: ['violations'] });
  // a contrast failure carries its measured pair, so a reader sees the colours without re-running it
  const pair = (n) => { const m = /contrast of ([\d.]+) \(foreground color: (#\w+), background color: (#\w+)/.exec(n.failureSummary || ''); return m ? ` (${m[1]}:1, ${m[2]} on ${m[3]})` : ''; };
  return r.violations.map((v) => ({ id: v.id, impact: v.impact, help: v.help, targets: v.nodes.map((n) => n.target.flat().join(' ') + pair(n)) }));
}

/* The same run as a page function another runner can call on its own tab
   (tools/parity/pages.mjs's axe gate): axe injected, then run, in one call. */
/* axe on one part of a page (tools/parity/ax.mjs, a component): the source to inject once, and a page function that
   runs the WCAG A and AA rules, and the rules `also` names, on what `scope` selects: [{ id, targets }], each target
   { element, said }: the element itself, inside a shadow root too, null where axe holds none (a frame's), and axe's own
   selector for it. `AXE_VERSION` keys a kept answer (the file is 500 kB; its first line
   names the version). */
export const AXE_SOURCE = AXE;
export const AXE_VERSION = AXE.slice(0, 40).match(/axe v([\d.]+)/)[1];
export async function axeScoped(scope, tags, also) {
  const ids = [...new Set([...window.axe.getRules(tags).map((r) => r.ruleId), ...also])];
  const r = await window.axe.run(scope, { runOnly: { type: 'rule', values: ids }, resultTypes: ['violations', 'incomplete'], elementRef: true });
  const of = (list) => list.map((v) => ({ id: v.id, targets: v.nodes.map((n) => ({ element: n.element || null, said: n.target.flat().join(' ') })) }));
  // (incomplete: what axe could not decide, contrast over an image, and a rule that threw: unmeasured, never met)
  return { violations: of(r.violations), incomplete: of(r.incomplete) };
}

/* axeStandards (the rule ids and roles a kb-facts pointer resolves in) is in axe-standards.mjs: it needs no Chrome,
   so the checks that read it do not wait for one. */
export const axeProbe = (disable = []) =>
  `async () => { ${AXE}\n; return (${run})(${JSON.stringify(TAGS)}, ${JSON.stringify(disable)}); }`;

export const SCHEMES = ['light', 'dark'];
/* A page's violations read in each scheme ([scheme, violations] pairs), as one list: one found in both is one entry, its
   help ending "(light, dark)". The same nodes in the other scheme: a contrast pair that differs there is kept beside the
   first, marked. */
export function bothSchemes(reads) {
  const seen = new Map();
  for (const [scheme, violations] of reads) for (const v of violations) {
    const key = v.id + '\n' + v.targets.map((t) => t.replace(/ \([\d.]+:1, .*\)$/, '')).join('\n');
    if (!seen.has(key)) { seen.set(key, { ...v, schemes: [scheme] }); continue; }
    const kept = seen.get(key); kept.schemes.push(scheme);
    kept.targets = kept.targets.map((t, i) => (v.targets[i] && v.targets[i] !== t ? `${t} · ${scheme}${v.targets[i].slice(v.targets[i].lastIndexOf(' ('))}` : t));
  }
  return [...seen.values()].map(({ schemes, ...v }) => ({ ...v, help: `${v.help} (${schemes.join(', ')})` }));
}

export async function axePages(urls, { disable = [], allow = null } = {}) {
  const browser = await launch({ chrome: CHROME });
  const results = [];
  try {
    const tab = await attach(await newPage(browser.endpoint));
    // each page in both colour schemes: run in the machine's own, a dark machine passed what failed in CI's light one
    // (2026-11-26, a done row's number on its tint), so neither is left to the machine
    for (const url of urls) {
      try {
        const reads = [];
        for (const scheme of SCHEMES) {
          await media(tab, { 'prefers-color-scheme': scheme });
          // a fresh load for each scheme: the same address with a #fragment would otherwise not reload, and a page that
          // reads matchMedia once at load would keep the first scheme
          await navigate(tab, 'about:blank');
          await navigate(tab, url, { until: 'networkIdle' });
          const broke = crashed(tab.trouble, allow);
          if (broke.length) throw new Error(crashNote(broke, 'while it loaded'));
          await tab.evaluate(AXE);
          reads.push([scheme, await call(tab, run, TAGS, disable)]);
          // late work that crashed after load (a lazy chunk, an effect after data) is caught once axe has run; unlike
          // check.mjs's tab switch, axe read the crashed page itself, so its violations are not kept
          const late = crashed(tab.trouble, allow);
          if (late.length) throw new Error(crashNote(late, 'after it loaded'));
        }
        results.push({ url, violations: bothSchemes(reads) });
      } catch (e) { results.push({ url, error: String(e.message || e).split('\n')[0] }); }
    }
  } finally { await browser.close(); }
  return results;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === (() => { try { return realpathSync(process.argv[1]); } catch { return null; } })()) {
  const args = process.argv.slice(2);
  const allow = allowFrom(args);
  const i = args.indexOf('--disable');
  const disable = i > -1 ? args.splice(i, 2)[1].split(',').filter(Boolean) : [];
  if (!args.length) { console.error('usage: node tools/ui-check/axe.mjs <url> [<url> …] [--disable <rule,rule>] [--allow <regex>]'); process.exit(2); }
  if (!fs.existsSync(CHROME)) { console.error(`no Chrome at ${CHROME}; set $CHROME`); process.exit(2); }
  const results = await axePages(args, { disable, allow });
  let n = 0, errors = 0;
  for (const r of results) {
    if (r.error) { console.log(`ERROR ${r.url}\n     ${r.error}`); errors++; continue; }
    console.log(`${r.violations.length ? 'RED  ' : 'ok   '}${r.url}`);
    for (const v of r.violations) {
      n++;
      console.log(`     ${v.id} (${v.impact}): ${v.help}`);
      for (const t of v.targets.slice(0, 5)) console.log(`       ${t}`);
      if (v.targets.length > 5) console.log(`       … ${v.targets.length - 5} more`);
    }
  }
  console.log(errors ? `${errors} page(s) could not be checked` : n ? `${n} violation(s)` : 'clean');
  // a page that could not be checked is never read as clean or as findings
  process.exit(errors ? 2 : n ? 1 : 0);
}
