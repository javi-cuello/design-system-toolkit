#!/usr/bin/env node
/*
 * probe-dash.mjs — the dash and gap Chrome draws for `border: Npx dashed`, read from the pixels of a screenshot (headless
 * Chrome through tools/shared/cdp): one line per width, the first runs of dark (D) and clear (g) pixels along the top edge
 * of a box. A computed style holds `border-style: dashed` and no lengths, so pixels are the only way to read them.
 * to-figma.mjs `dashedFor` is the rule read from this output (2026-12-05); run it again to re-check against a newer Chrome.
 *
 *   node tools/component-contract/probe-dash.mjs
 *
 * Run by hand: no suite covers it, for what it prints is what the browser of the day draws.
 */
import { launch, newPage, attach, navigate, screenshot } from '../shared/cdp.mjs';
import { decodePng } from './looks.mjs';
const runs = (line) => { const out = []; let cur = line[0], n = 0; for (const v of line) { if (v === cur) n++; else { out.push([cur ? 'D' : 'g', n]); cur = v; n = 1; } } out.push([cur ? 'D' : 'g', n]); return out; };
const browser = await launch({});
try {
  const page = await newPage(browser.endpoint), tab = await attach(page);
  for (const [W, L] of [[1, 200], [2, 200], [3, 200], [4, 200], [6, 240], [8, 240]]) {
    const html = `<body style="margin:0;background:#fff"><div style="margin:20px;width:${L}px;height:40px;box-sizing:border-box;border:${W}px dashed #000"></div>`;
    await navigate(tab, 'http://probe.test/', { html });
    const img = decodePng(Buffer.from(await screenshot(tab, { x: 0, y: 0, width: L + 40, height: 80 }), 'base64'));
    const y = 20 + Math.floor(W / 2); // mid of the top edge
    const line = []; for (let x = 20; x < 20 + L; x++) line.push(img.px[(y * img.w + x) * 4] < 128);
    console.log(`W=${W}`, JSON.stringify(runs(line).slice(0, 8)));
  }
} finally { await browser.close(); }
