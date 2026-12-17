// Step 7's two tables, rendered from what the scripts returned, never assembled by hand.
//
//   node scripts/report.mjs <reference.json> <target.json>
//   node scripts/report.mjs --next <reference.json> <target.json>   what Steps 3 and 5 read next
//   node scripts/report.mjs --stable <first.json> <re-run.json>     Step 6, one side's two runs
//
// Each side is one JSON file holding that file's script results, saved verbatim:
//   { "inventory": <inventory.js>, "manifest": <manifest.js>, "serialise": <serialise.js>,
//     "dumps": [<dump-node.js>, …] }
// Every key is optional; a row needs the results it counts. Output is markdown on stdout, the
// same bytes for the same input. The "What it means" column is left empty: it is the agent's
// to write, and nothing else in the tables is.
//
// It refuses a side whose results name different files (Step 1: the active file drifts), and
// warns on stderr when both sides name the same file.

import { readFileSync, realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";

const num = (n) => (typeof n === "number" ? n.toLocaleString("en-US") : "—");
const code = (s) => "`" + String(s).replace(/`/g, "'") + "`";
const cell = (s) => String(s).replace(/\|/g, "\\|").replace(/\n/g, " ");
const delta = (a, b) => {
  if (typeof a !== "number" || typeof b !== "number") return "";
  const d = b - a;
  return d === 0 ? "same" : "target " + (d > 0 ? "+" : "-") + num(Math.abs(d));
};
const sorted = (xs) => [...xs].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
const union = (a, b) => sorted(new Set([...a, ...b]));
const under = (path, page) => path === page || path.startsWith(page + " / ");

// The file every result on one side names. Two names mean a read landed in the wrong file.
export function fileOf(side, label) {
  const names = new Set();
  for (const k of ["inventory", "manifest", "serialise"]) if (side[k] && side[k].file != null) names.add(side[k].file);
  for (const d of side.dumps || []) if (d.file != null) names.add(d.file);
  if (names.size > 1) throw new Error(label + ": results name different files (" + sorted(names).join(", ") + "); re-run them in the intended file");
  return names.size ? [...names][0] : "?";
}

// serialise.js returns "path = hash (nodes)" per component.
function comps(side) {
  const out = new Map();
  for (const line of (side.serialise && side.serialise.comps) || []) {
    const m = /^(.*) = ([0-9a-f]+) \((\d+)\)$/.exec(line);
    if (m) out.set(m[1], { h: m[2], n: Number(m[3]) });
  }
  return out;
}

const STYLE_KINDS = [["textStyles", "Text style"], ["effectStyles", "Effect style"], ["paintStyles", "Paint style"]];
const VAR_FIELDS = ["type", "scopes", "codeSyntax", "description", "hidden", "values"];
const DUMP_FIELDS = ["type", "w", "h", "sh", "sv", "maxW", "minW", "maxH", "minH", "pad", "gap"];

// A dump's rows keyed by ancestor path below the component, same-named siblings told apart by occurrence.
function dumpRows(dump) {
  const out = new Map(), stack = [], counts = [];
  for (const row of dump.rows || []) {
    stack.length = row.d; counts.length = row.d + 1;
    const seen = (counts[row.d] = counts[row.d] || {});
    seen[row.name] = (seen[row.name] || 0) + 1;
    stack.push(row.name + (seen[row.name] > 1 ? " #" + seen[row.name] : ""));
    out.set(stack.slice(1).join(" › "), row);
  }
  return out;
}

// Width and height only where sizing is fixed: FILL and HUG are computed from context (failure mode 4).
function dumpProps(a, b) {
  const computed = (s) => s === "FILL" || s === "HUG";
  return DUMP_FIELDS.filter((f) => {
    if (f === "w" && (computed(a.sh) || computed(b.sh))) return false;
    if (f === "h" && (computed(a.sv) || computed(b.sv))) return false;
    return String(a[f]) !== String(b[f]);
  });
}

const side = (has, here) => (has ? here : "absent");

// The tables' rows, and what is left to read before they are whole (`pending`).
function build(ref, tgt) {
  const rName = fileOf(ref, "reference"), tName = fileOf(tgt, "target");
  const summary = [], detail = [], pending = { vars: [], styles: [], dumps: [] };
  const row = (where, a, b) => detail.push([where, a, b]);
  const ri = ref.inventory, ti = tgt.inventory, rm = ref.manifest, tm = tgt.manifest;
  const rc = comps(ref), tc = comps(tgt);

  // Pages: by id where lineage is intact (the target was duplicated from the reference), then by
  // name for a page with no id partner. Every file's first page is 0:1, so one shared id says
  // nothing about the rest.
  const absentPages = [];   // a page name on one side only is one row, not one per component on it
  if (ri || ti) {
    const rp = ri ? ri.pages : [], tp = ti ? ti.pages : [];
    const pairs = [], left = new Set(rp), right = new Set(tp);
    let byName = 0;
    // same id and name first, then name alone, then id alone (a rename): so 0:1 never pairs two
    // pages whose names each have a partner on the other side
    const take = (match, counted) => { for (const p of [...left]) { const q = [...right].find((q) => match(p, q)); if (q) { pairs.push([p, q]); left.delete(p); right.delete(q); if (counted) byName++; } } };
    take((p, q) => p.id === q.id && p.name === q.name);
    take((p, q) => p.name === q.name, true);
    take((p, q) => p.id === q.id);
    for (const [x, y] of pairs) if (x.name !== y.name) row("Page " + code(x.name), "named " + code(x.name), "named " + code(y.name));
    const names = (ps) => new Set(ps.map((p) => p.name));
    const rn = names(rp), tn = names(tp);
    const lone = [...left].map((p) => [p, true]).concat([...right].map((p) => [p, false]))
      .sort((a, b) => (a[0].name < b[0].name ? -1 : a[0].name > b[0].name ? 1 : a[1] === b[1] ? 0 : a[1] ? -1 : 1));
    for (const [p, isRef] of lone) {
      const n = [...(isRef ? rc : tc).keys()].filter((c) => under(c, p.name)).length;
      if (!(isRef ? tn : rn).has(p.name)) absentPages.push(p.name);
      const here = "present" + (n ? ", " + num(n) + " component" + (n === 1 ? "" : "s") : "");
      row("Page " + code(p.name), side(isRef, here), side(!isRef, here));
    }
    summary.push(["Pages", num(rp.length), num(tp.length),
      delta(rp.length, tp.length) + (byName ? " (matched by name: page ids differ)" : "")]);
  }

  // Collections; a collection on one side only is one row, not one per variable in it.
  const absentCols = new Set(), allCols = [];
  if (ri || ti) {
    const a = new Map(((ri && ri.collections) || []).map((c) => [c.name, c]));
    const b = new Map(((ti && ti.collections) || []).map((c) => [c.name, c]));
    allCols.push(...union(a.keys(), b.keys()));
    for (const k of union(a.keys(), b.keys())) {
      const x = a.get(k), y = b.get(k);
      if (x && y) { if (x.modes.join(",") !== y.modes.join(",")) row("Collection " + code(k) + " → modes", x.modes.join(", "), y.modes.join(", ")); continue; }
      absentCols.add(k);
      const here = "present, " + num((x || y).varCount) + " variables";
      row("Collection " + code(k), side(x, here), side(y, here));
    }
    summary.push(["Collections", num(a.size), num(b.size), delta(a.size, b.size)]);
  }

  // A manifest key is "<collection>/<variable>", and either may hold a slash: the collection is
  // the longest name the inventory knows that prefixes the key.
  const colOf = (k) => allCols.filter((c) => k.startsWith(c + "/")).sort((a, b) => b.length - a.length)[0];

  // Variables: counts from the inventory, differences from the manifest's per-variable hashes,
  // and the differing field where the manifest was run with VARS.
  if (ri || ti || rm || tm) {
    const a = ri ? ri.totalVariables : rm && rm.total, b = ti ? ti.totalVariables : tm && tm.total;
    let differ = 0;
    if (rm && tm && rm.fileHash !== tm.fileHash) {
      const rv = rm.perVar || {}, tv = tm.perVar || {};
      for (const k of union(Object.keys(rv), Object.keys(tv))) {
        if (rv[k] === tv[k] || absentCols.has(colOf(k))) continue;
        differ++;
        if (!(k in rv) || !(k in tv)) { row(code(k), side(k in rv, "present"), side(k in tv, "present")); continue; }
        const x = rm.bodies && rm.bodies[k], y = tm.bodies && tm.bodies[k];
        if (!x || !y) { pending.vars.push(k); row(code(k) + " (fields not read: run manifest.js with VARS)", "differs", "differs"); continue; }
        const show = (v) => code(typeof v === "string" ? v : JSON.stringify(v));
        for (const f of VAR_FIELDS) if (JSON.stringify(x[f]) !== JSON.stringify(y[f])) row(code(k) + " → " + f, show(x[f]), show(y[f]));
      }
    }
    const d = delta(a, b);
    const tail = rm && tm
      ? (rm.fileHash === tm.fileHash ? "same" : [d === "same" ? "" : d, num(differ) + " differ"].filter(Boolean).join(", "))
      : d + (d ? " (values not compared: no manifest)" : "");
    summary.push(["Variables", num(a), num(b), tail]);
  }

  // Styles: counts from the inventory, differences by name from the manifest's hashes, and the
  // differing field where the manifest was run with STYLES.
  if (ri || ti) {
    const types = ["text", "effect", "paint", "grid"];
    const counts = (inv) => (inv ? types.map((t) => num(inv.styles[t])).join(" / ") : "—");
    const moved = ri && ti ? types.filter((t) => ri.styles[t] !== ti.styles[t])
      .map((t) => t + " " + delta(ri.styles[t], ti.styles[t]).replace("target ", "")) : [];
    let differ = 0;
    if (rm && tm) for (const [key, label] of STYLE_KINDS) {
      const a = new Map((rm[key] || []).map((s) => [s.name, s.h])), b = new Map((tm[key] || []).map((s) => [s.name, s.h]));
      for (const n of union(a.keys(), b.keys())) {
        if (a.get(n) === b.get(n)) continue;
        differ++;
        const both = a.has(n) && b.has(n);
        if (!both) { row(label + " " + code(n), side(a.has(n), "present"), side(b.has(n), "present")); continue; }
        const x = rm.styleBodies && rm.styleBodies[key + "/" + n], y = tm.styleBodies && tm.styleBodies[key + "/" + n];
        if (!x || !y) { pending.styles.push(key + "/" + n); row(label + " " + code(n) + " (fields not read: run manifest.js with STYLES)", "differs", "differs"); continue; }
        const show = (v) => code(typeof v === "string" ? v : JSON.stringify(v));
        const fs = union(Object.keys(x), Object.keys(y)).filter((f) => JSON.stringify(x[f]) !== JSON.stringify(y[f]));
        for (const f of fs) row(label + " " + code(n) + " → " + f, show(x[f]), show(y[f]));
        // the hash read something the fields do not show: said, never dropped
        if (!fs.length) row(label + " " + code(n), "differs in a field manifest.js does not show", "differs in a field manifest.js does not show");
      }
    }
    summary.push(["Text / effect / paint / grid styles", counts(ri), counts(ti),
      (moved.length ? "target " + moved.join(", ") : "same") + (differ ? ", " + num(differ) + " differ" : "")]);
  }

  // Components, and inside each differing one the nodes its dumps disagree on.
  if (ref.serialise || tgt.serialise) {
    const rs = ref.serialise || {}, ts = tgt.serialise || {};
    summary.push(["Components", num(rs.count), num(ts.count), delta(rs.count, ts.count)]);
    summary.push(["Nodes inside components", num(rs.totalNodes), num(ts.totalNodes), delta(rs.totalNodes, ts.totalNodes)]);
    const dumps = (s) => new Map((s.dumps || []).filter((d) => d.rows).map((d) => [d.path, d]));
    const rd = dumps(ref), td = dumps(tgt);
    const differing = [];
    for (const k of union(rc.keys(), tc.keys())) {
      const a = rc.get(k), b = tc.get(k);
      if ((a && b && a.h === b.h) || absentPages.some((p) => under(k, p))) continue;
      if (!a || !b) { row(code(k), side(a, a && "present, " + num(a.n) + " nodes"), side(b, b && "present, " + num(b.n) + " nodes")); continue; }
      differing.push(k);
      const x = rd.get(k), y = td.get(k);
      if (!x || !y) { pending.dumps.push(k); row(code(k) + " (not drilled: run dump-node.js in both)", num(a.n) + " nodes", num(b.n) + " nodes"); continue; }
      const xr = dumpRows(x), yr = dumpRows(y);
      let found = 0;
      for (const p of union(xr.keys(), yr.keys())) {
        const where = code(k) + (p ? " → " + code(p) : ""), u = xr.get(p), v = yr.get(p);
        if (!u || !v) { found++; row(where, side(u, u && "present (" + u.type + ")"), side(v, v && "present (" + v.type + ")")); continue; }
        const fs = dumpProps(u, v);
        if (fs.length) { found++; row(where, fs.map((f) => f + " " + u[f]).join(", "), fs.map((f) => f + " " + v[f]).join(", ")); }
      }
      if (!found) row(code(k), "differs in a property dump-node.js does not read", "differs in a property dump-node.js does not read");
    }
    const names = differing.slice(0, 5).map((k) => code(k.split(" / ").pop())).join(", ") +
      (differing.length > 5 ? ", and " + num(differing.length - 5) + " more" : "");
    summary.push(["Components that differ", num(differing.length), num(differing.length), names || "none"]);
  }
  return { rName, tName, summary, detail, pending };
}

export function render(ref, tgt) {
  const { rName, tName, summary, detail } = build(ref, tgt);

  const table = (head, rows) => [
    "| " + head.join(" | ") + " |", "|" + head.map(() => "---").join("|") + "|",
    ...rows.map((r) => "| " + r.map(cell).join(" | ") + " |"),
  ].join("\n");
  return [
    "Reference: " + code(rName) + " · Target: " + code(tName), "",
    table(["", "Reference", "Target", ""], summary), "",
    detail.length ? table(["Where", "Reference", "Target", "What it means"], detail.map((r) => [...r, ""])) : "No differences.",
    "",
  ].join("\n");
}

// Steps 3 and 5's next reads, from the hashes: the VARS and STYLES lines for manifest.js, and the
// COMPONENT_PATH dump-node.js takes for each differing component not drilled. A path, never a
// name and parent split from it: a component's own name may hold " / " (`Top bar / Default`).
export function next(ref, tgt) {
  const { vars, styles, dumps } = build(ref, tgt).pending;
  return {
    vars,
    styles,
    dumps,
  };
}

export function renderNext(ref, tgt) {
  const { vars, styles, dumps } = next(ref, tgt);
  const lines = [];
  if (vars.length || styles.length) lines.push("manifest.js, in both files, with:", ...(vars.length ? ["const VARS = " + JSON.stringify(vars) + ";"] : []), ...(styles.length ? ["const STYLES = " + JSON.stringify(styles) + ";"] : []), "");
  for (const d of dumps) lines.push("dump-node.js, in both files, with:", "const COMPONENT_PATH = " + JSON.stringify(d) + ";", "");
  return lines.length ? lines.join("\n") : "Nothing left to read: render the report.\n";
}

// Step 6: one side's first run against its re-run. The file hash, the component hash and the
// node total must all hold; anything else means the file moved under the session.
export function stable(first, again) {
  const a = fileOf(first, "first run"), b = fileOf(again, "re-run");
  if (a !== b) throw new Error("the runs name different files (" + a + ", " + b + ")");
  const moved = [];
  const cmp = (label, x, y) => { if (x !== undefined && y !== undefined && x !== y) moved.push(label + " " + x + " → " + y); };
  const fs = first.serialise || {}, as = again.serialise || {}, fm = first.manifest || {}, am = again.manifest || {};
  // a hash on both sides, never one on each: a serialise run against a manifest run compares nothing
  if (!((fs.deepHash && as.deepHash) || (fm.fileHash && am.fileHash))) throw new Error("both runs need the same script's results, serialise.js or manifest.js, to compare");
  cmp("serialise deepHash", fs.deepHash, as.deepHash);
  cmp("serialise totalNodes", fs.totalNodes, as.totalNodes);
  cmp("serialise count", fs.count, as.count);
  cmp("manifest fileHash", fm.fileHash, am.fileHash);
  return { file: a, moved };
}

// through the real path: run from an agent's skills folder, argv[1] is the symlink and never equals this module
if (process.argv[1] && fileURLToPath(import.meta.url) === (() => { try { return realpathSync(process.argv[1]); } catch { return null; } })()) {
  const args = process.argv.slice(2), mode = args[0] === "--next" || args[0] === "--stable" ? args.shift() : null;
  const [a, b] = args;
  if (!a || !b) { console.error("usage: node report.mjs [--next | --stable] <reference.json | first.json> <target.json | re-run.json>"); process.exit(2); }
  try {
    const x = JSON.parse(readFileSync(a, "utf8")), y = JSON.parse(readFileSync(b, "utf8"));
    if (mode === "--stable") {
      const { file, moved } = stable(x, y);
      if (moved.length) { console.log(code(file) + " moved between runs: " + moved.join("; ") + ". Re-run every read in it and report the later one."); process.exit(1); }
      console.log(code(file) + " stable: both runs agree.");
    } else {
      if (fileOf(x, "reference") === fileOf(y, "target")) console.error("warning: both sides name the same file; confirm by file key that two files were read");
      process.stdout.write(mode === "--next" ? renderNext(x, y) : render(x, y));
    }
  } catch (e) { console.error(e.message); process.exit(1); }
}
