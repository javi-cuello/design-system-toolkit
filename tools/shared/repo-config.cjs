'use strict';
/*
 * A repo's snapshot.config.json, read one way by every tool that needs it.
 *
 * Seven commands read it with a bare readFileSync, so a repo without one, or a
 * folder named by mistake, met an ENOENT stack, and a file with a stray comma
 * was reported by projects.cjs as missing. Here the two are told apart and each
 * said in a sentence: `readRepoConfig` returns `{ config }` or `{ error }` for a
 * caller that goes on (projects.cjs locate), `repoConfig` says the error under
 * the tool's name and exits 2 for a command that cannot.
 */
const fs = require('fs');
const path = require('path');

const FILE = 'snapshot.config.json';

function readRepoConfig(repo) {
  const file = path.join(repo, FILE);
  let text;
  try { text = fs.readFileSync(file, 'utf8'); } catch (e) {
    if (e.code === 'ENOENT' || e.code === 'ENOTDIR') return { missing: true, file, error: `no ${FILE} in ${repo}: a project repo carries one, and node tools/project-check/init.mjs --repo ${repo} writes one` };
    return { file, error: `${file} cannot be read: ${e.message}` };
  }
  let config;
  try { config = JSON.parse(text); } catch (e) { return { file, error: `${file} is not valid JSON: ${e.message}` }; }
  if (!config || typeof config !== 'object' || Array.isArray(config)) return { file, error: `${file} is not a JSON object` };
  return { file, config };
}

function repoConfig(repo, tool) {
  const r = readRepoConfig(repo);
  if (r.error) { console.error(`${tool}: ${r.error}`); process.exit(2); }
  return r.config;
}

/* The trailers a repo's own hooks want on a commit the land makes in it (`commitTrailers`, name → value; land.mjs):
   { trailers: [[name, value]] }, or { why } where git would not read one, or it is one the land writes itself. */
const LANDS_OWN = ['toolkit', 'built'];
function commitTrailers(config) {
  const t = config.commitTrailers === undefined ? {} : config.commitTrailers;
  if (!t || typeof t !== 'object' || Array.isArray(t)) return { why: 'commitTrailers is not an object of trailer names and their values' };
  for (const [name, value] of Object.entries(t)) {
    if (!/^[A-Za-z0-9][A-Za-z0-9-]*$/.test(name)) return { why: `commitTrailers names "${name}", which git reads as no trailer: letters, digits and hyphens` };
    if (LANDS_OWN.includes(name.toLowerCase())) return { why: `commitTrailers names "${name}", which the land writes itself` };
    if (typeof value !== 'string' || !value.trim() || /[\r\n]/.test(value)) return { why: `commitTrailers gives "${name}" no value of one line` };
  }
  return { trailers: Object.entries(t).map(([name, value]) => [name, value.trim()]) };
}

module.exports = { FILE, readRepoConfig, repoConfig, commitTrailers };
