/*
 * What the self reading's page runs beside the files it is served: the server (serveSite), and the check that the
 * project's faces draw its text (facesMissing, with the font tables it reads: fontTables, fontNames, cmapCovers; the
 * sources' bytes, sourceBytes; and the face match, faceFits, which line-box.mjs reads a text's face by too). Apart from
 * site.mjs, which builds those files: the read cache keys a page by this file and what it imports (read-cache.mjs
 * pageCodeFiles) and by the files' own bytes, so a change to how a file is built moves only the readings whose files
 * it changes (report 23c3d2bb). It imports nothing that builds a file.
 */
import http from 'node:http';
import path from 'node:path';
import zlib from 'node:zlib';
import { fontsAnswered } from '../parity/hosts.mjs';

/* Which characters a font's cmap table gives a glyph: a function of a code point, true where a Unicode subtable (platform
   0, or Windows' encodings 1 and 10) of format 4, 12 or 13 maps it to a glyph other than 0 (.notdef); null where the
   table has no such subtable, so nothing is known (OpenType cmap,
   https://learn.microsoft.com/en-us/typography/opentype/spec/cmap). Tested by test-faces.mjs. */
export function cmapCovers(cmap) {
  const cut = (at, len) => { if (at < 0 || at + len > cmap.length) throw new Error(`the cmap runs past its end (${at}+${len} of ${cmap.length} bytes)`); return cmap.subarray(at, at + len); };
  const subs = [];
  for (let i = 0, o = 4; i < cut(0, 4).readUInt16BE(2); i++, o += 8) {
    const r = cut(o, 8), platform = r.readUInt16BE(0), encoding = r.readUInt16BE(2), at = r.readUInt32BE(4);
    if (!(platform === 0 || (platform === 3 && (encoding === 1 || encoding === 10)))) continue;
    const format = cut(at, 2).readUInt16BE(0);
    if (format === 4) {
      const seg = cut(at, 14).readUInt16BE(6) / 2, u = (k, i2) => cut(at + 14 + (k * seg + (k ? 1 : 0)) * 2 + i2 * 2, 2).readUInt16BE(0);
      // (endCode, startCode, idDelta, idRangeOffset, each segCount long, a pad after endCode; a range offset counts from its own place)
      subs.push((cp) => {
        if (cp > 0xffff) return false;
        for (let i2 = 0; i2 < seg; i2++) {
          if (cp > u(0, i2)) continue;
          if (cp < u(1, i2)) return false;
          const off = u(3, i2), delta = u(2, i2);
          if (!off) return ((cp + delta) & 0xffff) !== 0;
          const g = cut(at + 14 + (3 * seg + 1) * 2 + i2 * 2 + off + 2 * (cp - u(1, i2)), 2).readUInt16BE(0);
          return g !== 0 && ((g + delta) & 0xffff) !== 0;
        }
        return false;
      });
    } else if (format === 12 || format === 13) {
      const n = cut(at, 16).readUInt32BE(12), groups = Array.from({ length: n }, (_, k) => { const g = cut(at + 16 + 12 * k, 12); return [g.readUInt32BE(0), g.readUInt32BE(4), g.readUInt32BE(8)]; });
      subs.push((cp) => groups.some(([a, b, g]) => cp >= a && cp <= b && (format === 13 ? g : g + cp - a) !== 0));
    }
  }
  return subs.length ? (cp) => subs.some((f) => f(cp)) : null;
}

// (a WOFF2's known tables by their index, W3C WOFF2 §5.1 Table 1: those read here, and the transformable ones, whose
// lengths are read otherwise)
const WOFF2_TAGS = { 0: 'cmap', 1: 'head', 2: 'hhea', 3: 'hmtx', 5: 'name', 6: 'OS/2', 10: 'glyf', 11: 'loca', 47: 'fvar' };

