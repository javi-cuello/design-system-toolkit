/* How the parts of a kind refer to one another in the markup (a tab and its panel, a button and what it opens, a field and
   its label or its message), worked out from three sources and no kind's name: what each part's page asks of it (kb-facts
   `name` and `aria`, to-code's kindAsks), what WAI-ARIA requires of its role, and which layer the project's Component kinds
   row ties to it. `tiesOf` says which layer refers to which, `writeTies` writes it on the tree build made, by ids each
   drawing makes its own. What they leave open is a gap, never a pair by position (toolkit-standard §D 15). Reached through
   to-markup.mjs only; tested by test-markup-kinds-controls.mjs and test-markup-kinds-display.mjs. */
import { nativeOf, wrappedOf, entryOf, kindAsks, rolesOf, popoverOf } from './to-code.mjs';
import { placedOf, partName, everyLayer } from './layers.mjs';
import { implicitRole, VOCAB } from '../shared/kb-facts.mjs';
import { IDENT } from '../shared/prop-attr.mjs';
import { optionName } from '../shared/web-names.mjs';
import { interactive, roleRule, labelable, titlePartOf, namingPartOf, insidePlaced, callerNamesOf, partArg, cap } from './to-markup-props.mjs';

/* The element a placed component's own attributes reach: its input, its control, or null for a box. */
export const reachedOf = (m) => { const entry = entryOf(m); return entry ? entry.element || 'input' : nativeOf(m); };
// (a state, by WAI-ARIA's own marking, changes as the page is used; what is no state is a property, set once)
const isState = (attr) => VOCAB.states.includes(attr);
const underIn = (all, id, up) => { for (let k = (all[id] || {}).parent; k; k = (all[k] || {}).parent) if (k === up) return true; return false; };

/* { opens, describes, label, asked, gaps }:
     opens      [{ from: [ids], to: [ids], controls, popup }]  what a part controls: `controls`, its page asks aria-controls;
                `popup`, the token its aria-haspopup takes, the role of what it opens
     describes  [{ from: id, to: [ids] }]                       a control's aria-describedby
     pops       { to: id, from: [{ id, action }] }              a popover and the buttons that work it (popovertarget)
     label      { from: id, to: id } or null                    the one <label> and the one field that takes its name from one
     asked      [{ part, attr, name, type }]                    what only its caller can say, an argument each
     gaps       [why]
   `seen`: the components on the way here (callerNamesOf's), so a cycle of them ends. */
