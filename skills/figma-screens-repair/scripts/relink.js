// figma-screens-repair — scripts/relink.js (step 2, exact relinks: a value bound to its one variable)
// Runs inside the Figma plugin context after the screens prelude (FCA, figma) and relink-book.js (RELINK): the audit's own finder
// (FCA.composedFrame) names each value a screen holds unbound; each is bound to the one library variable whose value in
// the collection's default mode is the same and whose scopes allow that field. None, or more than one, is never
// guessed: the value is offered with its candidates, for step 3. A dry run unless `write`, with the same checks.
//   relinkScreen(screen, candidates, { write, ids, picks }) → { id, screen, bound: [row], offered: [row], left? }
// With `picks`, a value nothing matched, or several did, takes the variable the person picked: its row says `pick`, and
// the read back holds the layer to that variable's own value. One that cannot be taken is offered again, `refused` saying why.
// An offered row says its `type`, `value` and `scope`, which offers.mjs ranks the alternatives by, and `modes`, the
// collections its layer shows in another mode than their default: no variable of theirs is bound there.
//   relinkForeignVariables(screen, candidates, { write, ids, sources, picks }) → { …, rebound: [row], offered: [row], left? }
// does the same for a variable another library publishes: the official one of its name, where the layer shows the same.
// Each row, and `left` ({ key, why }), carries the audit's own key for it, "screen-unbound|" + the screen's id.
// `candidates`: the library's variables, from its stored snapshot (session.mjs variablesOf): { name, key, collection,
// type: "FLOAT" | "COLOR", value (a number, or a colour as #rrggbb or #rrggbbaa), scopes }, none hidden from publishing. `ids`: each variable key
// the file already binds anywhere → its id there (session.mjs variableIdsOf), so no import is needed for it.

// (the scope a field needs, as Figma's own pickers offer a variable: ALL_SCOPES fits every field)
const SHAPES = ["RECTANGLE", "ELLIPSE", "POLYGON", "STAR", "VECTOR", "LINE", "BOOLEAN_OPERATION"];
const TYPE_SCOPE = { fontFamily: "FONT_FAMILY", fontStyle: "FONT_STYLE", fontWeight: "FONT_WEIGHT", fontSize: "FONT_SIZE", lineHeight: "LINE_HEIGHT", letterSpacing: "LETTER_SPACING", paragraphSpacing: "PARAGRAPH_SPACING", paragraphIndent: "PARAGRAPH_INDENT" };
function scopeOf(node, prop) {
  if (TYPE_SCOPE[prop]) return TYPE_SCOPE[prop];
  if (/^padding|Spacing$|^grid(Row|Column)Gap$/.test(prop)) return "GAP";
  if (/Radius$/.test(prop)) return "CORNER_RADIUS";
  if (/^stroke\w*Weight$/.test(prop)) return "STROKE_FLOAT";
  if (prop === "width" || prop === "height" || /^(min|max)(Width|Height)$/.test(prop)) return "WIDTH_HEIGHT";
  if (prop === "opacity") return "OPACITY";
  if (/^strokes\[/.test(prop)) return "STROKE_COLOR";
  if (/^fills\[/.test(prop)) return node.type === "TEXT" ? "TEXT_FILL" : SHAPES.includes(node.type) ? "SHAPE_FILL" : "FRAME_FILL";
  return null;
}
// (`scope`: one, or a list a variable must fit whole)
const fits = (c, scope) => [].concat(scope).every((scope) => (c.scopes || []).some((s) => s === "ALL_SCOPES" || s === scope || (s === "ALL_FILLS" && /_FILL$/.test(scope))));
// (a colour as r, g, b and alpha, each 0 to 1: a paint's colour and opacity, or the snapshot's #rrggbb, #rrggbbaa or, as
// the snapshot plugin writes a see-through one, rgb(r g b / a). Equal is equal within float noise, never the nearest byte)
const NOISE = 1e-4;
const colourOf = (p) => [p.color.r, p.color.g, p.color.b, p.opacity === undefined ? 1 : p.opacity];
function channelsOf(c) {
  const s = String(c).trim().toLowerCase();
  let m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})?$/.exec(s);
  if (m) return [m[1], m[2], m[3], m[4] || "ff"].map((h) => parseInt(h, 16) / 255);
  m = /^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)(?:\s*[/,]\s*([\d.]+))?\s*\)$/.exec(s);
  return m ? [m[1] / 255, m[2] / 255, m[3] / 255, m[4] === undefined ? 1 : +m[4]] : null;
}
const sameColour = (a, b) => !!a && !!b && a.every((x, k) => Math.abs(x - b[k]) <= NOISE);

