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
// Each row, and `left` ({ key, why }), carries the audit's own key for it, "screen-unbound|" + the screen's id.
// `candidates`: the library's variables, from its stored snapshot (session.mjs variablesOf): { name, key, collection,
// type: "FLOAT" | "COLOR", value (a number, or a colour as #rrggbb or #rrggbbaa), scopes }, none hidden from publishing. `ids`: each variable key
// the file already binds anywhere → its id there (session.mjs variableIdsOf), so no import is needed for it.

// (the scope a field needs, as Figma's own pickers offer a variable: ALL_SCOPES fits every field)
const SHAPES = ["RECTANGLE", "ELLIPSE", "POLYGON", "STAR", "VECTOR", "LINE", "BOOLEAN_OPERATION"];
function scopeOf(node, prop) {
  if (/^padding|Spacing$|^grid(Row|Column)Gap$/.test(prop)) return "GAP";
  if (/Radius$/.test(prop)) return "CORNER_RADIUS";
  if (/^stroke\w*Weight$/.test(prop)) return "STROKE_FLOAT";
  if (prop === "width" || prop === "height" || /^(min|max)(Width|Height)$/.test(prop)) return "WIDTH_HEIGHT";
  if (prop === "opacity") return "OPACITY";
  if (/^strokes\[/.test(prop)) return "STROKE_COLOR";
  if (/^fills\[/.test(prop)) return node.type === "TEXT" ? "TEXT_FILL" : SHAPES.includes(node.type) ? "SHAPE_FILL" : "FRAME_FILL";
  return null;
}
const fits = (c, scope) => (c.scopes || []).some((s) => s === "ALL_SCOPES" || s === scope || (s === "ALL_FILLS" && /_FILL$/.test(scope)));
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

async function knownOn(root) {
  const ids = new Set(), known = new Map();
  const add = (b) => { for (const x of [].concat(b || [])) if (x && x.id) ids.add(x.id); };
  for (const n of [root, ...root.findAll(() => true)]) {
    for (const b of Object.values(n.boundVariables || {})) add(b);
    for (const k of ["fills", "strokes"]) for (const p of Array.isArray(n[k]) ? n[k] : []) add(p.boundVariables && p.boundVariables.color);
  }
  for (const id of ids) { const v = await figma.variables.getVariableByIdAsync(id).catch(() => null); if (v && v.key) known.set(v.key, v); }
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

async function relinkScreen(screen, candidates, opts) {
  const write = !!(opts && opts.write), ids = (opts && opts.ids) || {}, key = "screen-unbound|" + screen.id;
  const found = (await RELINK.finds(() => FCA.composedFrame(screen, [], {}))).filter((f) => f.kind === "unbound");
  return RELINK.account(screen, key, "bound", found, async (book) => {
    const plan = [], end = {}, imported = RELINK.importer((k) => figma.variables.importVariableByKeyAsync(k), (opts && opts.importMs) || 15000, "variable");
    // (a variable by key: one the screen's page binds, one the file binds anywhere, by the id the session read over REST
    // (VariableID:<key>/<its id in the library>), else imported)
    let known = null;
    const variableOf = async (k) => {
      if (!known) { let page = screen; while (page.parent && page.type !== "PAGE") page = page.parent; known = await knownOn(page.type === "PAGE" ? page : screen); }
      if (!known.has(k) && ids[k]) { const v = await figma.variables.getVariableByIdAsync(ids[k]).catch(() => null); if (v) known.set(k, v); }
      return known.has(k) ? { value: known.get(k) } : imported(k);
    };
    const colls = new Map(), collOf = async (id) => { if (!colls.has(id)) colls.set(id, await figma.variables.getVariableCollectionByIdAsync(id).catch(() => null)); return colls.get(id); };
    const otherModes = async (node) => { const out = []; for (const [id, mode] of Object.entries(node.resolvedVariableModes || {})) { const c = await collOf(id); if (c && c.defaultModeId !== mode) out.push(c.name); } return out.sort(); };
    // (a variable this layer can take → { value } | { why })
    const usable = async (c, node) => {
      const got = await variableOf(c.key);
      if (got.hung) end.left = { key, why: got.why };
      if (!got.value) return got;
      // (matched in the collection's default mode: a layer that shows another mode of it is offered, never bound)
      const coll = await collOf(got.value.variableCollectionId);
      if (!coll) return { why: "not judged: the variable's collection cannot be read" };
      const shown = node.resolvedVariableModes ? node.resolvedVariableModes[coll.id] : undefined;
      return shown && shown !== coll.defaultModeId ? { why: "the layer shows another mode of " + coll.name } : got;
    };
    for (const f of found) {
      const row = { key, layer: f.path, id: f.id, field: f.prop, value: null }, offer = (why, candidates = []) => book.offer(f, { ...row, why, candidates });
      if (RELINK.over()) { offer(RELINK.LATE); continue; }
      const node = await figma.getNodeByIdAsync(f.id).catch(() => null) || screen.findOne((x) => x.id === f.id);
      if (!node) { offer("its layer can no longer be found"); continue; }
      const { v, scope, matches } = matchesOf(node, f.prop, candidates), names = matches.map((c) => c.name);
      if (v) Object.assign(row, { type: v.type, value: v.value, scope });
      const modes = await otherModes(node); if (modes.length) row.modes = modes;
      // (what the person said comes first: "keep" holds even where a variable now matches)
      const one = matches.length === 1 ? matches[0] : null, pick = RELINK.pickOf(opts && opts.picks, "screen-unbound", row);
      if (RELINK.kept(opts && opts.picks, "screen-unbound", row)) { offer(RELINK.KEPT, names); continue; }
      const chosen = pick && pick.take ? candidates.find((c) => c.key === pick.take && v && c.type === v.type && fits(c, scope)) : null;
      const to = chosen || (pick && pick.take ? null : one), got = to ? await usable(to, node) : { why: !v || !scope ? "no variable kind fits this field" : matches.length > 1 ? matches.length + " variables fit" : one ? "1 variable fits" : "no variable has this value and scope" };
      if (pick && !(chosen && got.value) && (pick.take || !got.value)) row.refused = pick.stale || (chosen ? got.why : "the picked variable is not in the library, or no longer fits this field");
      const again = (why) => offer(chosen ? "the pick was not applied: " + why : why, names);
      if (!got.value) { again(got.why); continue; }
      const want = !chosen ? v : v.type === "FLOAT" ? { value: chosen.value } : { channels: channelsOf(chosen.value) };
      const p = { f, node, v, want, prop: f.prop, variable: got.value, row: { ...row, to: to.name, collection: to.collection, ...(chosen && { pick: to.name }) }, offer: again };
      plan.push(p); if (!write) book.done(f, p.row);
    }
    if (!write) return { ...end, dry: true };
    // (the write: each bound, then read back: bound to that variable, its value as it was. Any miss puts every one this
    // screen bound back as it was, value and all, so the screen ends as it began)
    const done = [];
    try {
      for (const p of plan) {
        if (RELINK.over()) { p.offer(RELINK.LATE); continue; }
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
      for (const p of plan) p.offer(!done.includes(p) ? "not reached: a write on this screen missed (" + why + ")" : why + (held(p) ? ", put back" : ", and not back as it was"));
      return { left: { key, why }, restored: back, ...(back ? {} : { stop: true }) };
    }
    return { ...end, written: done.length > 0 };
  });
}

return { relinkScreen, scopeOf, matchesOf, fits, channelsOf };
