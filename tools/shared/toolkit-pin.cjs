/*
 * tools/shared/toolkit-pin.cjs — the toolkit commit a project pins (`toolkitPin` in its snapshot.config.json, PS4): its
 * one reader and writer, and the one judge of what a pin is: a full commit, as pin.mjs writes it (a short one, a tag or
 * a branch name would move or be read two ways). pin.mjs sets it and hands off to it, land.mjs leaves a pinned project's
 * contracts alone, trial.cjs lets a pinned copy write only a project that pins it, upgrade-notices.mjs points a judged
 * copy at the commit it judges; each reads it through pinOf, so a pin that is not a full commit is judged one way by all.
 * Node's own modules alone, so pin.mjs may load it before its hand-off. Tested by project-check/test-pin.mjs.
 */
const fs = require('fs');
const path = require('path');

const CONFIG = 'snapshot.config.json';

const FULL = /^[0-9a-f]{40}$/;

/* A config's pin, judged: null where none is named, { sha } for a full commit, or { pin, why } for one set but not a
   full commit (`pin` trimmed, as written; `why` to say after the project's name). */
function pinFrom(config) {
  const pin = config && typeof config.toolkitPin === 'string' ? config.toolkitPin.trim() : '';
  if (!pin) return null;
  return FULL.test(pin) ? { sha: pin } : { pin, why: `pins toolkit "${pin}", not a full commit` };
}

/* The pin the repo or folder `dir` names, as pinFrom judges it, or null (no config, none named, or a config that does
   not parse). */
function pinOf(dir) {
  try { return pinFrom(JSON.parse(fs.readFileSync(path.join(dir, CONFIG), 'utf8'))); } catch { return null; }
}

/* The nearest folder at or above `dir` holding a config (a store lies inside its project), or null. */
function configAbove(dir) {
  for (let d = dir; d !== path.dirname(d); d = path.dirname(d)) if (fs.existsSync(path.join(d, CONFIG))) return d;
  return null;
}
/* The pin that folder names, as pinOf, or null. */
const pinAbove = (dir) => { const d = configAbove(dir); return d && pinOf(d); };

/* The config `file` with its pin set to `sha`, the rest and its indent and final newline kept. */
function writePin(file, sha) {
  const text = fs.readFileSync(file, 'utf8'), indent = (text.match(/\n([ \t]+)"/) || [, '  '])[1];
  fs.writeFileSync(file, JSON.stringify({ ...JSON.parse(text), toolkitPin: sha }, null, indent) + (text.endsWith('\n') ? '\n' : ''));
}

module.exports = { CONFIG, pinFrom, pinOf, configAbove, pinAbove, writePin };
