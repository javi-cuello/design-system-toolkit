/**
 * contract-rows.mjs — a component's properties, read from its contract.
 *
 * The contract (tools/component-contract, `contract.json` beside each stored
 * spec) is the one source for a component's props: the snapshot router writes
 * it on every snapshot, so it is as current as the snapshot. Two readers take
 * it from here:
 *
 *   rowsOf(contract, spec)    the Properties table's rows, four cells each (property, type,
 *                             options, notes) plus the evidence for each note; figma-properties-table
 *                             draws them
 *   propsOf(contract, spec)   each prop in Figma's words: { name, type, values, default }
 *                             (type is Figma's: VARIANT, BOOLEAN, TEXT, INSTANCE_SWAP, SLOT),
 *                             in rowsOf's order; the docs site's properties table
 *
 *   Both take a list as their last argument and add to it each fact a row or a prop leaves out, as a gap
 *   ({ at, kind, why }, toolkit-standard §D 15); a component's entry carries them as `unstated`.
 *
 *   rowsFromWalk(components, { known, deriveWith, platform })
 *                             the rows of components the snapshot plugin's walk returned, each
 *                             recorded as the store records it (store.cjs recordOf: compact, derive)
 *
 * Run as a script on the project's stored components folder, it prints each component's rows as JSON.
 * With --live, it asks the project's audit service to run the snapshot plugin's walk on the open file
 * (the service's /table-rows) and prints the call that loads those rows into figma-properties-table's script:
 *
 *   node tools/component-contract/contract-rows.mjs <components folder> [component name…]
 *   node tools/component-contract/contract-rows.mjs --live <project> <page name…> [--file <library key>]
 */
import { readFileSync, existsSync, readdirSync, realpathSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);

const TYPE = { enum: 'VARIANT', boolean: 'BOOLEAN', string: 'TEXT', instance: 'INSTANCE_SWAP', slot: 'SLOT' };

const typeOf = (p) => (p.axis ? 'VARIANT' : TYPE[p.type] || String(p.type).toUpperCase());

// A variant axis's options as Figma spells and orders them (`figmaValues`).
// A False/True axis spelt False, True, or derived before derive.cjs kept them, has none: its order
// and spelling are read from the stored spec the contract was derived from,
// in the same snapshot. Without it, none, a gap: nothing says how Figma spells or orders them.
const optionsOf = (p, spec) => {
  if (p.type === 'enum') return p.figmaValues || p.values;
  if (p.axis) return p.figmaValues || (Array.isArray(spec?.props?.[p.figma]) ? spec.props[p.figma] : []);
  return [];
};
// A value as Figma spells it: an enum's from `figmaValues`, a boolean axis's from its options.
const spell = (p, v, spec) => {
  if (p.type === 'enum') return (p.figmaValues || p.values)[p.values.indexOf(v)] ?? v;
  if (p.axis) return optionsOf(p, spec).find((o) => o.toLowerCase() === String(v)) ?? String(v);
  return v;
};

export function propsOf(contract, spec, gaps = []) {
  // in the Properties table's order (rowsOf, through propRows), so the docs site and the Figma table list them alike
  const order = rowsOf(contract, spec, gaps).map((r) => r.values[0]);
  return Object.values(contract.props || {}).map((p) => {
    const type = typeOf(p);
    const values = optionsOf(p, spec);
    if (p.type === 'string' && p.default === undefined) gaps.push({ at: p.figma, kind: 'default', why: 'the contract records no default for this text property' });
    const d = p.default === undefined ? undefined : p.type === 'enum' || p.axis ? spell(p, p.default, spec)
      : p.type === 'boolean' ? String(p.default)
      : p.type === 'string' ? p.default : undefined;
    return { name: p.figma, type, values, default: d };
  }).sort((a, b) => order.indexOf(a.name) - order.indexOf(b.name));
}

