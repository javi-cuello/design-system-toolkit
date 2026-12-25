// What to-code.mjs's three suites share (test-to-code.mjs, test-to-code-facts.mjs, test-to-code-states.mjs): their stand-in projects root, their one count
// of what passed, and a sheet read as the browser reads it.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { declarations } from '../css.mjs';

/* These suites read no project: their root is a stand-in whose one project stores a contract that does not parse, so a read
   of the projects slipped back in goes red at once (each project's store is its own state, bin/check's s_rebuild). */
export const STAND_IN = fs.mkdtempSync(path.join((await import('node:os')).tmpdir(), 'to-code-projects-')); // projects-path: the run's own root
process.on('exit', () => fs.rmSync(STAND_IN, { recursive: true, force: true }));
{ const home = path.join(STAND_IN, 'sample', 'figma-design-system');
  fs.mkdirSync(path.join(home, 'snapshot', 'components', 'chip'), { recursive: true });
  fs.writeFileSync(path.join(home, 'design-system-context.md'), '# Sample\n\n```json snapshot-routing\n' + JSON.stringify({ files: { library: { key: 'KEY1', id: 'doc1', roles: ['components'] } } }) + '\n```\n');
  fs.writeFileSync(path.join(home, 'snapshot', 'components', 'chip', 'contract.json'), '{"contract": 1, '); }
process.env.TOOLKIT_PROJECTS_ROOT = STAND_IN;

let n = 0;
export const ok = (name, cond, why) => { n++; assert.ok(cond, why ? `${name}\n${why}` : name); console.log('ok', name); };
export const passed = () => console.log(`${n} passed`);
/* A sheet as the browser reads it: one entry per selector of each rule (a comma group split where not inside brackets), with its
   declarations by property (the last of a property winning), the at-rule it sits in (`at`: a @media or @supports, never the
   @layer wrapper) and the conditions its selector holds (`when`: each pseudo-class and attribute). A test asks what a rule
   declares, never what the text holds (2026-12-05: a regex over the sheet passed a value written in another rule). */
// (a declaration ends at a `;` outside parentheses and quotes, so a url(data:image/svg+xml;base64,…) or a quoted `;` stays in its value)
const declsOf = (body) => { const parts = ['']; let depth = 0, q = null; for (const ch of body) { if (q) { if (ch === q) q = null; } else if (ch === '"' || ch === "'") q = ch; else if (ch === '(') depth++; else if (ch === ')') depth--; if (ch === ';' && !depth && !q) parts.push(''); else parts[parts.length - 1] += ch; } return parts; };
export const sheetRules = (css) => {
  const out = [], stack = [], src = css.replace(/\/\*[\s\S]*?\*\//g, '');
  let from = 0;
  for (let i = 0; i < src.length; i++) {
    if (src[i] === '{') { stack.push(src.slice(from, i).trim().replace(/\s+/g, ' ')); from = i + 1; }
    else if (src[i] === '}') {
      const sel = stack.pop(), body = src.slice(from, i);
      if (sel && !sel.startsWith('@') && body.trim()) {
        const raw = Object.fromEntries(declsOf(body).map((x) => x.trim()).filter(Boolean).map((x) => [x.slice(0, x.indexOf(':')).trim(), x.slice(x.indexOf(':') + 1).trim()]));
        // (a part's declaration that reads a hook of its own, `var(<hook>, <own>)`, read as it draws with no hook set: its
        // own value, unset where it has none, revert-layer's where it says nothing; `raw` keeps it as written)
        const d = Object.fromEntries(Object.entries(raw).flatMap(([k, v]) => { const h = !k.startsWith('--') && /^var\(--[\w-]+__[\w-]+__[a-z-]+\s*(?:,\s*([\s\S]*))?\)$/.exec(v); return !h ? [[k, v]] : h[1] && h[1].trim() === 'revert-layer' ? [] : [[k, h[1] != null ? h[1].trim() : 'unset']]; }));
        const at = stack.filter((x) => x.startsWith('@') && !x.startsWith('@layer')).join(' ');
        let depth = 0, cut = [''];
        for (const ch of sel) { if ('([' .includes(ch)) depth++; if (')]'.includes(ch)) depth--; if (ch === ',' && !depth) cut.push(''); else cut[cut.length - 1] += ch; }
        for (const one of cut.map((x) => x.trim()).filter(Boolean)) out.push({ sel: one, at, when: one.match(/::?[\w-]+(?:\([^)]*\))?|\[[^\]]+\]/g) || [], d, raw });
      }
      from = i + 1;
    } else if (src[i] === ';' && !stack.some((x) => !x.startsWith('@'))) from = i + 1;
  }
  // and what a rule sets through a placed component's hooks (to-code's hookName, code-standard rule 5), read as that
  // component's part declares it where the instance is: a rule `<instance> > <part>` (`hook: true`), its value as the part
  // draws it (an empty hook or `initial` back to unset, as the sheet wrote it before the hooks); the hook's own
  // declaration stays on the instance's rule
  for (const r of [...out]) {
    const parts = new Map();
    for (const [k, v] of Object.entries(r.d)) {
      const h = /^--([\w-]+?)__([\w-]+)__([a-z-]+)$/.exec(k);
      if (!h) continue;
      const part = r.sel.startsWith('.') ? `.${h[1]}__${h[2]}` : `[data-part="${h[2]}"]`;
      // (its value as this sheet gives it, past its own forward a component placing it may set: var(<forward>, <value>))
      const fw = /^var\(--[\w-]+__[\w-]+__[a-z-]+\s*(?:,\s*([\s\S]*))?\)$/.exec(v), w = fw ? (fw[1] ?? '').trim() : v;
      (parts.get(part) || parts.set(part, {}).get(part))[h[3]] = w === '' || w === 'initial' ? 'unset' : w;
    }
    for (const [part, d] of parts) out.push({ sel: `${r.sel} > ${part}`, at: r.at, when: r.when, d, hook: true });
  }
  return out;
};
// what the rules whose selector matches `sel` declare, together (a later one's property replacing an earlier one's): only the
// unconditional ones (no at-rule, no pseudo-class or attribute in the selector) unless `any`, or `when` (a regex over a rule's conditions)
export const declaredAt = (css, sel, { any = false, when = null } = {}) => Object.assign({}, ...sheetRules(css)
  .filter((r) => (sel instanceof RegExp ? sel.test(r.sel) : r.sel === sel) && (any || (when ? r.when.some((w) => when.test(w)) : !r.at && !r.when.length))).map((r) => r.d));

