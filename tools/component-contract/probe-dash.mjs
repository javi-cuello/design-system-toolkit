#!/usr/bin/env node
/*
 * probe-dash.mjs — the dash and gap Chrome draws for `border: Npx dashed`, read from the pixels of a screenshot (headless
 * Chrome through tools/shared/cdp): one line per width, the first runs of dark (D) and clear (g) pixels along the top edge
 * of a box. A computed style holds `border-style: dashed` and no lengths, so pixels are the only way to read them.
 * to-figma.mjs `dashedFor` is the rule read from this output (2026-12-05); run it again to re-check against a newer Chrome.
 *
 *   node tools/component-contract/probe-dash.mjs
 */
import zlib from 'node:zlib';
import { launch, newPage, attach, navigate, screenshot } from '../shared/cdp.mjs';
function png(b64) {
  const b = Buffer.from(b64, 'base64'); let o = 8, w, h, ct, idat = [];
  while (o < b.length) { const l = b.readUInt32BE(o), t = b.toString('ascii', o + 4, o + 8); if (t === 'IHDR') { w = b.readUInt32BE(o + 8); h = b.readUInt32BE(o + 12); ct = b[o + 17]; } if (t === 'IDAT') idat.push(b.subarray(o + 8, o + 8 + l)); o += 12 + l; }
  const bpp = ct === 6 ? 4 : 3, raw = zlib.inflateSync(Buffer.concat(idat)), st = w * bpp, px = Buffer.alloc(h * st);
  for (let y = 0; y < h; y++) { const f = raw[y * (st + 1)]; for (let x = 0; x < st; x++) { const v = raw[y * (st + 1) + 1 + x], a = x >= bpp ? px[y * st + x - bpp] : 0, up = y ? px[(y - 1) * st + x] : 0, c = x >= bpp && y ? px[(y - 1) * st + x - bpp] : 0; let r; if (f === 0) r = v; else if (f === 1) r = v + a; else if (f === 2) r = v + up; else if (f === 3) r = v + ((a + up) >> 1); else { const p = a + up - c, pa = Math.abs(p - a), pb = Math.abs(p - up), pc = Math.abs(p - c); r = v + (pa <= pb && pa <= pc ? a : pb <= pc ? up : c); } px[y * st + x] = r & 255; } }
  return { w, h, dark: (x, y) => px[y * st + x * bpp] < 128 };
}
const runs = (line) => { const out = []; let cur = line[0], n = 0; for (const v of line) { if (v === cur) n++; else { out.push([cur ? 'D' : 'g', n]); cur = v; n = 1; } } out.push([cur ? 'D' : 'g', n]); return out; };
const browser = await launch({});
try {
  const page = await newPage(browser.endpoint), tab = await attach(page);
  for (const [W, L] of [[1, 200], [2, 200], [3, 200], [4, 200], [6, 240], [8, 240]]) {
    const html = `<body style="margin:0;background:#fff"><div style="margin:20px;width:${L}px;height:40px;box-sizing:border-box;border:${W}px dashed #000"></div>`;
    await navigate(tab, 'http://probe.test/', { html });
    const img = png(await screenshot(tab, { x: 0, y: 0, width: L + 40, height: 80 }));
    const y = 20 + Math.floor(W / 2); // mid of the top edge
    const line = []; for (let x = 20; x < 20 + L; x++) line.push(img.dark(x, y));
    console.log(`W=${W}`, JSON.stringify(runs(line).slice(0, 8)));
  }
} finally { await browser.close(); }
