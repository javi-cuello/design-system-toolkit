/*
 * tools/shared/toolkit-pin.cjs — the toolkit commit a project pins (`toolkitPin` in its snapshot.config.json, PS4): its
 * one reader and writer. pin.mjs sets it and hands off to it, land.mjs leaves a pinned project's contracts alone,
 * trial.cjs lets a pinned copy write only a project that pins it, upgrade-notices.mjs points a judged copy at the commit
 * it judges. Node's own modules alone, so pin.mjs may load it before its hand-off. Tested by project-check/test-pin.mjs.
 */
const fs = require('fs');
const path = require('path');

const CONFIG = 'snapshot.config.json';

/* The pin the repo or folder `dir` names, trimmed, or null (no config, none named, or a config that does not parse). */
function pinIn(dir) {
  try { const c = JSON.parse(fs.readFileSync(path.join(dir, CONFIG), 'utf8')); return c && typeof c.toolkitPin === 'string' && c.toolkitPin.trim() ? c.toolkitPin.trim() : null; } catch { return null; }
}

/* The pin of the nearest folder at or above `dir` holding a config (a store lies inside its project), or null. */
function pinAbove(dir) {
  for (let d = dir; d !== path.dirname(d); d = path.dirname(d)) if (fs.existsSync(path.join(d, CONFIG))) return pinIn(d);
  return null;
}

/* The config `file` with its pin set to `sha`, the rest and its indent and final newline kept. */
function writePin(file, sha) {
  const text = fs.readFileSync(file, 'utf8'), indent = (text.match(/\n([ \t]+)"/) || [, '  '])[1];
  fs.writeFileSync(file, JSON.stringify({ ...JSON.parse(text), toolkitPin: sha }, null, indent) + (text.endsWith('\n') ? '\n' : ''));
}

module.exports = { CONFIG, pinIn, pinAbove, writePin };
