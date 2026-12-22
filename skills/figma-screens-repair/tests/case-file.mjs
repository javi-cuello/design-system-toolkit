// Prints one script for the Figma bridge's execute tool: it draws, on a scratch page, screens holding a known case of
// every rule the screens repair fixes (exact: it must fix it; near: it must offer, never apply, save a foreign part's; none: nothing in the
// library matches, offered or left), so each repair is proven on every kind whatever a project's own files hold.
// Everything is given by key (components, styles, variables), none is named here, so any library works.
//   node case-file.mjs --tokens <the library's stored tokens.json> --component <published component key>
//        [--foreign <component key from another library>] [--foreign-match <key of the library's own match for it>]
// The script returns { page, drawn: [{ id, name, rule, kind, expect }], missing: [{ rule, kind, why }] }. It removes
// only what it drew itself, known by shared plugin data (namespace "fca", key "case"), never by name.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { variablesOf } from '../scripts/session.mjs';

export const PAGE = 'Screens repair cases';

// A text style (by key) for each kind, picked from the stored styles: exact is one no other style equals in what is
// stored; near is a size one more than a style's that no style has; none is a size no style has.
function textPlan(tokens) {
  const styles = ((tokens && tokens.textStyles) || []).filter((s) => s.key && s.family && s.weight && typeof s.size === 'number');
  const sizes = new Set(styles.map((s) => s.size)), miss = [];
  const look = ({ key, name, description, id, ...rest }) => JSON.stringify(rest);
  const own = styles.find((s) => styles.every((o) => o === s || look(o) !== look(s)));
  const pick = styles.find((s) => !sizes.has(s.size + 1));
  const spec = (s, size) => ({ key: s.key, family: s.family, style: String(s.weight), size });
  let none = 11; while (sizes.has(none)) none++;
  if (!styles.length) for (const k of ['exact', 'near', 'none']) miss.push({ rule: 'screen-text', kind: k, why: 'the tokens hold no text style with a key' });
  else if (!own) miss.push({ rule: 'screen-text', kind: 'exact', why: 'every text style has a twin' });
  if (styles.length && !pick) miss.push({ rule: 'screen-text', kind: 'near', why: 'every size plus one is a size of some style' });
  return { exact: own ? spec(own, null) : null, near: pick ? spec(pick, pick.size + 1) : null, none: styles[0] ? spec(styles[0], none) : null, miss };
}

// A padding for each kind, by computation over the variables a padding may take (GAP or all scopes), by value.
function padPlan(tokens) {
  const floats = variablesOf(tokens).filter((v) => v.type === 'FLOAT');
  const fits = floats.filter((v) => v.value > 0 && v.scopes.some((s) => s === 'ALL_SCOPES' || s === 'GAP'));
  const count = new Map(); for (const v of fits) count.set(v.value, (count.get(v.value) || 0) + 1);
  const all = new Set(floats.map((v) => v.value));
  const one = [...count].find(([, n]) => n === 1), two = [...count].find(([, n]) => n > 1);
  let none = 3; while (all.has(none)) none++;
  const miss = [];
  if (!one) miss.push({ rule: 'screen-unbound', kind: 'exact', why: 'no value belongs to exactly one gap variable' });
  if (!two) miss.push({ rule: 'screen-unbound', kind: 'near', why: 'no value is shared by two gap variables' });
  return { exact: one ? one[0] : null, near: two ? two[0] : null, none, miss };
}