/* A font file's tables of those `want` names, by tag, from a TrueType or OpenType file, a WOFF (each table deflated) or a
   WOFF2 (one Brotli stream; only glyf, loca and hmtx are ever transformed, W3C WOFF2 §5.1, so none asked for here is);
   null for a file that is none of these, or a WOFF2 collection. Of a TrueType or OpenType collection (.ttc, .otc,
   header version 1.0 or 2.0) its first font's alone (fontNames says why). A table past the file's end throws. The one
   reader of a font file's tables: fontNames reads its names from them, line-box.mjs its line box. */
export function fontTables(buf, want) {
  const cut = (b, at, len) => { if (at < 0 || len < 0 || at + len > b.length) throw new Error(`a table or record runs past the end (${at}+${len} of ${b.length} bytes)`); return b.subarray(at, at + len); };
  const wanted = new Set(want), tag = buf.toString('latin1', 0, 4), tables = {};
  if (tag === 'wOFF') {
    for (let i = 0, o = 44; i < buf.readUInt16BE(12); i++, o += 20) {
      const t = buf.toString('latin1', o, o + 4), len = buf.readUInt32BE(o + 8), orig = buf.readUInt32BE(o + 12);
      if (wanted.has(t)) tables[t] = len < orig ? zlib.inflateSync(cut(buf, buf.readUInt32BE(o + 4), len), { maxOutputLength: orig }) : cut(buf, buf.readUInt32BE(o + 4), len);
    }
  } else if (tag === 'wOF2') {
    if (buf.toString('latin1', 4, 8) === 'ttcf') return null;
    let o = 48;
    const base128 = () => { let v = 0, b; do { b = cut(buf, o++, 1)[0]; v = v * 128 + (b & 127); } while (b & 128); return v; };
    const list = Array.from({ length: buf.readUInt16BE(12) }, () => {
      const flags = cut(buf, o++, 1)[0], known = flags & 63, t = known === 63 ? cut(buf, (o += 4) - 4, 4).toString('latin1') : WOFF2_TAGS[known] || '';
      const orig = base128(), v = flags >> 6, transformed = t === 'glyf' || t === 'loca' ? v !== 3 : v !== 0;
      return { t, len: transformed ? base128() : orig };
    });
    const total = list.reduce((n, x) => n + x.len, 0), data = zlib.brotliDecompressSync(cut(buf, o, buf.readUInt32BE(20)), { maxOutputLength: Math.min(total, buf.readUInt32BE(16)) });
    let at = 0;
    for (const x of list) { if (wanted.has(x.t)) tables[x.t] = cut(data, at, x.len); at += x.len; }
  } else if (tag === '\0\x01\0\0' || tag === 'OTTO' || tag === 'true' || tag === 'ttcf') {
    // (a collection's first font: its table directory at the header's first offset, its tables' offsets from the file's
    // start; a header of another version than 1.0 or 2.0, or a first font that is no TrueType or OpenType font, is none)
    const d = tag !== 'ttcf' ? 0 : ![0x10000, 0x20000].includes(cut(buf, 4, 4).readUInt32BE(0)) || !cut(buf, 8, 4).readUInt32BE(0) ? -1 : cut(buf, 12, 4).readUInt32BE(0);
    if (d < 0 || !['\0\x01\0\0', 'OTTO', 'true'].includes(cut(buf, d, 4).toString('latin1'))) return null;
    for (let i = 0, o = d + 12; i < cut(buf, d, 12).readUInt16BE(4); i++, o += 16) { const t = cut(buf, o, 16).toString('latin1', 0, 4); if (wanted.has(t)) tables[t] = cut(buf, buf.readUInt32BE(o + 8), buf.readUInt32BE(o + 12)); }
  } else return null;
  return tables;
}

/* The bytes an @font-face source names: a data: URL's own (base64, or each percent escape a byte and every other
   character its own), else the served file of that name (faces.mjs projectFaces' `files`); undefined where none is. */
export function sourceBytes(src, files) {
  const m = /^data:[^,]*?(;base64)?,(.*)$/s.exec(src);
  if (!m) return files ? files[src] : undefined;
  return m[1] ? Buffer.from(m[2], 'base64') : Buffer.from([...m[2].matchAll(/%([0-9a-f]{2})|[^]/gi)].map((c) => (c[1] ? parseInt(c[1], 16) : c[0].charCodeAt(0) & 255)));
}

