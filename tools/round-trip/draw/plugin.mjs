/* The drawer's plugin code (stage-0-m2-button.md step 6, the old drawer's core of plan, plugin code and run, taken and cut
   to translation): figma.json, which the Figma writer made from the contract and the table, as code Figma's plugin API
   runs. It reads nothing else: the code makes a page, the collections and their variables, and each set, marks the page
   and each collection with the contracts it draws (shared plugin data, NS below: the cloud refuses private data), and once
   all is made removes the page and collections an earlier draw of the same contracts marked, so a draw drawn again leaves
   the file as one draw does. That mark is all it reads of what it did not make in that run. A layer placing a component by key whose key is not settled is not drawn,
   and a field the plugin API cannot set is not set; each is named in `losses` ({ at, kind, why }, toolkit-standard §D 15).
   The same figma.json gives the same code. */
import { WEIGHT_CODE } from '../figma-words.mjs';

/* → { code, losses }. `figma` the writer's figma.json; `page` the name of the page drawn on. */
export function drawCode(figma, { page }) {
  const losses = [];
  const sets = [];
  (figma.sets || []).forEach((set, si) => {
    const skipped = new Set();
    /* report 029cc500: the start's icon key is made up, so a placed icon is not drawn until it is settled */
    const cut = (node, k) => ({
      ...node,
      children: (node.children || []).flatMap((c, i) => {
        if (c.type === 'INSTANCE') { if (!skipped.has(c.part)) losses.push({ at: `figma.json: /sets/${si}/variants/*/node${k}/children/${i}`, kind: 'placed', why: `${c.part} places ${c.main} by its key, which is not settled (report 029cc500): not drawn` }); skipped.add(c.part); return []; }
        return [cut(c, `${k}/children/${i}`)];
      }),
    });
    const variants = set.variants.map((v) => ({ ...v, node: cut(v.node, '') }));
    const properties = Object.fromEntries(Object.entries(set.properties).filter(([n, p]) => !(p.type === 'BOOLEAN' && [...skipped].some((part) => set.variants[0].node.children?.some((c) => c.part === part && c.references?.visible === n)))));
    for (const n of Object.keys(set.properties)) if (!(n in properties)) losses.push({ at: `figma.json: /sets/${si}/properties/${n}`, kind: 'option', why: `${n} shows or hides a layer that is not drawn` });
    sets.push({ ...set, properties, variants });
  });
  const mark = sets.map((s) => s.contract).sort().join(' ');
  const data = JSON.stringify({ collections: figma.collections, variables: figma.variables, sets, page, mark });
  /* the code's own placeholders first, the data last and through a function: data may hold a placeholder's text or a `$` pattern */
  return { code: BODY.replace('__WEIGHT__', () => WEIGHT_CODE).replace('__DATA__', () => data), losses };
}

/* The code Figma runs, a function body: everything it makes is listed in `made`, and removed again where a step throws;
   what an earlier draw of the same contracts left (`before`) is removed only once this one is whole. */
