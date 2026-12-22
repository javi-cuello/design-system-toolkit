// Executes scripts/serialise.js against a stub file: a component's API surface (description, property
// definitions and defaults) moves its hash, and nothing else in an equal file does.
// Run: node tests/test-serialise.mjs   (exits non-zero on failure)
import fs from "node:fs";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { TEXT_RANGES } from "../../../tools/shared/overrides.mjs";

const src = fs.readFileSync(fileURLToPath(new URL("../scripts/serialise.js", import.meta.url)), "utf8");
const Async = Object.getPrototypeOf(async function () {}).constructor;
const run = (file) => new Async("figma", src)(file);

const fileOf = ({ description = "A button.", defaultValue = "Default", label = true, effects } = {}) => {
  const variant = (name) => ({ type: "COMPONENT", name, children: [], description: "", ...(effects && { effects }) });
  const set = { type: "COMPONENT_SET", name: "Button", description, children: [variant("Type=Default"), variant("Type=Ghost")],
    componentPropertyDefinitions: { Type: { type: "VARIANT", defaultValue, variantOptions: ["Default", "Ghost"] }, "Label#1:2": { type: "BOOLEAN", defaultValue: label } } };
  set.children.forEach((c) => { c.parent = set; });
  const page = { type: "PAGE", name: "Button", children: [set], loadAsync: async () => {}, findAllWithCriteria: () => [set, ...set.children] };
  set.parent = page; page.parent = { type: "DOCUMENT" };
  return { mixed: Symbol("mixed"), root: { name: "Library", children: [page] }, loadAllPagesAsync: async () => { throw new Error('in loadAllPagesAsync: "loadAllPagesAsync" is not a supported API'); },
    variables: { getLocalVariablesAsync: async () => [{ id: "v", name: "Ring" }, { id: "w", name: "Halo" }] }, getLocalPaintStylesAsync: async () => [], getLocalTextStylesAsync: async () => [], getLocalEffectStylesAsync: async () => [] };
};