// Every part the contract draws, from the default anatomy and every variant
// layer that adds one, with its parent and its place among its siblings.
const partsOf = (contract) => {
  const parts = new Map(Object.entries(contract.anatomy || {}).map(([id, x]) => [id, { ...x, added: false }]));
  for (const v of contract.variants || []) for (const [id, x] of Object.entries(v.add || {})) if (!parts.has(id)) parts.set(id, { ...x, added: true });
  return parts;
};
const chain = (parts, id) => { const out = []; for (let at = id; at && parts.has(at); at = parts.get(at).parent) out.unshift(at); return out; };
// Tree order: by each level's place; at a tie, a part a variant adds sits
// before the default's (the layer a boolean shows is drawn where it goes, and
// its siblings move along).
const treeKey = (parts, id) => chain(parts, id).map((x) => [parts.get(x).order ?? 0, parts.get(x).added ? 0 : 1]);
const before = (a, b) => {
  for (let i = 0; i < Math.min(a.length, b.length); i++) for (let j = 0; j < 2; j++) if (a[i][j] !== b[i][j]) return a[i][j] - b[i][j];
  return a.length - b.length;
};
// The parts a prop drives: what a boolean shows, a text sets, a swap swaps,
// and a slot fills (its part's content names it).
const partsFor = (key, p, parts) => {
  const own = [...(p.shows || []), ...(p.sets || []), ...(p.swaps || [])];
  for (const [id, x] of parts) if (x.content === `{${key}}` || x.swappedBy === key) own.push(id);
  return [...new Set(own)].filter((id) => parts.has(id));
};

// The rows from the props as one neutral list. Each prop: name, type (Figma's), options (an axis's, verbatim),
// default, at (the place of its first part, numbers compared in turn, a prefix first; null when it drives
// none), gate (the innermost other boolean that shows that part) and when (the values it is drawn under).
// Variant axes first in declared order, the rest in layer order, those that drive no part last. Options
// verbatim; only a False/True axis marks its default; a boolean is False then True, a convention since Figma
// gives it no order, neither marked where the contract records no default. Notes from the gate and `when`, capped at two.
const propRows = (props) => {
  const LABEL = { VARIANT: 'Variant', BOOLEAN: 'Boolean', TEXT: 'Editable string', INSTANCE_SWAP: 'Component swap', SLOT: 'Slot' };
  const earlier = (a, b) => { for (let i = 0; i < Math.min(a.length, b.length); i++) if (a[i] !== b[i]) return a[i] - b[i]; return a.length - b.length; };
  const lower = (v) => String(v).toLowerCase();
  const axes = props.filter((p) => p.type === 'VARIANT');
  const rest = props.filter((p) => p.type !== 'VARIANT');
  const placed = rest.filter((p) => p.at).sort((a, b) => earlier(a.at, b.at));
  const order = axes.concat(placed, rest.filter((p) => !p.at));
  return order.map((p) => {
    let options = '-';
    if (p.type === 'VARIANT') {
      const o = p.options || [];
      const binary = o.length === 2 && o.every((v) => /^(true|false)$/i.test(v));
      options = binary ? o.map((v) => (p.default !== undefined && lower(v) === lower(p.default) ? v + ' (default)' : v)).join('\n') : o.join('\n') || '-';
    } else if (p.type === 'BOOLEAN') {
      const on = p.default === true || p.default === 'true';
      options = ['False', 'True'].map((v) => (p.default !== undefined && (v === 'True') === on ? v + ' (default)' : v)).join('\n');
    }
    let notes = '-';
    if (p.type !== 'VARIANT') {
      const conds = [];
      if (p.gate) conds.push(lower(p.gate) + '=true');
      for (const [axis, vals] of Object.entries(p.when || {})) if (axis !== p.gate) conds.push(lower(axis) + '=' + [].concat(vals).map(lower).join(' or '));
      if (conds.length) notes = 'Only for ' + conds.slice(0, 2).join(' and ');
    }
    return { values: [p.name, LABEL[p.type] || p.type, options, notes], evidence: p.evidence || null };
  });
};

