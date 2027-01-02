#!/usr/bin/env node
/*
 * tools/claude-hooks/figma-bridge-tools.mjs <figma-console-mcp's folder> — records what the bridge's tools are, for
 * figma-calls.mjs: each tool's kind, by the bridge's own table, and the inputs that name the file it goes to, by the
 * schema it registers. Run it on a new release, found under ~/.npm/_npx, and read what moved.
 *
 * The bridge is never started: its registering functions are called with a server that only notes what it is given. A
 * tool registered elsewhere, in its main file, has no schema read: one that writes is refused here, by name.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { KEEPS } from './figma-calls.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url)), home = process.argv[2] && path.resolve(process.argv[2]);
if (!home || !fs.existsSync(path.join(home, 'dist/core/tool-annotations.js'))) { console.error("usage: figma-bridge-tools.mjs <figma-console-mcp's folder>"); process.exit(2); }
const core = path.join(home, 'dist/core'), load = (f) => import(pathToFileURL(f)), { version } = JSON.parse(fs.readFileSync(path.join(home, 'package.json'), 'utf8'));
const { TOOL_KINDS } = await load(path.join(core, 'tool-annotations.js')), takes = new Map();
/* What stands for everything else a registering function is handed: whatever is asked of it, itself, but that this is the
   bridge as a Mac runs it (its Code Connect tools are not registered elsewhere). */
const any = new Proxy(function () { return any; }, { get: (_, k) => (k === Symbol.toPrimitive ? () => '' : k === 'then' ? undefined : k === 'isRemoteMode' ? false : any) });
const note = (name, schema) => { takes.set(name, Object.keys(schema?.shape ?? schema ?? {}).filter((k) => /^file(?:Key|Keys|Url)$/.test(k))); return any; };
const server = new Proxy({}, { get: (_, k) => (k === 'registerTool' ? (name, { inputSchema } = {}) => note(name, inputSchema) : k === 'tool' ? (name, ...rest) => note(name, rest.find((r) => r && typeof r === 'object')) : k === 'then' ? undefined : any) });
for (const f of fs.readdirSync(core, { recursive: true }).filter((x) => x.endsWith('.js')).sort()) {
  if (!/registerTool|\.tool\(/.test(fs.readFileSync(path.join(core, f), 'utf8'))) continue;
  for (const [name, fn] of Object.entries(await load(path.join(core, f)))) if (/^register/.test(name) && typeof fn === 'function') try { await fn(server, any, any, any, any, any); } catch (e) { console.error(`${f} ${name}: ${e.message}`); }
}
const names = Object.keys(TOOL_KINDS).sort(), blind = names.filter((n) => !takes.has(n)), unknown = blind.filter((n) => !KEEPS.has(TOOL_KINDS[n]));
if (unknown.length) { console.error(`no schema read for a tool that writes: ${unknown.join(', ')}`); process.exit(1); }
const head = { by: 'tools/claude-hooks/figma-bridge-tools.mjs', on: new Date().toISOString().slice(0, 10), from: `figma-console-mcp ${version}`, checkedBy: 'tools/claude-hooks/test-figma-calls.mjs "each tool of the bridge"' };
fs.writeFileSync(path.join(HERE, 'figma-bridge-tools.json'), `{\n "recorded": ${JSON.stringify(head)},\n "tools": {\n${names.map((n) => `  ${JSON.stringify(n)}: ${JSON.stringify([TOOL_KINDS[n], ...(takes.get(n) || [])])}`).join(',\n')}\n }\n}\n`);
console.log(`${names.length} tools of figma-console-mcp ${version}; no schema read for these, which write in no file: ${blind.join(', ')}`);
process.exit(0); // (a module of the bridge may keep a timer)