/* Whether an @font-face rule's descriptors (`{ weight, style, stretch }`, each as written, `normal` where left out) serve
   text in a computed style (`{ 'font-weight', 'font-style', 'font-stretch' }`): its weight and stretch in the rule's
   ranges, its style by slants. The one face match: facesMissing holds a drawn font to it, line-box.mjs picks a text's
   face by it. */
const STRETCH = { 'ultra-condensed': 50, 'extra-condensed': 62.5, condensed: 75, 'semi-condensed': 87.5, normal: 100, 'semi-expanded': 112.5, expanded: 125, 'extra-expanded': 150, 'ultra-expanded': 200 };
const span = (v, num) => { const [a, b = a] = String(v).trim().split(/\s+/).map(num); return [a, b]; };
const pct = (v) => STRETCH[v] ?? parseFloat(v);
// (a style as normal, italic or an oblique's angles, a bare oblique 14deg: an oblique face that takes in 0deg serves
// upright text, any oblique face italic text (CSS Fonts 4 §5.2, italic falls back to oblique), an italic one an oblique
// past 0deg, an oblique face an oblique in its range)
const slant = (s) => { const [k, ...a] = String(s).trim().split(/\s+/); return k !== 'oblique' ? k : a.length ? span(a.join(' '), parseFloat) : [14, 14]; };
const slants = (face, want) => {
  const f = slant(face), w = slant(want), in_ = (x) => Array.isArray(f) && f[0] <= x && x <= f[1];
  return w === 'normal' ? f === 'normal' || in_(0) : w === 'italic' ? f === 'italic' || Array.isArray(f) : Array.isArray(w) ? in_(w[0]) || (f === 'italic' && w[0] > 0) || (f === 'normal' && w[0] === 0) : f === w;
};
export const faceFits = (r, cs) => { const [lo, hi] = span(r.weight, (x) => (x === 'normal' ? 400 : x === 'bold' ? 700 : +x)), [a, b] = span(r.stretch, pct), w = +cs['font-weight'], st = pct(cs['font-stretch']); return w >= lo && w <= hi && slants(r.style, cs['font-style']) && st >= a && st <= b; };

/* The names a font file gives itself, as Chrome reports a web font that drew (CSS.getPlatformFontsForNode's familyName
   and postScriptName): its family (name IDs 1 and 16), its PostScript names (6; and for a variable font, one with an
   fvar table, the variations prefix, 25, and each named instance's), each named instance's subfamily (`instances`), its
   axes' tags (`axes`), whether it is variable, and which characters it has a glyph for (`covers`, cmapCovers), from a TrueType or
   OpenType file, a WOFF (each table deflated) or a WOFF2 (one Brotli stream; name and fvar are never transformed, W3C
   WOFF2 §5); null for a file that is none of these, or a WOFF2 collection. Of a TrueType or OpenType collection
   (.ttc, .otc, header version 1.0 or 2.0) its first font's alone: the one Chrome draws from a collection served by
   @font-face, whatever the rule's weight or a fragment in its url, an index (#1) or a PostScript name (#PSName, RFC 8081
   §4.2) alike (all three probed 2026-11-29; projectFaces drops a fragment besides), so another member that drew came
   from elsewhere. Names are read where Unicode (platform 0, and
   Windows' encodings 0, 1 and 10, as UTF-16BE) or Mac Roman (1, 0, read as Latin-1); the rest is passed over. A file
   whose tables run past its end, or a count past its table, throws. Tested by test-faces.mjs. */
