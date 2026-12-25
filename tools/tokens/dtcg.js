/* The token build's DTCG converter: pure logic, no `figma` global, fully testable.
 *
 * Turns a stored snapshot's plain data (from-snapshot.mjs) into DTCG 2025.10 token files.
 * Nothing here touches a node, so `node tools/tokens/test-dtcg.js` is the gate.
 *
 * Exposes one global: DTCG.
 */
(function () {
  'use strict';

  // The one $extensions key this export writes under (Format 2025.10 §5.2.3:
  // one vendor key per tool). The data is the toolkit's reading of Figma, and
  // the key predates the resolver; kept so stored exports and their readers
  // do not churn over a name.
  var VENDOR = 'com.figma.variables';
  // The resolver's own description. Its opening, OURS, is how an export knows
  // a folder is one it wrote: a resolver anyone else wrote does not open so,
  // so a wrong output folder holding one is refused, never cleared. Reword the
  // rest freely; changing OURS makes every stored export look foreign.
  var OURS = 'Written by the toolkit token export';
  var WRITTEN_BY = OURS + ' from a Figma snapshot; regenerated, never edited.';

  /* ---------- names ---------- */

  // Token path segments are kebab-case. A '.' in a segment would break the
  // reference syntax ({group.token}), so it is replaced like any other
  // punctuation rather than preserved.
  //
  // A leading minus is the exception, and it is not cosmetic: stripping it
  // turns a variable named `-1` into a token named `1` holding the value -1,
  // and collides outright with a sibling actually named `1`. Found in a real
  // shadow-offset scale, where both exist.
  function slug(name) {
    // (composed and its joiners gone first, as the slug reads it, so a joiner before the minus hides none)
    var s = require('../shared/slug.mjs').composed(name).trim();
    var negative = /^-\s*(?=[0-9])/.test(s);
    if (negative) s = s.replace(/^-\s*/, '');
    var out = require('../shared/slug.mjs').slug(s, { camel: true });
    return negative ? 'minus-' + out : out;
  }

  function pathFor(collectionName, variableName) {
    var segs = String(variableName).split('/').map(slug).filter(Boolean);
    return [slug(collectionName)].concat(segs);
  }

  /* Each collection's slug, its folder and its tokens' first path segment, as one pure answer for every reader (the
   * build, modes.cjs, to-figma): its own slug, except another library's collection (`remote`) whose slug a local one,
   * or an earlier remote one, already takes, which is numbered (`🌮 Spacing` beside a local `Spacing` is spacing-2):
   * CSS drops the collection from a name, so only paths and mode keys see it, and no file can rename another
   * library's. Two local ones that slug alike are still refused. `list` is [{ name, remote }], in the store's order. */
  function collectionSlugs(list) {
    var out = {}, taken = {};
    var ordered = list.filter(function (c) { return !c.remote; }).concat(list.filter(function (c) { return c.remote; }));
    for (var i = 0; i < ordered.length; i++) {
      var base = slug(ordered[i].name), at = base, n = 2;
      if (ordered[i].remote) while (taken[at]) at = base + '-' + n++;
      taken[at] = true;
      out[ordered[i].name] = at;
    }
    return out;
  }

  /* collectionSlugs over a snapshot's collections, as `[name, collection]` entries in the store's order: the one
   * call the build (from-snapshot.mjs) and every reader naming a token by its collection (names.mjs slugsOf) make. */
  function slugsOf(entries) {
    return collectionSlugs(entries.map(function (e) { return { name: e[0], remote: !!(e[1] && e[1].remote) }; }));
  }

  function refFor(path) { return '{' + path.join('.') + '}'; }

  /* Naming parity: which renames are lossy, and therefore worth reporting.
   *
   * Every name is lowercased and spaced-to-hyphenated on export, so flagging
   * that would flag everything and be read as noise. What matters is a segment
   * the exporter had to *decide* about — punctuation it dropped, or a sign it
   * had to spell out — because the Figma name and the code name have then
   * diverged in a way a designer cannot predict and will not see.
   *
   * The rule this serves is naming parity between design and code (Frost,
   * Subatomic ch.3). The fix is usually to rename in Figma, not to accept the
   * translation, which is why this is a report and not a silent transform. */
  function isLossy(segment) {
    var s = String(segment).trim();
    if (/^-\s*[0-9]/.test(s)) return true;          // sign spelled out as `minus-`
    // A hyphen maps to itself, so `8-anchor` and `hue-1` are not renames. The
    // first version of this check flagged them and returned 42 hits on a
    // 565-variable library, which is the shape of a broken detector rather
    // than a finding: the real answer was two.
    return /[^\p{L}\p{M}\p{N} -]/u.test(s);          // punctuation dropped or collapsed (a letter of any script is kept)
  }

  function renamedSegments(figmaName) {
    var segs = String(figmaName).split('/');
    var out = [];
    for (var i = 0; i < segs.length; i++) if (isLossy(segs[i])) out.push(segs[i].trim());
    return out;
  }

  /* ---------- values ---------- */

  function clamp01(n) { return n < 0 ? 0 : n > 1 ? 1 : n; }
  function round(n, dp) { var f = Math.pow(10, dp); return Math.round(n * f) / f; }

  // a line height as a fraction of the font size, to four places: tools/shared/text-units.js's, which
  // tools/shared/test-text-units.mjs holds this copy to (a copy from when this file also ran in Figma's sandbox,
  // until figma-token-export was retired on 2026-11-05; node alone loads it now)
  const perFontSize = (o, fontSize) => (!o ? null : o.unit === 'PERCENT' ? +(o.value / 100).toFixed(4) : o.unit === 'PIXELS' && fontSize ? +(o.value / fontSize).toFixed(4) : null);

  // A line height written in pixels, as the ratio CSS takes: rounded up at six places, never to four. Chrome cuts a
  // computed line height down to its layout unit, 1/64 px (LayoutUnit), so 18px on 14px at four places, 1.2857, lays
  // out 17.984375 a line, and a box two lines hug comes out 2/64 px short of Figma's; rounded up, the ratio times the
  // size is never under the pixels, and over them by at most a millionth of the size. A ratio of four places or fewer
  // (24px on 16px, 1.5) is written as before. (browser-fact: line-height-floored-to-64th)
  function lineRatio(o, fontSize) {
    if (!o || o.unit !== 'PIXELS' || !fontSize) return perFontSize(o, fontSize);
    return +(Math.ceil(o.value / fontSize * 1e6 - 1e-6) / 1e6).toFixed(6);
  }

  function hex2(n) { return ('0' + Math.round(clamp01(n) * 255).toString(16)).slice(-2); }

  // 6-digit hex, per the color module: the `hex` fallback must not carry alpha.
  function hexOf(c) { return '#' + hex2(c.r) + hex2(c.g) + hex2(c.b); }

  // Two shapes, and the choice is a real trade-off — see tools/tokens/REFERENCE.md, Type mapping.
  //   'object' (default): DTCG 2025.10 compliant — {colorSpace, components, alpha, hex}
  //   'hex':              legacy string form — what Style Dictionary v4 consumes today
  function colorValue(c, format) {
    var a = c.a === undefined ? 1 : c.a;
    if (format === 'hex') return hexOf(c) + (a < 1 ? hex2(a) : '');
    var v = {
      colorSpace: 'srgb',
      components: [round(clamp01(c.r), 6), round(clamp01(c.g), 6), round(clamp01(c.b), 6)],
      alpha: round(clamp01(a), 6),
      hex: hexOf(c)
    };
    return v;
  }

  // DTCG dimension: {value, unit} where unit is 'px' or 'rem'. A bare number is
  // not a dimension in 2025.10, which is the single most common export defect.
  function dimension(n, unit, rootSize) {
    if (unit === 'rem') return { value: round(n / (rootSize || 16), 6), unit: 'rem' };
    return { value: round(n, 6), unit: 'px' };
  }

  // The font-weight names: the DTCG format's own aliases, the one table (tools/parity/values.mjs WEIGHTS, read with require of
  // an ES module). This file no longer runs in Figma's sandbox (token export retired 2026-11-05), so it reads the table,
  // not a copy. The table is frozen: a caller cannot change it, and DTCG.WEIGHTS is that same object.
  var VALUES = require('../parity/values.mjs'), WEIGHTS = VALUES.WEIGHTS;

  // Figma stores weight as a display string ("Semi Bold"). DTCG accepts a
  // number in [1,1000] or one of its own keywords — and "Semi Bold" is neither,
  // so a passthrough export is invalid even though it looks fine.
  function fontWeight(str) {
    var s = String(str).trim();
    if (/^\d+$/.test(s)) { var n = parseInt(s, 10); return (n >= 1 && n <= 1000) ? n : null; }
    // "Semi Bold" (variable value) and "SemiBold" (fontName.style) are the same
    // weight spelled two ways by the same file — both must land on 600.
    // Compared with the separators removed: a variable holding "semibold" is the
    // same weight as "Semi Bold" and "SemiBold", and was skipped as unknown.
    var k = s.replace(/[\s_-]+/g, '').toLowerCase();
    return Object.prototype.hasOwnProperty.call(WEIGHTS, k) ? WEIGHTS[k] : null;
  }

  /* ---------- classification ---------- */

  // Which $type a variable becomes, and how its value converts. Group names are
  // a heuristic and heuristics are per-project, so `opts.groups` overrides them.
  // The segment that names the kind can sit anywhere: "Opacity/disabled",
  // "State/Disabled/opacity", "Font/Family/text", "Label/md/family" are all
  // real shapes, and reading only the head skipped the second of each pair.
  function isOpacity(name) { return String(name).split('/').some(function (seg) { return /^opacit/i.test(seg); }); }
  // The kind a variable's scopes name, as from-snapshot.mjs carries them (`scopes`): opacity alone a number, a font
  // family's a family, a weight's or style's a weight, any other a scope that is neither ('other'); null where they name
  // none (none recorded, or every scope), and the name is read instead.
  function scopedKind(variable) {
    var s = (variable.scopes || []).filter(function (x) { return x !== 'ALL_SCOPES'; });
    if (!s.length) return null;
    if (s.every(function (x) { return x === 'OPACITY'; })) return 'number';
    if (s.indexOf('FONT_FAMILY') >= 0) return 'fontFamily';
    if (s.indexOf('FONT_WEIGHT') >= 0 || s.indexOf('FONT_STYLE') >= 0) return 'fontWeight';
    return 'other';
  }
  // Whether a variable's type was read from its name (its scopes naming no kind) and its name said one: a guess.
  function typedByName(variable) {
    var k = scopedKind(variable);
    if (k || variable.percent || (variable.type !== 'FLOAT' && variable.type !== 'STRING')) return false;
    return variable.type === 'FLOAT' ? isOpacity(variable.name) : String(variable.name).split('/').some(function (seg) { return /^(famil|weight)/i.test(seg); });
  }
  function classify(variable, opts) {
    var groups = (opts && opts.groups) || {};
    var segments = String(variable.name).split('/');
    // (a line height per mode, written as each mode's ratio by from-snapshot.mjs, is a number whatever its group or scope)
    if (variable.lineHeight) return 'number';
    var hinted = groups[segments[0]];
    if (hinted) return hinted;
    if (variable.type === 'COLOR') return 'color';
    if (variable.type === 'TIMING') return 'duration';
    if (variable.type === 'EASING') return 'cubicBezier';
    // Figma's scopes say the kind where they name one (scopedKind); the name says it only where they name none, a guess
    // the build says (typedByName)
    var scoped = scopedKind(variable);
    // (a number is a weight only where from-snapshot.mjs found it one: an alias and its target are one type)
    if (variable.type === 'FLOAT') return (variable.percent || (scoped ? scoped === 'number' : isOpacity(variable.name))) ? 'number' : variable.font === 'fontWeight' ? 'fontWeight' : 'dimension';
    if (variable.type === 'STRING') {
      var kind = function (re) { return segments.some(function (seg) { return re.test(seg); }); };
      if (scoped === 'fontFamily') return 'fontFamily';
      // (a string is a weight by record only where from-snapshot.mjs found every value one the build maps: a reference to
      // one it skips would refuse the build)
      if (variable.font === 'fontWeight') return 'fontWeight';
      if (scoped && scoped !== 'fontWeight') return variable.font === 'fontFamily' ? 'fontFamily' : 'unsupported';
      if (kind(/^famil/i)) return 'fontFamily';
      if (kind(/^weight/i)) return 'fontWeight';
      // where the name says no kind, Figma's scope as the snapshot read it (FONT_FAMILY, and a family's alias)
      if (variable.font === 'fontFamily') return 'fontFamily';
      return 'unsupported';
    }
    if (variable.type === 'BOOLEAN') return 'unsupported';
    return 'unsupported';
  }

  // Figma reads a number bound to a layer's opacity as a percent whatever its size (1 draws 0.01, proven in Figma
  // 2026-12-23): one scoped to opacity, or found bound to one by from-snapshot.mjs (`percent`), is that.
  function isPercent(variable) { return !!variable.percent || (variable.scopes || []).indexOf('OPACITY') >= 0; }
  // One with neither on record may be authored 0–1 or 0–100: decided per group from the observed maximum, which keeps
  // one collection internally consistent, and marked (`opacity-scale`).
  function opacityScale(values, mode) {
    if (mode === 'unit') return 1;
    if (mode === 'percent') return 100;
    var max = 0;
    for (var i = 0; i < values.length; i++) if (typeof values[i] === 'number' && values[i] > max) max = values[i];
    return max > 1 ? 100 : 1;
  }

  /* ---------- token assembly ---------- */

  /* Returns false instead of overwriting when the path is already taken.
   * Two Figma names can slug to one path — a silent overwrite loses a token
   * and the export still looks complete, which is the worst shape a defect
   * can take here. The caller reports the collision instead. */
  /* A name that is a token and also a group (one system's color.text.warning beside color.text.warning.inverse) is a
   * group carrying its own token as `$root` (DTCG 2025.10 §6.2, "Root Tokens in Groups"); a reference to it is then
   * `{….$root}` (rootRefs, after every file is built), and the house build names it without the segment (nameOf). */
  var ROOT = '$root';
  function setDeep(root, path, token) {
    var node = root;
    for (var i = 0; i < path.length - 1; i++) {
      if (node[path[i]] && node[path[i]].$value !== undefined) node[path[i]] = { $root: node[path[i]] };
      if (!node[path[i]] || typeof node[path[i]] !== 'object') node[path[i]] = {};
      node = node[path[i]];
    }
    var leaf = path[path.length - 1];
    if (node[leaf] === undefined) { node[leaf] = token; return true; }
    if (node[leaf].$value !== undefined || node[leaf][ROOT] !== undefined) return false;
    node[leaf][ROOT] = token;
    return true;
  }
  // every reference to a path that became a group with a root token, pointed at that token
  function rootRefs(files) {
    var roots = {};
    var find = function (node, prefix) {
      for (var k in node) {
        if (k.charAt(0) === '$' || !node[k] || typeof node[k] !== 'object') continue;
        var p = prefix ? prefix + '.' + k : k;
        if (node[k][ROOT] !== undefined) roots[p] = true;
        if (node[k].$value === undefined) find(node[k], p);
      }
    };
    for (var i = 0; i < files.length; i++) find(files[i].tokens, '');
    // one shape in every file: where a name is a group in one mode's file (a mode the export skipped a child in) and a
    // plain token in another's, the plain one is that group's root too, so a reference reads alike in both
    for (var r in roots) for (var f = 0; f < files.length; f++) {
      var seg = r.split('.'), node = files[f].tokens;
      for (var s = 0; s < seg.length - 1 && node; s++) node = node[seg[s]];
      var last = seg[seg.length - 1];
      if (node && node[last] && node[last].$value !== undefined) node[last] = { $root: node[last] };
    }
    var fix = function (v) {
      if (typeof v === 'string') return v.replace(/\{([^{}]+)\}/g, function (m, p) { return roots[p] ? '{' + p + '.' + ROOT + '}' : m; });
      if (Array.isArray(v)) return v.map(fix);
      if (v && typeof v === 'object') { for (var k in v) v[k] = fix(v[k]); return v; }
      return v;
    };
    for (var j = 0; j < files.length; j++) fix(files[j].tokens);
  }

  function extensions(variable, collectionName, mode, vendor) {
    var ext = {};
    ext[vendor] = {
      collection: collectionName,
      name: variable.name,
      mode: mode,
      hiddenFromPublishing: !!variable.hidden
    };
    return ext;
  }

  /* Build one file's token tree for one collection in one mode.
   * Returns { tokens, skipped:[{name, reason}], renamed, gaps:[{at, kind, why}], scaled:[at] }: scaled is an
   * opacity whose unit was taken from its group's size, skipped is what was read and DTCG
   * cannot hold, a gap what the snapshot does not state, nothing written for it (toolkit-standard §D 15). */
  function buildCollection(collection, mode, opts) {
    var o = opts || {};
    var vendor = o.vendor || VENDOR;
    var colorFormat = o.colorFormat || 'object';
    var unit = o.unit || 'px';
    var rootSize = o.rootSize || 16;
    var tokens = {};
    var skipped = [];
    var renamed = [];
    var gaps = [], scaled = [], named = (collection.figmaName || collection.name) + '/';

    var opacityValues = [];
    for (var a = 0; a < collection.variables.length; a++) {
      var ov = collection.variables[a];
      if (ov.type === 'FLOAT' && !ov.lineHeight && !isPercent(ov) && classify(ov, o) === 'number') {
        var raw = ov.values[mode];
        if (typeof raw === 'number') opacityValues.push(raw);
      }
    }
    var opacityDivisor = opacityScale(opacityValues, o.opacity);

    for (var i = 0; i < collection.variables.length; i++) {
      var v = collection.variables[i];
      var type = classify(v, o);
      if (type === 'unsupported') {
        skipped.push({ name: v.name, reason: 'no DTCG type for ' + v.type + ' outside fontFamily/fontWeight' });
        continue;
      }
      var raw = v.values[mode];
      if (raw === undefined) { gaps.push({ at: named + v.name, kind: 'no-value', why: 'no value in mode ' + mode }); continue; }

      // (a value from-snapshot.mjs found code cannot write, with why)
      if (raw && raw.gap !== undefined) { gaps.push({ at: named + v.name, kind: raw.kind, why: raw.gap }); continue; }

      var value;
      if (raw && raw.alias) {
        value = refFor(pathFor(raw.alias.collection, raw.alias.name));
      } else if (type === 'color') {
        value = colorValue(raw, colorFormat);
      } else if (type === 'dimension') {
        value = dimension(raw, unit, rootSize);
      } else if (type === 'duration') {
        value = { value: round(raw, 6), unit: 's' };   // Figma's times are seconds
      } else if (type === 'cubicBezier') {
        value = raw.map(function (n) { return round(n, 6); });
      } else if (type === 'number') {
        var known = o.opacity === 'unit' || o.opacity === 'percent';
        value = v.lineHeight ? raw : round(raw / (isPercent(v) && !known ? 100 : opacityDivisor), 6);
        // (nought is nought in either unit)
        if (!v.lineHeight && !isPercent(v) && !known && raw !== 0) scaled.push(named + v.name);
      } else if (type === 'fontWeight') {
        var w = fontWeight(raw);
        if (w === null) { gaps.push({ at: named + v.name, kind: 'font-weight', why: 'font weight "' + raw + '" in mode ' + mode + ' is not a DTCG weight' }); continue; }
        value = w;
      } else if (type === 'fontFamily') {
        value = String(raw);
      } else {
        skipped.push({ name: v.name, reason: 'unhandled type ' + type });
        continue;
      }

      var token = { $type: type, $value: value };
      if (v.description) token.$description = v.description;
      if (!o.noExtensions) token.$extensions = extensions(v, collection.figmaName || collection.name, mode, vendor);
      var at = pathFor(collection.name, v.name);
      if (!setDeep(tokens, at, token))
        skipped.push({ name: v.name, reason: 'name collides with another token at ' + at.join('.') });
      else {
        var lossy = renamedSegments(v.name);
        if (lossy.length) renamed.push({ name: v.name, path: at.join('.'), segments: lossy });
      }
    }
    return { tokens: tokens, skipped: skipped, renamed: renamed, gaps: gaps, scaled: scaled };
  }

  /* ---------- text styles → typography ---------- */

  // Figma percent line-height is relative to font size, DTCG lineHeight is a
  // unitless multiplier, and percent letter-spacing has no DTCG equivalent at
  // all — it resolves against the style's own font size, which is known here,
  // so it converts to an absolute dimension rather than being dropped.
  function typographyToken(style, opts) {
    var o = opts || {};
    var unit = o.unit || 'px';
    var rootSize = o.rootSize || 16;
    var gaps = [];
    var value = {};
    var bound = style.bound || {};

    // (a member the snapshot could not read is omitted and said: never "undefined", null or a zero nobody set)
    var missing = function (kind, what) { gaps.push({ at: style.name, kind: kind, why: what + ' could not be read: omitted' }); };

    if (bound.fontFamily) value.fontFamily = refFor(pathFor(bound.fontFamily.collection, bound.fontFamily.name));
    else if (style.fontFamily) value.fontFamily = String(style.fontFamily);
    else missing('font-family', 'the font family');

    if (bound.fontSize) value.fontSize = refFor(pathFor(bound.fontSize.collection, bound.fontSize.name));
    else if (typeof style.fontSize === 'number') value.fontSize = dimension(style.fontSize, unit, rootSize);
    else missing('font-size', 'the font size');

    // (a style's weight is its face's name, slant and all: the weight is written, and the slant, which a DTCG
    // typography token has no member for, is said)
    var face = VALUES.faceWeight(style.fontWeight), w = fontWeight(style.fontWeight);
    if (w === null && face.weight !== undefined) w = face.weight;
    if (face.slant) gaps.push({ at: style.name, kind: 'font-style', why: 'the face "' + style.fontWeight + '" is slanted, which a DTCG typography token cannot say: omitted' });
    if (bound.fontWeight) w = refFor(pathFor(bound.fontWeight.collection, bound.fontWeight.name));
    if (w === null) {
      gaps.push({ at: style.name, kind: 'font-weight', why: 'font weight "' + style.fontWeight + '" is not a DTCG weight: omitted' });
    } else value.fontWeight = w;

    // AUTO is the font's ascender + descender rounded to whole pixels; the
    // snapshot plugin measures it and from-snapshot.mjs passes it as PERCENT.
    // An AUTO that reaches here unmeasured is omitted — never faked — and the
    // gap says the token then falls short of DTCG, which requires it.
    var lh = style.lineHeight;
    if (!lh || lh.unit === 'AUTO') {
      gaps.push({ at: style.name, kind: 'line-height', why: 'line height is AUTO and could not be measured — omitted, so this typography token lacks a member DTCG 2025.10 requires' });
    } else {
      // (bound to a variable written per mode as ratios, from-snapshot.mjs: the reference, which switches with the size)
      value.lineHeight = bound.lineHeight ? refFor(pathFor(bound.lineHeight.collection, bound.lineHeight.name)) : lineRatio(lh, style.fontSize);
    }

    // DTCG's typography requires all five members (Format 2025.10 §9.8). No
    // tracking is stored as zero and written so; one the snapshot could not
    // read stays omitted and named, as a line height does, never invented.
    var ls = style.letterSpacing;
    var px = !ls ? NaN : ls.unit === 'PERCENT' ? (ls.value ? (ls.value / 100) * style.fontSize : ls.value) : ls.value;
    if (typeof px === 'number' && isFinite(px)) value.letterSpacing = dimension(px, unit, rootSize);
    else missing('letter-spacing', 'the letter spacing');

    var token = { $type: 'typography', $value: value };
    if (style.description) token.$description = style.description;
    // a size bound to a variable can change by mode, and the dimension above
    // is the percentage of the size in this snapshot's mode only: the
    // fraction rides along, so a consumer can write it relative to the size
    // (CSS em). A 36px phone Display got -1.44px, the -2% of 72 (2026-11-04)
    // written under noExtensions too: it is the design, not provenance
    if (ls && ls.unit === 'PERCENT' && bound.fontSize) {
      token.$extensions = {};
      token.$extensions[o.vendor || VENDOR] = { letterSpacingEm: +(ls.value / 100).toFixed(4) };
    }
    return { token: token, gaps: gaps };
  }

  function buildTextStyles(styles, opts) {
    var o = opts || {};
    var root = o.root || 'text-style';
    var tokens = {};
    var warnings = [], gaps = [];
    for (var i = 0; i < styles.length; i++) {
      var built = typographyToken(styles[i], o);
      gaps = gaps.concat(built.gaps);
      var path = [slug(root)].concat(String(styles[i].name).split('/').map(slug).filter(Boolean));
      if (!setDeep(tokens, path, built.token))
        warnings.push({ name: styles[i].name, reason: 'name collides with another style at ' + path.join('.') });
    }
    return { tokens: tokens, warnings: warnings, gaps: gaps };
  }

  /* ---------- effect styles → shadow ---------- */

  /* DTCG's shadow object (2025.10) defines color, offsetX, offsetY, blur,
   * spread and an optional `inset`, so an inner shadow is emitted as written.
   * Style Dictionary's `shadow/css/shorthand` renders it, verified against
   * 5.5.1 as `inset 0px 2px 4px 0px rgb(...)`. */
  function shadowLayer(effect, opts) {
    var o = opts || {};
    var unit = o.unit || 'px', rootSize = o.rootSize || 16;
    var b = effect.bound || {};
    var ref = function (bound) { return bound ? refFor(pathFor(bound.collection, bound.name)) : null; };
    var layer = {
      color: ref(b.color) || colorValue(effect.color, o.colorFormat || 'object'),
      offsetX: ref(b.offsetX) || dimension(effect.offset.x, unit, rootSize),
      offsetY: ref(b.offsetY) || dimension(effect.offset.y, unit, rootSize),
      blur: ref(b.radius) || dimension(effect.radius, unit, rootSize),
      spread: ref(b.spread) || dimension(effect.spread, unit, rootSize)
    };
    if (effect.type === 'INNER_SHADOW') layer.inset = true;
    return layer;
  }

  /* Figma's effects array paints its LAST entry on top; a CSS shadow list,
   * which Style Dictionary writes in array order, paints its FIRST on top. So
   * the layers are walked from the end, and the token lists them top first. */
  function shadowToken(style, opts) {
    var layers = [], warnings = [];
    for (var i = style.effects.length - 1; i >= 0; i--) {
      var e = style.effects[i];
      if (e.visible === false) { warnings.push({ name: style.name, reason: 'layer ' + i + ' is hidden — omitted' }); continue; }
      if (e.type !== 'DROP_SHADOW' && e.type !== 'INNER_SHADOW') {
        warnings.push({ name: style.name, reason: 'layer ' + i + ' is ' + e.type + ' — no DTCG shadow equivalent, omitted' });
        continue;
      }
      // (a stack short of a layer is another shadow: the style is not written)
      if (!e.color && !(e.bound && e.bound.color)) return { token: null, warnings: warnings, gap: { at: style.name, kind: 'colour', why: 'the colour of layer ' + i + ' could not be read: the style is not written' } };
      var held = e.bound || {}, at = e.offset || {};
      var unread = [['offsetX', at.x], ['offsetY', at.y], ['radius', e.radius], ['spread', e.spread]].filter(function (f) { return !held[f[0]] && typeof f[1] !== 'number'; });
      if (unread.length) return { token: null, warnings: warnings, gap: { at: style.name, kind: 'shadow', why: 'the ' + unread.map(function (f) { return f[0]; }).join(', ') + ' of layer ' + i + ' could not be read: the style is not written' } };
      layers.push(shadowLayer(e, opts));
    }
    if (!layers.length) return { token: null, warnings: warnings };
    var token = { $type: 'shadow', $value: layers.length === 1 ? layers[0] : layers };
    if (style.description) token.$description = style.description;
    return { token: token, warnings: warnings };
  }

  function buildEffectStyles(styles, opts) {
    var o = opts || {}, root = o.effectRoot || 'effect-style', tokens = {}, warnings = [], skipped = [], gaps = [];
    for (var i = 0; i < styles.length; i++) {
      var built = shadowToken(styles[i], o);
      warnings = warnings.concat(built.warnings);
      if (built.gap) { gaps.push(built.gap); continue; }
      if (!built.token) { skipped.push({ name: styles[i].name, reason: 'no expressible shadow layers' }); continue; }
      var path = [slug(root)].concat(String(styles[i].name).split('/').map(slug).filter(Boolean));
      if (!setDeep(tokens, path, built.token))
        warnings.push({ name: styles[i].name, reason: 'name collides at ' + path.join('.') });
    }
    return { tokens: tokens, warnings: warnings, skipped: skipped, gaps: gaps };
  }

  /* ---------- colour styles → color / gradient ---------- */

  /* A solid style is a color token (a reference when bound). A linear gradient
   * is DTCG's gradient: an array of {color, position} stops — the type defines
   * no direction, so the angle goes in $extensions. The angle is read from the
   * gradient handles in the node's unit square, which stretches with the frame
   * as CSS corner keywords do and a degree value does not; the consumer decides
   * which to emit. Radial, angular and image paints have no DTCG type and are
   * reported. */
  function paintToken(style, opts) {
    var o = opts || {};
    var colorFormat = o.colorFormat || 'object';
    var vendor = o.vendor || VENDOR;
    var ref = function (bound) { return bound ? refFor(pathFor(bound.collection, bound.name)) : null; };
    var paints = (style.paints || []).filter(function (p) { return p.visible !== false; });
    if (!paints.length) return { token: null, reason: 'no visible paint' };
    if (paints.length > 1) return { token: null, reason: paints.length + ' stacked paints — DTCG carries one' };
    var p = paints[0];
    var unread = (p.type === 'SOLID' ? [p] : p.type === 'GRADIENT_LINEAR' ? p.stops : []).some(function (x) { return !x.color && !(x.bound && x.bound.color); });
    if (unread) return { token: null, gap: { at: style.name, kind: 'colour', why: 'a colour of it could not be read (no value, or a variable the snapshot does not hold): the style is not written' } };
    var token;
    if (p.type === 'SOLID') {
      token = { $type: 'color', $value: ref(p.bound && p.bound.color) || colorValue(p.color, colorFormat) };
    } else if (p.type === 'GRADIENT_LINEAR') {
      var stops = [];
      for (var i = 0; i < p.stops.length; i++) {
        var st = p.stops[i];
        stops.push({ color: ref(st.bound && st.bound.color) || colorValue(st.color, colorFormat), position: round(st.position, 4) });
      }
      token = { $type: 'gradient', $value: stops };
      if (!o.noExtensions) { token.$extensions = {}; token.$extensions[vendor] = { angle: p.angle }; }
    } else {
      return { token: null, reason: p.type + ' has no DTCG type' };
    }
    if (style.description) token.$description = style.description;
    return { token: token };
  }

  /* The variable a colour style is no more than, or null: one visible solid paint bound to a variable whose path,
   * collection aside, is the style's own (`Surface/$veil` bound to `Surface/veil`, the slug dropping
   * the `$`). That style is the variable again, not a second token sharing its name (code-standard rule 52), so it
   * is written once, as the variable, and reported as its alias. A literal, even one equal to the variable's value,
   * or a binding to another variable, is no alias: it is written, and a name it shares is refused. */
  function sameNamedVariable(style) {
    var paints = (style.paints || []).filter(function (p) { return p.visible !== false; });
    var b = paints.length === 1 && paints[0].type === 'SOLID' && paints[0].bound && paints[0].bound.color;
    if (!b) return null;
    var own = String(style.name).split('/').map(slug).filter(Boolean).join('.');
    return pathFor(b.collection, b.name).slice(1).join('.') === own ? b : null;
  }

  function buildPaintStyles(styles, opts) {
    var o = opts || {}, root = o.paintRoot || 'color-style', tokens = {}, warnings = [], skipped = [], aliased = [], gaps = [];
    for (var i = 0; i < styles.length; i++) {
      var same = sameNamedVariable(styles[i]);
      if (same) { aliased.push({ name: styles[i].name, reason: 'the variable ' + same.name + ' (' + same.collection + ') again, written once as it' }); continue; }
      var built = paintToken(styles[i], o);
      if (built.gap) { gaps.push(built.gap); continue; }
      if (!built.token) { skipped.push({ name: styles[i].name, reason: built.reason }); continue; }
      var path = [slug(root)].concat(String(styles[i].name).split('/').map(slug).filter(Boolean));
      if (!setDeep(tokens, path, built.token))
        warnings.push({ name: styles[i].name, reason: 'name collides at ' + path.join('.') });
    }
    return { tokens: tokens, warnings: warnings, skipped: skipped, aliased: aliased, gaps: gaps };
  }

  /* ---------- files + resolver ---------- */

  /* One folder per collection, one file per mode. The mode is the file and never
   * part of a token path: every mode file declares the same paths with different
   * values, which is what lets a consumer swap one file and change the theme with
   * nothing rewritten. A single-mode collection still gets a folder, so the shape
   * does not change when a second mode is added later. */
  function fileName(collectionName, mode, singleMode) {
    return slug(collectionName) + '/' + (singleMode ? 'value' : slug(mode)) + '.json';
  }

  /* One file per (collection, mode). Single-mode collections drop the suffix.
   * Returns { files:[{name, tokens}], resolver, resolutions, report }.
   *
   * The resolver is the load-bearing half: per-mode files repeat the same token
   * paths, so feeding all of them to one build collides. It is a DTCG Resolver
   * Module 2025.10 document saying which files make which theme, in the
   * standard's own terms, so any conforming tool reads it without knowing this
   * export; `resolutions` is the same thing spelled out, one source list per
   * combination, for the reference check and for builds that cannot read a
   * resolver yet. */
  function buildFiles(snapshot, opts) {
    var o = opts || {};
    var files = [];
    var report = { skipped: [], warnings: [], notExported: [], renamed: [], aliased: [], unstated: { gaps: [], assisted: {} } };
    var axes = [];
    var assist = function (kind, at) { var list = report.unstated.assisted[kind] = report.unstated.assisted[kind] || []; if (list.indexOf(at) < 0) list.push(at); };

    for (var i = 0; i < snapshot.collections.length; i++) {
      var c = snapshot.collections[i];
      var single = c.modes.length === 1;
      var variants = [], held = false, seenModes = {};
      for (var m = 0; m < c.modes.length; m++) {
        var built = buildCollection(c, c.modes[m], o);
        var name = fileName(c.name, c.modes[m], single);
        // two modes that slug alike would write one file over the other
        if (seenModes[name]) throw Object.assign(new Error('collection "' + c.name + '": modes "' + seenModes[name] + '" and "' + c.modes[m] + '" both become ' + name + '; rename one in Figma'), { refused: true });
        seenModes[name] = c.modes[m];
        files.push({ name: name, tokens: built.tokens });
        variants.push({ mode: c.modes[m], file: name });
        if (Object.keys(built.tokens).length) held = true;
        report.unstated.gaps = report.unstated.gaps.concat(built.gaps);
        built.scaled.forEach(function (at) { assist('opacity-scale', at); });
        for (var s = 0; s < built.skipped.length; s++) {
          built.skipped[s].collection = c.name;
          built.skipped[s].mode = c.modes[m];
          report.skipped.push(built.skipped[s]);
        }
        // renames do not vary by mode — record them once, from the first mode
        if (m === 0) for (var r = 0; r < built.renamed.length; r++) {
          built.renamed[r].collection = c.name;
          report.renamed.push(built.renamed[r]);
        }
      }
      // a collection holding nothing DTCG can type (only booleans, say) adds
      // no axis: its modes would multiply the resolutions with nothing between them
      // Figma's default mode (the snapshot records it, `defaultMode`) is the modifier's default; a snapshot from
      // before it was recorded takes the first mode in Figma's order, marked (`assisted`): a guess at the base is never silent
      if (held && !single && !(c.defaultMode && c.modes.indexOf(c.defaultMode) !== -1))
        assist('first-mode-as-default', c.figmaName || c.name);
      if (held) axes.push({ collection: c.name, single: single, defaultMode: c.defaultMode, variants: variants });
      else files.splice(files.length - variants.length, variants.length);
    }

    if (snapshot.textStyles && snapshot.textStyles.length) {
      var ts = buildTextStyles(snapshot.textStyles, o);
      files.push({ name: slug(o.root || 'text-style') + '/value.json', tokens: ts.tokens });
      report.warnings = report.warnings.concat(ts.warnings);
      report.unstated.gaps = report.unstated.gaps.concat(ts.gaps);
      axes.push({ collection: o.root || 'text-style', single: true, variants: [{ mode: null, file: slug(o.root || 'text-style') + '/value.json' }] });
    }

    if (snapshot.paintStyles && snapshot.paintStyles.length) {
      var ps = buildPaintStyles(snapshot.paintStyles, o);
      var psName = slug(o.paintRoot || 'color-style') + '/value.json';
      report.warnings = report.warnings.concat(ps.warnings);
      report.unstated.gaps = report.unstated.gaps.concat(ps.gaps);
      report.skipped = report.skipped.concat(ps.skipped);
      report.aliased = report.aliased.concat(ps.aliased);
      // (every style its variable again: no file of none)
      if (Object.keys(ps.tokens).length) {
        files.push({ name: psName, tokens: ps.tokens });
        axes.push({ collection: o.paintRoot || 'color-style', single: true, variants: [{ mode: null, file: psName }] });
      }
    } else if (snapshot.paintStyles || snapshot.paintStyleCount) {
      report.notExported.push({ what: 'colour styles', count: snapshot.paintStyleCount || 0, reason: 'not exported — the caller passed paintStyles: false, or supplied no snapshot' });
    }

    if (snapshot.effectStyles && snapshot.effectStyles.length) {
      var fx = buildEffectStyles(snapshot.effectStyles, o);
      var fxName = slug(o.effectRoot || 'effect-style') + '/value.json';
      files.push({ name: fxName, tokens: fx.tokens });
      report.warnings = report.warnings.concat(fx.warnings);
      report.unstated.gaps = report.unstated.gaps.concat(fx.gaps);
      report.skipped = report.skipped.concat(fx.skipped);
      axes.push({ collection: o.effectRoot || 'effect-style', single: true, variants: [{ mode: null, file: fxName }] });
    } else if (snapshot.effectStyles || snapshot.effectStyleCount) {
      // Reached when the caller opted out (`effectStyles: false` gives []), which
      // must still be reported: silence here is indistinguishable from a library
      // that has no effect styles, and the whole point of the report is that
      // nothing leaves without saying so.
      report.notExported.push({
        what: 'effect styles',
        count: snapshot.effectStyleCount || 0,
        reason: 'not exported — the caller passed effectStyles: false, or supplied no snapshot'
      });
    }

    // two collections or style roots that slug alike share a folder and the
    // first segment of every token path: one file overwrites the other, or two
    // define the same tokens in one resolution and the later silently wins.
    // Mode files of one collection share their folder by design; their own
    // collisions were refused above.
    var folders = {};
    for (var w = 0; w < axes.length; w++) {
      var folder = axes[w].variants[0].file.split('/')[0];
      if (folders[folder] !== undefined) throw Object.assign(new Error('"' + folders[folder] + '" and "' + axes[w].collection + '" both become ' + folder + '/; rename one in Figma'), { refused: true });
      folders[folder] = axes[w].collection;
    }

    // collections that share an axis have one step a mode and one default between them: two modes joined by spelling alone
    // (`Dark Mode`, `dark-mode`) are marked, and a recorded default the axis does not start at is a gap
    var groups = groupAxes(axes);
    groups.axes.forEach(function (g) {
      var on = axes.filter(function (x) { return g.collections.indexOf(x.collection) >= 0; });
      on.forEach(function (x) {
        x.variants.forEach(function (v) { if (!on[0].variants.some(function (f) { return f.mode === v.mode; })) assist('mode-by-slug', x.collection + '/' + v.mode); });
        if (x.defaultMode && slug(x.defaultMode) !== slug(g.defaultMode)) report.unstated.gaps.push({ at: x.collection, kind: 'default-mode', why: 'its default mode is ' + x.defaultMode + ' in Figma, and ' + on[0].collection + ', on the same modes, starts at ' + g.defaultMode + ': the resolver starts both there' });
      });
    });

    // the resolutions listed only when asked for: they are every combination of the modes, and a library with a dozen
    // mode collections has millions (one community library ran out of memory listing them). The check that every
    // reference resolves needs only the axes (verifyReferences)
    rootRefs(files);
    var out = { files: files, resolver: buildResolver(axes), axes: groups, report: report };
    Object.defineProperty(out, 'resolutions', { enumerable: false, get: function () { return resolutions(axes); } });
    return out;
  }

  /* Cartesian product over the *distinct* mode axes; single-mode files are in
   * every build.
   *
   * Collections that share a mode-name set share an axis and move together —
   * a primitive tier and a semantic tier both carrying Light/Dark are one
   * theme switch, not two. Multiplying them independently is silent and wrong:
   * it doubles the build count and produces combinations (primitive Light +
   * semantic Dark) that no one would ever ship. Found on the first real
   * library rather than in the fixture, which had only one multi-mode
   * collection and so could not express the bug. */
  function axisKey(axis) {
    return axis.variants.map(function (v) { return slug(v.mode); }).sort().join('|');
  }

  /* The single-mode files, and one axis per distinct mode-name set: its
   * collections, and one step per mode (in the first collection's order, whose
   * first mode is Figma's default) carrying every file the group contributes
   * for that mode. */
  function groupAxes(axes) {
    var fixed = [], order = [], grouped = {};
    for (var i = 0; i < axes.length; i++) {
      if (axes[i].single) { fixed.push(axes[i].variants[0].file); continue; }
      var key = axisKey(axes[i]);
      if (!grouped[key]) { grouped[key] = []; order.push(key); }
      grouped[key].push(axes[i]);
    }

    // One axis per distinct mode-name set; each of its steps carries every
    // file that collection group contributes for that mode.
    var axisList = [];
    for (var k = 0; k < order.length; k++) {
      var group = grouped[order[k]];
      var steps = [];
      for (var m = 0; m < group[0].variants.length; m++) {
        var mode = group[0].variants[m].mode;
        var files = [];
        for (var g = 0; g < group.length; g++) {
          for (var vv = 0; vv < group[g].variants.length; vv++)
            if (slug(group[g].variants[vv].mode) === slug(mode)) files.push(group[g].variants[vv].file);
        }
        steps.push({ mode: mode, files: files });
      }
      // the default: the first collection's own, where it recorded one of these modes, else its first
      var def = steps[0].mode, recorded = false;
      for (var d = 0; d < steps.length; d++) if (group[0].defaultMode && slug(steps[d].mode) === slug(group[0].defaultMode)) { def = steps[d].mode; recorded = true; }
      axisList.push({ collections: group.map(function (x) { return x.collection; }), steps: steps, defaultMode: def, recorded: recorded });
    }
    return { fixed: fixed, axes: axisList };
  }

  /* Every combination of one mode per axis, as the files one build reads:
   * the single-mode files first, then each axis's files for its mode. Named by
   * the modes, joined ("dark-desktop"), or "default" with no axis. */
  function resolutions(axes) {
    var g = groupAxes(axes);
    var combos = [[]];
    for (var a = 0; a < g.axes.length; a++) {
      var next = [];
      for (var c = 0; c < combos.length; c++)
        for (var s = 0; s < g.axes[a].steps.length; s++)
          next.push(combos[c].concat([g.axes[a].steps[s]]));
      combos = next;
    }
    var builds = [];
    for (var b = 0; b < combos.length; b++) {
      var picks = combos[b], names = [], sources = g.fixed.slice();
      for (var p = 0; p < picks.length; p++) { names.push(slug(picks[p].mode)); sources = sources.concat(picks[p].files); }
      builds.push({ name: names.join('-') || 'default', sources: sources });
    }
    return builds;
  }

  /* The same axes as a DTCG Resolver Module 2025.10 document
   * (designtokens.org/tr/2025.10/resolver; its schema pins version "2025.10").
   * The single-mode files are one set; each axis is one modifier, its contexts
   * the modes (slugged, as the file names are) and its default Figma's default
   * mode (`defaultMode`, else the first collection's first mode). Figma has no name for an axis, so a modifier is named by the
   * collections that move on it, joined with "+": stable when a mode is added,
   * honest when two tiers share one switch, and the description says it.
   * File references are relative to the resolver, which sits at the export's
   * root; nothing absolute, so an export compares equal wherever it is written. */
  function buildResolver(axes) {
    var g = groupAxes(axes);
    var ref = function (file) { return { $ref: file }; };
    var doc = { version: '2025.10', description: WRITTEN_BY };
    var order = [];
    // the schema wants at least one entry in resolutionOrder: an export with
    // nothing in it still names its one, empty, set
    if (g.fixed.length || !g.axes.length) {
      doc.sets = { base: { description: 'The collections and styles with one mode, in every resolution.', sources: g.fixed.map(ref) } };
      order.push({ $ref: '#/sets/base' });
    }
    for (var a = 0; a < g.axes.length; a++) {
      var ax = g.axes[a];
      var name = ax.collections.map(slug).join('+');
      var contexts = {};
      for (var s = 0; s < ax.steps.length; s++) contexts[slug(ax.steps[s].mode)] = ax.steps[s].files.map(ref);
      if (!doc.modifiers) doc.modifiers = {};
      doc.modifiers[name] = {
        description: 'The Figma modes of ' + ax.collections.join(', ') + '.',
        contexts: contexts,
        'default': slug(ax.defaultMode)
      };
      // marked when Figma's defaultModeId gave it: an export from before it was recorded names only the first mode,
      // and a reader (the house build) trusts the default by this mark alone
      if (ax.recorded) { doc.modifiers[name].$extensions = {}; doc.modifiers[name].$extensions[VENDOR] = { defaultMode: ax.defaultMode }; }
      order.push({ $ref: '#/modifiers/' + name });
    }
    doc.resolutionOrder = order;
    return doc;
  }

  /* ---------- verification ---------- */

  /* Every reference must resolve inside each resolution that uses it, not
   * merely somewhere in the export: a resolution is the set of files one build
   * reads, and a reference that resolves only in another resolution's sources
   * is silent in Figma and fatal there. `files` maps a file name to its parsed
   * tokens; `builds` is resolutions()' list; a source the map does not hold is
   * skipped. Returns { builds, dangling: [{ build, reference }], ok }. */
  function tokenPaths(node, prefix, into) {
    for (var k in node) {
      if (k.charAt(0) === '$' && k !== ROOT) continue;
      var child = node[k];
      if (!child || typeof child !== 'object') continue;
      var p = prefix ? prefix + '.' + k : k;
      if (child.$value !== undefined) into[p] = true; else tokenPaths(child, p, into);
    }
    return into;
  }
  function tokenRefs(node, into) {
    for (var k in node) {
      var child = node[k];
      if (k === '$value') {
        var stack = [child];
        while (stack.length) {
          var cur = stack.pop();
          if (typeof cur === 'string') { var m = /^\{(.+)\}$/.exec(cur); if (m) into.push(m[1]); }
          else if (cur && typeof cur === 'object') for (var j in cur) stack.push(cur[j]);
        }
      } else if (child && typeof child === 'object' && (k.charAt(0) !== '$' || k === ROOT)) tokenRefs(child, into);
    }
    return into;
  }
  /* The same check over the axes rather than the list (buildFiles' `axes`): the axes are independent, so a reference
   * in a file resolves in every resolution that reads that file exactly when it is defined in the single-mode files,
   * in its own file's step, or in every step of some other axis; where it is not, a resolution it fails in is named
   * (its own step, and for each other axis a step that lacks it). Linear in the files, where the list is the product
   * of the modes. */
  function verifyAxes(files, g) {
    var defs = function (list) { var d = {}; for (var i = 0; i < list.length; i++) if (files[list[i]]) tokenPaths(files[list[i]], '', d); return d; };
    var fixed = defs(g.fixed);
    var steps = g.axes.map(function (a) { return a.steps.map(function (s) { return defs(s.files); }); });
    var count = g.axes.reduce(function (n, a) { return n * a.steps.length; }, 1);
    var bad = [], seen = {};
    var check = function (file, at, si) {
      if (!files[file]) return;
      var used = tokenRefs(files[file], []);
      for (var u = 0; u < used.length; u++) {
        var r = used[u];
        if (fixed[r] || (at >= 0 && steps[at][si][r])) continue;
        var somewhere = false;
        for (var x = 0; x < g.axes.length && !somewhere; x++) if (x !== at && steps[x].every(function (d) { return d[r]; })) somewhere = true;
        if (somewhere) continue;
        var names = g.axes.map(function (a, x) {
          if (x === at) return slug(a.steps[si].mode);
          var lack = steps[x].findIndex(function (d) { return !d[r]; });
          return slug(a.steps[lack < 0 ? 0 : lack].mode);
        });
        var name = names.join('-') || 'default';
        if (!seen[name + '\u0000' + r]) { seen[name + '\u0000' + r] = true; bad.push({ build: name, reference: r }); }
      }
    };
    for (var f = 0; f < g.fixed.length; f++) check(g.fixed[f], -1, -1);
    for (var a = 0; a < g.axes.length; a++) for (var s = 0; s < g.axes[a].steps.length; s++) for (var k = 0; k < g.axes[a].steps[s].files.length; k++) check(g.axes[a].steps[s].files[k], a, s);
    return { builds: count, dangling: bad, ok: bad.length === 0 };
  }
  function verifyReferences(files, builds) {
    if (builds && !Array.isArray(builds) && Array.isArray(builds.axes) && Array.isArray(builds.fixed)) return verifyAxes(files, builds);
    // the old call passed { builds }: a list of nothing would pass every check
    if (!Array.isArray(builds)) throw new TypeError('verifyReferences takes the resolutions list or buildFiles\' axes, not ' + typeof builds);
    var bad = [], seen = {};
    for (var b = 0; b < builds.length; b++) {
      var build = builds[b];
      var defined = {}, used = [];
      for (var s = 0; s < build.sources.length; s++) {
        var f = files[build.sources[s]];
        if (!f) continue;
        tokenPaths(f, '', defined);
        tokenRefs(f, used);
      }
      for (var u = 0; u < used.length; u++)
        // one line per build and reference, however many tokens use it
        if (!defined[used[u]] && !seen[build.name + '\u0000' + used[u]]) { seen[build.name + '\u0000' + used[u]] = true; bad.push({ build: build.name, reference: used[u] }); }
    }
    return { builds: builds.length, dangling: bad, ok: bad.length === 0 };
  }

  var DTCG = {
    slug: slug, pathFor: pathFor, refFor: refFor, collectionSlugs: collectionSlugs, slugsOf: slugsOf, sameNamedVariable: sameNamedVariable,
    colorValue: colorValue, hexOf: hexOf, dimension: dimension,
    fontWeight: fontWeight, WEIGHTS: WEIGHTS, classify: classify, opacityScale: opacityScale, isPercent: isPercent,
    buildCollection: buildCollection, typographyToken: typographyToken, lineRatio: lineRatio,
    shadowLayer: shadowLayer, shadowToken: shadowToken, buildEffectStyles: buildEffectStyles,
    paintToken: paintToken, buildPaintStyles: buildPaintStyles, isOpacity: isOpacity, typedByName: typedByName,
    isLossy: isLossy, renamedSegments: renamedSegments,
    buildTextStyles: buildTextStyles, fileName: fileName,
    buildFiles: buildFiles, resolutions: resolutions, buildResolver: buildResolver, VENDOR: VENDOR, WRITTEN_BY: WRITTEN_BY, OURS: OURS,
    verifyReferences: verifyReferences
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = DTCG;
  if (typeof globalThis !== 'undefined') globalThis.DTCG = DTCG;
})();