let n = 0;
const ok = async (name, fn) => { await fn(); n++; console.log(`ok   ${name}`); };
const base = await run(fileOf());
await ok("two equal files hash the same", async () => assert.equal((await run(fileOf())).deepHash, base.deepHash));
await ok("a changed description is a difference", async () => assert.notEqual((await run(fileOf({ description: "A ghost." }))).deepHash, base.deepHash));
await ok("a changed variant default is a difference", async () => assert.notEqual((await run(fileOf({ defaultValue: "Ghost" }))).deepHash, base.deepHash));
await ok("a changed boolean default is a difference", async () => assert.notEqual((await run(fileOf({ label: false }))).deepHash, base.deepHash));
// D-use_figma: the cloud hands a plain description back escaped; read as typed, both routes hash the same.
await ok("a description read back escaped hashes as the one typed (use_figma)", async () => assert.equal((await run(fileOf({ description: "A &lt;b&gt; &amp; c." }))).deepHash, (await run(fileOf({ description: "A <b> & c." }))).deepHash));
await ok("(planted) without the unescape, the escaped description hashes differently", async () => {
  const noPlain = src.replace(/^function plain\(t\)\{.*$/m, 'function plain(t){ return String(t||""); }');
  assert.notEqual(noPlain, src);
  const r = (f) => new Async("figma", noPlain)(f);
  assert.notEqual((await r(fileOf({ description: "A &lt;b&gt;" }))).deepHash, (await r(fileOf({ description: "A <b>" }))).deepHash);
});
await ok("every page is loaded on its own, never all at once (use_figma refuses loadAllPagesAsync)", async () => assert.ok((await run(fileOf())).deepHash));
const ring = (spread, bound, id = "v") => [{ type: "DROP_SHADOW", visible: true, radius: 0, spread, offset: { x: 0, y: 0 }, color: { r: 0, g: 0, b: 0, a: 1 }, ...(bound && { boundVariables: { spread: { type: "VARIABLE_ALIAS", id } } }) }];
await ok("a bound spread hashes by its variable, so a colour re-bind's stored 0 is no difference", async () => assert.equal((await run(fileOf({ effects: ring(0, true) }))).deepHash, (await run(fileOf({ effects: ring(4, true) }))).deepHash));
await ok("an unbound spread's value is still a difference", async () => assert.notEqual((await run(fileOf({ effects: ring(0) }))).deepHash, (await run(fileOf({ effects: ring(4) }))).deepHash));
await ok("a ring bound to another variable is a difference, a library's by its id", async () => { assert.notEqual((await run(fileOf({ effects: ring(0, true, "w") }))).deepHash, (await run(fileOf({ effects: ring(0, true) }))).deepHash); assert.notEqual((await run(fileOf({ effects: ring(0, true, "lib:1") }))).deepHash, (await run(fileOf({ effects: ring(0, true, "lib:2") }))).deepHash); });
await ok("a set whose definitions throw (a set with errors) is a difference from one with none", async () => {
  const broken = fileOf(), empty = fileOf();
  Object.defineProperty(broken.root.children[0].children[0], "componentPropertyDefinitions", { get() { throw new Error("Component set has existing errors"); } });
  empty.root.children[0].children[0].componentPropertyDefinitions = {};
  assert.notEqual((await run(broken)).deepHash, (await run(empty)).deepHash);
});
// a text drawn in a component: its font whole, or in parts
const textFile = (text) => { const f = fileOf(), t = { type: "TEXT", name: "Label", characters: "aaaabbbb", fontSize: 14, lineHeight: { unit: "AUTO" }, letterSpacing: { unit: "PERCENT", value: 0 }, textStyleId: "", fills: [], textAutoResize: "NONE", ...text }; t.getStyledTextSegments ||= (ks) => [{ start: 0, end: t.characters.length, ...Object.fromEntries(ks.map((k) => [k, t[k]])) }]; for (const k of Object.keys(t)) if (t[k] === "MIXED") t[k] = f.mixed; f.root.children[0].children[0].children[0].children = [t]; return f; };
const at = (wght) => ({ family: "Inter", style: "Regular", variationSettings: { slnt: 0, wght } });
const parts = (a, b) => ({ fontName: "MIXED", getStyledTextSegments: () => [[0, 4, a], [4, 8, b]].map(([start, end, fontName]) => ({ start, end, fontName, fontSize: 14, lineHeight: { unit: "AUTO" }, letterSpacing: { unit: "PERCENT", value: 0 }, fills: [], textStyleId: "" })) });
const hashOf = async (text) => (await run(textFile(text))).deepHash;
await ok("a text at another weight under the same style name is a difference, the same axes in another order none", async () => {
  assert.notEqual(await hashOf({ fontName: at(650) }), await hashOf({ fontName: at(400) }));
  assert.equal(await hashOf({ fontName: at(650) }), await hashOf({ fontName: { ...at(0), variationSettings: { wght: 650, slnt: 0 } } }));
});
await ok("a text styled in parts is compared part by part, never passed over as mixed", async () => {
  assert.notEqual(await hashOf(parts(at(650), at(400))), await hashOf(parts(at(400), at(650))));
  assert.equal(await hashOf(parts(at(650), at(400))), await hashOf(parts(at(650), at(400))));
});
// one range's own value of each field a text can hold in ranges, against a file whose ranges hold the other
const OTHER = { textStyleId: "S:1", fontName: at(650), fontSize: 20, fills: [{ type: "SOLID", color: { r: 1, g: 0, b: 0 } }], fillStyleId: "S:2", hyperlink: { type: "URL", value: "https://example.com" },
  boundVariables: { fontSize: [{ type: "VARIABLE_ALIAS", id: "v" }] }, openTypeFeatures: { TNUM: true }, lineHeight: { unit: "PIXELS", value: 20 }, letterSpacing: { unit: "PIXELS", value: 1 } };
const twoParts = (a, b) => ({ getStyledTextSegments: () => [[0, 4, a], [4, 8, b]].map(([start, end, own]) => ({ start, end, fontName: at(400), fontSize: 14, fills: [], textStyleId: "", fillStyleId: "", ...own })) });
await ok("every field Figma lets a text hold in ranges is compared, whichever part holds it (a case, a link, a fill style)", async () => {
  for (const k of [...TEXT_RANGES, "openTypeFeatures"]) {
    const own = { [k]: OTHER[k] ?? "OTHER" };
    assert.notEqual(await hashOf(twoParts(own, {})), await hashOf(twoParts({}, own)), k);
    assert.notEqual(await hashOf(twoParts(own, own)), await hashOf(twoParts({}, {})), k);
  }
});
await ok("neighbouring ranges that read the same are one, and an empty text is read by its own fields", async () => {
  assert.equal(await hashOf(twoParts({}, {})), await hashOf({ getStyledTextSegments: () => [{ start: 0, end: 8, fontName: at(400), fontSize: 14, fills: [], textStyleId: "", fillStyleId: "" }] }));
  assert.notEqual(await hashOf({ characters: "", fontName: at(400), getStyledTextSegments: () => [] }), await hashOf({ characters: "", fontName: at(400), fontSize: 20, getStyledTextSegments: () => [] }));
});
await ok("corners that differ from each other are compared one by one, and a shape's stroke by its one weight", async () => {
  const shape = (own) => textFile({ type: "RECTANGLE", strokes: [{ type: "SOLID", color: { r: 0, g: 0, b: 0 } }], cornerRadius: "MIXED", topLeftRadius: 2, topRightRadius: 0, bottomRightRadius: 0, bottomLeftRadius: 0, strokeWeight: 1, ...own });
  const plain = (await run(shape())).deepHash;
  assert.notEqual((await run(shape({ topLeftRadius: 4 }))).deepHash, plain);
  assert.notEqual((await run(shape({ strokeWeight: 2 }))).deepHash, plain);
});
console.log(`${n} passed`);
