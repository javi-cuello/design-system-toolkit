// AI readiness, design only: what an agent reading the Figma library (through
// Figma's MCP or this site) can learn about intent, measured from the stored
// snapshot alone, with no code to compare against: the facts no audit row
// carries (how current the snapshot is, published tokens described,
// deprecations that name a replacement), for the overview and the Tracker's
// Documentation page. What each component lacks is the audit's. The method
// and why these three: Research/ai-and-docs/machine-readable-design-systems.md, sections 7 and 8.
import { snapshot, meta, componentPages, collectionPages, isGap, isPrivateName } from './snapshot.js';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { deprecation, project } from './project.js';

// How current the reference is. Every other figure describes the library as
// it was when the snapshot was taken; Figma's own last edit, where the plugin
// recorded it, says whether the file has moved on since.
const takenAt = meta.snapshotAt || meta.snapshot || null;
export const freshness = {
  takenAt,
  days: takenAt ? Math.max(0, Math.floor((Date.now() - new Date(takenAt)) / 86400000)) : null,
  editedSince: meta.version ? Boolean(meta.version.editedSince) : null,
};

// Published variables with a description. A variable hidden from publishing
// is internal (the primitives behind the semantic layer) and a private one
// (`_`, figma-standard rule 8) is not for use, so neither is owed one; the
// ones a consumer, and so an agent, picks from are. The Foundations pages'
// own list, so the two agree on which variables exist.
export const tokenCollections = collectionPages.map((c) => {
  const col = snapshot.collections[c.name] || {};
  const hidden = new Set(col.hidden || []);
  const published = c.vars.filter((v) => !hidden.has(v.name) && !isPrivateName(v.name));
  const missing = published.filter((v) => !(col.descriptions || {})[v.name]);
  return { name: c.name, label: c.label, slug: c.slug, published: published.length, missing: missing.map((v) => v.name), remote: !!col.remote };
// (another library's collection, sent `remote`, is shown with the tokens but described in that library, not owed here)
}).filter((c) => c.published && !c.remote);
export const tokensPublished = tokenCollections.reduce((n, c) => n + c.published, 0);
export const tokensDescribed = tokensPublished - tokenCollections.reduce((n, c) => n + c.missing.length, 0);

// Deprecated components whose description names what replaces them
// (figma-standard rule 14: "Deprecated: use List instead." first). Without
// the replacement an agent that meets the old name has nowhere to go.
// The marks are the settings' (deprecatedMarker, deprecatedCategory, deprecatedNamePrefix), never the house's spelled here.
const esc = (x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const prefix = deprecation.namePrefix ? new RegExp('^_?' + esc(deprecation.namePrefix.trim()).replace(/ /g, '\\s*') + '\\s*') : null;
const bare = (name) => (prefix ? name.replace(prefix, '') : name);
const names = componentPages.flatMap((p) => p.components.map((c) => bare(c.name)));
const isDeprecated = (p, c) => Boolean((deprecation.category && (p.category || '').toLowerCase().includes(deprecation.category.toLowerCase()))
  || (deprecation.marker && c.name.includes(deprecation.marker)) || (deprecation.category && c.name.includes(deprecation.category)));
const replacement = (c) => {
  const text = c.guidance.purpose || '';
  if (!/\b(use|replaced by)\b/i.test(text)) return null;
  const self = bare(c.name);
  return names.filter((n) => n !== self && !isPrivateName(n) && new RegExp(`\\b${n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(text)).sort((a, b) => b.length - a.length)[0] || null;
};
export const deprecated = componentPages.flatMap((p) => p.components.filter((c) => isDeprecated(p, c)).map((c) => ({ page: p, name: c.name, unknown: isGap(c, 'description'), replacement: replacement(c) })));
export const deprecatedClear = deprecated.filter((d) => d.replacement).length;

// Agent runs: the one behavioural measure a design-only library has, an agent
// composing a screen from the library on a task that names no component
// (tools/skill-evals, Figma tasks). Every static figure above is an input to
// it, never a stand-in (research/ai-and-docs/measuring-agent-readiness.md).
// The last line per task, from the project's results file; none, and the page
// says it is not measured rather than showing a zero.
const tasksFile = project.doc ? join(dirname(project.doc), 'tests', 'evals', 'figma-tasks.json') : null;
const readJson = (f) => { try { return JSON.parse(readFileSync(f, 'utf8')); } catch { return null; } };
const tasks = tasksFile && existsSync(tasksFile) ? readJson(tasksFile) : null;
const resultsFile = tasks ? resolve(dirname(tasksFile), tasks.results || 'results.jsonl') : null;
const lines = resultsFile && existsSync(resultsFile)
  ? readFileSync(resultsFile, 'utf8').split('\n').filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter((l) => l && l.task && l.at)
  : [];
const lastOf = new Map();
for (const l of lines) if (!lastOf.has(l.task) || lastOf.get(l.task).at < l.at) lastOf.set(l.task, l);
export const agentRuns = {
  tasks: tasks && Array.isArray(tasks.tasks) ? tasks.tasks.length : 0,
  runs: lines.length,
  latest: [...lastOf.values()].sort((a, b) => (a.at < b.at ? 1 : -1)),
};