export function caseScript({ tokens, component, foreign = null, foreignMatch = null, importMs = 15000 } = {}) {
  if (!component) throw new Error('--component <published component key> is needed');
  const text = textPlan(tokens), pad = padPlan(tokens), miss = [...text.miss, ...pad.miss];
  if (!foreign) for (const k of ['exact', 'near', 'none']) miss.push({ rule: 'screen-foreign', kind: k, why: 'no --foreign component key given' });
  else if (!foreignMatch) for (const k of ['exact', 'near']) miss.push({ rule: 'screen-foreign', kind: k, why: 'no --foreign-match key given' });
  else miss.push({ rule: 'screen-foreign', kind: 'none', why: 'the --foreign component has a match: run without --foreign-match on one that has none' });
  const plan = { component, foreign, foreignMatch, text, pad, miss };
  return `const PLAN = ${JSON.stringify(plan)}, PAGE = ${JSON.stringify(PAGE)}, NS = "fca", KEY = "case", MS = ${Number(importMs)};
const result = { page: PAGE, drawn: [], missing: [...PLAN.miss] };
await figma.loadAllPagesAsync();
let page = figma.root.children.find((p) => p.type === "PAGE" && p.name === PAGE);
if (!page) { page = figma.createPage(); page.name = PAGE; }
await figma.setCurrentPageAsync(page);
// only what an earlier run drew, known by its tag
for (const n of [...page.children]) if (n.getSharedPluginData(NS, KEY)) n.remove();
// an import that does not answer is a failure said, never a wait without end
const within = (p, what) => { let t; return Promise.race([p, new Promise((_, no) => { t = setTimeout(() => no(new Error(what + " did not answer in " + MS / 1000 + " s")), MS); })]).finally(() => clearTimeout(t)); };
const got = {};
const comp = (key) => got[key] || (got[key] = within(Promise.resolve().then(() => figma.importComponentByKeyAsync(key)), "import of component " + key));
let slot = 0;
const screen = (name) => { const f = figma.createFrame(); f.name = name; f.layoutMode = "VERTICAL"; f.itemSpacing = 0; f.fills = []; f.strokes = []; f.resize(375, 400); f.x = slot++ * 480; f.y = 0; page.appendChild(f); return f; };
const place = async (f, key) => { const i = (await comp(key)).createInstance(); f.appendChild(i); return i; };
const run = async (rule, kind, expect, name, build) => {
  let f = null;
  try {
    f = screen(name);
    await build(f);
    f.setSharedPluginData(NS, KEY, JSON.stringify({ rule, kind, expect }));
    result.drawn.push({ id: f.id, name: f.name, rule, kind, expect });
  } catch (e) { if (f) f.remove(); result.missing.push({ rule, kind, why: String((e && e.message) || e) }); }
};
const todo = (rule, kind) => !PLAN.miss.some((m) => m.rule === rule && m.kind === kind);
// detached: an instance placed, then detached, inside the screen
const detached = (kind) => async (f) => {
  const fr = (await place(f, PLAN.component)).detachInstance();
  if (kind === "near") fr.paddingTop = (fr.paddingTop || 0) + 1;
  if (kind === "none") { fr.name = "Nothing in the library looks like this"; const x = figma.createFrame(); x.name = "Own part"; x.fills = []; x.strokes = []; x.resize(40, 20); fr.appendChild(x); }
};
// text: a style applied to a loaded font, then taken off so its properties stay
const texted = (s) => async (f) => {
  await figma.loadFontAsync({ family: "Inter", style: "Regular" });
  await figma.loadFontAsync({ family: s.family, style: s.style });
  const st = await within(Promise.resolve().then(() => figma.importStyleByKeyAsync(s.key)), "import of text style " + s.key);
  const t = figma.createText(); f.appendChild(t);
  t.fontName = { family: s.family, style: s.style }; t.characters = "Sample text";
  await t.setTextStyleIdAsync(st.id); await t.setTextStyleIdAsync("");
  if (s.size) t.fontSize = s.size;
};
// unbound: one frame with a padding equal to a value, nothing else on it
const padded = (v) => async (f) => { const x = figma.createFrame(); x.name = "Padded"; f.appendChild(x); x.layoutMode = "VERTICAL"; x.fills = []; x.strokes = []; x.resize(200, 100); x.paddingLeft = v; };
for (const k of ["exact", "near", "none"]) {
  if (todo("screen-detached", k)) await run("screen-detached", k, k === "exact" ? "fixed" : "offered", "screen-detached (" + k + ")", detached(k));
  if (PLAN.text[k] && todo("screen-text", k)) await run("screen-text", k, k === "exact" ? "fixed" : "offered", "screen-text (" + k + ")", texted(PLAN.text[k]));
  if (PLAN.pad[k] != null && todo("screen-unbound", k)) await run("screen-unbound", k, k === "exact" ? "fixed" : "offered", "screen-unbound (" + k + ")", padded(PLAN.pad[k]));
}
// (near: the library's match, with a layer inside changed by hand. Figma's swap keeps that change, so it is fixed, the
// change still on it: figma-fact:swap-keeps-a-nested-change)
const faded = (i) => {
  const layer = i.findAll((n) => n.id !== i.id && "opacity" in n && n.opacity === 1)[0];
  if (!layer) throw new Error("the component has no layer to change inside");
  layer.opacity = 0.4;
};
if (PLAN.foreign) for (const k of ["exact", "near", "none"]) if (todo("screen-foreign", k))
  await run("screen-foreign", k, k === "none" ? "offered" : "fixed", "screen-foreign (" + k + ")", async (f) => { const i = await place(f, PLAN.foreign); if (k === "near") faded(i); });
// override: a change by hand on a layer inside a placed instance that no property sets
await run("screen-override", "exact", "fixed", "screen-override (exact)", async (f) => { faded(await place(f, PLAN.component)); });
await run("move", "exact", "fixed", "to move", async (f) => { for (let n = 0; n < 3; n++) await place(f, PLAN.component); });
return result;`;
}

if (process.argv[1] && fs.realpathSync(fileURLToPath(import.meta.url)) === fs.realpathSync(process.argv[1])) {
  const a = process.argv.slice(2), arg = (k) => { const i = a.indexOf('--' + k); return i < 0 ? null : a[i + 1]; };
  const fail = (m) => { console.error(m + '\nusage: node case-file.mjs --tokens <tokens.json> --component <key> [--foreign <key>] [--foreign-match <key>]'); process.exit(2); };
  if (!arg('tokens') || !arg('component')) fail('--tokens and --component are needed');
  process.stdout.write(caseScript({ tokens: JSON.parse(fs.readFileSync(arg('tokens'), 'utf8')), component: arg('component'), foreign: arg('foreign'), foreignMatch: arg('foreign-match') }) + '\n');
}