export function tiesOf(c, library = {}, seen = new Set()) {
  const asks = kindAsks(c).parts, all = everyLayer(c), out = { opens: [], describes: [], label: null, asked: [], gaps: [] };
  const ids = Object.keys(asks).filter((id) => id !== 'root' && !insidePlaced(all, id, library));
  if (!ids.length) return out;
  const under = (id, up) => underIn(all, id, up);
  const mainOf = (id) => ((all[id] || {}).kind === 'instance' ? placedOf(library, all[id]) : null), reached = (id) => (mainOf(id) ? reachedOf(mainOf(id)) : null);
  const partsAt = (xs) => [...new Set(xs.map((id) => asks[id].part))];
  // whether a layer is drawn only where the row says one of these is expanded
  const opened = (id, from) => from.some((f) => asks[f].states.stated.some(({ prop, value, attr }) => {
    if (attr !== 'aria-expanded' || Object.hasOwn(c.anatomy || {}, id)) return false;
    const key = Object.keys(c.props || {}).find((k) => k === prop || c.props[k].figma === prop), adds = (c.variants || []).filter((v) => (v.add || {})[id]);
    return !!key && adds.every((v) => { const x = (v.when || {})[key], i = (c.props[key].values || []).indexOf(x); return x !== undefined && [String(x), (c.props[key].figmaValues || [])[i]].some((w) => String(w).toLowerCase() === String(value ?? true).toLowerCase()); });
  }));

  // what a part controls: another part of its kind, with a role, that neither holds it nor sits in it, nor is itself pressed
  for (const part of partsAt(ids)) {
    const from = ids.filter((id) => asks[id].part === part), { aria } = asks[from[0]];
    const popup = (aria.find((a) => a.startsWith('aria-haspopup=')) || '').split('=')[1] || null, controls = aria.includes('aria-controls');
    if (!popup && !controls) continue;
    let to = ids.filter((id) => asks[id].part !== part && asks[id].role.value && !interactive(asks[id].element.value) && !from.some((f) => under(f, id) || under(id, f)) && (controls || asks[id].role.value === popup));
    to = to.filter((id) => !to.some((up) => under(id, up)));
    if (partsAt(to).length > 1 && to.some((id) => opened(id, from))) to = to.filter((id) => opened(id, from));
    if (partsAt(to).length > 1) { out.gaps.push(`its kind: its ${part} controls one of ${partsAt(to).join(' and ')}, and nothing says which: no aria-controls written`); continue; }
    if (to.length) out.opens.push({ from, to, controls, popup: popup && asks[to[0]].role.value === popup ? popup : null });
  }
  const named = (id) => out.opens.some((x) => x.controls && x.to.includes(id));

  // the words a control is described by: a part its page gives no role, no name, no focus and nothing to say of it
  for (const id of ids.filter((x) => asks[x].aria.includes('aria-describedby'))) {
    const to = ids.filter((x) => x !== id && !asks[x].asRole && !asks[x].name.value.length && !asks[x].focus.length && !asks[x].aria.length);
    if (to.length) out.describes.push({ from: id, to });
  }

  // one label, and one field whose page takes its name from one
  const fields = ids.filter((id) => asks[id].name.value.includes('label') && mainOf(id) && [undefined, 'select'].includes((wrappedOf(mainOf(id)) || {}).element) && labelable(reached(id)));
  const labels = Object.keys(all).filter((id) => id !== 'root' && !insidePlaced(all, id, library) && mainOf(id) && nativeOf(mainOf(id)) === 'label');
  if (fields.length === 1 && labels.length === 1) out.label = { from: labels[0], to: fields[0] };

  // a popover and the buttons that work it, by HTML's popovertarget: one popover, or nothing says which is meant
  const pop = popoverOf(c);
  if (pop && pop.popover.length === 1) out.pops = { to: pop.popover[0], from: pop.triggers.map((id) => ({ id, action: (asks[id].attributes.value || {}).popovertargetaction || null })) };
  else if (pop) out.gaps.push(`its kind: ${pop.popover.length} popovers, and nothing says which each button opens: no popovertarget written`);

  // what is left for the caller: the name of a part whose page takes it from outside and nothing here gives, and a property
  // its role requires that no source states (a heading's level, which is the page's outline)
  const ask = (id, attr, end, type) => out.asked.push({ part: id, attr, name: argName(id, end), type });
  for (const id of ids) {
    // (a mark its page names, a status's: only where the component draws no words at any value does it alone say it)
    if ((all[id] || {}).kind === 'graphic' && asks[id].name.value.includes('aria-label') && roleRule(asks[id].role.value) && !Object.entries(all).some(([k, e]) => k !== 'root' && ['text', 'instance', 'slot'].includes(e.kind))) { ask(id, 'aria-label', 'Label', 'string'); continue; }
    const a = asks[id], e = all[id] || {}, m = mainOf(id), own = m && reached(id) ? implicitRole(reached(id), rolesOf()) : null, rule = roleRule(a.role.value || own);
    if (e.kind === 'graphic' || (e.kind === 'instance' && !m) || !rule) continue;
    if (!own || own !== a.role.value) for (const p of rule.requiredProps) if (!isState(p) && p !== 'aria-controls' && !a.states.stated.some((s) => s.attr.split('=')[0] === p)) ask(id, p, cap(p.slice('aria-'.length)), 'number');
    const by = a.name.value;
    if (!by.length || by.includes('content') || rule.nameFrom.includes('prohibited') || (out.label && out.label.to === id) || (by.includes('aria-labelledby') && named(id))) continue;
    const theirs = m && kindAsks(m).parts.root;
    if (m && ((theirs && theirs.name.by) || callerNamesOf(m, library, seen).some((x) => !x.part) || (titlePartOf(m) && !entryOf(m)) || namingPartOf(m, library))) continue;
    ask(id, 'aria-label', 'Label', 'string');
  }
  return out;
}
const argName = (id, end) => { const plain = `${partArg(id)}${end}`; return IDENT.test(plain) ? plain : `part${plain}`; };

/* The ties written on the tree: `marks`, each node drawn for a layer (node → id); `asks`, kindAsks' parts; `taken`, the
   names the file has. Returns the ids it makes, by the name each is held under in code. */
