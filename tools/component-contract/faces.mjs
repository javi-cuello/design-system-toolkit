/*
 * The project's own faces, read from its stylesheets, for the self reading's page (siteFiles serves them) and its faces
 * check (served.mjs facesMissing). Apart from site.mjs, whose closure keys the self drawings (GENERATOR): the faces
 * reach a reading only as the files served, which the read cache keys by their bytes, so a change to how they are read
 * redraws no component and reads none cold where the faces come out the same (report 23c3d2bb).
 */
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';

/* A sheet's text with its comments taken out (a space each), a Sass line comment too where `sass`, in one pass that steps
   over strings and url()s, so a comment's marks inside one are kept. */
export function withoutComments(text, sass = false) {
  return text.replace(new RegExp(String.raw`"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|url\(\s*(?:"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|[^)]*)\s*\)|\/\*[\s\S]*?\*\/${sass ? '|\\/\\/[^\\n]*' : ''}`, 'gi'), (m) => (m.startsWith('/*') ? ' ' : m.startsWith('//') ? '' : m));
}
/* The project's own faces, served to the page from the project and never from the machine (code-standard 35): every
   @font-face rule in its stylesheets (snapshot.config.json's paths.stylesheets, where the docs site takes them too),
   each url() read from where the browser resolves it, beside the stylesheet that is served: a plain CSS sheet is served
   as itself; a Sass sheet (often a partial in a folder of its own) is compiled into `served`, and Sass leaves a url() as
   written, so it resolves against that sheet, never the partial. A root-relative url() is read from `publicDir`
   (paths.public). Each file is served under fonts/ by its content's hash; an indented-syntax (.sass) rule is read as the
   braces one. Refused, by sheet and rule: a local() source (a face of this machine's under that name), a rule with no
   url() source, a remote source, a file outside the project (`root`) or not there, Sass inside a rule, a Sass sheet's
   relative url() with no served sheet known, an @font-face not taken apart, and a sheet with no rule of its own that
   imports another (not followed). Returns { css, files }, siteFiles' `faces`. Tested by test-faces.mjs. */
