/*
 * A TrueType face made here for tests: every character in `cover` (code point ranges, printable ASCII by default) drawn
 * by one blank glyph `advance` units wide on a 1000-unit em, so text set in it is exactly characters × size × advance /
 * 1000 wide, a width no installed face gives by chance. Enough for Chrome's font sanitiser and for layout.
 *
 *   fs.writeFileSync(f, face('Synthetic Test Face', { advance: 1000, weight: 400, cover: [[0x61, 0x7a]] }))
 *
 * With `axes` ([tag, min, default, max] each) it is a variable face: an fvar table, those axes and one named instance at
 * each axis's default, with the instance's PostScript name and, given `prefix`, the variations PostScript name prefix
 * (name ID 25), then each of `instances` ([subfamily, ...coordinates]) with no PostScript name of its own (0xFFFF), as
 * Inter 3's are. No glyph varies: enough for Chrome to take it, and name it, as a variable font.
 *
 * Its line box: hhea and OS/2 typo both 800 over the baseline and 200 under it, no gap; `ascender` moves hhea's alone,
 * and `useTypo` sets OS/2's USE_TYPO_METRICS bit.
 */
import zlib from 'node:zlib';

const be = (fields) => Buffer.concat(fields.map(([bits, v]) => { const b = Buffer.alloc(bits / 8); if (bits === 16) b.writeUInt16BE(v & 0xffff); else b.writeUInt32BE(v >>> 0); return b; }));
const sum = (b) => { const p = Buffer.concat([b, Buffer.alloc((4 - (b.length % 4)) % 4)]); let s = 0; for (let i = 0; i < p.length; i += 4) s = (s + p.readUInt32BE(i)) >>> 0; return s; };

export function face(family, { advance = 1000, weight = 400, cover = [[0x20, 0x7e]], axes = null, prefix = null, instances = [], ascender = 800, useTypo = false } = {}) {
  const glyphs = 2; // .notdef, and the one glyph every covered character takes
  const u16 = (...v) => v.map((x) => [16, x]), u32 = (...v) => v.map((x) => [32, x]);
  const head = be([...u32(0x10000, 0x10000, 0, 0x5f0f3cf5), ...u16(0x000b, 1000), ...u32(0, 0, 0, 0), ...u16(0, 0, 1000, 800, 0, 8, 2, 0, 0)]);
  const hhea = be([...u32(0x10000), ...u16(ascender, -200, 0, advance, 0, 0, advance, 1, 0, 0, 0, 0, 0, 0, 0, glyphs)]);
  const maxp = be([...u32(0x10000), ...u16(glyphs, 4, 1, 0, 0, 2, 0, 0, 0, 0, 0, 0, 0, 0)]);
  const os2 = be([...u16(4, advance, weight, 5, 0, 650, 700, 0, 140, 650, 700, 0, 480, 50, 250, 0), ...Array(5).fill([16, 0]), ...u32(1, 0, 0, 0), ...u32(0x53594e54), ...u16(useTypo ? 0xc0 : 0x40, Math.min(0xffff, cover[0][0]), Math.min(0xffff, cover[cover.length - 1][1]), 800, -200, 0, 800, 200), ...u32(1, 0), ...u16(500, 700, 0, 32, 1)]);
  const hmtx = be(Array.from({ length: glyphs }, () => u16(advance, 0)).flat());
  // (format 13, many characters to one glyph, under Windows' full Unicode encoding)
  const cmap = be([...u16(0, 1, 3, 10), ...u32(12), ...u16(13, 0), ...u32(16 + 12 * cover.length, 0, cover.length), ...cover.flatMap(([a, b]) => u32(a, b, 1))]);
  const notdef = be(u16(1, 0, 0, 1000, 800, 3, 0)), outline = Buffer.from([1, 1, 1, 1]), coords = be(u16(0, 1000, 0, -1000, 0, 0, 800, 0));
  const glyf = Buffer.concat([notdef, outline, coords, Buffer.alloc(2)]);
  const loca = be([...u16(0), ...Array(glyphs).fill([16, glyf.length / 2])]);
  const ps = `${family.replace(/[^A-Za-z0-9]/g, '')}-${weight}`;
  const named = [[1, family], [2, 'Regular'], [3, `${family} test`], [4, family], [6, ps], ...(prefix ? [[25, prefix]] : []), ...(axes || []).map(([tag], i) => [256 + i, tag]), ...(axes ? [[300, `${ps}-Instance`]] : []), ...instances.map(([sub], i) => [310 + i, sub])];
  const names = named.map(([id, s]) => [id, Buffer.from(s, 'utf16le').swap16()]);
  // (fvar: its axes, then one instance at the defaults, named by its subfamily, 2, and its PostScript name, 300, then
  // each of `instances`, by its subfamily, 310 on, and no PostScript name)
  const fvar = axes && be([...u16(1, 0, 16, 2, axes.length, 20, 1 + instances.length, 6 + 4 * axes.length), ...axes.flatMap(([tag, lo, def, hi], i) => [...u32(Buffer.from(tag).readUInt32BE(0), lo * 65536, def * 65536, hi * 65536), ...u16(0, 256 + i)]), ...u16(2, 0), ...axes.flatMap(([, , def]) => u32(def * 65536)), ...u16(300),
    ...instances.flatMap(([, ...at], i) => [...u16(310 + i, 0), ...at.map((v) => [32, v * 65536]), ...u16(0xffff)])]);
  let at = 0; const records = names.map(([id, s]) => { const r = u16(3, 1, 0x409, id, s.length, at); at += s.length; return r; }).flat();
  const name = Buffer.concat([be([...u16(0, names.length, 6 + 12 * names.length), ...records]), ...names.map(([, s]) => s)]);
  const post = be([...u32(0x30000, 0), ...u16(-100, 50), ...u32(0, 0, 0, 0, 0)]);
  const tables = Object.entries({ 'OS/2': os2, cmap, glyf, head, hhea, hmtx, loca, maxp, name, post, ...(fvar && { fvar }) }).sort(([a], [b]) => (a < b ? -1 : 1));
  const dir = 12 + 16 * tables.length;
  let offset = dir; const parts = [], entries = [];
  for (const [tag, data] of tables) {
    entries.push(Buffer.concat([Buffer.from(tag), be(u32(sum(data), offset, data.length))]));
    const padded = Buffer.concat([data, Buffer.alloc((4 - (data.length % 4)) % 4)]);
    parts.push(padded); offset += padded.length;
  }
  const font = Buffer.concat([be([...u32(0x10000), ...u16(tables.length, 128, 3, tables.length * 16 - 128)]), ...entries, ...parts]);
  // head's checkSumAdjustment: what makes the whole file sum to 0xB1B0AFBA
  font.writeUInt32BE((0xb1b0afba - sum(font)) >>> 0, dir + tables.slice(0, tables.findIndex(([t]) => t === 'head')).reduce((n, [, d]) => n + d.length + ((4 - (d.length % 4)) % 4), 0) + 8);
  return font;
}

