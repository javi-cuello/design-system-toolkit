// figma-screens-repair — scripts/relink-text.js (step 2, exact relinks: a text given the one library text style it already matches)
// Runs inside the Figma plugin context after the screens prelude (FCA, figma) and relink-book.js (RELINK): the audit's own finder (FCA.composedFrame)
// names each text that carries no text style; each is given the ONE library text style whose every property is the text's
// own. None, or more than one, or a match that could not be judged in full, is never applied: the text is offered, for
// step 3. A dry run unless `write`.
//   relinkTexts(screen, styles, { write, importMs }) → { id, screen, applied: [row], offered: [row], left?, dry | written, restored?, stop? }
//   relinkForeignStyles(screen, styles, { write, sources, picks }) → { …, restyled: [row], offered: [row], left? }
// does the same for a text whose style another library publishes: the official one of its name.
// `styles`: the library's text styles, from its stored snapshot: { name, key, family, weight (the font style name),
// size, lineHeight, letterSpacing, authored }. The snapshot holds no text case, decoration, indent, trim or list
// spacing, so it only narrows (family, weight, size); each remaining style is imported and compared on every property a
// text style sets. A property missing on either side is not judged: that style is offered, never applied.
// row: { key: "screen-text|" + screen.id, layer, id, to, why?, look?, candidates? }; `left`: { key, why }. `look`, on an offered
// row: what the text shows ({ family, weight, size, lineHeight, letterSpacing, more, bound }), for offers.mjs: `more`, any other
// property not at Figma's default, and a variable font's axes, which the snapshot does not hold; `bound`, its fields bound to a variable. None on a text styled or bound in parts.

const PROPS = ["fontName", "fontSize", "lineHeight", "letterSpacing", "paragraphSpacing", "paragraphIndent", "listSpacing",
  "hangingPunctuation", "hangingList", "leadingTrim", "textCase", "textDecoration", "textWrapStyle"];
