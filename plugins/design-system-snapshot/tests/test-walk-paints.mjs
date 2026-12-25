#!/usr/bin/env node
// node plugins/design-system-snapshot/tests/test-walk-paints.mjs — what the walk records of a paint, an effect, a text's
// parts, a prototype, an instance and the tokens, over the stand-in walk-bench.mjs loads.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import vm from "node:vm";
import { always, gives, heldIn } from "../../../tools/shared/fixtures/answers.mjs";
import { toDtcgSnapshot } from "../../../tools/tokens/from-snapshot.mjs";
import { figma, ctx, walk, unrecorded, collectComponents, VERSION, freshLookups, ok, passed, eq, box, words, searchable, noneAsync, slot, text } from "./walk-bench.mjs";

// 0.145.0: what a paint, an effect, a text, a prototype and an instance say that the walk dropped, each under Figma's own name
// and value (@figma/plugin-typings 1.142.0). A paint stays its one word while that says all of it. Each layer is walked twice.
{
  const mixed = Symbol("mixed"), black = { r: 0, g: 0, b: 0 }, half = { ...black, a: 0.5 };
  const twice = async (make) => { const a = await walk(make(), 1), b = await walk(make(), 1); assert.ok(eq(a, b), "two walks of one layer differ"); return a; };
  const on = (extra, type = "FRAME") => twice(() => ({ ...box("Layer", type), ...extra }));
  const said = async (extra, type = "FRAME") => { const l = { ...box("Layer", type), ...extra }; return unrecorded(l, await walk(l, 1)); };
  const paints = async (...fills) => (await on({ fills: fills.map((p) => ({ visible: true, opacity: 1, blendMode: "NORMAL", ...p })) })).fills;
  const wasVariable = figma.variables.getVariableByIdAsync;
  figma.variables.getVariableByIdAsync = async (id) => (/^V:/.test(id) ? { id, name: id.slice(2), key: id, variableCollectionId: "C:t", resolvedType: "COLOR", valuesByMode: { m: { r: 0, g: 0, b: 0, a: 1 } } } : null);
  const ink = { type: "SOLID", color: black, boundVariables: { color: { type: "VARIABLE_ALIAS", id: "V:Ink" } } }, image = { type: "IMAGE", scaleMode: "FILL", imageHash: "h" };
  const ramp = (bound) => ({ type: "GRADIENT_LINEAR", gradientTransform: [[1, 0, 0], [0, 1, 0]], gradientStops: [{ position: 0, color: { ...black, a: 1 }, ...(bound && { boundVariables: ink.boundVariables }) }, { position: 1, color: { ...black, a: 1 } }] });

  const [thinInk, thinImage, thinRamp, folded, plainRamp] = await paints({ ...ink, opacity: 0.4 }, { ...image, opacity: 0.4 }, { ...ramp(true), opacity: 0.4 }, { type: "SOLID", color: black, opacity: 0.4 }, { ...ramp(false), opacity: 0.4 });
  // covers walk: fill-opacity
  ok("a paint's opacity is kept where no colour holds it, an image's and a gradient's with a bound stop; an unbound colour holds it itself, and a bound one's is its variable's (figma-fact:bound-paint-opacity-is-its-variables)", thinInk === "Ink" && eq(thinImage, { type: "IMAGE", scaleMode: "FILL", opacity: 0.4 })
    && thinRamp.opacity === 0.4 && eq(thinRamp.stops.map((s) => s.color), ["Ink", "#000000"]) && folded === "rgb(0 0 0 / 0.4)" && !("opacity" in plainRamp) && plainRamp.stops[0].color === "rgb(0 0 0 / 0.4)", JSON.stringify([thinInk, thinImage, thinRamp, folded, plainRamp]));
  ok("…and a paint at full opacity is its one word, as before", eq(await paints(ink, image, { type: "SOLID", color: black }), ["Ink", "IMAGE:FILL", "#000000"]));
  // covers walk: fill-blend
  ok("a paint's own blend mode is kept, on a colour, an image and a gradient", eq((await paints({ ...ink, blendMode: "MULTIPLY" }, { ...image, blendMode: "SCREEN" }, { ...ramp(false), blendMode: "OVERLAY" })).map((p) => [p.type, p.color, p.blendMode]), [["SOLID", "Ink", "MULTIPLY"], ["IMAGE", undefined, "SCREEN"], ["GRADIENT_LINEAR", undefined, "OVERLAY"]]));
  ok("…on a stroke too", eq((await on({ strokes: [{ type: "SOLID", color: black, blendMode: "HUE" }], strokeWeight: 1 })).strokes, [{ type: "SOLID", color: "#000000", blendMode: "HUE" }]));

  // (the modes as the typings list them; PASS_THROUGH is what Figma gives a layer, the walk's DEFAULTS and rest-walk.mjs)
  const modes = "NORMAL DARKEN MULTIPLY COLOR_BURN LIGHTEN SCREEN COLOR_DODGE OVERLAY SOFT_LIGHT HARD_LIGHT DIFFERENCE EXCLUSION HUE SATURATION COLOR LUMINOSITY".split(" ");
  const blends = []; for (const blendMode of modes) blends.push((await on({ blendMode })).blendMode);
  // covers walk: blend-pass-through
  ok("a layer that passes its blending through leaves no word, and one set to Normal, which draws differently, says so", !("blendMode" in await on({ blendMode: "PASS_THROUGH" })) && (await on({ blendMode: "NORMAL" })).blendMode === "NORMAL" && eq(await said({ blendMode: "NORMAL" }), []));
  // (a layer with no word is one that passes through in a reading of 0.145.0 or later, and says nothing in an earlier one:
  // the reading carries its walk's release, `_meta.plugin`, and tools/snapshot/spec.cjs's releaseOf and versionLess read it)
  const { releaseOf, versionLess } = createRequire(import.meta.url)("../../../tools/snapshot/spec.cjs"), saysBlend = (plugin) => !versionLess(releaseOf({ _meta: { plugin } }) || "0", "0.145.0");
  ok("a reading by an earlier walk, which dropped Normal, is told from one with nothing to record by the release it carries", saysBlend(VERSION) && !saysBlend("0.144.1") && !saysBlend(undefined));
  // covers walk: blend-standard
  ok("each of the 16 blend modes CSS shares is recorded by its name", modes.length === 16 && eq(blends, modes), blends.join());

  const crop = [[0.5, 0, 0.25], [0, 0.4, 0.1]];
  // covers walk: fill-image-crop
  ok("a cropped image keeps the part it shows; one whose crop Figma does not give stays its word", eq(await paints({ ...image, scaleMode: "CROP", imageTransform: crop }, { ...image, scaleMode: "CROP" }), [{ type: "IMAGE", scaleMode: "CROP", imageTransform: crop }, "IMAGE:CROP"]));
  // covers walk: fill-image-tile
  ok("a tiled image keeps its scale", eq(await paints({ ...image, scaleMode: "TILE", scalingFactor: 0.5 }, { ...image, scaleMode: "TILE" }), [{ type: "IMAGE", scaleMode: "TILE", scalingFactor: 0.5 }, "IMAGE:TILE"]));
  // covers walk: image-filters image-filters-no-css
  ok("an image's filters off 0 are kept, and none where all are 0", eq(await paints({ ...image, filters: { exposure: 0.2, contrast: 0, tint: -1 } }, { ...image, filters: { exposure: 0 } }), [{ type: "IMAGE", scaleMode: "FILL", filters: { exposure: 0.2, tint: -1 } }, "IMAGE:FILL"]));
  const video = { type: "VIDEO", scaleMode: "FIT", videoHash: "v" };
  // covers walk: fill-video
  ok("a video keeps how it fits its box, and its filters are said unread", eq(await paints(video), [{ type: "VIDEO", scaleMode: "FIT" }]) && eq(await said({ fills: [{ ...video, filters: { tint: 1 } }] }), ["Layer.fills.filters"]) && eq(await said({ fills: [video] }), []));
  const pattern = { type: "PATTERN", sourceNodeId: "9:9", tileType: "HORIZONTAL_HEXAGONAL", scalingFactor: 0.5, spacing: { x: 4, y: 8 }, horizontalAlignment: "CENTER", verticalAlignment: "START" };
  // covers walk: fill-pattern
  ok("a pattern keeps its tiling, scale, spacing and alignment, and the layer it repeats is said unread", eq(await paints(pattern), [{ type: "PATTERN", tileType: "HORIZONTAL_HEXAGONAL", scalingFactor: 0.5, spacing: { x: 4, y: 8 }, horizontalAlignment: "CENTER", verticalAlignment: "START" }]) && eq(await said({ fills: [pattern] }), ["Layer.fills.sourceNodeId"]));
  // covers walk: fill-shader
  ok("a shader is recorded as one, and which and how it is set are said unread", eq(await paints({ type: "SHADER", id: "s1" }), ["SHADER"]) && eq(await said({ fills: [{ type: "SHADER", id: "s1", properties: { a: 1 } }] }), ["Layer.fills.id", "Layer.fills.properties"]));

  const wasRoot = figma.root, green = { type: "SOLID", color: { r: 0, g: 1, b: 0.25 } }, profile = async (documentColorProfile) => { figma.root = { children: [], documentColorProfile }; const p = await paints(green, { ...green, opacity: 0.5 }); figma.root = wasRoot; return p; };
  // covers walk: color-space
  ok("a colour of a Display P3 file says its space; one of an sRGB file, or of one older than profiles, is as before", eq(await profile("DISPLAY_P3"), ["color(display-p3 0 1 0.25)", "color(display-p3 0 1 0.25 / 0.5)"]) && eq(await profile("SRGB"), ["#00ff40", "rgb(0 255 64 / 0.5)"]) && eq(await profile("LEGACY"), await profile("SRGB")));

  const effect = async (e) => (await on({ effects: [{ visible: true, ...e }] })).effectLayers[0];
  // covers walk: progressive-blur
  ok("a progressive blur keeps where it starts, at what blur, and where it ends; an even one is as before", eq(await effect({ type: "LAYER_BLUR", blurType: "PROGRESSIVE", radius: 8, startRadius: 2, startOffset: { x: 0.5, y: 0 }, endOffset: { x: 0.5, y: 1 } }), { type: "LAYER_BLUR", blur: 8, blurType: "PROGRESSIVE", startRadius: 2, startOffset: { x: 0.5, y: 0 }, endOffset: { x: 0.5, y: 1 } })
    && eq(await effect({ type: "LAYER_BLUR", blurType: "NORMAL", radius: 8 }), { type: "LAYER_BLUR", blur: 8 }));
  const noise = { type: "NOISE", color: half, blendMode: "NORMAL", noiseSize: 2, density: 0.5 };
  // covers walk: noise
  ok("a noise keeps its kind, size, density and colours, a size that differs by axis as both", eq(await effect({ ...noise, noiseType: "MONOTONE", noiseSizeVector: { x: 2, y: 2 } }), { type: "NOISE", noiseType: "MONOTONE", noiseSize: 2, density: 0.5, color: "rgb(0 0 0 / 0.5)", blendMode: "NORMAL" })
    && (await effect({ ...noise, noiseType: "DUOTONE", secondaryColor: { r: 1, g: 1, b: 1, a: 1 } })).secondaryColor === "#ffffff" && (await effect({ ...noise, noiseType: "MULTITONE", opacity: 0.3 })).opacity === 0.3 && eq((await effect({ ...noise, noiseSizeVector: { x: 2, y: 3 } })).noiseSize, { x: 2, y: 3 }));
  // covers walk: texture
  ok("a texture keeps its size, blur and whether it is cut to the shape, either way", eq(await effect({ type: "TEXTURE", noiseSize: 3, radius: 6, clipToShape: false }), { type: "TEXTURE", blur: 6, noiseSize: 3, clipToShape: false }));
  // covers walk: glass
  ok("a glass keeps its light, refraction, depth, dispersion and blur", eq(await effect({ type: "GLASS", lightIntensity: 0.7, lightAngle: 45, refraction: 0.2, depth: 10, dispersion: 0, radius: 5 }), { type: "GLASS", blur: 5, lightIntensity: 0.7, lightAngle: 45, refraction: 0.2, depth: 10, dispersion: 0 }));
  // covers walk: shader-effect
  ok("a shader effect is recorded as one, and which it is said unread", eq(await effect({ type: "SHADER", id: "s2" }), { type: "SHADER" }) && eq(await said({ effects: [{ type: "SHADER", visible: true, id: "s2" }] }), ["Layer.effects.id"]));

  const text = (extra) => twice(() => words(extra));
  // covers walk: font-weight
  ok("a text with no style says its weight as a number beside its face's name; one whose weight Figma does not give says none", (await text({ fontWeight: 600 })).fontWeight === 600 && !("fontWeight" in await text({})));
  const runs = [{ start: 0, end: 4, fontSize: 20, fontName: { family: "Inter", style: "Bold" }, fontWeight: 700, hyperlink: null }, { start: 4, end: 9, fontSize: 14, fontName: { family: "Inter", style: "Regular" }, fontWeight: 400, hyperlink: { type: "URL", value: "https://example.com/" } }];
  const cut = (list) => (keys) => list.map((r) => Object.fromEntries(["start", "end", ...keys].map((k) => [k, r[k]])));
  const two = { fontSize: mixed, fontName: mixed, fontWeight: mixed, hyperlink: mixed, getStyledTextSegments: cut(runs) }, parts = await text(two);
  // covers walk: mixed-ranges
  ok("a text whose parts differ keeps each part with what it alone has, its link too, and nothing is said unread", eq(parts.styledTextSegments, [{ start: 0, end: 4, fontSize: 20, fontFamily: "Inter", fontStyle: "Bold", fontWeight: 700 }, { start: 4, end: 9, fontSize: 14, fontFamily: "Inter", fontStyle: "Regular", fontWeight: 400, hyperlink: { type: "URL", value: "https://example.com/" } }]) && !("fontSize" in parts) && eq(unrecorded(words(two), parts), []), JSON.stringify([parts, unrecorded(words(two), parts)]));
  ok("…and one face Figma reads as mixed, its parts all alike, is no list of parts", !("styledTextSegments" in await text({ fontName: mixed, getStyledTextSegments: cut(runs.map((r) => ({ ...r, fontName: runs[0].fontName }))) })));

  const fields = "fontFamily fontSize fontWeight lineHeight letterSpacing paragraphSpacing paragraphIndent".split(" "), alias = (name) => [{ type: "VARIABLE_ALIAS", id: "V:" + name }];
  const bound = { boundVariables: Object.fromEntries(fields.map((k) => [k, alias("Type " + k)])) };
  // covers walk: bound-text-fields
  ok("a text's own bound fields are recorded by their variables' names, a face's style apart from its weight", eq((await text(bound)).bindings, Object.fromEntries(fields.map((k) => [k, "Type " + k]))) && eq((await text({ boundVariables: { fontStyle: alias("Bold") } })).bindings, { fontStyle: "Bold" }) && !("bindings" in await text({})), JSON.stringify((await text(bound)).bindings));
  const split = words({ boundVariables: { fontSize: [...alias("One"), ...alias("Two")] } }), splitRead = await walk(split, 1);
  ok("…and one bound to two variables in two parts is said unread, never one of them", !("bindings" in splitRead) && eq(unrecorded(split, splitRead), ["Words.boundVariables.fontSize"]), JSON.stringify(unrecorded(split, splitRead)));

  const partly = words({ boundVariables: { fontSize: alias("One") }, getStyledTextSegments: () => [{ boundVariables: { fontSize: alias("One")[0] } }, { boundVariables: {} }] }), partlyRead = await walk(partly, 1);
  ok("…and one bound in a part alone, which Figma lists as the whole text's (figma-fact:part-bound-reads-as-bound), is said unread too", !("bindings" in partlyRead) && eq(unrecorded(partly, partlyRead), ["Words.boundVariables.fontSize"]), JSON.stringify([partlyRead, unrecorded(partly, partlyRead)]));
  // a variable font's axes, as Figma states them (FontName.variationSettings), on the text and on each of its parts; one the
  // family has and Figma leaves out (figma-fact:axes-beside-the-style-name) is null: no value stated
  const face = (variationSettings, more) => ({ family: "Inter", style: "Regular", ...more, variationSettings });
  const slanted = words({ fontName: mixed, getStyledTextSegments: cut([0, -10].map((slnt, i) => ({ start: i, end: i + 1, fontName: face({ slnt }) }))) }), slantedRead = await walk(slanted, 1);
  // covers walk: css-font-variation
  ok("parts that differ in a font axis alone each say their own, and nothing is said unread", eq((slantedRead.styledTextSegments || []).map((r) => r.variationSettings), [{ slnt: 0 }, { slnt: -10 }]) && eq(unrecorded(slanted, slantedRead), []), JSON.stringify([slantedRead, unrecorded(slanted, slantedRead)]));
  const oneFace = async (variationSettings, more) => { const n = words({ fontName: face(variationSettings), ...more }), o = await walk(n, 1); return [o.variationSettings, unrecorded(n, o)]; };
  ok("a text says every axis Figma states, in one order whatever Figma's, a styled one too; a static font's says none", eq([await oneFace({ wght: 400, slnt: -10 }), await oneFace({ slnt: -10 }, { textStyleId: "S:1" }), await oneFace({}), await oneFace(undefined)], [[{ slnt: -10, wght: 400 }, []], [{ slnt: -10 }, []], [undefined, []], [undefined, []]]), JSON.stringify([await oneFace({ wght: 400, slnt: -10 }), await oneFace({ slnt: -10 }, { textStyleId: "S:1" })]));
  ok("…and so does one face Figma reads as mixed", eq((await text({ fontName: mixed, getStyledTextSegments: cut([{ start: 0, end: 9, fontName: face({ slnt: -10 }) }]) })).variationSettings, { slnt: -10 }));
  { const was = figma.getFontFamilyVariationAxes; figma.getFontFamilyVariationAxes = (f) => { if (f === "Gone") throw new Error("unknown family"); return f === "Inter" ? ["opsz", "slnt", "wght"] : null; };
    try { ok("…an axis its family has and Figma states no value of is null, never a default; a family Figma does not know adds none", eq([(await oneFace({ slnt: 0, wght: 400 }))[0], (await oneFace({ slnt: 0 }, { fontName: face({ slnt: 0 }, { family: "Gone" }) }))[0]], [{ opsz: null, slnt: 0, wght: 400 }, { slnt: 0 }])); }
    finally { if (was) figma.getFontFamilyVariationAxes = was; else delete figma.getFontFamilyVariationAxes; } }

  // covers walk: css-fixed
  ok("a frame says how many of its layers stay put while it scrolls, and nothing where none does", (await on({ numberOfFixedChildren: 2 })).numberOfFixedChildren === 2 && !("numberOfFixedChildren" in await on({ numberOfFixedChildren: 0 })));
  // (constraints are read only of a layer no auto layout places, so one that stays put in an auto layout's flow lost its end)
  const stays = async (extra, frame) => {
    const f = { ...box("Screen"), layoutMode: "VERTICAL", numberOfFixedChildren: 1, ...frame }, l = { ...box("Bar"), id: "8:2", constraints: { horizontal: "STRETCH", vertical: "MAX" }, ...extra };
    f.children = [{ ...box("Body"), id: "8:1" }, l]; for (const c of f.children) c.parent = f;
    const o = await walk(l, 1); return [o.constraints, unrecorded(l, o)];
  };
  ok("a layer that stays put while its auto layout scrolls has the end it is pinned to named unread, where the walk does not record it", eq(await stays({}), [undefined, ["Bar.constraints"]]), JSON.stringify(await stays({})));
  ok("…recorded where it is placed by hand, and nothing said of one that scrolls or is pinned top left", eq([await stays({ layoutPositioning: "ABSOLUTE" }), await stays({}, { layoutMode: "NONE" }), await stays({}, { numberOfFixedChildren: 0 }), await stays({ constraints: { horizontal: "MIN", vertical: "MIN" } })], [["STRETCH/MAX", []], ["STRETCH/MAX", []], [undefined, []], [undefined, []]]));
  const pinned = { ...box("Screen"), numberOfFixedChildren: 2, overflowDirection: "VERTICAL", children: [["Body"], ["Bar"], ["Ghost", false]].map(([n, v = true], i) => ({ ...box(n, "FRAME", [], v), id: "8:" + i })) };
  for (const c of pinned.children) c.parent = pinned;
  // covers walk: css-fixed
  ok("the layers that stay put are the last ones, a hidden one counted, each marked itself", eq((await walk(pinned, 1)).children.map((c) => [c.name, c.scrollBehavior]), [["Body", undefined], ["Bar", "FIXED"]]));
  // (an instance's hidden layers are handed over only while the flag is off: the ids are read then, the mark never moved)
  {
    const inst = { ...box("Screen", "INSTANCE"), id: "8:9", numberOfFixedChildren: 2, overflowDirection: "VERTICAL" }, all = [["Body"], ["Bar"], ["Ghost", false]].map(([n, v = true], i) => ({ ...box(n, "FRAME", [], v), id: "I8:9;" + i, parent: inst }));
    Object.defineProperty(inst, "children", { get: () => (figma.skipInvisibleInstanceChildren ? all.filter((c) => c.visible) : all) });
    const was = figma.skipInvisibleInstanceChildren; figma.skipInvisibleInstanceChildren = true;
    const marks = []; for (const c of inst.children) { const o = await walk(c, 1, undefined, true); marks.push([c.name, o.scrollBehavior, unrecorded(c, o)]); }
    const kept = figma.skipInvisibleInstanceChildren;
    inst.numberOfFixedChildren = 4; const lost = await walk(all[0], 1, undefined, true), said4 = unrecorded(all[0], lost);
    figma.skipInvisibleInstanceChildren = was;
    // covers walk: css-fixed
    ok("a hidden layer that stays put inside an instance leaves the mark on the right one, found by its id, and the flag as it was", eq(marks, [["Body", undefined, []], ["Bar", "FIXED", []]]) && kept === true, JSON.stringify(marks));
    ok("…and where the frame counts more than it hands over, which ones is said unread", !("scrollBehavior" in lost) && eq(said4, ["Body.scrollBehavior"]), JSON.stringify([lost.scrollBehavior, said4]));
  }
  const scrolls = { overflowDirection: "VERTICAL", numberOfFixedChildren: 0 };
  ok("a scrolling auto layout's count of 0 is said unread, and no other 0 is", eq([await said({ ...scrolls, layoutMode: "VERTICAL" }), await said({ ...scrolls, layoutMode: "NONE" }), await said({ layoutMode: "VERTICAL", numberOfFixedChildren: 0 })], [["Layer.numberOfFixedChildren"], [], []]));
  // (sticky is in REST's answer alone, HasLayoutTrait's scrollBehavior: no property of @figma/plugin-typings 1.142.0 says it)
  const holds = async (extra) => { const n = { ...box("Screen"), overflowDirection: "VERTICAL", layoutMode: "NONE", children: [{ ...box("Head"), id: "8:1" }, { ...box("Body"), id: "8:2" }], ...extra }; for (const c of n.children) c.parent = n; return unrecorded(n, await walk(n, 1)); };
  ok("whether a scrolling frame's layers stick, which the plugin cannot read, is said once for the frame, and not where it does not scroll, holds nothing or REST says it", eq([await holds({}), await holds({ overflowDirection: "NONE" }), await holds({ children: [] }), await holds({ fixedChildrenStated: true })], [["Screen.children.scrollBehavior"], [], [], []]), JSON.stringify(await holds({})));
  // covers walk: bound-gradient-stop
  const fade = await walk({ ...box("Fade"), fills: [{ type: "GRADIENT_LINEAR", visible: true, opacity: 1, gradientTransform: [[1, 0, 0], [0, 1, 0]], gradientStops: [{ position: 0, color: { r: 0, g: 0, b: 0, a: 1 }, boundVariables: { color: { type: "VARIABLE_ALIAS", id: "v:gone" } } }, { position: 1, color: { r: 1, g: 1, b: 1, a: 1 } }] }] }, 0);
  ok("a gradient's stop bound to a variable Figma does not answer is named by its id, as a paint is, never its value as if none were bound", eq(fade.fills[0].stops.map((x) => x.color), ["v:gone", "#ffffff"]), JSON.stringify(fade.fills));
  // (Figma's own layers have neither of REST's two words: not in @figma/plugin-typings 1.142.0, and none on a live layer)
  const strict = (n) => new Proxy(n, { get: (o, k) => { if (k === "scrollBehavior" || k === "fixedChildrenStated") throw new Error(`no such property '${k}'`); return o[k]; } });
  const live = strict({ ...box("Screen"), overflowDirection: "VERTICAL", layoutMode: "NONE", numberOfFixedChildren: 1 }); live.children = ["Body", "Bar"].map((n, i) => strict({ ...box(n), id: "8:" + i, parent: live }));
  const read = await walk(live, 1).then((o) => [o.children.map((c) => c.scrollBehavior), unrecorded(live, o)], String);
  // covers walk: css-fixed
  ok("a layer of Figma's own is never asked for the words REST alone has: which stay put is read from the count, whether one sticks said unread", eq(read, [[undefined, "FIXED"], ["Screen.children.scrollBehavior"]]), JSON.stringify(read));
  // covers walk: css-overflow-scroll
  ok("a frame says which way it scrolls, and nothing where it does not", eq(await Promise.all(["HORIZONTAL", "VERTICAL", "BOTH", "NONE"].map(async (overflowDirection) => (await on({ overflowDirection })).overflowDirection)), ["HORIZONTAL", "VERTICAL", "BOTH", undefined]));

  const documented = async (documentationLinks) => {
    const c = { ...box("Chip", "COMPONENT"), id: "95:1", description: "Filters a list.", documentationLinks, componentPropertyDefinitions: {} }, page = { type: "PAGE", name: "Chip", children: [c] };
    c.parent = page; searchable(page);
    figma.root = { children: [page] }; freshLookups();
    const [read] = await collectComponents({ withIcons: false, previews: [], darkModes: noneAsync }); figma.root = wasRoot; return read;
  };
  const linked = await documented([{ uri: "https://example.com/chip" }]);
  // covers walk: description
  ok("a component keeps its description and its documentation links, none where it has none", linked.description === "Filters a list." && eq(linked.documentationLinks, [{ uri: "https://example.com/chip" }]) && !("documentationLinks" in await documented([])), JSON.stringify(linked));

  const go = { type: "NODE", destinationId: "4:4", navigation: "NAVIGATE", transition: { type: "DISSOLVE", easing: { type: "EASE_OUT" }, duration: 0.3 }, preserveScrollPosition: false }, reactions = [{ trigger: { type: "ON_CLICK" }, action: go, actions: [go] }, { trigger: { type: "AFTER_TIMEOUT", timeout: 2 }, actions: [{ type: "BACK" }] }];
  const { destinationId, ...kept } = go;
  // covers walk: reactions
  ok("a layer's prototype reactions keep their trigger and what they do, and the layer one leads to is said unread", eq((await on({ reactions })).reactions, [{ trigger: { type: "ON_CLICK" }, actions: [kept] }, { trigger: { type: "AFTER_TIMEOUT", timeout: 2 }, actions: [{ type: "BACK" }] }]) && eq(await said({ reactions }), ["Layer.reactions.destinationId"]) && eq(await said({ reactions: [reactions[1]] }), []) && !("reactions" in await on({ reactions: [] })), JSON.stringify([(await on({ reactions })).reactions, await said({ reactions })]));

  // what a pattern repeats and a reaction leads to, by a component's key or a layer's path, never an id (0.146.0)
  {
    const lay = (id, name, children = [], extra) => { const n = { ...box(name, "FRAME", children), id, ...extra }; for (const c of children) c.parent = n; return n; };
    const inner = lay("907:6", "Dot"), nest = lay("907:5", "Icon", [inner], { type: "INSTANCE" }), second = lay("907:4", "Dot"), group = lay("907:2", "Group", [lay("907:3", "Dot"), lay("907:9", "Dot", [], { visible: false }), second]), user = lay("907:7", "User");
    const comp = lay("907:1", "Card", [group, nest, user], { type: "COMPONENT", key: "card" }), other = lay("906:1", "Else", [lay("906:2", "Far")], { type: "COMPONENT", key: "else" });
    const set = { ...box("Tile", "COMPONENT_SET"), id: "905:1", key: "tiles" }, variant = { ...box("Size=S", "COMPONENT"), id: "905:2", key: "v", parent: set };
    const was = figma.variables.getVariableCollectionByIdAsync;
    figma.root = { children: [comp, other, set, variant] };
    figma.variables.getVariableCollectionByIdAsync = async (id) => (id === "C:look" ? { id, name: "Look", modes: [{ modeId: "m:2", name: "Night" }] } : null);
    const read = async (extra) => { Object.assign(user, { fills: [], reactions: [], ...extra }); const o = await walk(user, 1); return [o, unrecorded(user, o)]; };
    const from = async (sourceNodeId) => { const [o, u] = await read({ fills: [{ ...pattern, visible: true, sourceNodeId }] }); return [o.fills[0].source, u]; };
    const want = [["907:4", { layer: "Group > Dot#2" }], ["906:1", { component: "else" }], ["905:2", { component: "tiles", variant: "Size=S" }], ["905:1", { component: "tiles" }], ["906:2", undefined], ["907:6", undefined], ["0:0", undefined]];
    // covers walk: fill-pattern
    for (const [id, source] of want) ok(`a pattern's source ${id} is ${source ? JSON.stringify(source) : "neither, and said unread"}`, eq(await from(id), [source, source ? [] : ["User.fills.sourceNodeId"]]), JSON.stringify(await from(id)));
    // covers walk: reactions
    for (const [id, destination] of want) { const [o, u] = await read({ reactions: [{ trigger: null, actions: [{ type: "NODE", destinationId: id, navigation: "NAVIGATE" }] }] }), act = o.reactions[0].actions[0]; ok(`a reaction to ${id} names it the same way, or says it unread`, eq([act.destination, u], [destination, destination ? [] : ["User.reactions.destinationId"]]) && !("destinationId" in act), JSON.stringify([act, u])); }
    const [sets, unsaid] = await read({ reactions: [{ trigger: null, actions: [{ type: "SET_VARIABLE", variableId: "V:Open", variableValue: { type: "VARIABLE_ALIAS", value: { type: "VARIABLE_ALIAS", id: "V:Shut" } } }, { type: "SET_VARIABLE_MODE", variableCollectionId: "C:look", variableModeId: "m:2" }, { type: "NODE", destinationId: null, navigation: "NAVIGATE" }] }] });
    ok("a reaction's variables, collection and mode are named, and one that leads nowhere says so", eq([sets.reactions[0].actions, unsaid], [[{ type: "SET_VARIABLE", variable: "Open", variableValue: { type: "VARIABLE_ALIAS", value: { type: "VARIABLE_ALIAS", variable: "Shut" } } }, { type: "SET_VARIABLE_MODE", collection: "Look", mode: "Night" }, { type: "NODE", destination: null, navigation: "NAVIGATE" }], []]), JSON.stringify([sets.reactions, unsaid]));
    figma.root = wasRoot; figma.variables.getVariableCollectionByIdAsync = was;
  }
  // covers walk: fill-visible
  ok("a fill switched off is kept apart from those painted, with its place in the list, and nothing where none is", await (async () => { const o = await on({ fills: [{ ...ink, visible: false }, { type: "SOLID", visible: true, color: black }] }); return eq(o.hiddenFills, [{ at: 0, paint: "Ink" }]) && o.fills.length === 1 && !("hiddenFills" in await on({ fills: [{ type: "SOLID", visible: true, color: black }] })); })());

  const solid = { type: "SOLID", visible: true, color: black }, placed = (own, main) => on({ componentProperties: {}, overrides: [], strokeWeight: 2, ...own, getMainComponentAsync: async () => ({ ...box("Chip", "COMPONENT"), id: "96:1", parent: { type: "PAGE", name: "Chip" }, ...main }) }, "INSTANCE");
  const emptied = await placed({ fills: [], strokes: [] }, { fills: [solid], strokes: [solid] }), hidden = await placed({ fills: [{ ...solid, visible: false }], strokes: [{ ...solid, visible: false }] }, { fills: [solid], strokes: [solid] }), bare = await placed({ fills: [], strokes: [] }, { fills: [], strokes: [] });
  // covers walk: instance-cleared
  ok("an instance that empties or hides its component's fill and stroke says it has none, its weights kept; one whose component has none says nothing", [emptied, hidden].every((o) => eq(o.fills, []) && eq(o.strokes, []) && eq(o.strokeSides, [2, 2, 2, 2])) && !("fills" in bare) && !("strokes" in bare), JSON.stringify([emptied, hidden, bare]));
  figma.variables.getVariableByIdAsync = wasVariable;
}
// 0.154.0: two properties of one name in a set (figma-fact:two-properties-can-share-a-name), each under Figma's own key;
// by the name the last alone was kept, its layers and default the other's too
{ const wasRoot = figma.root;
  const vT = { ...box("Card", "COMPONENT"), id: "8:42", children: [text("8:44", "Title", "Go", "Label#5:1"), text("8:45", "Note", "Go", "Label#5:2"), slot("8:46", "Top", "Body#5:3"), slot("8:47", "End", "Body#5:4"), text("8:48", "Lone", "Go", "Solo#5:5"), slot("8:49", "Mixed", "Solo2#5:6")],
      componentPropertyDefinitions: { "Label#5:1": { type: "TEXT", defaultValue: "One" }, "Label#5:2": { type: "TEXT", defaultValue: "Two" }, "Body#5:3": { type: "SLOT", description: "" }, "Body#5:4": { type: "SLOT", description: "" }, "Solo#5:5": { type: "TEXT", defaultValue: "Alone" }, "Solo2#5:6": { type: "SLOT", description: "" }, "Solo2#5:7": { type: "TEXT", defaultValue: "words" } } };
    const pg3 = { type: "PAGE", id: "page:T", name: "Card", children: [vT] }; vT.parent = pg3; searchable(pg3); figma.root = { children: [pg3] };
    const [card] = await collectComponents({ withIcons: false, previews: [], darkModes: noneAsync });
    ok("two of a set's own properties that share a name are each recorded under Figma's key, one held once by its name",
      Object.keys(card.props).join() === "Label#5:1,Label#5:2,Body#5:3,Body#5:4,Solo,Solo2#5:6,Solo2#5:7" && JSON.stringify(card.textDefaults) === JSON.stringify({ "Label#5:1": "One", "Label#5:2": "Two", Solo: "Alone", "Solo2#5:7": "words" })
      && JSON.stringify(Object.fromEntries(Object.entries(card.links).map(([k, l]) => [k, l.layers]))) === JSON.stringify({ "Label#5:1": [["Title"]], "Label#5:2": [["Note"]], Solo: [["Lone"]] })
      && JSON.stringify(Object.fromEntries(Object.entries(card.slots).map(([k, x]) => [k, x.layers]))) === JSON.stringify({ "Body#5:3": [["Top"]], "Body#5:4": [["End"]], "Solo2#5:6": [["Mixed"]] }), JSON.stringify([card.props, card.textDefaults, card.links, card.slots]));
  figma.root = wasRoot; }