// (each unbound value: its field, its value as the snapshot writes one, and the scope it needs)
function valueOf(node, prop) {
  const m = /^(fills|strokes)\[(\d+)\]$/.exec(prop);
  if (!m) return typeof node[prop] === "number" ? { type: "FLOAT", value: node[prop] } : null;
  const p = (node[m[1]] || [])[+m[2]];
  return p && p.type === "SOLID" ? { type: "COLOR", value: colourOf(p).map((x) => Math.round(x * 25500) / 100).join(","), channels: colourOf(p), paints: m[1], at: +m[2] } : null;
}
// (a value read again: the same number, or the same colour)
const still = (now, was) => !!now && (was.channels ? sameColour(now.channels, was.channels) : now.value === was.value);
function matchesOf(node, prop, candidates) {
  const v = valueOf(node, prop), scope = scopeOf(node, prop);
  if (!v || !scope) return { v, scope, matches: [] };
  const same = (c) => c.type === v.type && (v.type === "FLOAT" ? c.value === v.value : sameColour(channelsOf(c.value), v.channels));
  return { v, scope, matches: candidates.filter((c) => same(c) && fits(c, scope)) };
}

// (one answer of Figma's, waited for within the call's time: none is a thing that cannot be read)
let wait = 15000;
const read = (ask) => RELINK.held(ask, wait).catch(() => null);
async function knownOn(root) {
  const ids = new Set(), known = new Map();
  const add = (b) => { for (const x of [].concat(b || [])) if (x && x.id) ids.add(x.id); };
  for (const n of [root, ...root.findAll(() => true)]) {
    for (const b of Object.values(n.boundVariables || {})) add(b);
    for (const k of ["fills", "strokes"]) for (const p of Array.isArray(n[k]) ? n[k] : []) add(p.boundVariables && p.boundVariables.color);
  }
  for (const id of ids) { const v = await read(() => figma.variables.getVariableByIdAsync(id)); if (v && v.key) known.set(v.key, v); }
  return known;
}

async function bind(node, val, prop, variable) {
  if (val.paints) {
    const ps = node[val.paints].slice();
    ps[val.at] = figma.variables.setBoundVariableForPaint(ps[val.at], "color", variable);
    node[val.paints] = ps;
  } else node.setBoundVariable(prop, variable);
}
function boundTo(node, val, prop) {
  if (val.paints) { const p = (node[val.paints] || [])[val.at]; return p && p.boundVariables && p.boundVariables.color ? p.boundVariables.color.id : null; }
  const b = (node.boundVariables || {})[prop]; return b && b.id ? b.id : null;
}

// (what both variable steps take a variable by: `end.left` says the import that hung)
function benchOf(screen, opts, key, end) {
  wait = (opts && opts.importMs) || 15000;
  const ids = (opts && opts.ids) || {}, imported = RELINK.importer((k) => figma.variables.importVariableByKeyAsync(k), wait, "variable");
  // (a variable by key: one the screen's page binds, one the file binds anywhere, by the id the session read over REST
  // (VariableID:<key>/<its id in the library>), else imported)
  let known = null;
  const variableOf = async (k) => {
    if (!known) { let page = screen; while (page.parent && page.type !== "PAGE") page = page.parent; known = await knownOn(page.type === "PAGE" ? page : screen); }
    if (!known.has(k) && ids[k]) { const v = await read(() => figma.variables.getVariableByIdAsync(ids[k])); if (v) known.set(k, v); }
    return known.has(k) ? { value: known.get(k) } : imported(k);
  };
  const colls = new Map(), collOf = async (id) => { if (!colls.has(id)) colls.set(id, await RELINK.asked(() => figma.variables.getVariableCollectionByIdAsync(id), wait)); return colls.get(id); };
  const otherModes = async (node, book) => { const out = []; for (const [id, mode] of Object.entries(node.resolvedVariableModes || {})) { const { value: c, why } = await collOf(id); if (!c) book.unread(node.id, "mode", "the collection " + id + " the layer shows a mode of cannot be read: " + why); if (c && c.defaultModeId !== mode) out.push(c.name); } return out.sort(); };
  // (a variable this layer can take → { value } | { why })
  const usable = async (c, node) => {
    const got = await variableOf(c.key);
    if (got.hung) end.left = { key, why: got.why };
    if (!got.value) return got;
    // (matched in the collection's default mode: a layer that shows another mode of it is offered, never bound)
    const { value: coll, why } = await collOf(got.value.variableCollectionId);
    if (!coll) return { why: "not judged: the variable's collection cannot be read: " + why, gap: true };
    const shown = node.resolvedVariableModes ? node.resolvedVariableModes[coll.id] : undefined;
    return shown && shown !== coll.defaultModeId ? { why: "the layer shows another mode of " + coll.name } : got;
  };
  return { variableOf, collOf, otherModes, usable };
}

