#!/usr/bin/env node
/*
 * tools/claude-hooks/figma-calls.mjs — a session's own call to Figma through a connector, judged as a script's is
 * (report 713c8134). The toolkit's scripts pass two doors that ask draw-target.mjs sendRefusal; a connector's tool
 * passed neither, so a session could write in a project's production library and nothing said so.
 *
 *   a PreToolUse hook of its own, matcher mcp__.*[Ff]ig(ma|jam).* (README, Install): reads the call on stdin, answers
 *     nothing   a read, or a write in a file no project registers (a scratch file)
 *     ask       a write in a file a project registers: Claude Code puts it to the person, in auto mode too
 *     deny      a write that names no file: the bridge sends it to whichever file is open
 *
 * A call that carries code is a write where its code names one of Figma's own, a method that changes the file or a
 * property set (figma-writes.mjs, by the plugin typings). The toolkit's doors hold a read to more, that nothing in it is
 * unproven; held to that here, every read-only audit would be asked about. So what the judge
 * only calls unproven passes: a property set by a name worked out as the code runs (n[key] = …), by Object.assign or by
 * Object.defineProperty, and a method picked by such a name, as the audits do to records of their own; so does the connector's node.set called
 * any other way than on its node with one object. Any other call is judged by its tool: the bridge's by its own table
 * (figma-bridge-tools.json), another server's by its name, a write where it opens with no reading word. A branch has a key of its own, which no project registers, so a write there passes. What cannot be judged is
 * asked of the person, never let by. A tool is known for Figma's by its name or its server's: where neither holds figma
 * or figjam (upload_assets of a server renamed by hand), the matcher never sends it here.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/* What a tool with no code does, by the words its name opens with: these change nothing in a file. */
const READS = /^(?:figma_)?(?:get|search|list|download|export|create_session|send_feedback|whoami)(?:_|$)/;
/* The bridge's tools, as it registers them (figma-bridge-tools.mjs records them): { name: [kind, the inputs that name the file it goes to] }. One it has added
   since is judged by its name, and believed to take no file. */
const BRIDGE = JSON.parse(fs.readFileSync(new URL('figma-bridge-tools.json', import.meta.url), 'utf8')).tools;
export const KEEPS = new Set(['read', 'session', 'file']); // (`session`: the connection; `file`: a file of this machine)
/* Code Connect's writes go to the files its own links name, which no input tells (publish's fileKey only limits what it checks). */
const LINKS = /_code_connect$/;
/* The tools whose `code` is a script run in the file. */
const RUNS = /^(?:use_figma|figma_execute|figma_execute_across_files)$/;
const AT = /figma\.com\/\w+\/(?:\w+\/branch\/)?(\w+)/;

/* The writes a code names, by figma-writes.mjs unasked: its bare entries are Figma's own methods, `… set` a property,
   `? set` one by its name in brackets; a method taken out of its node, and a new maker the typings have not, are named too.
   An import alone is none: it brings in a library's part to look at, and what places it is a write of its own. */
export function writesNamed(code, { unasked, api }) {
  const { props } = api();
  return unasked(code, '', api()).map((w) => w.what).filter((w) => (/^\S+$/.test(w) && !/^figma\.(?:variables\.)?import\w+Async$/.test(w)) || props.has(/(\w+) set$/.exec(w)?.[1])
    || /^\? set$|^Reflect: | taken from what has it$|^figma\.create\w+: /.test(w)).map((w) => w.replace(/: not .*$/, ''));
}

/* What the hook answers for a call: null, or { decision: 'ask' | 'deny', reason }. `refusal(key)`: why a write in that
   file is not sent, or null (draw-target.mjs sendRefusal); `judge`: figma-writes.mjs. */
export function figmaCall(name, input, { refusal, judge }) {
  const [, server = '', tool = ''] = /^mcp__(.+?)__(.+)$/.exec(name) || [];
  if (!/[Ff]ig(?:ma|jam)/.test(name)) return null; // (the matcher's own question, of the server's name and the tool's)
  // (the bridge's figma_call runs the tool it names, its arguments written as JSON)
  if (tool === 'figma_call') return figmaCall(`mcp__${server}__${input.tool}`, typeof input.arguments === 'string' ? JSON.parse(input.arguments || '{}') : input.arguments || {}, { refusal, judge });
  // (only an input the tool reads is believed: it drops any other, and goes to the open file)
  const bridge = Object.hasOwn(BRIDGE, tool) || /^fig(?:ma|jam)_/.test(tool), [kind, ...takes] = bridge ? BRIDGE[tool] || [] : [null, 'fileKey'];
  const keys = takes.flatMap((k) => (k === 'fileUrl' ? AT.exec(input[k])?.[1] : input[k]) || []);
  const coded = RUNS.test(tool) && typeof input.code === 'string', does = coded ? writesNamed(input.code, judge).slice(0, 3) : (kind ? KEEPS.has(kind) : READS.test(tool)) ? [] : [tool];
  if (!does.length) return null;
  const call = `This Figma call writes (${does.join(', ')})`;
  if (bridge && LINKS.test(tool)) return { decision: 'ask', reason: `${call} to Code Connect, in the files its links name, which the call does not say. Allow it only if you asked for it.` };
  // (only the bridge, and code, go to the open file when none is named: any other tool without one is about no file)
  if (!keys.length) return coded || bridge ? { decision: 'deny', reason: `${call} and names no file, so it would go to whichever file is open, a production library too. ${takes.length ? `Name the file it is for, by ${takes.join(' or ')}` : 'This tool cannot be told a file: do the same with figma_execute, by its fileKey'} (figma_list_open_files lists the open ones).` } : null;
  const why = keys.map(refusal).find(Boolean);
  return !why ? null : { decision: 'ask', reason: `${call} in a project's own file. ${why.replace(/^refused: /, '').replace(/, unless the person asked.*$/, '')}. Allow it only if you asked for this change.` };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === (() => { try { return fs.realpathSync(path.resolve(process.argv[1])); } catch { return null; } })()) {
  let said;
  try {
    const { tool_name: name, tool_input: input } = JSON.parse(fs.readFileSync(0, 'utf8'));
    const { sendRefusal } = await import('../shared/draw-target.mjs');
    const judge = await import('../toolkit-check/figma-writes.mjs');
    said = figmaCall(name, input || {}, { refusal: (key) => sendRefusal(key, { does: 'writes' }), judge });
  } catch (e) { said = { decision: 'ask', reason: `This Figma call could not be judged (tools/claude-hooks/figma-calls.mjs: ${String(e?.message ?? e)}), so nothing says whether it writes in a project's own file.` }; }
  if (said) console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: said.decision, permissionDecisionReason: said.reason } }));
}