// (the type fields a variable can bind on a text, OVERRIDES.TEXT_BINDABLE: a text style puts its own bindings in their
// place. A text whose style was taken off keeps the style's own bindings, so equal ones are no loss: figma-fact:style-off-keeps-its-bindings)
const BINDABLE = ["fontFamily", "fontSize", "fontStyle", "fontWeight", "letterSpacing", "lineHeight", "paragraphSpacing", "paragraphIndent"];
const isMixed = (v) => typeof v === "symbol" || (figma.mixed !== undefined && v === figma.mixed);
const num = (x) => (typeof x === "number" ? String(Math.fround(x)) : null);
// (a variable font's axes: its style's name stays "Regular" at any weight set beside it, figma-fact:axes-beside-the-style-name)
const axesOf = (font) => (font && font.variationSettings ? Object.entries(font.variationSettings).sort(([a], [b]) => (a < b ? -1 : 1)).map(([a, v]) => a + " " + num(v)).join(", ") : null);
// (a property as one string; null where it is not there to judge)
function canon(v) {
  if (v === undefined || v === null) return null;
  if (typeof v === "number") return num(v);
  if (typeof v === "boolean" || typeof v === "string") return String(v);
  if (typeof v === "object" && typeof v.family === "string") return v.style === undefined ? null : [v.family, v.style, axesOf(v)].filter((x) => x !== null).join("|");
  if (typeof v === "object" && typeof v.unit === "string") {
    if (v.unit === "AUTO") return "AUTO";
    const n = num(v.value);
    return n === null ? null : v.unit + ":" + n;
  }
  return null;
}
const idsOf = (v) => [].concat(v || []).map((a) => a && a.id);
// (each type field a variable is bound to: { field: [variable ids] }, one id a range)
const boundOf = (x) => Object.fromEntries(BINDABLE.map((p) => [p, idsOf((x.boundVariables || {})[p])]).filter(([, ids]) => ids.length));
// (whether a style binds every bound field of the text to the same one variable, so nothing bound is lost to it)
const keeps = (style, bound) => { const own = boundOf(style); return Object.entries(bound).every(([p, ids]) => own[p] && own[p].length === 1 && ids.every((id) => id && id === own[p][0])); };
// (the fields bound on a part of the text only, or to another variable there: the text's own list names a field once,
// whatever part it covers, figma-fact:part-bound-reads-as-bound)
const partBound = (node) => { const parts = node.getStyledTextSegments(["boundVariables"]).map(boundOf); return BINDABLE.filter((p) => new Set(parts.map((b) => JSON.stringify(b[p] || []))).size > 1); };
// (the OpenType features set on a text, on or off, by its parts: Figma gives none of a text style's, nor sets one back)
const featuresOf = (node) => { const s = node.getStyledTextSegments(["openTypeFeatures"]).map((p) => [p.start, p.end, Object.entries(p.openTypeFeatures || {}).map(([k, on]) => k + (on ? "" : " off")).sort().join(", ")]); return s.some((p) => p[2]) ? s : []; };
const saysOf = (features) => [...new Set(features.map((p) => p[2]).filter(Boolean))].join("; ");
const stateOf = (node) => {
  const o = {};
  for (const p of PROPS) o[p] = node[p];
  return { props: o, raw: PROPS.map((p) => canon(node[p])).join("\n"), characters: node.characters, width: node.width, height: node.height, fills: JSON.stringify(node.fills), styleId: node.textStyleId, bound: boundOf(node), features: JSON.stringify(featuresOf(node)) };
};
const PLAIN = { paragraphSpacing: 0, paragraphIndent: 0, listSpacing: 0, hangingPunctuation: false, hangingList: false, leadingTrim: "NONE", textCase: "ORIGINAL", textDecoration: "NONE", textWrapStyle: "AUTO" };
const lookOf = (node) => {
  const of = (p) => (node[p] === undefined ? null : node[p]), font = of("fontName"), axes = axesOf(font), features = saysOf(featuresOf(node));
  return { family: font && font.family, weight: font && font.style, size: of("fontSize"), lineHeight: of("lineHeight"), letterSpacing: of("letterSpacing"),
    // (the axes always, where read: a style of any size can be picked, and the snapshot holds none to compare)
    more: { ...Object.fromEntries(Object.entries(PLAIN).filter(([p, plain]) => of(p) !== null && of(p) !== plain).map(([p]) => [p, canon(node[p])])), ...(axes !== null && { fontAxes: axes }), ...(features && { openTypeFeatures: features }) }, bound: boundOf(node) };
};
// (the text against a style, property by property: "same", "differs" or "unjudged")
function judge(node, style) {
  let unjudged = false;
  for (const p of PROPS) {
    const a = canon(node[p]), b = canon(style[p]);
    if (a === null || b === null || (p === "fontName" && (axesOf(node[p]) === null) !== (axesOf(style[p]) === null) && a.split("|", 2).join() === b.split("|", 2).join())) { unjudged = true; continue; }
    if (a !== b) return "differs";
  }
  return unjudged ? "unjudged" : "same";
}

async function loadFonts(node, extra) {
  const fonts = [];
  if (!isMixed(node.fontName) && node.fontName) fonts.push(node.fontName);
  if (extra && extra.fontName) fonts.push(extra.fontName);
  for (const f of fonts) await figma.loadFontAsync(f);
}
// (put back: the style cleared, the bindings it leaves behind taken off, each property as it was. Taken off over the
// text's whole range: on a text of two colours the text's own setBoundVariable does nothing, figma-fact:unbind-by-range)
async function putBack(node, was, ms) {
  await RELINK.held(() => loadFonts(node, { fontName: was.props.fontName }), ms, true);
  await RELINK.held(() => node.setTextStyleIdAsync(""), ms, true);
  for (const p of Object.keys(boundOf(node))) if (!was.bound[p]) node.setRangeBoundVariable(0, node.characters.length, p, null);
  for (const p of PROPS) if (was.props[p] !== undefined && canon(node[p]) !== canon(was.props[p])) node[p] = was.props[p];
}
const same = (node, was) => { const now = stateOf(node); return now.raw === was.raw && now.characters === was.characters && now.width === was.width && now.height === was.height && now.fills === was.fills && now.features === was.features; };

// (what a text was judged on, its size aside: another text's write may move that)
const unmoved = (node, saw) => { const now = stateOf(node); return ["raw", "characters", "fills", "features", "styleId"].every((k) => now[k] === saw[k]) && JSON.stringify(now.bound) === JSON.stringify(saw.bound); };
// (a text back as it was before its write, its style and bindings too)
const held = (p) => { try { return p.node.textStyleId === p.was.styleId && same(p.node, p.was) && JSON.stringify(boundOf(p.node)) === JSON.stringify(p.was.bound); } catch (e) { return false; } };