// (a stored value as one string)
const markOf = (v) => (v && typeof v === "object" ? JSON.stringify(v) : String(v));
async function relinkScreen(screen, candidates, opts) {
  const write = !!(opts && opts.write), key = "screen-unbound|" + screen.id;
  const found = (await RELINK.finds(() => FCA.composedFrame(screen, [], {}))).filter((f) => f.kind === "unbound");
  return RELINK.account(screen, key, "bound", found, async (book) => {
    const plan = [], end = {};
    const { otherModes, usable } = benchOf(screen, opts, key, end);
    for (const f of found) {
      const row = { key, layer: f.path, id: f.id, field: f.prop, value: null }, offer = (why, candidates = [], gap = false) => book.offer(f, { ...row, why, candidates }, gap);
      if (RELINK.over()) { offer(RELINK.LATE, [], true); continue; }
      const node = await read(() => figma.getNodeByIdAsync(f.id)) || screen.findOne((x) => x.id === f.id);
      if (!node) { offer("its layer can no longer be found", [], true); continue; }
      const { v, scope, matches } = matchesOf(node, f.prop, candidates), names = matches.map((c) => c.name);
      if (v) Object.assign(row, { type: v.type, value: v.value, scope });
      const modes = await otherModes(node, book); if (modes.length) row.modes = modes;
      // (what the person said comes first: "keep" holds even where a variable now matches)
      const one = matches.length === 1 ? matches[0] : null, pick = RELINK.pickOf(opts && opts.picks, "screen-unbound", row);
      if (RELINK.kept(opts && opts.picks, "screen-unbound", row)) { offer(RELINK.KEPT, names); continue; }
      const chosen = pick && pick.take ? candidates.find((c) => c.key === pick.take && v && c.type === v.type && fits(c, scope)) : null;
      const to = chosen || (pick ? null : one), got = to ? await usable(to, node) : { gap: !v, why: !v ? "not judged: its value cannot be read" : !scope ? "no variable kind fits this field" : matches.length > 1 ? matches.length + " variables fit" : one ? "1 variable fits" : "no variable has this value and scope" };
      if (pick && !(chosen && got.value)) row.refused = pick.stale || (chosen ? got.why : "the picked variable is not in the library, or no longer fits this field");
      const again = (why, gap) => offer(chosen ? "the pick was not applied: " + why : why, names, gap);
      if (!got.value) { again(got.why, got.gap); continue; }
      const want = !chosen ? v : v.type === "FLOAT" ? { value: chosen.value } : { channels: channelsOf(chosen.value) };
      const p = { f, node, v, want, prop: f.prop, variable: got.value, row: { ...row, to: to.name, collection: to.collection, take: to.key, mark: markOf(to.value), ...(chosen && { pick: to.name }) }, offer: again };
      const unseen = RELINK.unlisted(opts, "screen-unbound", p.row); if (unseen) { offer(unseen, names); continue; }
      plan.push(p); if (!write) book.done(f, p.row);
    }
    if (!write) return { ...end, dry: true };
    // (the write: each bound, then read back: bound to that variable, its value as it was. Any miss puts every one this
    // screen bound back as it was, value and all, so the screen ends as it began)
    const done = [];
    try {
      for (const p of plan) {
        if (RELINK.over()) { p.offer(RELINK.LATE, true); continue; }
        if (boundTo(p.node, p.v, p.prop) || !still(valueOf(p.node, p.prop), p.v)) { p.offer(RELINK.MOVED, true); continue; }
        p.was = p.v.paints ? p.node[p.v.paints].slice() : p.node[p.prop];
        done.push(p);
        await bind(p.node, p.v, p.prop, p.variable);
        if (boundTo(p.node, p.v, p.prop) !== p.variable.id || !still(valueOf(p.node, p.prop), p.want)) throw new Error(p.row.layer + " " + p.prop + ": not bound as planned");
        book.done(p.f, p.row);
      }
    } catch (e) {
      // (each put back as it was: the paints array whole, or the number unbound and set to its old value)
      for (const p of done.slice().reverse()) { try { if (p.v.paints) p.node[p.v.paints] = p.was; else { p.node.setBoundVariable(p.prop, null); p.node[p.prop] = p.was; } } catch (err) { /* read below */ } }
      const held = (p) => { try { return !boundTo(p.node, p.v, p.prop) && still(valueOf(p.node, p.prop), p.v); } catch (err) { return false; } };
      const back = done.every(held), why = RELINK.said(e);
      for (const p of plan) p.offer(!done.includes(p) ? "not reached: a write on this screen missed (" + why + ")" : why + (held(p) ? ", put back" : ", and not back as it was"), !done.includes(p) || !!(e && e.late));
      return { left: { key, why }, restored: back, ...(back ? {} : { stop: true }) };
    }
    return { ...end, written: done.length > 0 };
  });
}

