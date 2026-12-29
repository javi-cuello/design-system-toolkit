/*
 * tools/shared/privacy.cjs — what keeps a private project's label out of the public repo and a land's lines: the alias a
 * private project is named by, and the masking of what a line would otherwise carry of it (an origin's URL in git's
 * error, a copy's folder in a freeze's line, a held-out component's name in the reading gate's). Their one owner
 * (project separation review); node's own modules alone, so any module may load it. Tested by
 * component-contract/test-offline-figma.mjs (aliasKey), shared/test-machines.mjs (maskWhy),
 * component-contract/test-reading-gate.mjs (maskHeld), snapshot/test-judged-homes.mjs (maskUnder) and
 * toolkit-check/test-separation.mjs --privacy.
 */
const fs = require('fs');
const os = require('os');
const path = require('path');
const { createHmac, randomBytes } = require('crypto');

/* A library's name in a trailer, where its label must not be written: a private project's, since the repo is public
   and its commits name no project. `p-` and the first 8 hex of the label's HMAC-SHA256 under this machine's secret key
   (aliasKeyFile: created once, mode 600, never printed or committed), so the alias is stable here and cannot be
   confirmed by hashing a guessed label, as a plain sha1 could; the gate prints it. With no key and none to be made,
   it refuses: never a plain hash. The key is the person's, not the machine's: every machine they work on holds the main
   machine's copy (copied once, scp <main>:.toolkit/alias-key ~/.toolkit/alias-key, mode 600), or a trailer written on
   one never matches the alias another computes. TOOLKIT_ALIAS_KEY_FILE points the tests at a key of their own. */
const aliasKeyFile = () => process.env.TOOLKIT_ALIAS_KEY_FILE || path.join(os.homedir(), '.toolkit', 'alias-key');
const aliasKeys = new Map();
function aliasKey(file = aliasKeyFile()) {
  if (aliasKeys.has(file)) return aliasKeys.get(file);
  let key = null;
  try { key = fs.readFileSync(file, 'utf8').trim(); } catch (e) { if (e.code !== 'ENOENT') throw new Error(`the alias key ${file} could not be read (${e.code}): a library's alias needs it, and is never a plain hash`); }
  if (!key) {
    try {
      fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
      // written whole beside it, then linked into place: a second maker finds a key or none, never an empty file
      const made = `${file}.${process.pid}.${randomBytes(4).toString('hex')}`;
      try { fs.writeFileSync(made, randomBytes(32).toString('hex') + '\n', { mode: 0o600, flag: 'wx' }); fs.linkSync(made, file); } finally { fs.rmSync(made, { force: true }); }
    } catch (e) { if (e.code !== 'EEXIST') throw new Error(`no alias key at ${file}, and none could be made there (${e.code}): a library's alias needs it, and is never a plain hash`); }
    key = fs.readFileSync(file, 'utf8').trim();
  }
  // (a key another user can read can confirm a guess as a plain hash could)
  if ((fs.statSync(file).mode & 0o077) !== 0) throw new Error(`the alias key ${file} can be read beyond its owner (mode ${(fs.statSync(file).mode & 0o777).toString(8)}): chmod 600 it, then run again`);
  if (!/^[0-9a-f]{64}$/.test(key)) throw new Error(`the alias key ${file} is not 64 hex characters: remove it to have a new one made (the aliases in older trailers then change)`);
  aliasKeys.set(file, key);
  return key;
}
const aliasOf = (label) => `p-${createHmac('sha256', aliasKey()).update(label).digest('hex').slice(0, 8)}`;

/* git's error line with nothing in it that names the project: every URL, scp address (user@host:path), absolute
   path, host:port, *.git name, the origin's own URL and name, and the repo's folder and name, each said as <origin>.
   An https origin's line carries its URL, and the URL a private project's label. */
function maskWhy(line, repo = '', url = '') {
  const own = [url, repo, url && path.basename(url.replace(/\/+$/, '')).replace(/\.git$/, ''), repo && path.basename(repo)]
    .filter((x) => x && x.length >= 3).sort((a, b) => b.length - a.length);
  let out = String(line);
  for (const x of own) out = out.split(x).join('<origin>');
  return out
    .replace(/\b[a-z][a-z0-9+.-]*:\/\/[^\s'"`]+/gi, '<origin>')
    .replace(/\b[\w.-]+@[\w.-]+:[^\s'"`]*/g, '<origin>')
    .replace(/(^|[\s'"`(])(?:~|\.{0,2})\/[^\s'"`]*/g, '$1<origin>')
    .replace(/\b[\w.-]+\/[\w./-]*\.git\b\/?/g, '<origin>')
    .replace(/\b[\w-]+(?:\.[\w-]+)+(?::\d+)?\b/g, (h) => (/^\d+(\.\d+)?$/.test(h) ? h : '<origin>'))
    .replace(/(?:[\w.-]+\/)*(?:<origin>[/.:\w-]*)+/g, '<origin>');
}

/* `text` with every folder under `root` (a copy's own, a multi-system `<repo>`, _repos/<label> for a repo routed
   outside it) said as `<a copy>`, punctuation after it kept, and `root` itself as `<the frozen root>`, both spellings of
   a /private path alike: a copy's folder carries its label (PS5). */
function maskUnder(text, root) {
  const at = [...new Set([root, root.replace(/^\/private(?=\/)/, '')])];
  const esc = (d) => d.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  let out = String(text);
  for (const r of at) out = out.replace(new RegExp(`${esc(r)}/(?:_repos/)?[^/\\s]*[^/\\s.,;:'"\`)\\]]`, 'g'), '<a copy>');
  for (const r of at) out = out.split(r).join('<the frozen root>');
  return out;
}

/* `line` with each held-out component's name (panel.mjs readHeldOut), whole, said as `a held-out component`: a name
   inside a longer one kept. */
const maskHeld = (line, held = []) => held.reduce((l, c) => l.replace(new RegExp(`(?<![\\w-])${c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\w-])`, 'g'), 'a held-out component'), line);

module.exports = { aliasKeyFile, aliasKey, aliasOf, maskWhy, maskUnder, maskHeld };
