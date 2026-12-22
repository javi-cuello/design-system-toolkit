// Components bound to a same-valued copy of a variable: a library finding (code-standard rule 52).
//
//   node scripts/copies.mjs <project>/figma-design-system/snapshot
//
// A copy is a variable the token build leaves out, as the one holding its custom property has the same values in every
// mode (the build's own `deduped`, never a name likeness). Code writes only the holder's custom property, so a
// component bound to the copy points at a variable no code writes. The fix is the library's: rebind it to the holder
// or, where both have one key (one variable from two imported versions of its library), accept the library's update.
// Reads the snapshot's tokens.json and each components/<folder>/figma.json's `collections` (name → collection, or a
// list of them) and icon colours (`glyph`, `glyphCollection`) whole; prints one JSON line per component and copy, and
// a last line with the counts: the components that store no collection, so could not be checked (an older snapshot's,
// or one with no binding), and each collection left out for having no modes. A snapshot with no copies prints no finding.
// Not looked at: two collections of this library that share a property, and a binding stored with no collection (a name
// only one collection holds, a set's own frame).

import { readFileSync, readdirSync, existsSync, realpathSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { toDtcgSnapshot } from "../../../tools/tokens/from-snapshot.mjs";

// `held`: each copy the build left out, by "<collection>\0<name>", with its holder and the fix. `left`: the collections
// with no modes, which hold no value, so the build cannot read them.
function copiesOf(tokens) {
  const all = Object.entries(tokens.collections || {}), read = ([, c]) => c && Array.isArray(c.modes) && c.modes.length > 0;
  const collections = Object.fromEntries(all.filter(read)), left = all.filter((x) => !read(x)).map(([n]) => n);
  const held = Object.fromEntries(toDtcgSnapshot({ collections }).deduped.map((x) => {
    const keyOf = (c, n) => (collections[c].keys || {})[n], key = keyOf(x.collection, x.variable);
    return [`${x.collection}\0${x.variable}`, { holder: `${x.holder} / ${x.holderName}`, fix: key && key === keyOf(x.holder, x.holderName) ? "update the library" : "rebind" }];
  }));
  return { held, left };
}

// Each binding a spec records ({ name: collection } at any depth) that names a copy: [{ variable, collection, holder, fix }],
// or null where the spec records no collection for any binding.
export function copyBindings(spec, copies) {
  const found = new Map();
  let stored = false;
  const add = (name, cols) => {
    for (const col of [cols].flat()) {
      stored = true;
      const h = copies[`${col}\0${name}`];
      if (h) found.set(`${col}\0${name}`, { variable: name, collection: col, ...h });
    }
  };
  const walk = (o) => {
    if (Array.isArray(o)) return o.forEach(walk);
    if (!o || typeof o !== "object") return;
    if (o.collections && typeof o.collections === "object" && !Array.isArray(o.collections)) {
      for (const [name, cols] of Object.entries(o.collections)) add(name, cols);
    }
    if (typeof o.glyph === "string" && o.glyphCollection) add(o.glyph, o.glyphCollection);
    for (const v of Object.values(o)) walk(v);
  };
  walk(spec);
  if (!stored) return null;
  return [...found.values()].sort((a, b) => (a.variable < b.variable ? -1 : a.variable > b.variable ? 1 : 0));
}

export function findings(snapshotDir) {
  const { held, left } = copiesOf(JSON.parse(readFileSync(join(snapshotDir, "tokens.json"), "utf8")));
  const out = [], copies = Object.keys(held).length;
  let unchecked = 0;
  if (!copies) return { copies, findings: out, unchecked, left };
  const dir = join(snapshotDir, "components");
  for (const f of readdirSync(dir).sort()) {
    const p = join(dir, f, "figma.json");
    if (!existsSync(p)) continue;
    const spec = JSON.parse(readFileSync(p, "utf8"));
    const bound = copyBindings(spec, held);
    if (!bound) { unchecked++; continue; }
    for (const b of bound) out.push({ component: spec.name || f, folder: f, ...b });
  }
  return { copies, findings: out, unchecked, left };
}

const run = (() => { try { return realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url)); } catch { return false; } })();
if (run) {
  if (!process.argv[2]) { console.error("usage: node scripts/copies.mjs <snapshot dir>"); process.exit(2); }
  for (const need of ["tokens.json", "components"]) if (!existsSync(join(process.argv[2], need))) { console.error(`no ${need} in ${process.argv[2]}: not a snapshot folder, nothing checked`); process.exit(2); }
  const r = findings(process.argv[2]);
  for (const x of r.findings) console.log(JSON.stringify(x));
  console.log(`${r.findings.length} binding(s) to a same-valued copy, ${r.copies} copies in the library` + (r.unchecked ? `; not checked: ${r.unchecked} component(s) that store no collection for a binding` : "") + (r.left.length ? `; left out, no modes stored: ${r.left.join(", ")}` : ""));
}
