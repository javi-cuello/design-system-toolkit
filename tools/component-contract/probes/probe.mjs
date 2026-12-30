#!/usr/bin/env node
/*
 * The Figma facts' probes (figma-facts.json): each `<fact id>.mjs` beside this file builds its fact's smallest case in
 * a fresh Figma file through the Desktop Bridge, reads back what Figma did, holds it to the fact's claim, and removes
 * what it made. This file runs them: it waits while a round trip draws, starts a bridge service of this checkout's own
 * for the run (eval.mjs startService), runs each probe in the probe file on a
 * page of its own (removed after, whatever happened), and prints the Figma version beside each verdict.
 *
 *   node tools/component-contract/probes/probe.mjs [<fact id> …] --file <fileKey> [--record]
 *
 * The probe file: a blank design file kept for probes and written by nothing else, open in the Figma app with the
 * Desktop Bridge running, named by its key: a file is never picked by its name, which any file can have. --record writes each probe's run into its fact (probe, probed: { result, figma, on }); a fact
 * a probe does not hold to its claim is recorded so and its status left for a person to change. Run it again after
 * every Figma release: test-figma-facts.mjs warns on a fact probed under an older Figma than the newest run here.
 *
 * The Figma version: the desktop app's (its bundle on macOS, CFBundleShortVersionString); the plugin API says none.
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { probeRefusal } from '../../shared/draw-target.mjs';
import { answer } from '../../shared/output.mjs';
const { tokenFor } = createRequire(import.meta.url)('../../snapshot/version.cjs');

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const FACTS = path.join(HERE, '..', 'figma-facts.json');

/* The Figma desktop app's version, or null where it cannot be read (not macOS, not installed there). */
export function figmaVersion({ read = (p) => execFileSync('plutil', ['-extract', 'CFBundleShortVersionString', 'raw', p], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }) } = {}) {
  if (process.platform !== 'darwin') return null;
  for (const p of ['/Applications/Figma.app/Contents/Info.plist', path.join(process.env.HOME || '', 'Applications/Figma.app/Contents/Info.plist')]) {
    try { const v = read(p).trim(); if (/^\d+(\.\d+)*$/.test(v)) return v; } catch { /* not there */ }
  }
  return null;
}

/* Two versions compared part by part: <0, 0, >0. */
export const compareVersions = (a, b) => {
  const x = String(a).split('.').map(Number), y = String(b).split('.').map(Number);
  for (let i = 0; i < Math.max(x.length, y.length); i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) - (y[i] || 0);
  return 0;
};

/* A round trip drawing (eval.mjs --project / --projects with --draw, run by node): probes draw nothing while one does. A
   run that reads in Chrome or reports (--self, --second, --causes) uses no Figma file: waiting on those, run all day by
   parallel fronts, held a probe for over twenty minutes (2026-12-17). */
export const drawingIn = (line) => /^\S*node\S*\s.*\beval\.mjs\s+--projects?\b.*\s--draw\b/.test(line);
export const drawing = () => execFileSync('ps', ['-eo', 'args='], { encoding: 'utf8' }).split('\n').some(drawingIn);

/* The probe ids: every `<id>.mjs` here but this file. */
export const probeIds = () => fs.readdirSync(HERE).filter((n) => n.endsWith('.mjs') && n !== 'probe.mjs').map((n) => n.slice(0, -4)).sort();

/* The code a probe runs, wrapped: a page of its own made first, `page` given to the probe's code, and the page removed
   after whatever happened; what the code returned, or its error as { error }. */
export const wrapped = (id, code) => `
const page = figma.createPage(); page.name = ${JSON.stringify(`probe: ${id}`)};
try { return await (async () => { ${code}\n })(); }
catch (e) { return { error: String(e && e.message || e) }; }
finally { page.remove(); }`;

/* Why no probe runs in a file, or null: never a project's own (draw-target.mjs). */
const refusal = async (key) => { const no = await probeRefusal(key, { token: tokenFor(null, null) }); return no && `refused: ${no}`; };

/* The probe file opened for a run, once no round trip draws: { exec(id, code), stop() }. */
export async function openProbeFile(fileKey) {
  for (let said = false; drawing(); await new Promise((ok) => setTimeout(ok, 5000))) if (!said) { said = true; console.log('a round trip is drawing: waiting for it to end'); }
  const { startService } = await import('../eval.mjs');
  const { figmaExec } = await import('../../figma-audit/services.mjs');
  const svc = await startService();
  return {
    // (each probe waits again: a round trip may have started since the last)
    exec: async (id, code) => { for (; drawing(); await new Promise((ok) => setTimeout(ok, 5000))); return figmaExec(svc, fileKey, wrapped(id, code), 60000, { does: 'writes' }); },
    stop: () => svc.stop(),
  };
}

async function main(argv) {
  const ids = argv.filter((a, i) => !a.startsWith('--') && argv[i - 1] !== '--file');
  const fileArg = argv.includes('--file') ? argv[argv.indexOf('--file') + 1] : null, record = argv.includes('--record');
  const known = probeIds(), unknown = ids.filter((x) => !known.includes(x));
  if (unknown.length) { console.error(`no probe for ${unknown.join(', ')}: probes are ${known.join(', ')}`); return 2; }
  const run = ids.length ? ids : known;
  if (!fileArg || fileArg.startsWith('--')) { console.error('name the probe file by its key: --file <fileKey>, a blank design file kept for probes'); return 2; }
  const no = await refusal(fileArg); if (no) { console.error(no); return 2; }
  const figma = figmaVersion();
  if (!figma) { console.error('the Figma desktop app\'s version cannot be read here: a probe\'s result is kept with the version it ran under'); return 2; }
  const probes = await openProbeFile(fileArg);
  try {
    const on = new Date().toISOString().slice(0, 10), results = {};
    let failed = 0;
    for (const id of run) {
      const p = await import(pathToFileURL(path.join(HERE, `${id}.mjs`)).href);
      let seen, verdict;
      try { seen = await probes.exec(id, p.code); } catch (e) { seen = { error: e.message }; }
      if (seen && seen.error) verdict = { holds: false, said: `the probe failed: ${seen.error}` };
      else { try { verdict = p.holds(seen); } catch (e) { verdict = { holds: false, said: `the probe's check failed: ${e.message}` }; } }
      if (!verdict.holds) failed++;
      results[id] = { result: `${verdict.holds ? 'holds' : 'does not hold'}: ${verdict.said}`, figma, on };
      console.log(`${verdict.holds ? 'holds' : 'DOES NOT HOLD'}  ${id}  (Figma ${figma}, ${on})\n  ${verdict.said}`);
      if (process.env.PROBE_VERBOSE) await answer(seen);
    }
    if (record) {
      const store = JSON.parse(fs.readFileSync(FACTS, 'utf8'));
      for (const [id, r] of Object.entries(results)) {
        const f = store.facts.find((x) => x.id === id);
        if (!f) { console.error(`${id}: no such fact in figma-facts.json`); failed++; continue; }
        f.probe = `tools/component-contract/probes/${id}.mjs`; f.probed = r;
      }
      fs.writeFileSync(FACTS, JSON.stringify(store, null, 2) + '\n');
      console.log(`recorded ${Object.keys(results).length} probe run(s) in figma-facts.json`);
    }
    return failed ? 1 : 0;
  } finally { await probes.stop(); }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === (() => { try { return fs.realpathSync(process.argv[1]); } catch { return null; } })()) process.exit(await main(process.argv.slice(2)));
