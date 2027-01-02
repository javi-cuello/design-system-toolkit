#!/usr/bin/env node
// tools/claude-hooks/figma-calls.mjs: which of a session's own Figma calls reach the person, go back, or pass (report
// 713c8134). Run: node tools/claude-hooks/test-figma-calls.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { figmaCall, writesNamed } from './figma-calls.mjs';
import { sendRefusal } from '../shared/draw-target.mjs';
import * as judge from '../toolkit-check/figma-writes.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url)), SKILLS = path.join(HERE, '../../skills');
let n = 0;
const ok = (name, cond, got) => { n++; assert.ok(cond, `${name}${got === undefined ? '' : `\n  got: ${JSON.stringify(got)}`}`); console.log('ok', name); };
const facts = () => ({ registered: new Set(['PROD']), notScreens: new Set(['PROD']), scratches: new Set(['SCRATCH']), unread: [], toolkitLibraries: new Set() });
const ask = (name, input) => figmaCall(name, input, { refusal: (key) => sendRefusal(key, { does: 'writes', facts }), judge });
const USE = 'mcp__plugin_figma_figma__use_figma', RUN = 'mcp__figma-console__figma_execute', BRIDGE = 'mcp__figma-console__', OFFICIAL = 'mcp__plugin_figma_figma__';
const WRITE = "const n = await figma.getNodeByIdAsync('1:2'); n.name = 'x'; return n.id;", READ = "const n = await figma.getNodeByIdAsync('1:2'); return n.name;";

const prod = ask(USE, { fileKey: 'PROD', code: WRITE });
ok('a write in a file a project registers is put to the person, naming the write and the file', prod?.decision === 'ask' && /n\.name set/.test(prod.reason) && /PROD is a file a project registers/.test(prod.reason), prod);
ok('the same through the bridge, and through its figma_call', [ask(RUN, { fileKey: 'PROD', code: WRITE }), ask(`${BRIDGE}figma_call`, { tool: 'figma_execute', arguments: JSON.stringify({ fileKey: 'PROD', code: WRITE }) })].every((r) => r?.decision === 'ask'));
const N = "const n = await figma.getNodeByIdAsync('1:2'); ";
const forms = [`${N}n['name'] = 'x';`, `${N}n.set({ name: 'x' });`, "figma.currentPage.query('TEXT').set({ name: 'x' });", "figma.createAutoLayout('VERTICAL');", 'const { createFrame } = figma; createFrame();', `${N}const { remove } = n; remove();`,
  `${N}Reflect.set(n, 'name', 'x');`, `${N}n.fills = [];`, `${N}const f = (x) => { x.name = 'y'; }; f(n);`, `${N}for (const c of n.children) c.visible = false;`].map((code) => [code, ask(USE, { fileKey: 'PROD', code })?.decision]);
