/*
 * tools/component-contract/control-kinds.mjs — what the kind a project says a component is asks of its markup. Pure: it
 * reads what it is handed, writes nothing and decides nothing no source states (toolkit-standard §D 15).
 *
 *   controlKinds(contract, settings, blocks, roles) → {
 *     kind,                       the row's kind, or null with no row (or no Kind) for the component
 *     parts: { <anatomy id>: {    `root` is the component; the others the layers the row's Layers column names
 *       part,                     the page's part it is
 *       element: { value, from }  a tag; null with a `from`: a box, as components.elements rules it
 *       type: { value, from }     the `type` attribute the page's selector states
 *       attributes: { value, from }  the selector's other attributes: { href: true }, false for `:not([href])`
 *       role: { value, from, native }  `native`: the element has the role with no attribute written
 *       name: { value, from, by, nameFrom, required, ruleFrom }  `value`, the page's sources, preferred first; `by`, what
 *                                 the row's Name says names it; the last three WAI-ARIA's rule for the role
 *       states: { value, from, pseudo, stated }  the page's aria states and pseudo-classes, what the part may take
 *                                 (never required on every instance); `stated`, the row's `Prop=Value → attribute` for this
 *                                 part, each { prop, value, attr, native }: `native`, the element's own HTML attribute that
 *                                 says it (`checked` for an <input>'s `aria-checked`), null where `attr` is written as it is
 *     } },
 *     unstated: { gaps: [{ at, kind, why, page? }], assisted: {} } }   what no source states, or two state differently;
 *                                 `page` where it is the page that lacks it
 *   `root` is not among `parts` where the row's Part is `none`: the component's own box is no part of the kind.
 *   A fact no source states is { value: null, from: null }.
 *
 * settings: the contract's (projects.cjs contractSettings): `componentKinds`, the project's rows, and `elements`.
 * blocks: kb-facts.mjs componentBlocks(root). roles: kb-facts.mjs ariaRoles().
 *
 * The row is taken by kindRow, never kindOf, which falls back on the name. The component's own part is the row's Part,
 * else the page's part of the kind's own name, else its only part; a layer's is the row's Layers entry, by the layer's
 * anatomy id or its exact Figma name (every layer of that name, those a variant adds too), and nothing else.
 */
import { kindRow, ariaSplit, implicitRole, COMPONENTS } from '../shared/kb-facts.mjs';
import { everyLayer, layerName } from './layers.mjs';
import { takes } from '../shared/web-names.mjs';

const has = (o, k) => !!o && Object.prototype.hasOwnProperty.call(o, k);
const none = () => ({ value: null, from: null });

/* A page's element selector as one tag and its attributes, or null where it names several elements or none. */
export function selectorOf(selector) {
  const m = String(selector || '').match(/^([a-z][a-z0-9]*)((?:\[[^\]]+\]|:not\(\[[a-z-]+\]\))*)$/);
  if (!m) return null;
  const attributes = {};
  for (const [, not, k, v] of m[2].matchAll(/(:not\()?\[([a-z-]+)(?:=([^\]]+))?\]\)?/g)) attributes[k] = not ? false : v === undefined ? true : v.replace(/^["']|["']$/g, '');
  const { type = null, ...rest } = attributes;
  // (`plain`, what implicitRole reads: the tag and the attributes it has, never those it must not have)
  return { tag: m[1], type, attributes: rest, plain: selector.replace(/:not\([^)]*\)/g, '') };
}

/* Each tag a page's selector allows: one, or the several of a list or an `:is(…)`; none where it names no tag. */
const tagsOf = (selector) => String(selector || '').replace(/^:is\((.*)\)$/, '$1').split(',').map((x) => selectorOf(x.trim())).filter(Boolean).map((x) => x.tag);

/* The HTML attribute of `el` that says a stated state, or null. One written without `aria-` is the element's own, where HTML
   gives it one (html-names.json). An `aria-x` is the element's own `x` where the page states that part's state as `:x` and
   not as `aria-x`, and HTML gives the element an `x`: a native checkbox's aria-checked is its `checked`. A token that is
   neither true nor false (`mixed`) no attribute says. */