// (each place a layer takes a variable in: its field, the variable's id, `hand`, why a swap of the variable there is not this step's,
// and `unseen`, a paint that does not show, which the finder passes over)
function placesOf(node) {
  const out = [], put = (prop, ids, more) => { for (const id of new Set(ids.filter(Boolean))) out.push({ prop, id, ...more }); };
  const styled = node.type === "TEXT" && node.textStyleId !== "";
  for (const [prop, b] of Object.entries(node.boundVariables || {})) {
    if (["fills", "strokes", "componentProperties", "textRangeFills"].includes(prop) || (styled && TYPE_SCOPE[prop])) continue;
    const ids = [].concat(b || []).map((x) => x && x.id);
    put(prop, ids, prop === "effects" ? { hand: "bound in an effect" } : new Set(ids).size > 1 ? { hand: "bound in parts of the text" } : null);
  }
  const paints = (list, k, by) => (Array.isArray(list) ? list : []).forEach((p, at) => {
    const more = p.visible === false || p.opacity === 0 ? { paints: k, at, ...by, unseen: true } : by;
    put(k + "[" + at + "]", [((p.boundVariables || {}).color || {}).id], more || { paints: k, at });
    put(k + "[" + at + "]", (p.gradientStops || []).map((g) => ((g.boundVariables || {}).color || {}).id), { hand: "bound in a gradient", ...more });
  });
  paints(node.fills, "fills", node.fillStyleId ? { hand: "its colour comes from a style" } : null);
  paints(node.strokes, "strokes", node.strokeStyleId ? { hand: "its colour comes from a style" } : null);
  if (node.type === "TEXT" && !Array.isArray(node.fills)) for (const s of node.getStyledTextSegments(["fills"])) paints(s.fills, "fills", { hand: "bound in parts of the text" });
  // (a part of a text styled in parts that has no style binds its type itself, as the finder reads it)
  if (node.type === "TEXT" && typeof node.textStyleId !== "string") for (const s of node.getStyledTextSegments(["textStyleId", "boundVariables"])) if (!s.textStyleId) for (const [prop, b] of Object.entries(s.boundVariables || {})) if (TYPE_SCOPE[prop]) put(prop, [b && b.id], { hand: "bound in parts of the text" });
  return out;
}
const idAt = (node, p) => { if (p.paints) return boundTo(node, p, p.prop); const ids = new Set([].concat((node.boundVariables || {})[p.prop] || []).map((x) => x && x.id)); return ids.size === 1 ? [...ids][0] : null; };
const shownAt = (node, p) => { const v = p.paints ? valueOf(node, p.prop).value : JSON.stringify(node[p.prop]); if (v === undefined) throw new Error(p.prop + " cannot be read"); return v; };
// (a field's number, a line height's or a letter spacing's out of its unit; null where it has none)
const numberAt = (node, prop) => { const v = node[prop], n = v && typeof v === "object" ? v.value : v; return typeof n === "number" ? n : null; };
// (a variable's value where this layer stands, in the mode it shows, as the rows write one)
function resolved(variable, node) {
  const v = variable.resolveForConsumer(node).value, colour = v && typeof v === "object";
  return colour ? valueOf({ fills: [{ type: "SOLID", color: v, opacity: v.a }] }, "fills[0]") : { value: v };
}

