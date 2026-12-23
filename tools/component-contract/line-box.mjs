/*
 * The line a text at Figma's Auto line height draws, read from the project's own font files: Figma states no number for
 * Auto (the plugin API's LineHeight is { unit: 'AUTO' } alone, https://developers.figma.com/docs/plugins/api/LineHeight/)
 * and CSS's `normal` is whatever the browser takes from the font (CSS 2.1 §10.8.1,
 * https://www.w3.org/TR/CSS2/visudet.html#leading), so the one source both can be held to is the font file.
 * figma-fact:auto-line-height-is-hhea: each line is fontSize × (hhea ascender − hhea descender + hhea lineGap) /
 * unitsPerEm, rounded to the nearest whole px, a half up. The self leg draws its markup from a contract so resolved
 * (from-code's self source), and holds its reading to it (eval's self compare, its gap list): a text whose face the
 * project serves no file of, or whose file says otherwise than the probed case, stays Auto, written `normal` and said
 * (to-markup unsaidOf). Tested by test-to-markup.mjs.
 */
import { familyNamed, typeOfValue, typeValue } from './rules.mjs';
import { fontTables, sourceBytes, faceFits } from './served.mjs';

/* A font file's Auto line as a share of the size, (hhea ascender − descender + lineGap) / unitsPerEm, from its tables
   (served.mjs fontTables, the one reader of them); { skip } for a file that is no font read there (an .eot fallback a
   browser passes over), or { why } where it is not known: its tables unreadable or missing, or the OS/2
   USE_TYPO_METRICS bit set with a typo box other than the hhea one (no probe has seen which Figma takes then;
   figma-fact:auto-line-height-is-hhea names it). */
export function autoLineShare(buf) {
  let t; try { t = fontTables(buf, ['head', 'hhea', 'OS/2']); } catch (e) { return { why: `its tables could not be read (${e.message})` }; }
  if (!t) return { skip: true };
  if (!t.head || !t.hhea) return { why: `it has no ${t.head ? 'hhea' : 'head'} table` };
  const upm = t.head.readUInt16BE(18), box = t.hhea.readInt16BE(4) - t.hhea.readInt16BE(6) + t.hhea.readInt16BE(8);
  if (!upm || box <= 0) return { why: `its em (${upm}) or hhea box (${box}) is no size` };
  const os2 = t['OS/2'];
  if (os2 && os2.length >= 74 && os2.readUInt16BE(62) & 0x80 && os2.readInt16BE(68) - os2.readInt16BE(70) + os2.readInt16BE(72) !== box) return { why: 'it sets USE_TYPO_METRICS with a typo box other than its hhea box, a case no probe has seen' };
  return { box, upm };
}

/* The project's faces (faces.mjs projectFaces: { css, files }) as a function of a text's values (rules.mjs
   typeOfValue): the px Auto draws it at, or null where no served face is that family at that weight and style, or the
   files that are disagree or cannot say (each unicode-range subset is a file of its own, and they must give one line).
   A face is matched as the browser's check matches it (served.mjs faceFits): its weight, style and stretch hold the
   text's, which is upright or italic and never stretched (a Figma text sets no stretch); a source is a served file
   or a data: URL (served.mjs sourceBytes), and one that is no font file read here is passed over, as the browser passes
   over a format it cannot draw. */
export function autoLines(faces) {
  const rules = [...String((faces && faces.css) || '').matchAll(/@font-face\s*\{([^}]*)\}/g)].map(([, body]) => {
    const get = (k) => (new RegExp(`(?:^|;)\\s*${k}\\s*:\\s*([^;]+)`, 'i').exec(body) || [])[1]?.trim();
    return { family: String(get('font-family') || '').replace(/^(['"])(.*)\1$/, '$2').toLowerCase(), weight: get('font-weight') || 'normal', style: get('font-style') || 'normal', stretch: get('font-stretch') || 'normal', files: [...body.matchAll(/url\("([^"]+)"\)/g)].map((m) => m[1]) };
  });
  const shares = new Map();
  const shareOf = (f) => { if (!shares.has(f)) { const bytes = sourceBytes(f, faces && faces.files); shares.set(f, bytes ? autoLineShare(Buffer.from(bytes)) : { why: 'not served' }); } return shares.get(f); };
  return (t) => {
    if (!t || !t.family) return null;
    const family = familyNamed(t.family).toLowerCase(), cs = { 'font-weight': t.cssWeight, 'font-style': t.italic ? 'italic' : 'normal', 'font-stretch': 'normal' };
    const files = rules.filter((r) => r.family === family && faceFits(r, cs)).flatMap((r) => r.files);
    const got = files.map(shareOf).filter((x) => !x.skip);
    if (!got.length || got.some((x) => x.why) || new Set(got.map((x) => x.box / x.upm)).size > 1) return null;
    return Math.round((t.size * got[0].box) / got[0].upm);
  };
}

/* A contract with each text at Auto (a literal typography, or one held by its fields, whose line height is 0, wherever the contract says one: a
   part's, a variant's set or add) at the px `lineOf` gives (autoLines), the rest as it is; the contract itself where
   none moves. */
export function autoLined(c, lineOf) {
  let moved = false;
  const walk = (x, key) => {
    if (typeof x === 'string') {
      if (!(key === 'typography' || String(key).endsWith('.typography'))) return x;
      const t = typeOfValue(x);
      if (!t || t.lineHeight !== 0) return x;
      const px = lineOf(t);
      if (px == null) return x;
      moved = true;
      return typeValue({ ...t, lineHeight: px });
    }
    // (held by its fields, where one is a token (derive.cjs textBindings): only where its size, weight and family are values)
    if (x && typeof x === 'object' && x.lineHeight === 0 && (key === 'typography' || String(key).endsWith('.typography'))) {
      const { fontSize: size, fontWeight: cssWeight, fontFamily: family } = x;
      const px = typeof size === 'number' && typeof cssWeight === 'number' && typeof family === 'string' ? lineOf({ size, cssWeight, italic: x.italic === true, family }) : null;
      if (px == null) return x;
      moved = true;
      return { ...x, lineHeight: px };
    }
    if (Array.isArray(x)) return x.map((v) => walk(v, key));
    // (with its symbol keys: a contract's library settings ride on one, projects.cjs recordSettings, and a contract
    // without them is read under the house's)
    if (x && typeof x === 'object') return Object.assign(Object.fromEntries(Object.entries(x).map(([k, v]) => [k, walk(v, k)])), Object.fromEntries(Object.getOwnPropertySymbols(x).map((k) => [k, x[k]])));
    return x;
  };
  const out = walk(c, '');
  return moved ? out : c;
}

/* A library (layers.mjs contractLibrary: by component name, and its symbol keys, the project's icons) with each
   contract autoLined, one contract under two names still one. Copied with its descriptors: the icons' key is defined
   unenumerable (to-markup withProjectIcons), and a spread drops it, so every icon drew as a bare span. */
export function autoLinedLibrary(library, faces) {
  const lineOf = autoLines(faces), seen = new Map(), out = Object.defineProperties({}, Object.getOwnPropertyDescriptors(library));
  for (const [k, c] of Object.entries(library)) { if (!seen.has(c)) seen.set(c, autoLined(c, lineOf)); out[k] = seen.get(c); }
  return out;
}