export function projectFaces(stylesheets = [], { root = null, publicDir = null, served = null } = {}) {
  const files = {};
  let css = '';
  for (const sheet of stylesheets) {
    const sass = /\.s[ac]ss$/i.test(sheet);
    const indented = /\.sass$/i.test(sheet), raw = fs.readFileSync(sheet, 'utf8');
    const text = indentedFaces(withoutComments(indented ? indentedComments(raw) : raw, sass), indented);
    const rules = [...text.matchAll(/@font-face\s*\{[^}]*\}/g)].map(([r]) => r);
    if (rules.length < (text.match(/@font-face\b/g) || []).length) throw new Error(`${sheet}: an @font-face not written as one plain block, so not read: write each as @font-face { … } (in .sass, its declarations indented under it)`);
    if (!rules.length && /@(import|use|forward)\b/.test(text)) throw new Error(`${sheet}: holds no @font-face of its own and imports another sheet, which is not followed: list the sheet that holds the faces in paths.stylesheets`);
    // (a relative url() resolves beside the sheet the browser loads)
    const from = sass ? served && path.dirname(served) : path.dirname(sheet);
    for (const rule of rules) {
      const no = (why) => { throw new Error(`${sheet}: an @font-face ${why}: ${rule.replace(/\s+/g, ' ')}`); };
      if (/\blocal\s*\(/i.test(rule)) no('with a local() source draws whatever this machine installed under that name; serve the file by url() alone');
      if (/#\{|\$[\w-]/.test(rule)) no('written with Sass cannot be served as written; write it as plain CSS');
      if (!/\bsrc\s*:[^;}]*\burl\(/i.test(rule)) no('has no url() source, so no file of the project\'s draws it');
      css += `${rule.replace(/url\(\s*(['"]?)([^'")]+)\1\s*\)/g, (_, __, u) => {
        if (/^data:/i.test(u)) return `url("${u}")`;
        if (/^([a-z][\w+.-]*:|\/\/)/i.test(u)) no(`names ${u}, which is not the project's to serve`);
        const at = decodeURIComponent(u.split(/[?#]/)[0]);
        if (at.startsWith('/') && !publicDir) no(`names ${u}, a path from the site's root, and the project states no paths.public to find it in`);
        if (!at.startsWith('/') && !from) no(`names ${u}, which resolves against the stylesheet this Sass is compiled into, and the project states none: name it in snapshot.config.json's styles.compiled`);
        const file = at.startsWith('/') ? path.join(publicDir, at) : path.resolve(from, at);
        const rel = root && path.relative(root, file);
        if (root && (rel.startsWith('..') || path.isAbsolute(rel))) no(`names ${u}, which is outside the project (${file})`);
        let bytes; try { bytes = fs.readFileSync(file); } catch { no(`names ${u}, which is not at ${file}${sass ? ` (beside ${served}, the stylesheet it is compiled into)` : ''}`); }
        const name = `fonts/${createHash('sha1').update(bytes).digest('hex').slice(0, 16)}${path.extname(file).toLowerCase()}`;
        files[name] = bytes;
        return `url("${name}")`;
      })}\n`;
    }
  }
  return { css, files };
}
/* An indented-syntax sheet with its comments that start a line taken out: a `//` or a `/*` (closed or not) and every
   line indented under it, as Sass reads them; each kept as an empty line. */
function indentedComments(text) {
  const lines = text.split('\n');
  for (let i = 0; i < lines.length; i++) {
    const m = /^([ \t]*)\/[/*]/.exec(lines[i]);
    if (!m) continue;
    lines[i] = '';
    while (i + 1 < lines.length && (!lines[i + 1].trim() || /^[ \t]*/.exec(lines[i + 1])[0].length > m[1].length)) lines[++i] = '';
  }
  return lines.join('\n');
}
/* An indented-syntax sheet's @font-face blocks (the at-rule on a line of its own, its declarations indented under it)
   written as braces ones, so one reader takes both syntaxes; the rest of the sheet is kept as it is. */
function indentedFaces(text, indented) {
  if (!indented) return text;
  const lines = text.split('\n'), out = [];
  for (let i = 0; i < lines.length; i++) {
    const m = /^([ \t]*)@font-face[ \t]*$/.exec(lines[i]);
    if (!m) { out.push(lines[i]); continue; }
    const decls = [];
    while (i + 1 < lines.length && (!lines[i + 1].trim() || /^[ \t]*/.exec(lines[i + 1])[0].length > m[1].length)) { i++; if (lines[i].trim()) decls.push(lines[i].trim().replace(/;$/, '')); }
    out.push(`${m[1]}@font-face { ${decls.join('; ')}; }`);
  }
  return out.join('\n');
}
/* The stylesheet a project serves, the one its Sass is compiled into: snapshot.config.json's styles.compiled, else the
   output its own package.json scripts write with sass (`sass <entry> <out.css>` or `<entry>:<out.css>`, a line's
   commands split at `&`, `|` and `;`). `one`: refused where the scripts write more than one output (the sheet the faces
   are read from), else where they write into more than one folder (the folder a Sass url() resolves against). A
   snapshot.config.json that is not valid JSON is refused. Null where nothing says; never looked for elsewhere. */
export function servedSheet(repo, { one = false } = {}) {
  if (!repo) return null;
  const { config, error, missing } = createRequire(import.meta.url)('../shared/repo-config.cjs').readRepoConfig(repo);
  if (error && !missing) throw new Error(error);
  const S = (config && config.styles) || {};
  if (typeof S.compiled === 'string') return path.resolve(repo, S.compiled);
  let scripts = {};
  try { scripts = JSON.parse(fs.readFileSync(path.join(repo, 'package.json'), 'utf8')).scripts || {}; } catch { /* no build of its own */ }
  const outs = new Set();
  for (const cmd of Object.values(scripts)) for (const part of String(cmd).split(/[&|;]+/)) {
    const [bin, ...rest] = part.trim().split(/\s+/), args = rest.filter((x) => !x.startsWith('-'));
    if (!/(^|\/)sass$/.test(bin || '')) continue;
    for (const a of args) { const pair = /^[^:]+:(.+\.css)$/.exec(a); if (pair) outs.add(pair[1]); }
    if (args.length === 2 && /\.css$/.test(args[1]) && !args[0].includes(':')) outs.add(args[1]);
  }
  const dirs = new Set([...outs].map((o) => path.dirname(path.resolve(repo, o))));
  if (one ? outs.size > 1 : dirs.size > 1) throw new Error(`${repo}/package.json: its sass commands write more than one ${one ? 'stylesheet' : 'folder'} (${[...outs].join(', ')}), so which one is served is not known: name it in snapshot.config.json's styles.compiled`);
  return outs.size ? path.resolve(repo, [...outs][0]) : null;
}
/* A project's faces as its layout states them (projectFaces): its stylesheets, its repo, its public folder, and the
   stylesheet it serves (servedSheet), which a Sass sheet's url()s resolve against. A project that lists no stylesheets
   has its faces read from that served sheet itself, the one the site serves, as the browser reads them, so it needs no
   line of config for them; which sheet is said once a run, on stderr. With none found (or not built), none is served,
   and each text is refused at its render. */
const facesSaid = new Set();
export const facesOf = (where) => {
  const listed = where.paths.stylesheets || [], sass = listed.some((s) => /\.s[ac]ss$/i.test(s));
  const served = listed.length && !sass ? null : servedSheet(where.repo, { one: !listed.length });
  const sheets = listed.length ? listed : served && fs.existsSync(served) ? [served] : [];
  // (said once a run, by where it came from or why none was found)
  const said = !listed.length && (sheets.length ? `faces: read from ${served}, the stylesheet the site serves`
    : `faces: none served for ${where.repo || where.projectDir}: no paths.stylesheets, and ${served ? `the served stylesheet ${served} is not built` : 'no served stylesheet (no styles.compiled in snapshot.config.json, and no sass build script in package.json)'}`);
  if (said && !facesSaid.has(said)) { facesSaid.add(said); console.error(said); }
  return projectFaces(sheets, { root: where.repo || path.dirname(where.projectDir), publicDir: typeof where.paths.public === 'string' ? where.paths.public : null, served });
};
