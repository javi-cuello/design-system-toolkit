// figma-screens-repair — scripts/relink-text.js (step 2, exact relinks: a text given the one library text style it already matches)
// Runs inside the Figma plugin context after the screens prelude (FCA, figma): the audit's own finder (FCA.composedFrame)
// names each text that carries no text style; each is given the ONE library text style whose every property is the text's
// own. None, or more than one, or a match that could not be judged in full, is never applied: the text is offered, for
// step 3. A dry run unless `write`.
//   relinkTexts(screen, styles, { write, importMs }) → { id, screen, applied: [row], offered: [row], left?, dry | written, restored?, stop? }
// `styles`: the library's text styles, from its stored snapshot: { name, key, family, weight (the font style name),
// size, lineHeight, letterSpacing, authored }. The snapshot holds no text case, decoration, indent, trim or list
// spacing, so it only narrows (family, weight, size); each remaining style is imported and compared on every property a
// text style sets. A property missing on either side is not judged: that style is offered, never applied.
// row: { key: "screen-text|" + screen.id, layer, id, to, why?, candidates? }; `left`: { key, why }.

const PROPS = ["fontName", "fontSize", "lineHeight", "letterSpacing", "paragraphSpacing", "paragraphIndent", "listSpacing",
  "hangingPunctuation", "hangingList", "leadingTrim", "textCase", "textDecoration"];
const STEP = "enable the library in this file (Assets → Libraries), then run again";
const isMixed = (v) => typeof v === "symbol" || (figma.mixed !== undefined && v === figma.mixed);
const num = (x) => (typeof x === "number" ? String(Math.fround(x)) : null);
// (a property as one string; null where it is not there to judge)
function canon(v) {
  if (v === undefined || v === null) return null;
  if (typeof v === "number") return num(v);
  if (typeof v === "boolean" || typeof v === "string") return String(v);
  if (typeof v === "object" && typeof v.family === "string") return v.style === undefined ? null : v.family + "|" + v.style;
  if (typeof v === "object" && typeof v.unit === "string") {
    if (v.unit === "AUTO") return "AUTO";
    const n = num(v.value);
    return n === null ? null : v.unit + ":" + n;
  }
  return null;
}
const stateOf = (node) => {
  const o = {};
  for (const p of PROPS) o[p] = node[p];
  return { props: o, raw: PROPS.map((p) => canon(node[p])).join("\n"), characters: node.characters, width: node.width, height: node.height, fills: JSON.stringify(node.fills), styleId: node.textStyleId };
};
// (the text against a style, property by property: "same", "differs" or "unjudged")
function judge(node, style) {
  let unjudged = false;
  for (const p of PROPS) {
    const a = canon(node[p]), b = canon(style[p]);
    if (a === null || b === null) { unjudged = true; continue; }
    if (a !== b) return "differs";
  }
  return unjudged ? "unjudged" : "same";
}

// (a style by key, imported once, held to a time: an import can hang where the file has not enabled the library; a
// failure is kept, so the wait is not paid for each text)
function importOnce(cache, key, ms) {
  if (!cache.has(key)) {
    cache.set(key, (async () => {
      let timer; const late = new Promise((_, no) => { timer = setTimeout(() => no(new Error("timed out")), ms); });
      try { return { style: await Promise.race([figma.importStyleByKeyAsync(key), late]) }; }
      catch (e) { return { failed: String((e && e.message) || e) }; }
      finally { clearTimeout(timer); }
    })());
  }
  return cache.get(key);
}

async function loadFonts(node, extra) {
  const fonts = [];
  if (!isMixed(node.fontName) && node.fontName) fonts.push(node.fontName);
  if (extra && extra.fontName) fonts.push(extra.fontName);
  for (const f of fonts) await figma.loadFontAsync(f);
}
// (put back: the style cleared, each property as it was)
async function putBack(node, was) {
  await loadFonts(node, { fontName: was.props.fontName });
  await node.setTextStyleIdAsync("");
  for (const p of PROPS) if (was.props[p] !== undefined && canon(node[p]) !== canon(was.props[p])) node[p] = was.props[p];
}
const same = (node, was) => { const now = stateOf(node); return now.raw === was.raw && now.characters === was.characters && now.width === was.width && now.height === was.height && now.fills === was.fills; };

async function relinkTexts(screen, styles, opts) {
  const write = !!(opts && opts.write), ms = (opts && opts.importMs) || 15000, key = "screen-text|" + screen.id;
  const found = (await FCA.composedFrame(screen, [], {})).findings.filter((f) => f.kind === "raw" && f.type === "TEXT" && f.styled === false);
  const applied = [], offered = [], plan = [], cache = new Map();
  for (const f of found) {
    const node = await figma.getNodeByIdAsync(f.id).catch(() => null) || screen.findOne((x) => x.id === f.id);
    if (!node) continue;
    const row = { key, layer: f.path, id: f.id };
    const parts = PROPS.filter((p) => isMixed(node[p]));
    if (parts.length) { offered.push({ ...row, to: null, why: "styled in parts (" + parts.join(", ") + ")", candidates: [] }); continue; }
    // (the snapshot narrows: exact family, weight and size, as a number to float noise)
    const near = styles.filter((s) => node.fontName && s.family === node.fontName.family && s.weight === node.fontName.style && num(s.size) !== null && num(s.size) === num(node.fontSize));
    const exact = [], unjudged = []; let failed = null;
    for (const s of near) {
      const got = await importOnce(cache, s.key, ms);
      if (got.failed) { failed = got.failed; continue; }
      const v = judge(node, got.style);
      if (v === "same") exact.push({ s, style: got.style }); else if (v === "unjudged") unjudged.push({ s, style: got.style });
    }
    const names = exact.concat(unjudged).map((x) => x.s.name);
    if (failed) offered.push({ ...row, to: null, why: "the library's text style could not be imported: " + STEP, candidates: near.map((s) => s.name) });
    else if (exact.length === 1 && !unjudged.length) plan.push({ row: { ...row, to: exact[0].s.name }, node, style: exact[0].style });
    else offered.push({ ...row, to: null, why: !names.length ? "no text style has every property of this text" : exact.length > 1 ? exact.length + " text styles match" : "a property of the style or the text could not be judged", candidates: names });
  }
  if (!write || !plan.length) return { id: screen.id, screen: screen.name, applied: plan.map((p) => p.row), offered, dry: !write };
  // (the write: each styled, then read back: the style set, the text, its size and its fills as they were. Any miss puts
  // every text this screen changed back, and that is read back too)
  const done = [];
  try {
    for (const p of plan) {
      p.was = stateOf(p.node);
      done.push(p);
      await loadFonts(p.node, p.style);
      await p.node.setTextStyleIdAsync(p.style.id);
      if (p.node.textStyleId !== p.style.id || !same(p.node, p.was)) throw new Error(p.row.layer + ": not styled as planned");
      applied.push(p.row);
    }
  } catch (e) {
    for (const p of done.reverse()) { try { await putBack(p.node, p.was); } catch (err) { /* read below */ } }
    const back = done.every((p) => p.node.textStyleId === p.was.styleId && same(p.node, p.was));
    return { id: screen.id, screen: screen.name, applied: [], offered, left: { key, why: String((e && e.message) || e) }, restored: back, ...(back ? {} : { stop: true }) };
  }
  return { id: screen.id, screen: screen.name, applied, offered, written: true };
}

return { relinkTexts, judge, canon };