/* The same face as a WOFF (each table deflated, W3C WOFF 1.0) or a WOFF2 (every table untransformed, one Brotli stream,
   W3C WOFF2 §5), as a project serves it. */
export function wrap(font, kind) {
  const n = font.readUInt16BE(4), pad = (b) => Buffer.concat([b, Buffer.alloc((4 - (b.length % 4)) % 4)]);
  const tables = Array.from({ length: n }, (_, i) => { const o = 12 + 16 * i, at = font.readUInt32BE(o + 8); return { tag: font.toString('latin1', o, o + 4), sum: font.readUInt32BE(o + 4), data: font.subarray(at, at + font.readUInt32BE(o + 12)) }; });
  const sfntSize = 12 + 16 * n + tables.reduce((t, x) => t + pad(x.data).length, 0);
  if (kind === 'woff') {
    let at = 44 + 20 * n; const dir = [], data = [];
    for (const t of tables) { const z = zlib.deflateSync(t.data), d = z.length < t.data.length ? z : t.data; dir.push(Buffer.concat([Buffer.from(t.tag, 'latin1'), be([[32, at], [32, d.length], [32, t.data.length], [32, t.sum]])])); data.push(pad(d)); at += pad(d).length; }
    return Buffer.concat([Buffer.from('wOFF'), be([[32, 0x10000], [32, at], [16, n], [16, 0], [32, sfntSize], [16, 1], [16, 0], [32, 0], [32, 0], [32, 0], [32, 0], [32, 0]]), ...dir, ...data]);
  }
  const base128 = (v) => { const out = [v & 127]; while ((v = Math.floor(v / 128))) out.unshift((v & 127) | 128); return Buffer.from(out); };
  const dir = Buffer.concat(tables.map((t) => Buffer.concat([Buffer.from([63 | (t.tag === 'glyf' || t.tag === 'loca' ? 3 << 6 : 0)]), Buffer.from(t.tag, 'latin1'), base128(t.data.length)])));
  const stream = zlib.brotliCompressSync(Buffer.concat(tables.map((t) => t.data))), body = pad(Buffer.concat([dir, stream]));
  return Buffer.concat([Buffer.from('wOF2'), be([[32, 0x10000], [32, 48 + body.length], [16, n], [16, 0], [32, sfntSize], [32, stream.length], [16, 1], [16, 0], [32, 0], [32, 0], [32, 0], [32, 0], [32, 0]]), body]);
}

/* Faces as one TrueType collection (OpenType 1.9 'TTC Header'): the 'ttcf' tag, version 1.0, how many fonts, and each
   font's table directory at the offset listed, its tables' offsets counted from the start of the file. */
export function collection(...fonts) {
  const pad = (b) => Buffer.concat([b, Buffer.alloc((4 - (b.length % 4)) % 4)]);
  let at = 12 + 4 * fonts.length; const offsets = [], parts = [];
  for (const f of fonts.map((x) => pad(Buffer.from(x)))) {
    for (let i = 0; i < f.readUInt16BE(4); i++) f.writeUInt32BE(f.readUInt32BE(12 + 16 * i + 8) + at, 12 + 16 * i + 8);
    offsets.push([32, at]); parts.push(f); at += f.length;
  }
  return Buffer.concat([Buffer.from('ttcf'), be([[32, 0x10000], [32, fonts.length], ...offsets]), ...parts]);
}