// This reader says, from the contract, where each prop's first part sits, which boolean shows it and which
// values draw it. figma-properties-table draws these rows, read live by the snapshot's own walk (--live).
export function rowsOf(contract, spec, gaps = []) {
  const entries = Object.entries(contract.props || {});
  const byKey = Object.fromEntries(entries);
  const parts = partsOf(contract);
  const drives = Object.fromEntries(entries.map(([k, p]) => [k, partsFor(k, p, parts)]));
  // the boolean whose shown part holds a part (the part itself, or its nearest ancestor)
  const shownBy = new Map();
  for (const [k, p] of entries) if (p.type === 'boolean' && !p.axis) for (const id of p.shows || []) if (!shownBy.has(id)) shownBy.set(id, k);
  return propRows(entries.map(([k, p]) => {
    const type = typeOf(p);
    const out = { name: p.figma, type, options: optionsOf(p, spec), default: type === 'VARIANT' && p.default !== undefined ? spell(p, p.default, spec) : p.default, at: null, gate: null, when: null };
    const leftOut = (kind, why) => gaps.push({ at: p.figma, kind, why });
    if (type === 'VARIANT' && !out.options.length) leftOut('options', 'neither the contract nor the stored spec records this axis\'s options');
    if (p.default === undefined && (type === 'VARIANT' || type === 'BOOLEAN')) leftOut('default', 'the contract records no default for this property');
    if (type === 'VARIANT') return out;
    const ev = { parts: drives[k] };
    const first = drives[k].map((id) => treeKey(parts, id)).sort(before)[0];
    if (first) {
      out.at = first.flat();
      // Each driven part's condition, read along its own chain: the innermost other boolean that shows it
      // (or an ancestor), and the `when` on it or its nearest ancestor. The prop is drawn wherever any of
      // its parts is, so the note holds only what every part needs: a gate all share, and the axes every
      // part's `when` constrains, each with the union of their values, dropped when that union is every option.
      const conds = drives[k].map((id) => {
        const up = chain(parts, id).reverse();
        return { gate: up.map((x) => shownBy.get(x)).find((g) => g && g !== k) || null, when: up.map((x) => contract.when?.[x]).find(Boolean) || null };
      });
      const gate = conds.every((c) => c.gate && c.gate === conds[0].gate) ? conds[0].gate : null;
      if (gate) { out.gate = byKey[gate].figma; ev.gatedBy = byKey[gate].figma; }
      else if (conds.every((c) => c.gate)) leftOut('condition', 'its parts are shown by different booleans, which one note cannot say');
      if (conds.every((c) => c.when)) {
        const all = (q) => (byKey[q].type === 'enum' ? byKey[q].values : byKey[q].type === 'boolean' ? [false, true] : null);
        const w = {};
        for (const q of Object.keys(conds[0].when)) {
          if (!byKey[q] || q === gate || !conds.every((c) => q in c.when)) continue;
          const seen = new Map();
          for (const c of conds) for (const v of [].concat(c.when[q])) if (!seen.has(String(v))) seen.set(String(v), v);
          const options = all(q);
          if (options && options.every((o) => seen.has(String(o)))) continue;
          // in the axis's own order where it has one, else as first met
          const order = options ? options.map(String) : [];
          w[q] = [...seen].sort(([a], [b]) => (order.indexOf(a) - order.indexOf(b))).map(([, v]) => v);
        }
        // the note is exact or absent: the union per axis is the product of the parts' values, which can name a
        // combination no part is drawn in (one part at s with letters, another at l with a picture: s with a picture
        // draws neither). Checked over every combination of the axes any part constrains, drawn or not (stricter than
        // derive, which proves a part's own `when` over the drawn variants only: a merge exact only there is left out);
        // one it cannot list, none. Parts that all carry one `when` are exact as they stand, and so is a single part
        // (compared normalised: keys sorted, each value list as sorted strings)
        const norm = (w) => JSON.stringify(Object.keys(w).sort().map((q) => [q, [].concat(w[q]).map(String).sort()]));
        const same = conds.every((c) => norm(c.when) === norm(conds[0].when));
        const exact = same || (() => {
          const axes = [...new Set(conds.flatMap((c) => Object.keys(c.when)))].filter((q) => byKey[q] && q !== gate);
          const lists = axes.map((q) => all(q));
          if (lists.some((l) => !l) || lists.reduce((n, l) => n * l.length, 1) > 4096) return false;
          const has = (cond, q, v) => !(q in cond) || [].concat(cond[q]).map(String).includes(String(v));
          const walk = (i, at) => {
            if (i === axes.length) return conds.some((c) => axes.every((q) => has(c.when, q, at[q]))) === axes.every((q) => has(w, q, at[q]));
            return lists[i].every((v) => walk(i + 1, { ...at, [axes[i]]: v }));
          };
          return walk(0, {});
        })();
        if (Object.keys(w).length && exact) {
          out.when = {};
          for (const [q, vals] of Object.entries(w)) out.when[byKey[q].figma] = vals.map((v) => String(spell(byKey[q], v, spec)));
          ev.when = w;
        } else if (!exact) leftOut('condition', 'its parts are drawn under different values, and no one note says them all exactly');
      }
    }
    // (propRows writes two conditions at most)
    const said = (out.gate ? 1 : 0) + Object.keys(out.when || {}).filter((q) => q !== out.gate).length;
    if (said > 2) leftOut('condition', `the note says two of its ${said} conditions`);
    out.evidence = ev;
    return out;
  }));
}

