#!/usr/bin/env node
// figma-screens-audit — scripts/session.mjs
// The screens audit run from a session: prints one script for the Figma bridge's execute tool (figma_execute), the
// probes (figma-components-audit scripts/probes.js), what a screen may set inside a placed component
// (tools/shared/overrides.mjs) and this skill's screens.js, unchanged, as Audit lite embeds them.
// The session passes the printed script to the tool and judges what it returns (SKILL.md, *Judging screen rows*).
//
//   node skills/figma-screens-audit/scripts/session.mjs [--exempt "Cover,Archive"] [--selection] [--library <fileKey>]…
//
//   --exempt     page names the walk leaves out: the project's exemptPages, from its context document; without it,
//                the house default (standards/audit-settings.json), as Audit lite uses with no document
//   --selection  walk only the screens the current selection covers (a screen, a layer in one, a section); a page
//                is everything on it selected. Nothing it covers walks every screen.
//   --library    a source library's file key, once per source (components, icons, patterns): its published
//                components, sets, text styles and variables read over REST, so a part from any other library is
//                named (screen-foreign). Without one, only the parts that are the file's own (screen-local). Published
//                variables are refused on a plan without them: said, and only variables go unjudged then.
//
// The script returns { audited, screens, names, pages, failed, scope }: audited is one entry per screen with
// candidates, in the audit's shape ({ set, id, page, candidates }); scope says whether a selection scoped it.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { inlined } from '../../../tools/shared/overrides.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../../..');

// the house's exempt pages, the one list Audit lite also falls back to
export const houseExempt = () => JSON.parse(fs.readFileSync(path.join(ROOT, 'standards/audit-settings.json'), 'utf8'))['audit-defaults'].pages.exemptPages;

/* A source library's published keys over REST: { components, variables, styles, unread: [{ kind, why }] }. */
export async function publishedKeys(fileKeys, { token, fetch: send = globalThis.fetch } = {}) {
  const out = { components: [], variables: [], styles: [], unread: [] };
  const get = async (u) => { const r = await send(`https://api.figma.com/v1/${u}`, { headers: { 'X-Figma-Token': token } }); if (!r.ok) throw new Error(`${r.status}`); return (await r.json()).meta || {}; };
  for (const k of fileKeys) {
    const read = async (kind, u, list) => { try { out[kind].push(...list(await get(u)).map((x) => x.key)); } catch (e) { out.unread.push({ kind, why: `${k} ${u.split('/').pop()} (${e.message})` }); } };
    await read('components', `files/${k}/components`, (m) => m.components || []);
    await read('components', `files/${k}/component_sets`, (m) => m.component_sets || []);
    await read('styles', `files/${k}/styles`, (m) => m.styles || []);
    await read('variables', `files/${k}/variables/published`, (m) => Object.values(m.variables || {}));
  }
  return out;
}

export function sessionScript({ exempt = houseExempt(), selection = false, sources = null } = {}) {
  createRequire(import.meta.url)(path.join(ROOT, 'skills/figma-components-audit/scripts/probes.js'));
  const factory = globalThis.__FCA_PROBES_FACTORY;
  if (typeof factory !== 'function') throw new Error('probes.js did not register its factory');
  const screens = fs.readFileSync(path.join(HERE, 'screens.js'), 'utf8');
  const OVERRIDES_FILE = path.join(ROOT, 'tools/shared/overrides.mjs');
  return [
    `const FCA = (${factory.toString()})();`,
    inlined(fs.readFileSync(OVERRIDES_FILE, 'utf8'), 'OVERRIDES'),
    `const S = (function (FCA) {\n${screens}\n})(FCA);`,
    `const exempt = ${JSON.stringify(exempt)};`,
    // a selection the walk does not reach (a library's frame, an exempt page) scopes nothing, and says so
    selection
      ? 'const sel = await S.selected(figma.currentPage.selection, exempt);\nconst only = sel.screens.map((s) => s.id);'
      : 'const sel = null, only = [];',
    `const out = await S.run(exempt, only, ${JSON.stringify(sources)});`,
    "return Object.assign(out, { scope: only.length ? { screens: sel.screens.map((s) => s.name), dropped: sel.dropped } : { whole: true, dropped: sel ? sel.dropped : [] } });",
  ].join('\n');
}

if (process.argv[1] && fs.realpathSync(fileURLToPath(import.meta.url)) === fs.realpathSync(path.resolve(process.argv[1]))) {
  const args = process.argv.slice(2);
  const fail = (why) => { console.error(why); process.exit(2); };
  /** @type {string|undefined} */ let value;
  let selection = false, given = false;
  const libraries = [];
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '--selection') { selection = true; continue; }
    if (a === '--library') { const k = args[++i]; if (!k || k.startsWith('--')) fail('--library needs a file key'); libraries.push(k); continue; }
    if (a === '--exempt' || a.startsWith('--exempt=')) {
      if (given) fail('--exempt is given once');
      given = true;
      if (a !== '--exempt') { value = a.slice('--exempt='.length); continue; }
      value = args[++i];
      if (value === undefined || value.startsWith('--')) fail('--exempt needs page names, comma-separated (--exempt= for none)');
      continue;
    }
    fail('unknown argument: ' + a);
  }
  const exempt = given ? String(value).split(',').map((s) => s.trim()).filter(Boolean) : houseExempt();
  let sources = null;
  if (libraries.length) {
    const token = createRequire(import.meta.url)(path.join(ROOT, 'tools/snapshot/version.cjs')).tokenFor(null, null);
    if (!token) fail('--library reads the library over REST, and this machine has no Figma token: bin/set-key figma');
    const got = await publishedKeys(libraries, { token });
    // (what could not be read is left unjudged, said: an empty list would name every part foreign)
    for (const u of got.unread) console.error(`not read, so its kind is not judged: ${u.why}`);
    sources = {};
    for (const k of ['components', 'variables', 'styles']) if (!got.unread.some((u) => u.kind === k)) sources[k] = got[k];
  }
  process.stdout.write(sessionScript({ exempt, selection, sources }) + '\n');
}
