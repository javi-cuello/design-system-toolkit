// Case A15: a component bound to a same-valued copy is a library finding (scripts/copies.mjs).
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { findings } from "../scripts/copies.mjs";

const dir = mkdtempSync(join(tmpdir(), "copies-"));
try {
  const tokens = { collections: {
    Space: { modes: ["M"], values: { M: { Space025: 2, Space050: 4, Space100: 8, "🌮 Space100": 8 } } },
    "Space (remote)": { remote: true, modes: ["M"], values: { M: { "⚠️ Space025": 2, "⚠️ Space050": 5, Space100: 8, Gap: 3 } }, keys: { Gap: "k1", "⚠️ Space025": "k2" } },
    "Space (older)": { remote: true, modes: ["M"], values: { M: { Gap: 3 } }, keys: { Gap: "k1" } } } };
  writeFileSync(join(dir, "tokens.json"), JSON.stringify(tokens));
  const spec = (name, cols) => ({ name, default: { children: [{ name: "Box", collections: cols }] } });
  const put = (f, s) => { mkdirSync(join(dir, "components", f), { recursive: true }); writeFileSync(join(dir, "components", f, "figma.json"), JSON.stringify(s)); };
  put("a", spec("A", { "⚠️ Space025": "Space (remote)" }));
  put("b", spec("B", { "⚠️ Space050": "Space (remote)", Space025: "Space" }));
  // one name in both collections, told apart by the collection alone; bound in a variant; a list of collections
  put("c", spec("C", { Space100: "Space" }));
  put("d", { ...spec("D", {}), variants: { "State=Hover": { changed: { Box: { collections: { Space100: ["Space", "Space (remote)"] } } } } } });
  // one variable at two imported versions of its library (one key), on an icon's colour; a second spelling inside one collection
  put("e", { ...spec("E", { "🌮 Space100": "Space" }), icon: { glyph: "Gap", glyphCollection: "Space (older)" } });
  const r = findings(dir);
  assert.equal(r.copies, 4);
  assert.deepEqual([r.unchecked, r.left], [0, []]);
  assert.deepEqual(r.findings, [{ component: "A", folder: "a", variable: "⚠️ Space025", collection: "Space (remote)", holder: "Space / Space025", fix: "rebind" },
    { component: "D", folder: "d", variable: "Space100", collection: "Space (remote)", holder: "Space / Space100", fix: "rebind" },
    { component: "E", folder: "e", variable: "Gap", collection: "Space (older)", holder: "Space (remote) / Gap", fix: "update the library" },
    { component: "E", folder: "e", variable: "🌮 Space100", collection: "Space", holder: "Space / Space100", fix: "rebind" }]);
  console.log("ok a binding to a same-valued copy is found with its holder; one to a copy at other values, or to the holder, is not");
  // an older walk's component (its binding by name alone), and a collection with no modes
  put("f", { name: "F", default: { children: [{ name: "Box", gap: "Space025" }] } });
  writeFileSync(join(dir, "tokens.json"), JSON.stringify({ collections: { ...tokens.collections, Empty: { remote: true }, Bare: { modes: [], values: {} } } }));
  const said = () => spawnSync(process.execPath, [fileURLToPath(new URL("../scripts/copies.mjs", import.meta.url)), dir], { encoding: "utf8" }).stdout.trim().split("\n").pop();
  assert.equal(said(), "4 binding(s) to a same-valued copy, 4 copies in the library; not checked: 1 component(s) that store no collection for a binding; left out, no modes stored: Empty, Bare");
  console.log("ok a component or a collection that could not be checked is said on the last line");
  writeFileSync(join(dir, "tokens.json"), JSON.stringify({ collections: { Space: { modes: ["M"], values: { M: { Space025: 2, Space050: 4, Space100: 8 } } } } }));
  assert.deepEqual(findings(dir), { copies: 0, findings: [], unchecked: 0, left: [] });
  assert.equal(said(), "0 binding(s) to a same-valued copy, 0 copies in the library");
  console.log("ok a library with no copies has no finding");
  rmSync(join(dir, "components"), { recursive: true });
  const none = spawnSync(process.execPath, [fileURLToPath(new URL("../scripts/copies.mjs", import.meta.url)), dir], { encoding: "utf8" });
  assert.equal(none.status, 2);
  console.log("ok a folder that is no snapshot is refused, never read as clean");
} finally { rmSync(dir, { recursive: true, force: true }); }