const BODY = `const F = __DATA__;
const t0 = Date.now(), made = [], NS = 'toolkit.roundtrip', lost = [];
__WEIGHT__
const ours = (n) => n.getSharedPluginData(NS, 'drawn') === F.mark;
const before = [...figma.root.children.filter(ours), ...(await figma.variables.getLocalVariableCollectionsAsync()).filter(ours)];
const rgb = (h) => ({ r: parseInt(h.slice(1, 3), 16) / 255, g: parseInt(h.slice(3, 5), 16) / 255, b: parseInt(h.slice(5, 7), 16) / 255 });
const rgba = (h) => ({ ...rgb(h), a: h.length === 9 ? parseInt(h.slice(7, 9), 16) / 255 : 1 });
try {
  const page = figma.createPage(); made.push(page); page.name = F.page; page.setSharedPluginData(NS, 'drawn', F.mark);
  const cols = {}, vars = {};
  for (const [name, c] of Object.entries(F.collections)) {
    const col = figma.variables.createVariableCollection(name); made.push(col); col.setSharedPluginData(NS, 'drawn', F.mark);
    const order = [c.default, ...c.modes.filter((m) => m !== c.default)];
    col.renameMode(col.modes[0].modeId, order[0]);
    const ids = { [order[0]]: col.modes[0].modeId };
    for (const m of order.slice(1)) ids[m] = col.addMode(m);
    cols[name] = { col, ids };
  }
  for (const [name, v] of Object.entries(F.variables)) {
    const { col, ids } = cols[v.collection];
    const x = figma.variables.createVariable(name, col, v.type); made.push(x);
    if (v.scopes) x.scopes = v.scopes;
    for (const [m, val] of Object.entries(v.modes)) x.setValueForMode(ids[m], v.type === 'COLOR' ? rgb(val) : val);
    vars[name] = x;
  }
  const paints = (list) => list.map((p) => {
    const paint = { type: 'SOLID', color: rgb(p.color), opacity: p.opacity === undefined ? 1 : p.opacity };
    return p.bound ? figma.variables.setBoundVariableForPaint(paint, 'color', vars[p.bound]) : paint;
  });
  /* each field set as the writer wrote it, in its order (figma-words.mjs names each field by the Plugin API's own name);
     paints, effects and a size by their own kind; a text's family and weight through fontName (figma-words.mjs
     WEIGHT_CODE: fontWeight is readonly), the weight unstated CSS's initial normal, 400 (css-fonts-4 §2.2); a weight the
     family has no one upright style of is not set and is named in \`lost\` */
  const fill = async (n, d) => {
    n.name = d.name;
    for (const [k, v] of Object.entries(d.pluginData || {})) n.setSharedPluginData(NS, k, v);
    const f = d.fields;
    if (d.type === 'TEXT') {
      await figma.loadFontAsync(n.fontName);
      if ('fontName' in f || 'fontWeight' in f) {
        const why = await setWeight(n, f.fontName ? f.fontName.family : n.fontName.family, 'fontWeight' in f ? f.fontWeight : 400);
        if (why) lost.push({ at: d.name, kind: 'look', why });
      }
    }
    for (const [k, v] of Object.entries(f)) {
      if (k === 'fills' || k === 'strokes' || k === 'effects' || k === 'width' || k === 'height' || k === 'fontWeight' || k === 'fontName') continue;
      n[k] = v;
    }
    if ('width' in f || 'height' in f) n.resize('width' in f ? f.width : n.width, 'height' in f ? f.height : n.height);
    /* a frame with no plate is transparent, background-color's initial value (css-backgrounds-3 §3.2); a text keeps its own */
    if ('fills' in f) n.fills = paints(f.fills); else if (d.type !== 'TEXT') n.fills = [];
    if ('strokes' in f) n.strokes = paints(f.strokes);
    if ('effects' in f) n.effects = f.effects.map((e) => ({ type: e.type, color: rgba(e.color), offset: e.offset, radius: e.radius, spread: e.spread, visible: e.visible, blendMode: e.blendMode }));
    for (const [k, v] of Object.entries(d.bound || {})) n.setBoundVariable(k, vars[v]);
    for (const c of d.children || []) { const k = c.type === 'TEXT' ? figma.createText() : c.type === 'VECTOR' ? figma.createVector() : figma.createFrame(); n.appendChild(k); await fill(k, c); }
    n.visible = d.visible;
  };
  const drawn = [];
  for (const s of F.sets) {
    const comps = [];
    for (const v of s.variants) {
      const c = figma.createComponent(); made.push(c); page.appendChild(c);
      await fill(c, v.node);
      c.name = Object.entries(v.variant).map(([k, x]) => k + '=' + x).join(', ');
      comps.push(c);
    }
    const set = figma.combineAsVariants(comps, page); made.push(set);
    set.name = s.name;
    if (s.description !== undefined) set.description = s.description;
    if (s.annotations) set.annotations = s.annotations;
    /* where the variants sit on the canvas: placement, no fact of the design (losses.json's out, kind placement) */
    set.layoutMode = 'HORIZONTAL'; set.layoutWrap = 'WRAP'; set.itemSpacing = 16; set.counterAxisSpacing = 16; set.primaryAxisSizingMode = 'FIXED'; set.resize(1600, set.height); set.counterAxisSizingMode = 'AUTO';
    const keys = {};
    for (const [n, p] of Object.entries(s.properties)) if (p.type === 'TEXT' || p.type === 'BOOLEAN') keys[n] = set.addComponentProperty(n, p.type, p.default);
    const link = (n, d) => { const r = {}; for (const [f, p] of Object.entries(d.references || {})) if (keys[p]) r[f] = keys[p]; if (Object.keys(r).length) n.componentPropertyReferences = r; (d.children || []).forEach((c, i) => link(n.children[i], c)); };
    s.variants.forEach((v, i) => link(comps[i], v.node));
    drawn.push({ contract: s.contract, node: set.id });
  }
  const replaced = before.map((n) => n.id);
  for (const n of before) { if (n === figma.currentPage) await figma.setCurrentPageAsync(page); n.remove(); }
  return { replaced, lost, page: page.id, collections: Object.values(cols).map((x) => x.col.id), sets: drawn, ms: Date.now() - t0 };
} catch (e) {
  /* a Variable has no \`removed\` (the cloud refuses the read), so each is removed in its own try, and the first error is the one thrown */
  const left = [];
  for (const n of made.reverse()) { try { n.remove(); } catch (r) { if (n.removed !== true) left.push(n.id + ': ' + r); } }
  if (left.length) e.message += '; ' + left.length + ' made node(s) not removed: ' + left.join(', ');
  throw e;
}`;
