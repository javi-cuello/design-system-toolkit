// figma-screens-repair — scripts/relink.js (step 2, exact relinks: a value bound to its one variable)
// Runs inside the Figma plugin context after the screens prelude (FCA, figma): the audit's own finder
// (FCA.composedFrame) names each value a screen holds unbound; each is bound to the one library variable whose value in
// the collection's default mode is the same and whose scopes allow that field. None, or more than one, is never
// guessed: the value is offered with its candidates, for step 3. A dry run unless `write`.
//   relinkScreen(screen, candidates, { write, ids }) → { id, screen, bound: [row], offered: [row], left? }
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
// (a colour as r, g, b and alpha in bytes: a paint's colour and opacity, or the snapshot's #rrggbb, #rrggbbaa or, as the
// snapshot plugin writes a see-through one, rgb(r g b / a))
const byte = (x) => Math.round(x * 255);
const colourOf = (p) => [byte(p.color.r), byte(p.color.g), byte(p.color.b), byte(p.opacity === undefined ? 1 : p.opacity)].join(",");
function bytesOf(c) {
  const s = String(c).trim().toLowerCase();
  let m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})?$/.exec(s);
  if (m) return [m[1], m[2], m[3], m[4] || "ff"].map((h) => parseInt(h, 16)).join(",");
  m = /^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)(?:\s*[/,]\s*([\d.]+))?\s*\)$/.exec(s);
  return m ? [+m[1], +m[2], +m[3], byte(m[4] === undefined ? 1 : +m[4])].join(",") : null;
}
const sameColour = (a, b) => { const x = bytesOf(a) || a, y = bytesOf(b) || b; return x !== null && x === y; };

// (each unbound value: its field, its value as the snapshot writes one, and the scope it needs)
function valueOf(node, prop) {
  const m = /^(fills|strokes)\[(\d+)\]$/.exec(prop);
  if (!m) return typeof node[prop] === "number" ? { type: "FLOAT", value: node[prop] } : null;
  const p = (node[m[1]] || [])[+m[2]];
  return p && p.type === "SOLID" ? { type: "COLOR", value: colourOf(p), paints: m[1], at: +m[2] } : null;
}
function matchesOf(node, prop, candidates) {
  const v = valueOf(node, prop), scope = scopeOf(node, prop);
  if (!v || !scope) return { v, scope, matches: [] };
  const same = (c) => c.type === v.type && (v.type === "FLOAT" ? c.value === v.value : sameColour(c.value, v.value));
  return { v, scope, matches: candidates.filter((c) => same(c) && fits(c, scope)) };
}

// (a variable by key: one the file already uses, found on the screen's page, else imported. An import can hang where
// the file has not enabled the library (the copy, 2026-12-14: over 120 s for a variable the file binds), so it is held
// to a time; past it the screen is left, with the step by hand)
async function variableByKey(key, known, ms = 15000, ids = {}) {
  if (known.has(key)) return known.get(key);
  // (one the file binds anywhere, by the id the session read over REST: VariableID:<key>/<its id in the library>)
  if (ids[key]) { const v = await figma.variables.getVariableByIdAsync(ids[key]).catch(() => null); if (v) { known.set(key, v); return v; } }
  let timer; const late = new Promise((_, no) => { timer = setTimeout(() => no(new Error("timed out")), ms); });
  try { const v = await Promise.race([figma.variables.importVariableByKeyAsync(key), late]); known.set(key, v); return v; }
  finally { clearTimeout(timer); }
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
  const write = !!(opts && opts.write), key = "screen-unbound|" + screen.id;
  const found = (await FCA.composedFrame(screen, [], {})).findings.filter((f) => f.kind === "unbound");
  const bound = [], offered = [], plan = [];
  for (const f of found) {
    const node = await figma.getNodeByIdAsync(f.id).catch(() => null) || screen.findOne((x) => x.id === f.id);
    if (!node) continue;
    const { v, scope, matches } = matchesOf(node, f.prop, candidates);
    const row = { key, layer: f.path, id: f.id, field: f.prop, value: v ? v.value : null };
    if (matches.length === 1) plan.push({ row: { ...row, to: matches[0].name, collection: matches[0].collection }, node, v, key: matches[0].key, prop: f.prop });
    else offered.push({ ...row, why: !v || !scope ? "no variable kind fits this field" : matches.length ? matches.length + " variables fit" : "no variable has this value and scope", candidates: matches.map((c) => c.name) });
  }
  if (!write || !plan.length) return { id: screen.id, screen: screen.name, bound: plan.map((p) => p.row), offered, dry: !write };
  // (the write: each bound, then read back: bound to that variable, its value as it was. Any miss puts every one this
  // screen bound back as it was, value and all, so the screen ends as it began)
  // (the variables the screen's page already binds: an import is needed only for one the page never uses)
  let page = screen; while (page.parent && page.type !== "PAGE") page = page.parent;
  const known = await knownOn(page.type === "PAGE" ? page : screen), done = [];
  try {
    for (const p of plan) {
      const variable = await variableByKey(p.key, known, (opts && opts.importMs) || 15000, (opts && opts.ids) || {});
      // (matched in the collection's default mode: a layer that shows another mode of it is offered, never bound)
      const coll = await figma.variables.getVariableCollectionByIdAsync(variable.variableCollectionId).catch(() => null);
      const shown = coll && p.node.resolvedVariableModes ? p.node.resolvedVariableModes[coll.id] : undefined;
      if (coll && shown && shown !== coll.defaultModeId) { offered.push({ ...p.row, why: "the layer shows another mode of " + coll.name, candidates: [p.row.to] }); continue; }
      p.was = p.v.paints ? p.node[p.v.paints].slice() : p.node[p.prop];
      await bind(p.node, p.v, p.prop, variable); done.push(p);
      const now = valueOf(p.node, p.prop);
      if (boundTo(p.node, p.v, p.prop) !== variable.id || !now || String(now.value) !== String(p.v.value)) throw new Error(p.row.layer + " " + p.prop + ": not bound as planned");
      bound.push(p.row);
    }
  } catch (e) {
    // (each put back as it was: the paints array whole, or the number unbound and set to its old value)
    for (const p of done.reverse()) { try { if (p.v.paints) p.node[p.v.paints] = p.was; else { p.node.setBoundVariable(p.prop, null); p.node[p.prop] = p.was; } } catch (err) { /* read below */ } }
    const back = done.every((p) => { const now = valueOf(p.node, p.prop); return !boundTo(p.node, p.v, p.prop) && now && String(now.value) === String(p.v.value); });
    const why = /timed out/.test(String(e.message)) ? "the library's variable could not be imported: enable the library in this file (Assets → Libraries), then run again" : String(e.message || e);
    return { id: screen.id, screen: screen.name, bound: [], offered, left: { key, why }, restored: back, ...(back ? {} : { stop: true }) };
  }
  return { id: screen.id, screen: screen.name, bound, offered, written: true };
}

return { relinkScreen, scopeOf, matchesOf };