// (a picked style read back: the text shows every property the style has, its words and its fills as they were; its size may move)
const taken = (node, style, was) => { const now = stateOf(node); return judge(node, style) === "same" && now.characters === was.characters && now.fills === was.fills && now.features === was.features; };
// (what a style shows, as one string: what a taken row brings)
const markOf = (style) => PROPS.map((p) => canon(style[p])).join("; ");

// (what a missed write's rows say. One Figma never answered may still land after its put back, so the run stops there)
function missed(key, plan, done, e) {
  const late = !!(e && e.late), back = !late && done.every(held), why = RELINK.said(e), last = done[done.length - 1];
  for (const p of plan) p.offer(!done.includes(p) ? "not reached: a write on this screen missed (" + why + ")" : why + (!held(p) ? ", and not back as it was" : late && p === last ? ", put back, though the write may still land" : ", put back"), !done.includes(p) || late);
  return { left: { key, why }, restored: back, ...(back ? {} : { stop: true }) };
}

async function relinkTexts(screen, styles, opts) {
  const write = !!(opts && opts.write), ms = (opts && opts.importMs) || 15000, key = "screen-text|" + screen.id;
  const found = (await RELINK.finds(() => FCA.composedFrame(screen, [], {}))).filter((f) => f.kind === "raw" && f.type === "TEXT" && f.styled === false);
  return RELINK.account(screen, key, "applied", found, async (book) => {
    const plan = [], end = {}, imported = RELINK.importer((k) => figma.importStyleByKeyAsync(k), ms, "text style");
    for (const f of found) {
      const row = { key, layer: f.path, id: f.id }; let look = null;
      const offer = (why, candidates = [], gap = false) => book.offer(f, { ...row, to: null, why, ...(look && { look }), candidates }, gap);
      if (RELINK.over()) { offer(RELINK.LATE, [], true); continue; }
      const node = await RELINK.held(() => figma.getNodeByIdAsync(f.id), ms).catch(() => null) || screen.findOne((x) => x.id === f.id);
      if (!node) { offer("its layer can no longer be found", [], true); continue; }
      const parts = PROPS.filter((p) => isMixed(node[p]));
      if (parts.length) { offer("styled in parts (" + parts.join(", ") + ")"); continue; }
      const some = partBound(node);
      if (some.length) { offer("bound to a variable in parts (" + some.join(", ") + ")"); continue; }
      look = lookOf(node); const saw = stateOf(node);
      const features = look.more.openTypeFeatures, bound = look.bound, tied = Object.keys(bound);
      // (the snapshot narrows: exact family, weight and size, as a number to float noise)
      const near = styles.filter((s) => node.fontName && s.family === node.fontName.family && s.weight === node.fontName.style && num(s.size) !== null && num(s.size) === num(node.fontSize));
      const exact = [], unjudged = [], losing = []; let failed = null, gap = false;
      for (const s of near) {
        const got = await imported(s.key);
        if (got.hung) end.left = { key, why: got.why };
        if (!got.value) { failed = got.why; continue; }
        const v = judge(node, got.value);
        if (v !== "differs" && !keeps(got.value, bound)) losing.push(s.name); else if (v === "same" && !features) exact.push({ s, style: got.value }); else if (v !== "differs") unjudged.push({ s, style: got.value });
      }
      const names = exact.concat(unjudged).map((x) => x.s.name);
      if (failed) { offer(failed, near.map((s) => s.name), true); continue; }
      // (what the person said comes first: "keep" holds even where a style now matches)
      const open = exact.length !== 1 || unjudged.length > 0, pick = RELINK.pickOf(opts && opts.picks, "screen-text", { ...row, to: null, look });
      const none = tied.length ? "bound to a variable (" + tied.join(", ") + "), which " + (losing.length ? "the text style would replace" : "no text style of its look binds the same") : "no text style has every property of this text";
      let chosen = null;
      if (RELINK.kept(opts && opts.picks, "screen-text", row)) { offer(RELINK.KEPT, names); continue; }
      if (pick && pick.stale) row.refused = pick.stale;
      else if (pick) {
        const s = styles.find((x) => x.key === pick.take), got = s ? await imported(s.key) : { why: "the picked text style is not in the library" };
        if (got.hung) end.left = { key, why: got.why };
        // (a binding the style does not hold would be lost to it, and a put back cannot name it again)
        if (!got.value) { row.refused = got.why; if (got.gap) gap = got.why; } else if (!keeps(got.value, bound)) row.refused = "the picked style would replace what the text is bound to"; else if (features) gap = row.refused = "the picked style may take off its OpenType features (" + features + "): applied by hand"; else chosen = { s, style: got.value };
      }
      if (!chosen && (open || pick)) { offer(!names.length ? none : !unjudged.length ? exact.length + (exact.length > 1 ? " text styles match" : " text style matches") : features ? "not judged: its OpenType features (" + features + ") may be lost: Figma does not say which a text style holds" : "not judged: a property of the style or the text cannot be read", names.length ? names : losing, unjudged.length > 0 || gap); continue; }
      // (its fonts now, so a missing one leaves this text alone and no other)
      const to = chosen || exact[0], font = (chosen ? to.style : node).fontName;
      try { await RELINK.held(() => loadFonts(node, to.style), ms); }
      catch (e) { offer("its font " + font.family + " " + font.style + " could not be loaded: " + RELINK.said(e), names, true); continue; }
      const p = { f, node, saw, style: to.style, picked: !!chosen, row: { ...row, to: to.s.name, take: to.s.key, mark: markOf(to.style), ...(chosen && { pick: to.s.name }) }, offer: (why, unread) => offer(why, names, unread) };
      const unseen = RELINK.unlisted(opts, "screen-text", p.row); if (unseen) { offer(unseen, names); continue; }
      plan.push(p); if (!write) book.done(f, p.row);
    }
    if (!write) return { ...end, dry: true };
    // (the write: each styled, then read back: the style set, the text, its size and its fills as they were. Any miss puts
    // every text this screen changed back, and that is read back too)
    const done = [];
    try {
      for (const p of plan) {
        if (RELINK.over()) { p.offer(RELINK.LATE, true); continue; }
        if (!unmoved(p.node, p.saw)) { p.offer(RELINK.MOVED, true); continue; }
        p.was = stateOf(p.node);
        done.push(p);
        await RELINK.held(() => p.node.setTextStyleIdAsync(p.style.id), ms);
        if (p.node.textStyleId !== p.style.id || !(p.picked ? taken(p.node, p.style, p.was) : same(p.node, p.was)) || !keeps(p.node, p.was.bound)) throw new Error(p.row.layer + ": not styled as planned");
        book.done(p.f, p.row);
      }
    } catch (e) {
      for (const p of done.slice().reverse()) { try { await putBack(p.node, p.was, ms); } catch (err) { /* read below */ } }
      return missed(key, plan, done, e);
    }
    return { ...end, written: done.length > 0 };
  });
}