// (report bb8d417e: the token build is fed what the walk itself makes, not only a payload written by hand)
{
  const theme = { id: "c:1", key: "kc1", name: "Theme", modes: [{ modeId: "m1", name: "Light" }, { modeId: "m2", name: "Dark" }], defaultModeId: "m1", variableIds: ["v:1", "v:2"], remote: false, hiddenFromPublishing: false };
  const paper = { r: 1, g: 1, b: 1, a: 1 }, ink = { r: 0, g: 0, b: 0, a: 1 }, toInk = { type: "VARIABLE_ALIAS", id: "v:1" };
  const held = [["v:1", "Ink", { m1: ink, m2: paper }], ["v:2", "Text/strong", { m1: toInk, m2: toInk }]].map(([id, name, valuesByMode]) => ({ id, key: `k${id}`, name, variableCollectionId: "c:1", resolvedType: "COLOR", scopes: ["ALL_SCOPES"], description: "", codeSyntax: {}, hiddenFromPublishing: false, remote: false, valuesByMode }));
  const was = { ...figma };
  Object.assign(figma, { root: { name: "Lib", getPluginData: always(""), setPluginData: () => {}, children: [] }, getLocalTextStylesAsync: noneAsync, getLocalPaintStylesAsync: noneAsync, getLocalEffectStylesAsync: noneAsync,
    variables: { getLocalVariablesAsync: gives(held), getLocalVariableCollectionsAsync: gives([theme]), getVariableCollectionByIdAsync: gives(theme), getVariableByIdAsync: heldIn(Object.fromEntries(held.map((v) => [v.id, v]))) } });
  freshLookups();
  const tokens = JSON.parse(JSON.stringify(await vm.runInContext("collectTokens()", ctx))), dtcg = toDtcgSnapshot(tokens), alias = { alias: { collection: "Theme", name: "Ink" } };
  for (const k of Object.keys(figma)) if (!(k in was)) delete figma[k]; Object.assign(figma, was);
  ok("the tokens the walk makes are ones the token build reads: a colour a mode, an alias by name", eq(dtcg.collections.map((c) => c.variables.map((v) => [v.name, v.values])), [[["Ink", { Light: ink, Dark: paper }], ["Text/strong", { Light: alias, Dark: alias }]]]), JSON.stringify([tokens, dtcg]));
}
passed();