// One entry per component under its key, as the table's script looks it up. One with no key is listed by its name, and the
// script says it as a gap and stores nothing.
/** What the contract itself could not state, which a reader of it says beside its own gaps; a missing default is left to
 * rowsOf and propsOf, which name it by the property wherever they show one. */
export const contractGaps = (c) => ((c.unstated && c.unstated.gaps) || []).filter((g) => !/^props\..*\.default$/.test(g.at));
const entryOf = (spec, c) => {
  const key = spec.key || c.figma?.key || null, gaps = contractGaps(c), assisted = (c.unstated && c.unstated.assisted) || {}, rows = rowsOf(c, spec, gaps);
  return [key || spec.name, { name: spec.name, key, rows, ...((gaps.length || Object.keys(assisted).length) && { unstated: { gaps, assisted } }) }];
};
// the facts the rows leave out, one line, on stderr: the rows themselves are the output
const sayLeftOut = (entries) => {
  const all = entries.flatMap((e) => (e.unstated?.gaps || []).map((g) => `${e.name}/${g.at}: ${g.why}`));
  if (all.length) console.error(`left out of the rows, ${all.length} fact(s) not recorded or not sayable:\n  ${all.join('\n  ')}`);
};

// A live walk's components, each read as the store reads what it wrote (JSON), so a row cannot differ
// between the snapshot and the open file for any reason but the file having changed.
export function rowsFromWalk(components, { known = [], deriveWith = {}, platform = null } = {}) {
  const { recordOf } = require('../snapshot/store.cjs');
  const names = [...new Set([...components.map((c) => c.name), ...known])];
  const rows = {}, noContract = [];
  for (const c of components) {
    let r;
    try { r = recordOf(c, names, deriveWith, platform); } catch (e) { r = { error: e.message }; }
    if (!r.contract) { noContract.push(`${c.name}: ${r.error}`); continue; }
    const [k, e] = entryOf(JSON.parse(JSON.stringify(r.spec)), JSON.parse(JSON.stringify(r.contract)));
    rows[k] = e;
  }
  return { rows, noContract };
}

// ------------------------------------------------------------------ the script

