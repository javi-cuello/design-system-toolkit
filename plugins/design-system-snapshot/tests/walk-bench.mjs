/*
 * What the walk's tests stand on: code.js loaded headless (no __html__) into a context with a stand-in `figma`, the
 * functions of it they call, a layer to walk, and the count of what passed. Loaded by test-walk.mjs and test-walk-paints.mjs.
 */
import assert from "node:assert/strict";
import vm from "node:vm";
import { readFileSync } from "node:fs";
import { gives, always } from "../../../tools/shared/fixtures/answers.mjs";

const src = readFileSync(new URL("../code.js", import.meta.url), "utf8");
// (a Figma that holds nothing, asked at once and as a promise)
export const noLayers = always([]), noneAsync = gives([]);
export const figma = { variables: { getVariableByIdAsync: gives(null), getLocalVariablesAsync: noneAsync, getLocalVariableCollectionsAsync: noneAsync, getVariableCollectionByIdAsync: gives(null) }, getStyleByIdAsync: gives(null) };
// (a node by its id, anywhere under the root, as Figma finds it)
export const findById = async (id) => { const find = (x) => { if (!x) return null; if (x.id === id) return x; for (const c of x.children || []) { const f = find(c); if (f) return f; } return null; }; for (const pg of (figma.root || {}).children || []) { const f = find(pg); if (f) return f; } return null; };
figma.getNodeByIdAsync = findById;
export const ctx = vm.createContext({ figma, console, setTimeout, clearTimeout });
export const { cutShortNow, boundOn, walk, unrecorded, flippedWalk, finishedLine, propLinks, unboundPaints, componentName, collectComponents, place, loadPages, drawnIn, familyMetric, autoLineAt, unescaped, VERSION, freshLookups, nameKey, sharedOf, sizedLike, timingNow, laterModeVersions, readAs, copiesAre } = vm.runInContext(src + "\n;({ copiesAre: (cs) => { modeCopies = cs; }, readAs: (name, at) => { treeName = name; trail.length = 0; wholeAt = at ? new Map(Object.entries(at).map(([k, v]) => [k, new Set(v.split(','))])) : null; }, laterModeVersions, cutShortNow: () => cutShort, boundOn, timingNow: () => timing, sizedLike, nameKey, sharedOf, freshLookups, walk, unrecorded, flippedWalk, finishedLine, propLinks, unboundPaints, componentName, collectComponents, place, loadPages, drawnIn, familyMetric, autoLineAt, unescaped, VERSION })", ctx);

let n = 0;
export const ok = (name, cond, why) => { n++; assert.ok(cond, why ? name + "\n" + why : name); console.log("ok", name); };
export const passed = () => console.log(n + "/" + n + " passed");
export const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
export const box = (name, type, children = [], visible = true) => ({ name, type, visible, width: 10, height: 10, x: 0, y: 0, layoutMode: "NONE", boundVariables: {}, children });
export const words = (extra) => ({ ...box("Words", "TEXT"), characters: "Read more", textStyleId: "", textAlignHorizontal: "LEFT", fontSize: 14, fontName: { family: "Inter", style: "Regular" }, ...extra });
// (a page searched as Figma searches one, by a test and by types, over the components directly on it)
export const searchable = (page) => { page.findAll = (f) => page.children.filter(f); page.findAllWithCriteria = ({ types }) => page.children.filter((n) => types.includes(n.type)); };
// a page of one component, searched as Figma searches one; a variable's alias to another by its id; and what of a file the
// variables' cases do not ask
export const pageOfOne = (comp) => ({ type: "PAGE", name: "Page", children: [comp], findAll: always([comp]), findAllWithCriteria: ({ types }) => (types.includes("COMPONENT") ? [comp] : []) });
export const aliasTo = (id) => ({ type: "VARIABLE_ALIAS", id });
export const libraryOf = (children) => ({ name: "Lib", children, getPluginData: always(""), findAllWithCriteria: noLayers });
export const noStyles = { getLocalTextStylesAsync: noneAsync, getLocalPaintStylesAsync: noneAsync, getLocalEffectStylesAsync: noneAsync, getStyleByIdAsync: gives(null) };
// a slot and a text of a set, each bound to a property of its own by Figma's key
export const slot = (id, name, ref) => ({ ...box(name, "SLOT"), id, componentPropertyReferences: { slotContentId: ref } });
export const text = (id, name, words, ref) => ({ ...box(name, "TEXT"), id, characters: words, componentPropertyReferences: { characters: ref } });
