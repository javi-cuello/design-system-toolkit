/* The CSS reader (stage-0-m2-button.md step 6): the stylesheet write --to css wrote, back into the contract's facts,
   through the table alone. It reads only the stylesheet: a fact CSS holds no field for is not carried from the contract,
   it is listed in `losses` by its kind, in toolkit-standard §D 15's shape ({ at, kind, why }), and so is a value the
   stylesheet could have from more than one contract value. A rule is read in the shape the CSS writer writes it:
   `.<component>[data-<option>="<value>"]…<pseudo-classes> .<component>__<part>` (write/css.mjs selectorOf). */
import { fact } from '../contract.mjs';

/* Each kind of fact a stylesheet holds no field for, and why: said whatever the contract held. */
const KIND_LOSSES = [
  ['component', "the component's name, folder and description: a stylesheet holds its id as a class, and nothing else of it"],
  ['option', "an option's type, values and default: a stylesheet holds only the values a rule selects"],
  ['part', "a part's parent, order and element: the markup holds them, never the stylesheet"],
  ['text', 'the option a part shows: the markup holds it'],
  ['placed', 'the component a part places: the markup holds it'],
  ['role', "the element's role and its settings: the markup holds them"],
  ['event', 'what the component hands on: its code holds it'],
  ['spoken', 'the spoken name: the markup holds it'],
  ['attribute', "an element's attributes: the markup holds them"],
  ['file', "the made file's name: the stylesheet names none"],
  ['icon', "an icon's key and import: the markup and Figma hold them"],
  ['unstated', "a fact the hand left for a person to settle: a stylesheet holds no such note"],
  ['state', "a state's name, its Figma name and who enters it: a rule holds only its selector"],
  ['modes', "the modes' name: a stylesheet holds each mode's values under its attribute, and no name for the set of them"],
  ['token', "a token's type and its path: a custom property holds no type, and its name joins the path's steps with -, which a step may hold too"],
  ['look', "a look on the root part: the root's class is the component's id, so the root part's own id is not in the stylesheet"],
  ['look', 'a look under a state: its selector holds the pseudo-class, not the name of the state the contract gives'],
  ['look', 'a look tied to a token: var(--a-b) names a custom property, whose token path is not told by its name'],
  ['look', 'a look under a yes-or-no option: data-<option>="false" is the word false, or the boolean'],
];

/* The rules of a stylesheet: [{ selector, decls: [[property, value]] }], comments dropped. A rule holds no brace, so an
   @media block's own head never matches and the rules inside it are read as any other. */
function rulesOf(text) {
  const t = text.replace(/\/\*[\s\S]*?\*\//g, '');
  const out = [];
  const re = /([^{}]+)\{([^{}]*)\}/g;
  for (let m; (m = re.exec(t));) {
    const selector = m[1].trim();
    const decls = m[2].split(';').map((d) => d.trim()).filter(Boolean).map((d) => { const i = d.indexOf(':'); return [d.slice(0, i).trim(), d.slice(i + 1).trim()]; });
    out.push({ selector, decls });
  }
  return out;
}

/* A component's rule, as the writer shapes it: { component, part, props, pseudo } or null. */
const SHAPE = /^\.([A-Za-z_][\w-]*)((?:\[data-[\w-]+="[^"]*"\])*)((?::[a-z-]+|:not\([^)]*\))*)(?:\s+\.([A-Za-z_][\w-]*))?$/;
function ruleShape(selector) {
  const m = SHAPE.exec(selector);
  if (!m) return null;
  const props = Object.fromEntries([...m[2].matchAll(/\[data-([\w-]+)="([^"]*)"\]/g)].map((x) => [x[1], x[2]]));
  const sub = m[4];
  if (sub && !sub.startsWith(`${m[1]}__`)) return null;
  return { component: m[1], part: sub ? sub.slice(m[1].length + 2) : null, props, pseudo: m[3] };
}

/* styles.css → { facts, losses }. `file` the stylesheet's name; `rows` the table. */
export function readCss(text, file, rows) {
  const facts = [], losses = KIND_LOSSES.map(([kind, why]) => ({ at: `${file}: /`, kind, why }));
  const wordOf = new Map();
  for (const r of rows) for (const c of [].concat(r.css ?? [])) wordOf.set(c, r.word);
  for (const { selector, decls } of rulesOf(text)) {
    const at = (p) => `${file}: ${selector}: ${p}`;
    const lose = (kind, why) => { for (const [p] of decls) losses.push({ at: at(p), kind, why }); };
    // (each fact skipped is named where it stands, its kind's reason from KIND_LOSSES)
    if (/^:root|^\[/.test(selector)) { lose('token', KIND_LOSSES.find(([k]) => k === 'token')[1]); continue; }
    const s = ruleShape(selector);
    if (!s) { losses.push({ at: at('*'), kind: 'look', why: 'a selector not in the shape the CSS writer writes' }); continue; }
    const skip = s.part === null ? 'a look on the root part' : s.pseudo ? 'a look under a state' : Object.values(s.props).some((v) => v === 'true' || v === 'false') ? 'a look under a yes-or-no option' : null;
    if (skip) { lose('look', KIND_LOSSES.find(([k, w]) => k === 'look' && w.startsWith(skip))[1]); continue; }
    for (const [p, v] of decls) {
      const word = wordOf.get(p);
      if (!word) { losses.push({ at: at(p), kind: 'look', why: `no row of the table holds ${p}` }); continue; }
      if (/var\(/.test(v)) { losses.push({ at: at(p), kind: 'look', why: KIND_LOSSES.find(([k, w]) => k === 'look' && w.startsWith('a look tied to a token'))[1] }); continue; }
      const when = Object.keys(s.props).length ? { prop: s.props } : null;
      facts.push(fact({ kind: 'look', component: s.component, part: s.part, when, word }, v, `${file}#${selector} ${p}`));
    }
  }
  return { facts, losses };
}