export function fontNames(buf) {
  const cut = (b, at, len) => { if (at < 0 || len < 0 || at + len > b.length) throw new Error(`a table or record runs past the end (${at}+${len} of ${b.length} bytes)`); return b.subarray(at, at + len); };
  const tables = fontTables(buf, ['name', 'fvar', 'cmap']);
  if (!tables) return null;
  const name = tables.name;
  if (!name) return null;
  const byId = new Map(), strings = name.readUInt16BE(4);
  for (let i = 0, o = 6; i < name.readUInt16BE(2); i++, o += 12) {
    const [platform, encoding, , id, len, off] = [0, 2, 4, 6, 8, 10].map((k) => name.readUInt16BE(o + k)), raw = cut(name, strings + off, len);
    const wide = platform === 0 || (platform === 3 && [0, 1, 10].includes(encoding));
    if (!(wide && len % 2 === 0) && !(platform === 1 && encoding === 0)) continue;
    if (!byId.has(id)) byId.set(id, new Set());
    byId.get(id).add(wide ? Buffer.from(raw).swap16().toString('utf16le') : raw.toString('latin1'));
  }
  const of = (...ids) => new Set(ids.flatMap((id) => [...(byId.get(id) || [])]));
  const names = { family: of(1, 16), ps: of(6), variable: !!tables.fvar, axes: [], instances: new Set(), covers: null };
  // (a cmap that cannot be read says nothing of its characters, never fails the names read before it)
  try { names.covers = tables.cmap ? cmapCovers(tables.cmap) : null; } catch { names.covers = null; }
  if (tables.fvar) {
    // (fvar: its axes, then its instances, each a PostScript name ID after its coordinates where the record has room)
    const f = tables.fvar, axesAt = f.readUInt16BE(4), axes = f.readUInt16BE(8), axisSize = f.readUInt16BE(10), count = f.readUInt16BE(12), size = f.readUInt16BE(14);
    for (let i = 0; i < axes; i++) names.axes.push(cut(f, axesAt + i * axisSize, 4).toString('latin1'));
    // (and each instance's subfamily name, first in its record: Chrome names a variable font drawn at an instance that
    // gives no PostScript name by its PostScript name, `_`, and that subfamily with its spaces as hyphens, Inter_Semi-Bold,
    // probed 2026-12-01)
    for (let i = 0, o = axesAt + axes * axisSize; i < count; i++, o += size) {
      const rec = cut(f, o, size);
      if (size >= 2) for (const x of of(rec.readUInt16BE(0))) names.instances.add(x);
      if (size >= 6 + 4 * axes) for (const x of of(rec.readUInt16BE(4 + 4 * axes))) names.ps.add(x);
    }
    for (const x of of(25)) names.ps.add(x);
  }
  return names;
}

/* What of the text inside `sel` a face the project does not serve drew, or a served face drew at a weight, style or
   stretch it does not have, each as `<family>: why, in <node>`. Chrome is asked what drew the text: CSS.getPlatformFontsForNode
   gives each platform font used, whether it is a web font (isCustomFont), its names and how many glyphs it drew
   (https://chromedevtools.github.io/devtools-protocol/tot/CSS/#method-getPlatformFontsForNode), for a text node that
   text exactly (an ellipsis, a hyphen at a break, a ::first-line in it included), for an element its own and some of
   its children's. Every node under `sel` is asked, shadow roots, form controls' insides and frames included
   (DOM.describeNode with pierce); one Chrome gives no node id is named as not known. Each font is said at the deepest
   nodes that report it: its text nodes, else an element none of whose
   descendants does (a marker, alt text). A font not the page's that drew a glyph anywhere is named. A web font is
   traced to the served @font-face rules (grouping rules and imported sheets included) of the node's stack whose file
   (`faces.files`, or a data: source, by fontNames) is that font, a variable one by its PostScript name and the axis
   values Chrome appends (`<name>_wght…`, seen in Chrome on macOS 2026-11-29), or at a named instance with no PostScript
   name of its own, its subfamily with spaces as hyphens (`<name>_Semi-Bold`, macOS; Linux gives `<name>` alone,
   2026-12-01), and their weight, style and stretch held
   to the text's: its element's, and each a ::first-line or ::first-letter of it or an ancestor sets otherwise. None
   of them fitting is a face the browser made up; some fitting and some not, none traced, or a file of no known names
   beside another, is refused as not known. A stack that starts with a generic family is named. Not seen: a served face
   drawing its .notdef (tofu) for a character it lacks. Runs on the page as it stands, a forced state held. Takes the
   tab (cdp.mjs attach) and the faces served (projectFaces); `own(text)` says a text node is the reader's own (a slot's
   stand-in), passed over. Tested by test-faces.mjs.
   A machine's face that drew a text holding a character no served face of its stack has a glyph for (by the files'
   cmaps, fontNames covers) is the project's fact, not the page's fault: its faces lack the glyph, and every browser
   then draws it in a face of the machine's (CSS Fonts 4 §5.2, system font fallback,
   https://www.w3.org/TR/css-fonts-4/#font-matching-algorithm). It is said apart, on the list's `lacks`, never in it.
   Its limit: the rest of that text drawn by the machine's face beside the lacking character (Chrome keeps a run's
   neighbours in one face) is taken in with it, unweighed. */