// (a text style from another library, given the official one of its name where the text looks the same in it. One that
// differs, or several of the name, is offered with what would differ. A pick may take any style.)
async function relinkForeignStyles(screen, styles, opts) {
  const write = !!(opts && opts.write), ms = (opts && opts.importMs) || 15000, key = "screen-foreign|" + screen.id, picks = opts && opts.picks;
  const found = (await RELINK.finds(() => FCA.composedFrame(screen, [], { sources: (opts && opts.sources) || {} }))).filter((f) => f.kind === "foreign" && f.what === "text style");
  return RELINK.account(screen, key, "restyled", found, async (book) => {
    const plan = [], end = {}, imported = RELINK.importer((k) => figma.importStyleByKeyAsync(k), ms, "text style");
    for (const f of found) {
      const row = { key, layer: f.path, id: f.id, what: "text style", field: "text style", from: f.name, to: null }, offer = book.offering(f, row);
      if (RELINK.over()) { offer(RELINK.LATE, true); continue; }
      const node = await RELINK.held(() => figma.getNodeByIdAsync(f.id), ms).catch(() => null) || screen.findOne((x) => x.id === f.id);
      if (!node) { offer("its layer can no longer be found", true); continue; }
      if (RELINK.kept(picks, "screen-foreign", row)) { offer(RELINK.KEPT); continue; }
      const parts = isMixed(node.textStyleId) ? ["textStyleId"] : PROPS.filter((p) => isMixed(node[p]));
      if (parts.length || partBound(node).length) { offer("styled in parts: swapped by hand"); continue; }
      const { value: old, why: unread } = await RELINK.asked(() => figma.getStyleByIdAsync(node.textStyleId), ms);
      if (!old) { offer("not judged: its text style cannot be read: " + unread, true); continue; }
      row.look = lookOf(node); const saw = stateOf(node);
      // (what the text binds beyond its style's own: a new style would take it off, and a put back could not name it again)
      const theirs = boundOf(old), extra = Object.keys(row.look.bound).filter((p) => JSON.stringify(row.look.bound[p]) !== JSON.stringify(theirs[p])), features = row.look.more.openTypeFeatures, lost = [...extra.map((p) => "the variable on " + p), ...(features ? ["its OpenType features (" + features + "), which Figma does not say a style holds"] : [])];
      const judged = [];
      for (const s of styles.filter((s) => s.name === old.name)) {
        const got = await imported(s.key); if (got.hung) end.left = { key, why: got.why };
        const v = got.value ? judge(node, got.value) : null, differs = got.value ? PROPS.filter((p) => canon(node[p]) !== canon(got.value[p])).map((p) => ({ field: p, from: canon(node[p]), to: canon(got.value[p]) })) : [];
        judged.push({ s, style: got.value, v, same: v === "same" && !lost.length, say: { name: s.name, key: s.key, ...(got.value ? { mark: markOf(got.value) } : { why: got.why }), ...(differs.length && { differs }), ...(lost.length && { lost }) } });
      }
      if (judged.length === 1) row.to = judged[0].s.name;
      const asked = { candidates: judged.map((j) => j.say) }, pick = RELINK.pickOf(picks, "screen-foreign", { ...row, ...asked });
      const open = { ...row, ...asked }, ask = book.offering(f, open);
      let to = judged.length === 1 && judged[0].same ? judged[0] : null;
      // (what stops one, and whether that is a thing nobody could read: the import, a property that cannot be compared, or only features Figma does not say a style holds)
      const stops = (j) => j.say.why ? [j.say.why, true] : lost.length ? ["the text style " + (extra.length ? "would" : "may") + " replace " + lost.join(", "), !extra.length] : j.v === "same" ? ["the text style of that name looks the same, but a pick was made", false] : j.v === "differs" ? ["the text style of that name looks different", false] : ["not judged: the text or the style of that name shows a property that cannot be compared", true];
      const blind = judged.map(stops).find(([, unread]) => unread);
      let gap = blind ? blind[0] : false;
      const why = !judged.length ? "no text style of that name" : judged.length > 1 ? judged.length + " text styles have that name" : stops(judged[0])[0];
      if (pick) {
        const s = styles.find((x) => x.key === pick.take), got = pick.stale ? { why: pick.stale } : lost.length ? { why: extra.length ? "the picked style would replace what the text is bound to" : "the picked style may take off " + lost[0], gap: !extra.length } : s ? await imported(s.key) : { why: "the picked text style is not in the library" };
        if (got.hung) end.left = { key, why: got.why };
        to = got.value ? { s, style: got.value } : null; if (!to) { open.refused = got.why; if (got.gap) gap = gap || got.why; }
      }
      if (!to) { ask(why, gap); continue; }
      try { await RELINK.held(() => loadFonts(node, to.style), ms); } catch (e) { ask("a font could not be loaded: " + RELINK.said(e), true); continue; }
      const p = { f, node, saw, old, style: to.style, picked: judge(node, to.style) !== "same", row: { ...row, to: to.s.name, take: to.s.key, mark: markOf(to.style), ...(pick && { pick: to.s.name }) }, offer: ask };
      const unseen = RELINK.unlisted(opts, "screen-foreign", p.row); if (unseen) { ask(unseen); continue; }
      plan.push(p); if (!write) book.done(f, p.row);
    }
    if (!write) return { ...end, dry: true };
    // (the write, read back as an unstyled text's is; a miss gives every text this screen changed its old style again)
    const done = [];
    try {
      for (const p of plan) {
        if (RELINK.over()) { p.offer(RELINK.LATE, true); continue; }
        if (!unmoved(p.node, p.saw)) { p.offer(RELINK.MOVED, true); continue; }
        p.was = stateOf(p.node);
        done.push(p);
        await RELINK.held(() => p.node.setTextStyleIdAsync(p.style.id), ms);
        if (p.node.textStyleId !== p.style.id || !(p.picked ? taken(p.node, p.style, p.was) : same(p.node, p.was))) throw new Error(p.row.layer + ": not styled as planned");
        book.done(p.f, p.row);
      }
    } catch (e) {
      for (const p of done.slice().reverse()) { try { await RELINK.held(() => p.node.setTextStyleIdAsync(p.old.id), ms, true); } catch (err) { /* read below */ } }
      return missed(key, plan, done, e);
    }
    return { ...end, written: done.length > 0 };
  });
}

return { relinkTexts, relinkForeignStyles, judge, canon };