export function nativeState(attr, el, p) {
  const [name, token = 'true'] = attr.split('=');
  if (!el) return null;
  if (!name.startsWith('aria-')) return takes(el, name) ? name : null;
  const own = name.slice('aria-'.length);
  return /^(true|false)$/.test(token) && !p.aria.some((x) => x.split('=')[0] === name) && p.pseudo.includes(`:${own}`) && takes(el, own) ? own : null;
}

/* One part's facts, as the page and WAI-ARIA state them: `gap(kind, why)` is called for each the page lacks. `ruled` is
   what components.elements says of it ({ element }), or null where the setting is silent; `stated`, the row's States for it. */
export function partFacts(p, { from, roles, ruled = null, stated = [], gap }) {
  // (a selector of one attribute and no tag, `[popover]`: what the part has, whatever element it is)
  const sel = selectorOf(p.element), [, bare = null] = /^\[([a-z-]+)\]$/.exec(p.element || '') || [], aria = `aria-query ${roles.version}`;
  const kept = !!sel && (!ruled || ruled.element === sel.tag);
  const element = ruled ? { value: ruled.element, from: 'components.elements' } : sel ? { value: sel.tag, from } : none();
  if (!ruled && !sel) gap('element', p.element ? `states no one element: \`${p.element}\`` : 'states no element');
  const type = kept && sel.type ? { value: sel.type, from } : none();
  if (element.value === 'input' && !type.value) gap('type', 'states no input type');
  // the role the element has of itself, by HTML-AAM
  const own = element.value ? implicitRole(kept ? sel.plain : element.value, roles) : null;
  const role = p.role ? { value: p.role, from, native: p.role === own } : own ? { value: own, from: aria, native: true } : { ...none(), native: false };
  if (!role.value) gap('role', 'states no role, and its element has none of its own');
  const rule = has(roles.roles, role.value) ? roles.roles[role.value] : null;
  if (rule && rule.accessibleNameRequired && !p.name.length) gap('name', `states no source for the name a ${role.value} must have`);
  // (a state the role requires is the page's to state, unless the native element carries it: a checkbox's checked)
  const native = own && has(roles.roles, own) ? roles.roles[own].requiredProps : [];
  const said = [...p.aria, ...stated.map((s) => s.attr)].map((x) => x.split('=')[0]);
  const lacks = (rule ? rule.requiredProps : []).filter((a) => !native.includes(a) && !said.includes(a));
  if (lacks.length) gap('states', `states no ${lacks.join(', ')}, which a ${role.value} requires`);
  return {
    part: p.part, element, type,
    attributes: kept && Object.keys(sel.attributes).length ? { value: sel.attributes, from } : bare ? { value: { [bare]: true }, from } : none(),
    role,
    name: { value: p.name, from, by: null, nameFrom: rule ? rule.nameFrom : null, required: rule ? rule.accessibleNameRequired : null, ruleFrom: rule ? aria : null },
    states: { value: ariaSplit(p).states, from, pseudo: p.pseudo, stated: stated.map(({ prop, value, attr }) => ({ prop, value, attr, native: nativeState(attr, element.value, p) })) },
  };
}