// what every rule whose selector is `sel` (a string, exactly; a RegExp, by test) declares in the sheet, conditional ones too (its pseudo-class, attribute or at-rule is in the
// selector asked for, or `sel` is a RegExp over it); `has` says whether the sheet holds some rule matching `sel` that declares each of `d` (a value: exactly, a RegExp: by test)
export const ruleAt = (css, sel) => declaredAt(css, sel, { any: true });
export const has = (css, sel, d) => sheetRules(css).some((r) => (sel instanceof RegExp ? sel.test(r.sel) : r.sel === sel) && Object.entries(d).every(([k, v]) => (v instanceof RegExp ? k in r.d && v.test(r.d[k]) : r.d[k] === v)));

// whether some rule of the sheet declares `prop` as `v` (a value: exactly, a RegExp: by test)
export const holds = (css, prop, v) => sheetRules(css).some((r) => (v instanceof RegExp ? v.test(r.d[prop] ?? '') : r.d[prop] === v));

export const names = { token: (t) => `var(--${t.toLowerCase().replace(/[^a-z0-9]+/g, '-')})`, textStyle: (t) => [['font-size', `var(--${t.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-font-size)`]] };
export const decl = (e, at) => Object.fromEntries(declarations(e, at, names).decls.map(([p, v]) => [p, v]));
// whether css.mjs `declarations` read every field it was given, in each of its answers
export const clean = (...ds) => ds.every((d) => !d.unread.length);
// a component of two sizes and the states a pointer gives, which the state cases of test-to-code.mjs and test-to-code-states.mjs draw
export const chip = { contract: 1, component: 'Chip',
  props: { size: { type: 'enum', values: ['md', 'sm'], default: 'md' }, selected: { type: 'boolean', default: false, axis: true },
    state: { type: 'enum', values: ['rest', 'hover'], default: 'rest', role: 'interaction', pointer: ['hover'] }, disabled: { type: 'boolean', default: false, axis: true } },
  anatomy: { root: { kind: 'container', layout: { direction: 'row', gap: 'S/4' }, background: 'C/rest' }, label: { kind: 'text', parent: 'root', order: 0, typography: 'Label/md', color: 'T/base' } },
  variants: [{ when: { size: 'sm' }, set: { 'label.typography': 'Label/sm' } }, { when: { selected: true }, set: { 'root.background': 'C/on' } },
    { when: { state: 'hover' }, set: { 'root.background': 'C/hover' } }, { when: { disabled: true }, set: { 'root.opacity': 'State/Disabled/opacity' } },
    { when: { selected: true, state: 'hover' }, set: { 'root.background': 'C/on-hover' } }],
  invalid: [{ disabled: true, state: 'hover' }] };
