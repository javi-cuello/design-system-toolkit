#!/usr/bin/env node
// Lists the Figma reference kits: the files in the maintainer's Figma folder,
// read live so a kit added to the folder is read without an edit here.
// The folder is named off the repo (skill-standard §A clause D): FIGMA_REFERENCE_FOLDER,
// else the first line of ~/Projects/toolkit-state/figma-reference-folder (a folder
// link or its number). The token is the machine's Figma token (FIGMA_TOKEN, else
// ~/.config/figma/token); listing a folder needs its `folders:read` scope
// (Figma's v2 folders endpoint; v1 projects:read is deprecated and no longer offered).
// Prints JSON: [{ key, name }], one per file, for Figma's cloud server to read by key.
import { readFileSync, realpathSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { homedir } from 'node:os';
import { join } from 'node:path';

export function folderId(text) {
  const m = String(text || '').trim().match(/(?:folder\/)?(\d+)\s*$/) || String(text || '').match(/folder\/(\d+)/);
  return m ? m[1] : null;
}

function readOr(path) { try { return readFileSync(path, 'utf8'); } catch { return ''; } }

export async function listKits({ folder, token, fetchImpl = fetch }) {
  if (!folder) return { error: 'no folder: set FIGMA_REFERENCE_FOLDER or write the folder link to ~/Projects/toolkit-state/figma-reference-folder' };
  if (!token) return { error: 'no Figma token: bin/set-key figma' };
  const r = await fetchImpl(`https://api.figma.com/v2/folders/${folder}/files`, { headers: { 'X-Figma-Token': token } });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !Array.isArray(j.files)) {
    const scope = /scope/i.test(j.err || j.message || '') ? ': the token lacks folders:read; make one with it and run bin/set-key figma' : '';
    return { error: `Figma refused the folder (${r.status})${scope}` };
  }
  return { kits: j.files.map(f => ({ key: f.key, name: f.name })) };
}

if (process.argv[1] && (() => { try { return realpathSync(process.argv[1]); } catch { return null; } })() === fileURLToPath(import.meta.url)) {
  const folder = folderId(process.env.FIGMA_REFERENCE_FOLDER || readOr(join(homedir(), 'Projects/toolkit-state/figma-reference-folder')).split('\n')[0]);
  const token = createRequire(import.meta.url)('../../../tools/snapshot/version.cjs').tokenFor();
  const out = await listKits({ folder, token });
  if (out.error) { console.error(`reference-kits: ${out.error}`); process.exit(1); }
  console.log(JSON.stringify(out.kits, null, 1));
}