// (a variable from another library, given the official one of its name where that shows the same value on this layer.
// One that shows another value, or several of the name, is offered. A pick may take any that fits.)
async function relinkForeignVariables(screen, candidates, opts) {
  const write = !!(opts && opts.write), ms = (opts && opts.importMs) || 15000, key = "screen-foreign|" + screen.id, picks = opts && opts.picks;
  const sources = (opts && opts.sources) || {}, ours = sources.variables || new Set();
  const found = (await RELINK.finds(() => FCA.composedFrame(screen, [], { sources }))).filter((f) => f.kind === "foreign" && f.what === "variable");
  return RELINK.account(screen, key, "rebound", found, async (book) => {
    const plan = [], end = {}, met = new Map(), nth = new Map();
    const { variableOf, collOf, otherModes, usable } = benchOf(screen, opts, key, end);
    const byId = async (id) => { if (!met.has(id)) met.set(id, await RELINK.asked(() => figma.variables.getVariableByIdAsync(id), wait)); return met.get(id); };
    for (const f of found) {
      const row = { key, layer: f.path, id: f.id, what: "variable", from: f.name, to: null }, offer = book.offering(f, row);
      if (RELINK.over()) { offer(RELINK.LATE, true); continue; }
      const node = await read(() => figma.getNodeByIdAsync(f.id)) || screen.findOne((x) => x.id === f.id);
      if (!node) { offer("its layer can no longer be found", true); continue; }
      // (two variables of one name on a layer are two findings: each takes its own, in the order the layer has them)
      const groups = new Map(); let unread = null;
      for (const p of placesOf(node)) { const { value: v, why } = await byId(p.id); if (!v) unread = why; if (v && v.name === f.name && v.remote !== false && !ours.has(v.key)) groups.set(p.id, [...(groups.get(p.id) || []), p]); }
      const turn = f.id + "|" + f.name, n = nth.get(turn) || 0; nth.set(turn, n + 1);
      const [id, places] = [...groups].filter(([, ps]) => ps.some((p) => !p.unseen))[n] || [];
      if (!places) { offer(unread ? "not judged: a variable on it cannot be read: " + unread : "the layer takes no variable of that name now", !!unread); continue; }
      const old = met.get(id).value, hand = places.find((p) => p.hand);
      row.field = [...new Set(places.map((p) => p.prop))].join(", ");
      if (RELINK.kept(picks, "screen-foreign", row)) { offer(RELINK.KEPT); continue; }
      if (hand) { offer(hand.hand + ": swapped by hand"); continue; }
      if (!["FLOAT", "COLOR"].includes(old.resolvedType)) { offer("a " + String(old.resolvedType).toLowerCase() + " variable: the stored tokens hold numbers and colours only"); continue; }
      const scopes = [...new Set(places.map((p) => scopeOf(node, p.prop)))], { value: coll, why: collWhy } = await collOf(old.variableCollectionId);
      if (scopes.includes(null)) { offer("no variable kind fits this field"); continue; }
      let was, had; try { was = resolved(old, node); had = places.map((p) => shownAt(node, p)); } catch (e) { offer("not judged: " + RELINK.said(e), true); continue; }
      Object.assign(row, { type: old.resolvedType, value: was.value, scope: scopes.length > 1 ? scopes : scopes[0] });
      const modes = await otherModes(node, book); if (modes.length) row.modes = modes;
      const named = candidates.filter((c) => c.name === old.name && c.type === old.resolvedType && fits(c, scopes)), near = named.filter((c) => coll && c.collection === coll.name), options = near.length ? near : named;
      const judged = [];
      for (const c of options) {
        const got = await variableOf(c.key); if (got.hung) end.left = { key, why: got.why };
        let now = null, why = got.why; if (got.value) try { now = resolved(got.value, node); } catch (e) { why = "not judged: " + RELINK.said(e); }
        judged.push({ c, variable: got.value, now, unread: !now, same: !!now && still(now, was), say: { name: c.name, key: c.key, collection: c.collection, ...(now ? { mark: String(now.value) } : { why }), ...(now && !still(now, was) && { differs: [{ field: "value", from: was.value, to: now.value }] }) } });
      }
      if (judged.length === 1) row.to = judged[0].c.name;
      const asked = { candidates: judged.map((j) => j.say) }, pick = RELINK.pickOf(picks, "screen-foreign", { ...row, ...asked });
      const open = { ...row, ...asked }, ask = book.offering(f, open);
      // (any of its name left unread is a gap, whatever the others show; so is the collection that would tell several apart)
      const blind = judged.find((j) => j.unread);
      let to = judged.length === 1 && judged[0].same ? judged[0] : null, gap = blind ? blind.say.why : !coll && judged.length > 1 && "the collection of its variable cannot be read: " + collWhy, why = !judged.length ? "no variable of that name fits this field" : judged.length > 1 ? judged.length + " variables have that name" : judged[0].say.why || (judged[0].same ? "the variable of that name shows the same, but a pick was made" : "the variable of that name shows another value here");
      if (pick) {
        to = judged.find((j) => j.c.key === pick.take && j.now) || null;
        const c = to ? null : candidates.find((x) => x.key === pick.take && x.type === old.resolvedType && fits(x, scopes)), got = c ? await usable(c, node) : null;
        if (got && got.value) try { to = { c, variable: got.value, now: resolved(got.value, node) }; } catch (e) { got.why = "not judged: " + RELINK.said(e); got.gap = true; }
        if (!to && !pick.stale && got && got.gap) gap = gap || got.why;
        if (!to) open.refused = pick.stale || (got ? got.why : "the picked variable is not in the library, or no longer fits this field");
      }
      if (!to) { ask(why, gap); continue; }
      // (a text's own type fields are written with its font loaded)
      if (node.type === "TEXT" && places.some((p) => TYPE_SCOPE[p.prop])) try { await RELINK.held(() => figma.loadFontAsync(node.fontName), ms); } catch (e) { ask("its font could not be loaded: " + RELINK.said(e), true); continue; }
      const p = { f, node, places, old, to, was: had, row: { ...row, to: to.c.name, collection: to.c.collection, take: to.c.key, mark: String(to.now.value), ...(pick && { pick: to.c.name }) }, offer: ask, same: still(to.now, was) };
      const unseen = RELINK.unlisted(opts, "screen-foreign", p.row); if (unseen) { ask(unseen); continue; }
      plan.push(p); if (!write) book.done(f, p.row);
    }
    if (!write) return { ...end, dry: true };
    // (the write: every place of a variable, then read back: bound to the new one, and what the layer shows as it was, or,
    // for a pick, the new value. Any miss puts every one this screen changed back to its old variable.
    // An opacity variable counts to 100, a layer's opacity to 1: figma-fact:opacity-variable-counts-to-100)
    const done = [], bindAll = (p, variable) => { for (const x of p.places) if (x.paints) { const ps = p.node[x.paints].slice(); ps[x.at] = figma.variables.setBoundVariableForPaint(ps[x.at], "color", variable); p.node[x.paints] = ps; } else p.node.setBoundVariable(x.prop, variable); };
    const held = (p) => { try { return p.places.every((x, i) => idAt(p.node, x) === p.old.id && shownAt(p.node, x) === p.was[i]); } catch (e) { return false; } };
    const now = (p) => p.places.every((x, i) => idAt(p.node, x) === p.to.variable.id && (p.same ? shownAt(p.node, x) === p.was[i] : x.paints ? still(valueOf(p.node, x.prop), p.to.now) : numberAt(p.node, x.prop) !== null && Math.abs(numberAt(p.node, x.prop) - p.to.now.value / (x.prop === "opacity" ? 100 : 1)) < 1e-4));
    try {
      for (const p of plan) {
        if (RELINK.over()) { p.offer(RELINK.LATE, true); continue; }
        if (!held(p)) { p.offer(RELINK.MOVED, true); continue; }
        done.push(p);
        bindAll(p, p.to.variable);
        if (!now(p)) throw new Error(p.row.layer + " " + p.row.field + ": not bound as planned");
        book.done(p.f, p.row);
      }
    } catch (e) {
      for (const p of done.slice().reverse()) { try { bindAll(p, p.old); } catch (err) { /* read below */ } }
      const back = done.every(held), why = RELINK.said(e);
      for (const p of plan) p.offer(!done.includes(p) ? "not reached: a write on this screen missed (" + why + ")" : why + (held(p) ? ", put back" : ", and not back as it was"), !done.includes(p) || !!(e && e.late));
      return { left: { key, why }, restored: back, ...(back ? {} : { stop: true }) };
    }
    return { ...end, written: done.length > 0 };
  });
}

return { relinkScreen, relinkForeignVariables, scopeOf, matchesOf, fits, channelsOf };
