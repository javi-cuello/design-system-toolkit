/*
 * tools/shared/facts.mjs — the files that rest on how Figma or the browser works, and the stores those mechanics are
 * recorded in (toolkit-standard §D 14): the one notion the edit hook (hooks.mjs: the first change to such a file is
 * refused once until its store is opened), the commit hook (tools/claude-hooks/facts-read.mjs: a trailer's facts were
 * read) and the land's message scan (tools/toolkit-check/facts-unread.mjs: the trailer is there, and names facts that
 * exist) share.
 *
 *   KINDS                 → figma and browser: each its trailer key, its store and its citation prefix
 *   facing(rel, text)     → the kinds a toolkit file (repo-relative) rests on: [] for a test, a fixture, a document, or a
 *                           file neither names, calls nor cites; `text` is its content, where the caller has it
 *   trailerIds(value)     → the fact ids a trailer's value names; null for "none — <why>"; [] for a bare none
 *   settled(fact, facts)  → whether a run checked it, or it is `derived` and every fact its `from` names is settled
 *   node tools/shared/facts.mjs --count [--root <dir>]   the facts not settled, of all in the stores (toolkit-standard §D 0)
 *   candidate(rel)        → whether a path could face at all (a source file, no test), before its content is read
 *
 * Facing is decided by the path, for the files that encode a mechanic without calling the tool (the translation, its
 * stores and probes), and by the content, for any other that calls Figma's Plugin API or REST, drives Chrome, or cites
 * a fact: so a new script that reads Figma is held without this list knowing it. A test is not held: it measures a
 * fact, and the commit that adds a probe adds its fact (facts-unread.mjs). Written 2026-12-18, on the person's ruling
 * that anything involving Figma reads and feeds the Figma facts, and the code counterpart the browser facts, enforced.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { counting, countRoot, sayCount } from './count.mjs';

export const KINDS = {
  figma: {
    trailer: 'Figma-facts', store: 'tools/component-contract/figma-facts.json', cite: 'figma-fact',
    paths: /^(plugins\/[^/]+\/code\.[jt]s|tools\/snapshot\/spec\.cjs|tools\/shared\/cloud-draw\.mjs|tools\/component-contract\/((to-figma|(from-code|eval)(-[a-z]+)*|derive|geometry|offline-figma|oracle-figma|rest-[\w-]+|compare-rest-walk|stored-state|looks|lend|css|rules(-[a-z]+)*)\.(m|c)?js|probes\/.+\.(m|c)?js|figma-facts\.json))$/,
    // the Plugin API's root objects, a REST call, a route that runs plugin code (read in code, not comments)
    uses: /\bfigma\.(createFrame|createComponent|getNodeByIdAsync|currentPage|variables\.|root\b|loadAllPagesAsync|importComponent)|api\.figma\.com|\buse_figma\b|\bfigma_execute\b/,
  },
  browser: {
    trailer: 'Browser-facts', store: 'tools/component-contract/browser-facts.json', cite: 'browser-fact',
    paths: /^(tools\/shared\/cdp\.mjs|tools\/component-contract\/(((from-code|to-markup)(-[a-z]+)*|to-code|css|rules(-[a-z]+)*|oracle-dom)\.mjs|browser-facts\.json))$/,
    // a page driven from Node: the DevTools protocol, the toolkit's own driver
    // (a page's own script measuring itself, a panel's or the docs site's, is not held: it reads its own layout)
    uses: /\bRuntime\.evaluate\b|\bDOM\.getBoxModel\b|\/cdp\.mjs['"]/,
  },
};

const SOURCE = /\.(m|c)?[jt]s$|\.json$/;
// a citation, anywhere in the file, comments included; never the form a message or a README writes (`<id>`)
const cites = (k, text) => new RegExp(`\\b${KINDS[k].cite}[:](?!<id>)[ \\t]*[a-z0-9]`).test(text);
// the code alone, for the API's names: a comment that mentions a route runs nothing (best effort: a string holding // is cut)
const code = (text) => text.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/(^|[^:\\'"`])\/\/.*$/gm, '$1');
// a test, a fixture, a document, a dependency: none rests on a mechanic the way a reading or a drawing does
const NOT = /(^|\/)(test-[^/]*|[^/]*\.test\.[^/]+)$|(^|\/)(tests?|fixtures|vendor|node_modules|research|knowledge|_archive)\//;

/* whether a file could face at all, by its path alone: the scan reads a file's content only where it could */
export const candidate = (rel) => SOURCE.test(rel) && !NOT.test(rel);

export function facing(rel, text = '') {
  if (!candidate(rel)) return [];
  const json = rel.endsWith('.json'), bare = json ? '' : code(text);
  return Object.keys(KINDS).filter((k) => KINDS[k].paths.test(rel) || (!json && (KINDS[k].uses.test(bare) || cites(k, text))));
}

export function trailerIds(value) {
  const v = String(value || '').trim();
  // "none — <why>" (or "none - <why>"); a bare "none" names no facts and gives no why: it reads as empty
  if (/^none\s+[—–-]+\s*\S/i.test(v)) return null;
  if (/^none\b/i.test(v)) return [];
  // the ids stop where a note does: "alpha — relied on" names alpha
  return v.split(/\s+[—–]\s+|\s+--?\s+/)[0].replace(/\([^)]*\)/g, ' ').split(/[\s,;]+/).map((w) => w.replace(/^(figma|browser)-fact:/, '')).filter(Boolean);
}

/* `facts`: every fact of both stores, so one may follow from the other's; a fact that rests on itself is not settled. */
export function settled(fact, facts, under = []) {
  if (fact.status === 'checked') return true;
  if (fact.status !== 'derived' || !fact.from?.length || under.includes(fact.id)) return false;
  return fact.from.every((id) => { const f = facts.find((x) => x.id === id); return !!f && settled(f, facts, [...under, fact.id]); });
}

const isMain = (() => { try { return fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url)); } catch { return false; } })();
if (isMain) {
  if (!counting()) { console.error('usage: facts.mjs --count [--root <dir>]'); process.exit(2); }
  const root = countRoot(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'));
  const stores = Object.values(KINDS).map((k) => [k.store, JSON.parse(fs.readFileSync(path.join(root, k.store), 'utf8')).facts]);
  const all = stores.flatMap(([, facts]) => facts);
  // (a fact not settled gives no text: it is settled or found false, never only taken out)
  sayCount(stores.flatMap(([file, facts]) => facts.map((f) => (settled(f, all) ? { file, what: f.id, text: `"${f.id}"`, bad: 0 } : { file, what: f.id, bad: 1 }))));
}