export function controlKinds(contract, settings, blocks, roles) {
  const name = contract.component, t = settings || {}, gaps = [], parts = {};
  const say = (at, kind, why, page) => gaps.push({ at, kind, why, ...(page && { page }) });
  const out = (kind) => ({ kind, parts, unstated: { gaps, assisted: {} } });
  const row = kindRow(name, t.componentKinds);
  if (!row || !row.kind) { say('root', 'kind', row ? `the Component kinds row of ${name} states no Kind` : `no Component kinds row for ${name}`); return out(null); }
  if (row.kind === 'none') return out('none');
  const page = `${COMPONENTS}/${row.kind}.md`;
  if (!has(blocks, row.kind)) { say('root', 'kind', `the knowledge base has no page for the kind ${row.kind}`, page); return out(row.kind); }
  const known = blocks[row.kind].parts, list = known.map((p) => p.part).join(', ');
  const partOf = (n) => known.find((p) => p.part === n);
  const anatomy = everyLayer(contract), idsOf = (layer) => (has(anatomy, layer) ? [layer] : Object.keys(anatomy).filter((id) => id !== 'root' && layerName(id, anatomy[id], contract.props) === layer));
  // (each stated state by the anatomy id it is given to: the root's own, or each layer its `on` names)
  const statesAt = new Map(), wordsOf = (s) => `${s.prop}${s.value === null ? '' : `=${s.value}`} → ${s.attr}`;
  for (const s of row.states || []) for (const id of s.on && s.on !== 'root' ? idsOf(s.on) : ['root']) statesAt.set(id, [...(statesAt.get(id) || []), s]);
  const put = (at, p, ruled = null) => {
    parts[at] = partFacts(p, { from: `${page} > ${p.part}`, roles, ruled, stated: statesAt.get(at), gap: (kind, why) => say(at, kind, `${page}'s ${p.part} ${why}`, page) });
    const el = parts[at].element.value;
    for (const s of parts[at].states.stated) if (!s.attr.startsWith('aria-') && !s.native) say(at, 'states', `the row's States say ${wordsOf(s)}, and ${el ? `HTML gives <${el}> no ${s.attr.split('=')[0]}` : 'a box has no state of its own'}`);
  };

  // the component itself: the element its library's setting names wins over the page's, a disagreement said
  const boxed = row.part === 'none', own = boxed ? null : row.part ? partOf(row.part) : partOf(row.kind) || (known.length === 1 ? known[0] : null);
  if (own) {
    const ruled = has(t.elements, name) ? { element: t.elements[name] } : null, tags = tagsOf(own.element);
    if (ruled && tags.length && !tags.includes(ruled.element)) say('root', 'element', `components.elements says ${ruled.element || 'a box'}, the row's ${row.kind} says ${tags.join(' or ')} (${page}'s ${own.part}): the setting is taken`);
    put('root', own, ruled);
    parts.root.name.by = row.name || null;
  } else if (boxed) {
    if (row.name) say('root', 'name', `the row's Name is ${row.name}, and its Part says the component's own box is no part: nothing there takes a name`);
    for (const s of statesAt.get('root') || []) say('root', 'states', `the row's States say ${wordsOf(s)}, and its Part says the component's own box is no part: name the layer that takes it, \`${s.attr} on <layer>\``);
  } else say('root', 'part', row.part ? `the row's Part is ${row.part}, no part of ${page} (${list})` : `the row states no Part, and a ${row.kind} has several: ${list}`);

  const placed = new Set(own ? [own.part] : []);
  for (const { layer, part } of row.layers || []) {
    const p = partOf(part);
    if (!p) { say(layer, 'part', `the row's Layers gives ${layer} the part ${part}, no part of ${page} (${list})`); continue; }
    if (layer === 'root') { say('root', 'part', 'the row\'s Layers names root, whose part is the Part column\'s to state'); continue; }
    const ids = idsOf(layer);
    if (!ids.length) { say(layer, 'layer', `the row's Layers names ${layer}, no layer of ${name}`); continue; }
    placed.add(part);
    // (an id and a Figma name can reach one layer from two entries: the first is kept, the second said)
    for (const id of ids) if (!has(parts, id)) put(id, p); else if (parts[id].part !== part) say(id, 'part', `the row's Layers gives ${id} two parts, ${parts[id].part} and ${part}: the first is taken`);
  }
  for (const s of (row.states || []).filter((x) => x.on && x.on !== 'root')) {
    const ids = idsOf(s.on);
    if (!ids.length) say(s.on, 'layer', `the row's States name ${s.on}, no layer of ${name}`);
    else if (!ids.some((id) => has(parts, id))) say(s.on, 'states', `the row's States say ${wordsOf(s)} on ${s.on}, which its Layers tie to no part`);
  }
  const left = known.map((p) => p.part).filter((n) => !placed.has(n));
  if (known.length > 1 && left.length) say('layers', 'part', `the row ties no layer to ${left.join(', ')} of ${row.kind}`);
  return out(row.kind);
}