// run as a script, through the installed symlink too: both paths resolved, as Node resolves the module's own
const isMain = !!process.argv[1] && fileURLToPath(import.meta.url) === (() => { try { return realpathSync(process.argv[1]); } catch { return null; } })();
if (isMain && process.argv[2] === '--live') {
  const args = process.argv.slice(3), fi = args.indexOf('--file');
  const file = fi >= 0 ? args.splice(fi, 2)[1] : null;
  const [label, ...pages] = args;
  if (!label || !pages.length) { console.error('usage: node tools/component-contract/contract-rows.mjs --live <project> <page name…> [--file <library key>]'); process.exit(2); }
  const { layout, entries } = require('../snapshot/projects.cjs');
  const w = layout(null, label);
  if (!w || w.error) { console.error(`${label}: ${(w && w.error) || 'no such project'}`); process.exit(1); }
  // the library file, as the snapshot's MCP path picks it: the one routed, or the one named when several are
  const { libraryKey } = await import('../snapshot/mcp.mjs');
  const lib = libraryKey(entries(w.files && w.files.library), file);
  if (lib.error) { console.error(`${label}: ${lib.error}`); process.exit(1); }
  const { ensureServiceFor, call } = await import('../figma-audit/services.mjs');
  let svc; try { svc = await ensureServiceFor(w.audit || join(dirname(w.doc), 'audit'), { fileKey: lib.key }); } catch (e) { console.error(`${label}: ${e.message}`); process.exit(1); }
  let r;
  try { r = await call(svc, '/table-rows', { fileKey: lib.key, pages }); }
  catch (e) {
    // a service started before /table-rows existed answers its plain-text 404, which is not JSON
    const old = e instanceof SyntaxError ? ' The audit service runs an older server.mjs: launchctl kickstart -k gui/$UID/com.toolkit, then run this again.' : '';
    console.error(`${label}: ${e.message}${old}`); process.exit(1);
  }
  // a failed read answers ok:false, with or without its reason
  if (!r || r.ok === false || !Array.isArray(r.noContract)) { console.error(`${label}: the service could not read the file${r && r.error ? `: ${r.error}` : ' and gave no reason'}`); process.exit(1); }
  if (r.noContract.length) console.error(`no contract could be derived for ${r.noContract.join('; ')}`);
  if (!Object.keys(r.rows).length) { console.error(`no components on ${pages.join(', ')} in the open file (a page named Scratch is never read: snapshot-standard rule 27)`); process.exit(1); }
  sayLeftOut(Object.values(r.rows));
  console.log(`PT.rows(${JSON.stringify(r.rows)});`);
} else if (isMain) {
  const [dir, ...names] = process.argv.slice(2);
  if (!dir) { console.error('usage: node tools/component-contract/contract-rows.mjs <components folder> [component name…]'); process.exit(2); }
  if (!existsSync(dir)) { console.error(`${dir}: no stored snapshot there. Take a snapshot first (the table in Figma reads the open file: --live).`); process.exit(1); }
  const read = (f) => JSON.parse(readFileSync(f, 'utf8'));
  const out = {}, missing = [];
  for (const folder of readdirSync(dir).sort()) {
    const sf = join(dir, folder, 'figma.json'), cf = join(dir, folder, 'contract.json');
    if (!existsSync(sf)) continue;
    const spec = read(sf);
    if (names.length && !names.includes(spec.name)) continue;
    if (!existsSync(cf)) { missing.push(spec.name); continue; }
    // the spec's name is the component's full name in Figma (`Tree/L4 header`), which the file is matched by
    const [k, e] = entryOf(spec, read(cf));
    out[k] = e;
  }
  const found = new Set(Object.values(out).map((e) => e.name).concat(missing));
  const unknown = names.filter((n) => !found.has(n));
  if (missing.length) console.error(`no stored contract for ${missing.join(', ')}: take a snapshot first (the router writes a contract beside each spec).`);
  if (unknown.length) console.error(`not in the stored snapshot: ${unknown.join(', ')}. Take a snapshot first if they are new.`);
  sayLeftOut(Object.values(out));
  console.log(JSON.stringify(out, null, 2));
  if (missing.length || unknown.length) process.exit(1);
}