export function writeTies(c, ties, { children, marks, asks, propsOfPlaced, lang, jsx, taken, told }) {
  const all = everyLayer(c), nodes = new Map(), made = [], php = !!lang.php, none = jsx ? 'undefined' : 'null';
  // each node drawn, with the conditions it is drawn under, in whatever holds it (a placed component's slot too)
  (function walk(list, on) {
    for (const x of list || []) {
      const y = x.node || x, at = x.when ? [...on, x.when] : on;
      if (y.when) { walk([y], at); continue; }
      if (marks.has(y)) nodes.set(marks.get(y), [...(nodes.get(marks.get(y)) || []), { y, on: at }]);
      walk(y.children, at);
      for (const [, v] of y.attrs || []) if (v && v.nodes) walk(v.nodes, at);
    }
  })(children, []);
  const at = (id) => nodes.get(id) || [], names = new Set(taken), held = new Map();
  // (a copy drawn for a pointer state stands beside the rest's: the id is the rest's alone)
  const first = (id) => at(id).filter(({ y }) => ![...(y.hook || []), ...(y.attrs || [])].some(([k, v]) => k === 'data-pointer' && v.lit !== 'rest'));
  // (a placed component whose own prop has the attribute's name: written, it would set that prop, so it is said)
  const holds = (y, attr) => !!y.placed && propsOfPlaced(y.placed).some((p) => p.name === attr);
  const unwritten = (y, attr) => told(`its kind: ${attr} is a prop of ${y.placed.component}'s own in code, so its element's ${attr} is not written, nor what would name it: that file's to give`);
  // the code of a part's id, made where it has none; null where it can be given none
  const idOf = (id) => {
    if (held.has(id)) return held.get(id);
    const own = first(id).find(({ y }) => holds(y, 'id'));
    if (own) { unwritten(own.y, 'id'); held.set(id, null); return null; }
    const was = first(id).map(({ y }) => y.attrs.find(([k]) => k === 'id')).find(Boolean);
    let code = was && was[1].code;
    if (!code) {
      const plain = argName(id, 'Id'), name = names.has(plain) ? optionName(plain, names) : plain;
      names.add(name); made.push(name); code = lang.ref(name);
      for (const { y } of first(id)) y.attrs.push(['id', { code }]);
      // (the input its caller's attributes go on may be given an id of its own: every tie names that one)
      if (first(id).some(({ y }) => y.entry) && !names.has('id')) code = php ? `($attrs['id'] ?? ${code})` : `(rest.id ?? ${code})`;
    }
    held.set(id, code);
    return code;
  };
  const wrap = (x) => (/&&|\|\||\?|===/.test(x) ? `(${x})` : x);
  const both = (...xs) => { const l = xs.filter(Boolean); return l.length > 1 ? l.map(wrap).join(' && ') : l[0] || null; };
  // where one is drawn, beside another drawn under `on`: the conditions of its own; null where wherever that is
  const beside = (id, on) => { const each = first(id).map((x) => both(...x.on.filter((w) => !on.includes(w)))); return each.includes(null) ? null : [...new Set(each)].map((x, _, l) => (l.length > 1 ? wrap(x) : x)).join(' || '); };
  const put = (y, attr, code, when) => { if (code === null || y.attrs.some(([k]) => k === attr)) return; if (holds(y, attr)) unwritten(y, attr); else y.attrs.push([attr, !when ? { code } : php && !y.placed ? { code, when } : { code: `${wrap(when)} ? ${code} : ${none}` }]); };
  /* Whether a placed part is the one that is on, as its own row's States say it (a tab's Selected): true, false, or the code
     that says so; null where its row states none. */
  const isOn = ({ y }) => {
    const mine = y.placed && kindAsks(y.placed).parts.root;
    for (const { prop, value } of (mine && mine.states.stated) || []) {
      const p = propsOfPlaced(y.placed).find((x) => ['boolean', 'enum'].includes(x.type) && (x.key === prop || x.p.figma === prop));
      if (!p) continue;
      const want = p.type === 'boolean' ? !/^false$/i.test(value ?? 'true') : (p.p.values || []).find((v, i) => ((p.p.figmaValues || [])[i] ?? String(v)) === value);
      const got = (y.attrs.find(([k]) => k === p.name) || [])[1] || { lit: p.default };
      if (got.code === undefined) return got.lit === want;
      return p.type === 'boolean' ? (want ? got.code : `!(${got.code})`) : `(${got.code}) === ${lang.str(want)}`;
    }
    return null;
  };
  /* Whose each is: [from, to, the condition it is so under]. The two that share a box holding no other of either; else the
     one drawn for several, the one's that is on; else nothing says, and none is tied. */
  const pairsOf = (from, to) => {
    if (from.length === 1 && to.length === 1) return [[from[0], to[0], null]];
    const boxed = to.map((t) => { for (let up = all[t].parent; up; up = (all[up] || {}).parent) { const mine = from.filter((f) => underIn(all, f, up)); if (mine.length) return mine.length === 1 && to.filter((x) => underIn(all, x, up)).length === 1 ? [mine[0], t, null] : null; } return null; });
    if (boxed.every(Boolean)) return boxed;
    const said = to.length === 1 ? from.map((f) => [f, at(f).map(isOn)[0] ?? null]) : [];
    // (one whose page gives them no state, a carousel's previous and next: each works the one there is)
    if (said.length && !asks[from[0]].aria.some((a) => isState(a.split('=')[0]))) return from.map((f) => [f, to[0], null]);
    if (!said.length || said.some(([, on]) => on === null)) { told(`its kind: ${from.length} of ${asks[from[0]].part} and ${to.length} of ${asks[to[0]].part}, and nothing says which is whose: they are not tied`); return []; }
    told(`its kind: the design draws one ${asks[to[0]].part}, of the ${asks[from[0]].part} that is on: the others' are the page's to give`);
    return said.filter(([, on]) => on !== false).map(([f, on]) => [f, to[0], on === true ? null : on]);
  };

  if (ties.label && at(ties.label.to).length) for (const l of at(ties.label.from)) put(l.y, jsx ? 'htmlFor' : 'for', idOf(ties.label.to), beside(ties.label.to, l.on));
  // (shut by the browser until its button names it: where the box or a button has a prop of its own of a name the tie takes,
  // it is no popover, and drawn as the design draws it, never shut with nothing to open it)
  const target = jsx ? 'popoverTarget' : 'popovertarget', stuck = ties.pops && (at(ties.pops.to).find(({ y }) => holds(y, 'popover') || holds(y, 'id')) || ties.pops.from.flatMap(({ id }) => at(id)).find(({ y }) => holds(y, target)));
  if (stuck) told(`its kind: ${stuck.y.placed.component} has a prop of its own named as what ties a popover to its button (id, popover, ${target}), so ${partName(ties.pops.to)} is not written as a popover and stands open: opening and shutting it is the page's to give`);
  else if (ties.pops && at(ties.pops.to).length) {
    for (const x of at(ties.pops.to)) x.y.attrs.push(['popover', { lit: 'auto' }]);
    for (const { id, action } of ties.pops.from) for (const x of at(id)) {
      put(x.y, target, idOf(ties.pops.to), beside(ties.pops.to, x.on));
      if (action) x.y.attrs.push([jsx ? 'popoverTargetAction' : 'popovertargetaction', { lit: action }]);
    }
    told(`its kind: ${partName(ties.pops.to)} is a popover, which the browser draws in the middle of the page once opened: its place beside what opens it is frontend-build's to give (anchor positioning)`);
  }
  for (const { from, to, controls, popup } of ties.opens) {
    const pairs = pairsOf(from.filter((f) => at(f).length), to.filter((t) => at(t).length));
    for (const [f, t, on] of pairs) for (const x of at(f)) {
      if (popup) put(x.y, 'aria-haspopup', lang.str(popup), null);
      if (controls) put(x.y, 'aria-controls', idOf(t), both(on, beside(t, x.on)));
    }
    if (!controls || !to.length || !asks[to[0]].name.value.includes('aria-labelledby')) continue;
    for (const t of new Set(pairs.map(([, x]) => x))) for (const x of at(t)) {
      const mine = pairs.filter(([, y]) => y === t).map(([f, , on]) => [idOf(f), both(on, beside(f, x.on))]).filter(([code]) => code !== null), sure = mine.find(([, w]) => !w) || (mine.length === 1 && mine[0]);
      if (sure) put(x.y, 'aria-labelledby', ...sure);
      else if (mine.length) put(x.y, 'aria-labelledby', mine.reduceRight((rest, [code, w]) => `${wrap(w)} ? ${code} : ${php ? `(${rest})` : rest}`, none), null);
    }
  }
  for (const { from, to } of ties.describes) for (const x of at(from)) {
    const each = to.filter((t) => at(t).length);
    if (each.length === 1) put(x.y, 'aria-describedby', idOf(each[0]), beside(each[0], x.on));
    else if (each.length) told(`its kind: ${each.map(partName).join(' and ')} describe ${partName(from)}, and nothing says in which order: aria-describedby, its caller's to give`);
  }
  return made;
}