export async function facesMissing(tab, sel, faces, { own = () => false } = {}) {
  // (the faces the page asks for loaded, as every read waits for them (parity/hosts.mjs fontsAnswered: one still loading
  // after 5 s stops the read, as it would draw the fallback meanwhile), and layout brought up to date, a forced state's
  // included)
  await tab.evaluate('void document.documentElement.offsetHeight'); // (laid out first, so the faces its text asks for are asked)
  await fontsAnswered(tab, `the text under ${sel}`);
  await tab.evaluate('void document.documentElement.offsetHeight');
  const { result } = await tab.send('Runtime.evaluate', { expression: `document.querySelector(${JSON.stringify(sel)})` });
  if (result.subtype === 'null') throw new Error(`facesMissing: nothing on the page matches ${sel}`);
  // (a node id without fetching the document again where it was fetched, which drops forced states from the browser's record, shared/cdp.mjs releaseStates)
  const request = async () => (await tab.send('DOM.requestNode', { objectId: result.objectId })).nodeId;
  const top = (await request()) || (await tab.send('DOM.getDocument', { depth: 0 }), await request());
  const { node } = await tab.send('DOM.describeNode', { nodeId: top, depth: -1, pierce: true });
  const all = [];
  (function walk(n, owner) {
    all.push(Object.assign(n, { owner }));
    n.kids = [...(n.pseudoElements || []), ...(n.shadowRoots || []), ...(n.contentDocument ? [n.contentDocument] : []), ...(n.children || [])];
    for (const k of n.kids) walk(k, n.nodeType === 1 ? n : owner);
  })(node, null);
  const { nodeIds } = await tab.send('DOM.pushNodesByBackendIdsToFrontend', { backendNodeIds: all.map((n) => n.backendNodeId) });
  const label = (n, text = '') => `${n.pseudoType ? `::${n.pseudoType}` : n.localName}${text.trim() ? ` "${text.trim().slice(0, 24)}"` : ''}`;
  const missing = new Set(), lacks = new Set();
  all.forEach((n, i) => { n.nodeId = nodeIds[i]; if (!n.nodeId && (n.nodeType === 1 || n.nodeType === 3)) missing.add(`${n.nodeType === 3 ? label(n.owner, n.nodeValue) : label(n)}: Chrome gave it no node id, so what drew there is not known`); });
  const asked = all.filter((n) => n.nodeId && (n.nodeType === 1 || n.nodeType === 3) && (n.nodeType === 1 || n.owner.nodeId));
  const F = ['font-family', 'font-weight', 'font-style', 'font-stretch'];
  await Promise.all(asked.map(async (n) => {
    n.fonts = (await tab.send('CSS.getPlatformFontsForNode', { nodeId: n.nodeId })).fonts.filter((f) => f.glyphCount > 0);
    if (n.nodeType === 1) n.cs = Object.fromEntries((await tab.send('CSS.getComputedStyleForNode', { nodeId: n.nodeId })).computedStyle.filter((p) => F.includes(p.name) || p.name === '-webkit-text-security').map((p) => [p.name, p.value]));
  }));
  // (each font at the deepest nodes reporting it: a text node, or an element no descendant of which reports it; keyed
  // by the font alone, as an element's count takes in its children's glyphs at their own style, so a child bold in a
  // face served would be judged again at the element's weight)
  const key = (f) => [f.isCustomFont, f.familyName, f.postScriptName].join('\0');
  const at = (n) => (n.nodeType === 3 ? n.owner : n);
  (function below(n) { n.below = new Set(); for (const k of n.kids) { below(k); for (const x of [...(k.fonts || []).map(key), ...k.below]) n.below.add(x); } })(node);
  const drawn = asked.flatMap((n) => n.fonts.filter((f) => n.nodeType === 3 || !n.below.has(key(f))).map((f) => ({ at: at(n), text: n.nodeType === 3 ? n.nodeValue : '', f, served: n.fonts.some((x) => x.isCustomFont) })));
  // (the styles its text is drawn in: its element's, and each a ::first-line or ::first-letter of it or an ancestor
  // sets otherwise, in the element's own values elsewhere, with how many steps up that ancestor is)
  const lines = new Map(await Promise.all([...new Set(drawn.map((d) => d.at))].map(async (n) => {
    if (n.pseudoType) return [n, [{ cs: n.cs }]];
    const { object } = await tab.send('DOM.resolveNode', { nodeId: n.nodeId });
    const { result: r } = await tab.send('Runtime.callFunctionOn', { objectId: object.objectId, returnByValue: true, functionDeclaration: `function () {
      const F = ${JSON.stringify(F)}, own = getComputedStyle(this), out = [];
      for (let a = this, up = 0; a; a = a.parentElement || (a.getRootNode() instanceof ShadowRoot ? a.getRootNode().host : null), up++) for (const pseudo of ['::first-line', '::first-letter']) {
        const s = getComputedStyle(a, pseudo), base = getComputedStyle(a), changed = F.filter((k) => s.getPropertyValue(k) !== base.getPropertyValue(k));
        if (changed.length) out.push({ up, pseudo, cs: Object.fromEntries(F.map((k) => [k, (changed.includes(k) ? s : own).getPropertyValue(k)])) });
      }
      return out;
    }` });
    return [n, [{ cs: n.cs }, ...r.value]];
  })));
  // (an option's ::checkmark, which Chrome lists as no node while its picker is shut, set in a font other than its
  // option's: what would draw it is not known; ::picker-icon, ::scroll-marker and ::scroll-button() are nodes, seen in
  // Chrome 2026-11-29)
  for (const o of await tab.evaluate(`[...document.querySelector(${JSON.stringify(sel)}).querySelectorAll('option')].filter((o) => { const c = getComputedStyle(o, '::checkmark'), s = getComputedStyle(o); return !/^(none|normal)$/.test(c.content) && ${JSON.stringify(F)}.some((k) => c.getPropertyValue(k) !== s.getPropertyValue(k)); }).map((o) => o.textContent.trim().slice(0, 24))`)) missing.add(`::checkmark of option "${o}": set in another font than its option, and Chrome shows it as no node, so what would draw it is not known`);
  // (the page's @font-face rules, each with the names its files give themselves; a file `faces` does not serve unknown)
  const unquote = (x) => (/^["']/.test(x) ? x.slice(1, -1).replace(/\\(.)/g, '$1') : x).toLowerCase();
  const rules = (await tab.evaluate(String.raw`(() => {
    const seen = new Set(), walk = (list, base) => [...list].flatMap((r) => r instanceof CSSFontFaceRule ? [{ family: r.style.getPropertyValue('font-family'), weight: r.style.getPropertyValue('font-weight') || 'normal', style: r.style.getPropertyValue('font-style') || 'normal', stretch: r.style.getPropertyValue('font-stretch') || 'normal', files: [...r.style.getPropertyValue('src').matchAll(/url\(\s*(?:"([^"]+)"|'([^']+)'|([^)\s]+))/g)].map((m) => m[1] || m[2] || m[3]).map((u) => (/^data:/.test(u) ? u : new URL(u, base).pathname.slice(1))) }]
      : r instanceof CSSImportRule ? (r.styleSheet && !seen.has(r.styleSheet) && seen.add(r.styleSheet) ? walk(r.styleSheet.cssRules, r.styleSheet.href || base) : []) : r.cssRules ? walk(r.cssRules, base) : []);
    return [...document.styleSheets].filter((s) => !seen.has(s) && seen.add(s)).flatMap((s) => walk(s.cssRules, s.href || location.href));
  })()`)).map((r) => ({ ...r, names: r.files.map((x) => {
    try { const bytes = sourceBytes(x, faces.files); return bytes ? fontNames(bytes) : null; } catch (e) { throw new Error(`${/^data:/.test(x) ? 'a data: source' : x} of @font-face ${r.family}: ${e.message}`); }
  }) }));
  // (a file's PostScript name as Chrome gives it, a variable one's with the axis values it was drawn at after a `_`, or
  // at a named instance with no PostScript name of its own, that instance's subfamily, fontNames; spaces as hyphens is
  // probed on macOS, where Chrome names it so; on Linux it gives the face's own PostScript name, matched plainly (CI,
  // 2026-12-01); other punctuation is not probed, and a name unmatched is refused as not known, never passed)
  const drawnAt = (n, rest) => n.axes.some((t) => rest.startsWith(t)) || [...n.instances].some((x) => rest === x.trim().replace(/\s+/g, '-'));
  const is = (f, n) => (f.postScriptName ? [...n.ps].some((p) => f.postScriptName === p || (f.postScriptName.startsWith(`${p}_`) && drawnAt(n, f.postScriptName.slice(p.length + 1)))) : n.family.has(f.familyName));
  // (a font in a style: null where no served face of the stack is that font, else whether one fits and why not)
  const familiesOf = (family) => [...family.matchAll(/\s*("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|[^,]+)\s*(,|$)/g)].map((m) => m[1].trim()).filter(Boolean);
  const judge = (f, cs) => {
    const entries = familiesOf(cs['font-family']);
    if (entries.length && !/^["']/.test(entries[0]) && /^(serif|sans-serif|monospace|cursive|fantasy|system-ui|ui-[\w-]+|emoji|math|fangsong|-webkit-[\w-]+)$/i.test(entries[0])) return { why: `${entries[0]}: a generic family, the machine's own` };
    // (the served rules of this stack whose file is the font that drew; a file of no known names could be it)
    const stack = entries.map(unquote), want = `${cs['font-weight']} ${cs['font-style']} ${cs['font-stretch']}`, font = `${f.familyName} (${f.postScriptName})`;
    const traced = rules.filter((r) => stack.includes(unquote(r.family)) && r.names.some((n) => !n || is(f, n))), fit = traced.map((r) => faceFits(r, cs));
    if (!traced.length) return null;
    if (traced.length > 1 && traced.some((r) => r.names.some((n) => !n))) return { why: `${font}: a served face of ${cs['font-family']} whose file gives no names could be it, so which face drew is not known` };
    if (!fit.some(Boolean)) return { why: `${traced[0].family} (${f.postScriptName}): no face at ${want} (the browser made it up from another)` };
    if (!fit.every(Boolean)) return { why: `${font}: of the served faces that could be it some are at ${want} and some not, so whether the browser made it up is not known` };
    return { ok: true };
  };
  // (each font fits a style it is drawn in: one of its rows; and each ::first-line or ::first-letter style is drawn by
  // a font that fits it somewhere under the element it is of, or outside `sel` anywhere in it)
  // (the characters of a text no served face of its stack has a glyph for, by their files' cmaps; none where the stack
  // has no served face, or one whose file says nothing of its characters: then nothing is known to be the project's lack.
  // A character drawn as nothing by default (a soft hyphen, a joiner, a variation selector) is no lack)
  const lacking = (text, family) => {
    const stack = familiesOf(family).map(unquote), files = rules.filter((r) => stack.includes(unquote(r.family))).flatMap((r) => r.names);
    if (!files.length || files.some((n) => !n || !n.covers)) return [];
    try { return [...new Set([...text].filter((c) => !/\p{Default_Ignorable_Code_Point}/u.test(c)))].filter((c) => !files.some((n) => n.covers(c.codePointAt(0)))); } catch { return []; }
  };
  const under = (e, o) => { for (let x = e; x; x = x.owner) if (x === o) return true; return !o; };
  const pseudos = new Map();
  for (const { at: el, text, f, served } of drawn) {
    // (text the reader put there itself, a slot's stand-in, is not the project's: no face of its is asked of it)
    if (text && own(text.trim())) continue;
    const where = label(el, text), glyphs = `${f.glyphCount} glyph${f.glyphCount === 1 ? '' : 's'}`;
    if (!f.isCustomFont) {
      // (only text drawn as it is written: a masked field draws its mask, not its value; and only where a served face drew
      // the rest of it, or every grapheme of it holds one the faces lack (Chrome falls back a whole cluster, an accented
      // letter's base with its accent): a node all in the machine's face for want of one glyph would hide a face never served)
      const chars = text && !/^(none)?$/.test(el.cs['-webkit-text-security'] || '') ? [] : text ? lacking(text, el.cs['font-family']) : [];
      const graphemes = text ? [...new Intl.Segmenter('en', { granularity: 'grapheme' }).segment(text)].map((x) => x.segment).filter((g) => /[^\s\p{Default_Ignorable_Code_Point}]/u.test(g)) : [];
      const lack = chars.length && (served || graphemes.every((g) => [...g].some((c) => chars.includes(c)))) ? chars : [];
      if (lack.length) lacks.add(`${f.familyName}: drew ${glyphs} in ${where}, where no face the project serves of ${el.cs['font-family']} has a glyph for ${lack.map((c) => `"${c}" (U+${c.codePointAt(0).toString(16).toUpperCase().padStart(4, '0')})`).join(', ')}`);
      else missing.add(`${f.familyName}: not a face the project serves, drew ${glyphs} in ${where}, asked for ${el.cs['font-family']}`);
      continue;
    }
    const rows = lines.get(el), said = rows.map((r) => judge(f, r.cs));
    for (const r of rows.filter((x) => x.pseudo)) { let o = el; for (let i = 0; i < r.up && o; i++) o = o.owner; const k = `${r.pseudo}\0${JSON.stringify(r.cs)}`; if (!pseudos.has(o)) pseudos.set(o, new Map()); pseudos.get(o).set(k, r); }
    if (said.some((v) => v && v.ok)) continue;
    if (!said.some(Boolean)) missing.add(`${f.familyName} (${f.postScriptName}): drew ${glyphs} in ${where}, but no served face of ${el.cs['font-family']} is that font, so which face drew is not known`);
    for (const v of new Set(said.filter(Boolean).map((x) => x.why))) missing.add(`${v}, in ${where}`);
  }
  for (const [o, rows] of pseudos) for (const r of rows.values()) {
    const said = drawn.filter((d) => d.f.isCustomFont && under(d.at, o)).map((d) => judge(d.f, r.cs)).filter(Boolean);
    if (said.length && !said.some((v) => v.ok)) for (const v of new Set(said.map((x) => x.why))) missing.add(`${v}, in the ${r.pseudo} of ${o ? label(o) : `what holds ${sel}`}`);
  }
  return Object.assign([...missing], { lacks: [...lacks] });
}

/* Served from memory on a free local port. */
export async function serveSite(files) {
  const FONT = { '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.otf': 'font/otf', '.ttc': 'font/collection', '.otc': 'font/collection' };
  const type = (p) => (p.endsWith('.js') ? 'text/javascript' : p.endsWith('.css') ? 'text/css' : FONT[path.extname(p)] || 'text/html');
  const server = http.createServer((req, res) => {
    // only this machine's own names: a page elsewhere that points its name here (DNS rebinding) reads nothing
    if (!/^(127\.0\.0\.1|localhost):\d+$/.test(req.headers.host || '')) { res.writeHead(421).end(); return; }
    let p; // a path that does not decode (`/%`) is a bad request, never a throw that ends the server
    try { p = decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/^\//, '') || 'index.html'; } catch { res.writeHead(400).end(); return; }
    if (!(p in files)) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'content-type': type(p) });
    res.end(files[p]);
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  return { url: `http://127.0.0.1:${server.address().port}/`, close: () => new Promise((r) => { server.closeAllConnections(); server.close(r); }) }; // a spare connection never closes itself (Node 22)
}