ok('each usual way to write one is seen', forms.every(([, d]) => d === 'ask'), forms);
ok('a file named among several, or by its address, is the file', ask(`${BRIDGE}figma_execute_across_files`, { fileKeys: ['SCRATCH', 'PROD'], code: WRITE })?.decision === 'ask' && ask(`${BRIDGE}figma_post_comment`, { fileUrl: 'https://www.figma.com/design/PROD/Name?node-id=1-2', message: 'x' })?.decision === 'ask');
ok('a read of it passes, and so does a write in a scratch file', ask(USE, { fileKey: 'PROD', code: READ }) === null && ask(USE, { fileKey: 'SCRATCH', code: WRITE }) === null);
const open = ask(RUN, { code: WRITE });
ok('a write that names no file goes back to name it: it would go to whichever is open', open?.decision === 'deny' && /fileKey/.test(open.reason) && /cannot be told a file: .*figma_execute/.test(ask(`${BRIDGE}figma_delete_node`, { nodeId: '1:2' })?.reason), open);
const TOOLS = Object.entries(JSON.parse(fs.readFileSync(path.join(HERE, 'figma-bridge-tools.json'), 'utf8')).tools), NAMES = { fileKey: 'SCRATCH', fileKeys: ['SCRATCH'], fileUrl: 'https://www.figma.com/design/SCRATCH/x' };
const wrong = TOOLS.filter(([t]) => t !== 'figma_call').flatMap(([t, [kind, ...takes]]) => {
  const at = (input) => ask(BRIDGE + t, { code: WRITE, ...input })?.decision, writes = !['read', 'session', 'file'].includes(kind);
  return at({}) === (writes ? (/_code_connect$/.test(t) ? 'ask' : 'deny') : undefined) ? Object.entries(NAMES).filter(([k, v]) => writes && at({ [k]: v }) !== (/_code_connect$/.test(t) ? 'ask' : takes.includes(k) ? undefined : 'deny')).map(([k]) => `${t} ${k}`) : [t];
});
ok('each tool of the bridge: one that reads passes, one that writes goes back, and only the input it reads is believed to name its file', TOOLS.length > 150 && !wrong.length, wrong);
ok('a tool of Figma\'s is known by its own name too, whatever its server is registered under', ask('mcp__design__use_figma', { fileKey: 'PROD', code: WRITE })?.decision === 'ask' && ask('mcp__design__generate_figma_design', { fileKey: 'PROD' })?.decision === 'ask' && ['figma-bridge', 'design-bridge'].every((s) => ask(`mcp__${s}__figma_delete_node`, { nodeId: '1:2' })?.decision === 'deny'));
ok('a tool the bridge has added since is judged by its name', ask(`${BRIDGE}figma_get_newly`, {}) === null && ask(`${BRIDGE}figma_make_newly`, { fileKey: 'SCRATCH' })?.decision === 'deny');
ok('code that is a text to show is no script', ask(`${BRIDGE}figjam_create_code_block`, { code: 'const a = 1;' })?.decision === 'deny');
ok('…and a read that names none passes', ask(RUN, { code: READ }) === null && ask(`${BRIDGE}figma_call`, { tool: 'figma_execute', arguments: JSON.stringify({ code: READ }) }) === null && ask(`${BRIDGE}figma_call`, { tool: 'figma_get_styles' }) === null);
ok('a tool with no code is judged by its name', ask(`${OFFICIAL}upload_assets`, { fileKey: 'PROD', count: 1 })?.decision === 'ask' && ask(`${BRIDGE}figma_set_text`, { nodeId: '1:2', text: 'x' })?.decision === 'deny'
  && ask(`${OFFICIAL}get_screenshot`, { fileKey: 'PROD', nodeId: '1:2' }) === null && ['list_open_files', 'take_screenshot', 'check_design_parity', 'find_usages', 'diff_versions', 'navigate'].every((t) => ask(`${BRIDGE}figma_${t}`, {}) === null) && ['figjam_get_board_contents', 'figjam_read_diagram', 'token_browser_refresh'].every((t) => ask(BRIDGE + t, {}) === null) && ask(`${OFFICIAL}create_new_file`, { name: 'x' }) === null);
ok('another server\'s tool is none of its business', ask('mcp__easel__chart', { fileKey: 'PROD', code: WRITE }) === null);
ok('code that cannot be read is never let by', (() => { try { ask(USE, { fileKey: 'PROD', code: 'const = ;' }); return false; } catch (e) { return e instanceof SyntaxError || /unexpected token/i.test(e.message); } })());
const kinds = (list) => list.map((f) => [f, writesNamed(fs.readFileSync(path.join(SKILLS, f), 'utf8'), judge).length > 0]);
const reads = kinds(['figma-components-audit/scanner/audit.js', 'figma-foundations-audit/scripts/foundations.js', 'figma-screens-audit/scripts/screens.js', 'figma-context-capture/scripts/pass-a-inventory.js', 'figma-file-diff/scripts/serialise.js']);
ok('the scripts of the read-only audits pass unasked', reads.every(([, w]) => !w), reads);
const writes = kinds(['figma-component-descriptions/scripts/apply.js', 'figma-doc-generator/scripts/describe-write.js', 'figma-screens-repair/scripts/repair.js', 'figma-tokens-examples/scripts/tokens-mapping.js']);
ok('the scripts that write are seen as writes', writes.every(([, w]) => w), writes);

const hook = (input) => spawnSync(process.execPath, [path.join(HERE, 'figma-calls.mjs')], { input, encoding: 'utf8' });
const said = (r) => JSON.parse(r.stdout || '{}').hookSpecificOutput;
const back = hook(JSON.stringify({ tool_name: RUN, tool_input: { code: WRITE } })), quiet = hook(JSON.stringify({ tool_name: RUN, tool_input: { code: READ } }));
ok('run as the hook, a write that names no file is refused in the form Claude Code reads, and a read is answered nothing', back.status === 0 && said(back)?.hookEventName === 'PreToolUse' && said(back).permissionDecision === 'deny' && quiet.status === 0 && quiet.stdout === '', [back, quiet]);
const broken = [hook('not json'), hook(JSON.stringify({ tool_name: USE, tool_input: { fileKey: 'PROD', code: 'const = ;' } }))];
ok('a call it cannot judge is put to the person, saying why', broken.every((r) => said(r)?.permissionDecision === 'ask' && /could not be judged/.test(said(r).permissionDecisionReason)), broken);
console.log(`${n}/${n} passed`);
