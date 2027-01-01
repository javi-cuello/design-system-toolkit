/* The table's check (stage-0-m2-button.md step 4): every row holds its CSS and its Figma side to meanings.json, which
   says from each side's own source what a name means. A row is wrong when a Figma field means what none of its CSS
   names means, or a CSS name shares no meaning with its Figma fields; rows are also held together: one CSS name in two
   rows, or one word twice, is wrong. A declared exception of translate-not-measure.md §3 names its number and why, and
   its sides are not matched by meaning (the closed list says why they cannot be). Each CSS row is also held to Figma's
   own pairing (table-sources.mjs): a row it gives whole needs no hand meaning, and a CSS name it pairs with a field is
   paired with that field. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ariaRoles } from '../shared/kb-facts.mjs';
import { sourceFaults, givenRow, loadSources, generate } from './table-sources.mjs';
import { isDeepStrictEqual } from 'node:util';
import { tripOf, loadTrips } from './trips.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const MEANINGS = path.join(HERE, 'meanings.json');
/* The platforms' own published lists, the only ground a row's names stand on: mdn-data's standard CSS properties and the
   words and types each takes, and Figma's pinned plugin typings, each node type's fields and the words a field takes. */
const LISTS = path.join(HERE, '..', 'component-contract');
const readList = (f) => JSON.parse(fs.readFileSync(path.join(LISTS, f), 'utf8'));

/* A row's names held to the lists: a CSS name mdn-data does not list as a standard property, a Figma field the typings
   do not give the row's node type (any node type where the row names none), or a pair whose values cannot meet (a Figma
   field that takes a word from a list beside a CSS name that takes no word of its own, only numbers, lengths or other
   types) is refused. A Figma field the typings give no word list is a number, a list or an object; its type is not in
   figma-nodes.json, so it is held only where it meets a word list. Holds for any component: nothing here names one. */
function listFaults(r, css, figma, bad) {
  const props = new Set(readList('css-properties.json').properties);
  const values = readList('css-values.json'), nodes = readList('figma-nodes.json');
  const wide = new Set(values.wide ?? []);
  const types = r.node === undefined ? Object.keys(nodes.types) : [r.node];
  if (r.node !== undefined && !nodes.types[r.node]) return bad(`the typings list no node type ${r.node}`);
  for (const c of css) if (!props.has(c)) bad(`mdn-data lists no standard CSS property ${c}`);
  for (const f of figma) if (!types.some((t) => nodes.types[t].props.includes(f))) bad(r.node === undefined ? `the typings give no node type a field ${f}` : `the typings give a ${r.node} no field ${f}`);
  const takesWords = (c) => (values.properties[c] ?? []).some((v) => !v.startsWith('<') && !wide.has(v));
  for (const f of figma) {
    const words = types.map((t) => nodes.values[t]?.[f]).find(Boolean);
    if (!words) continue;
    const meets = css.filter((c) => values.properties[c]).some(takesWords);
    if (!meets && css.some((c) => values.properties[c])) bad(`the Figma field ${f} takes a word (${words.slice(0, 3).join(', ')}…), which ${css.join(' or ')} takes none of`);
  }
}

/* translate-not-measure.md §3 numbers its exceptions 1 to 3; no other is declared. */
const EXCEPTIONS = new Set([1, 2, 3]);
/* The row that carries a part's role: its html are roles, every one aria-query lists (a contract may hold any of them),
   held to that list itself rather than to meanings.json, so no hand pair stands for it. */
const ROLE_WORD = 'role';

/* Each fault of a table: ["<word>: <why>"]. */
export function tableFaults(rows) {
  const meanings = JSON.parse(fs.readFileSync(MEANINGS, 'utf8')), src = loadSources(), trips = loadTrips();
  const out = [];
  if (!Array.isArray(rows)) return ['table: it holds no list of rows'];
  /* `joined` and `given` are table-sources.mjs generate()'s alone: a row carrying either is the one it makes. */
  const made = new Map(generate(rows.filter((r) => r && typeof r === 'object'), src, trips).rows.map((r) => [r.word, r]));
  const words = new Map(), cssAt = new Map(), htmlAt = new Map(), contractAt = new Map();
  rows.forEach((r, i) => {
    const word = typeof r?.word === 'string' && r.word ? r.word : `row ${i}`;
    const bad = (why) => out.push(`${word}: ${why}`);
    if (word === `row ${i}`) return bad('a row names its word');
    if (words.has(word)) bad(`the word is also row ${words.get(word)}'s`);
    /* An element's implicit role has one owner, tools/shared/kb-facts.mjs implicitRole, which make reads: a row
       holding its own map would be a second, never checked against it. */
    if (Object.hasOwn(r, 'implicit')) bad('an implicit role is kb-facts.mjs implicitRole\'s, not a row\'s');
    words.set(word, i);
    /* A row's Figma fields mean what meanings.json gives for the node type the row names, or for any node (`*`) where
       it names none: no node type is assumed. */
    const [css, figma, html] = [r.css, r.figma, r.html].map((x) => [].concat(x ?? [])), node = r.node;
    const onNode = node === undefined ? 'any node' : `a ${node}`;
    const meant = (f) => (meanings.figma[f] ? (node === undefined ? meanings.figma[f].means['*'] : meanings.figma[f].means[node] ?? meanings.figma[f].means['*']) : undefined);
    for (const h of html) {
      if (htmlAt.has(h)) bad(`${h} is also in the row ${htmlAt.get(h)}`);
      else htmlAt.set(h, word);
    }
    if (word === ROLE_WORD) {
      const roles = Object.keys(ariaRoles().roles);
      const off = html.filter((h) => !roles.includes(h)), gone = roles.filter((h) => !html.includes(h));
      if (off.length) bad(`${off.join(', ')} ${off.length > 1 ? 'are' : 'is'} no role aria-query lists`);
      if (gone.length) bad(`the role row leaves out ${gone.length} of aria-query's roles: ${gone.slice(0, 5).join(', ')}${gone.length > 5 ? ' …' : ''}`);
      if (css.length || figma.length) bad('the role row holds roles alone: no CSS or Figma field is a role');
      return;
    }
    for (const h of html) if (!meanings.html?.[h]?.means) bad(`meanings.json says nothing of the HTML name ${h}, so the row cannot be held`);
    /* A row that carries the role, a state or an attribute alone has no CSS or Figma side: Figma's node has no field for it. */
    if (html.length && !css.length && !figma.length) return;
    /* A row that carries a place of the contract no CSS name holds (its parts, options, name, text, description, placed
       component) holds that place to its Figma fields by meaning, as a CSS name is held. */
    if (Object.hasOwn(r, 'contract')) {
      if (css.length || html.length) return bad('a row holds a contract place and Figma fields alone');
      const cm = meanings.contract?.[r.contract]?.means;
      if (!cm) return bad(`meanings.json says nothing of the contract place ${r.contract}, so the row cannot be held`);
      if (contractAt.has(r.contract)) bad(`${r.contract} is also in the row ${contractAt.get(r.contract)}`);
      else contractAt.set(r.contract, word);
      if (!figma.length) return bad('a row holds a contract place and Figma fields alone');
      listFaults(r, [], figma, bad);
      const fm = figma.map((f) => [f, meant(f)]);
      for (const [f, m] of fm) {
        if (!m) bad(`meanings.json says nothing of the Figma field ${f} on ${onNode}, so the row cannot be held`);
        else if (m.some((x) => !cm.includes(x))) bad(`the Figma field ${f} means ${m.filter((x) => !cm.includes(x)).join(', ')}, which the contract's ${r.contract} does not`);
      }
      return;
    }
    if (!css.length || !figma.length) return bad('a row holds a CSS name and a Figma field, a contract place and Figma fields, or an HTML name alone');
    listFaults(r, css, figma, bad);
    /* A row holds only by its round trip measured through Figma (trips.mjs tripOf, trips.json): its converter's values
       set on a node, read back the same, and named by Figma's own CSS as the row's CSS. A declared exception is the
       ring's, a layer of its own, never a field. */
    const trip = 'exception' in r ? null : tripOf(r, trips);
    if (trip) bad(`its two sides do not round-trip: ${trip}`);
    for (const c of css) {
      if (cssAt.has(c)) bad(`${c} is also in the row ${cssAt.get(c)}`);
      else cssAt.set(c, word);
    }
    if (('joined' in r || 'given' in r) && !isDeepStrictEqual(made.get(word), r)) return bad('its joined or given is not what table-sources.mjs generate() makes: a hand row carries neither');
    /* A row Figma's own pairing gives whole (table-sources.mjs givenRow) needs no hand meaning. */
    if (!('exception' in r) && givenRow(r, src)) return;
    /* The longhands the pairing joined to a hand row are held by sourceFaults alone; its own names by meaning. */
    const cssMeans = new Map(css.filter((c) => ![].concat(r.joined ?? []).includes(c)).map((c) => [c, meanings.css[c]?.means]));
    const figMeans = new Map(figma.map((f) => [f, meant(f)]));
    for (const [c, m] of cssMeans) if (!m) bad(`meanings.json says nothing of the CSS name ${c}, so the row cannot be held`);
    for (const [f, m] of figMeans) if (!m) bad(`meanings.json says nothing of the Figma field ${f} on ${onNode}, so the row cannot be held`);
    if ('exception' in r) {
      if (!EXCEPTIONS.has(r.exception)) bad(`exception ${JSON.stringify(r.exception)} is not one of translate-not-measure.md §3's`);
      if (typeof r.why !== 'string' || !r.why.trim()) bad('a declared exception says why');
      return;
    }
    if ([...cssMeans.values(), ...figMeans.values()].some((m) => !m)) return;
    const allCss = new Set([...cssMeans.values()].flat());
    const allFig = new Set([...figMeans.values()].flat());
    for (const [f, m] of figMeans) {
      const off = m.filter((x) => !allCss.has(x));
      if (off.length) bad(`the Figma field ${f} means ${off.join(', ')}, which ${css.join(' or ')} does not`);
    }
    for (const [c, m] of cssMeans) if (!m.some((x) => allFig.has(x))) bad(`the CSS name ${c} means ${m.join(', ')}, which none of ${figma.join(', ')} does`);
  });
  /* Every CSS name Figma's own pairing gives a field is paired with that field (table-sources.mjs sourceFaults). */
  out.push(...sourceFaults(rows, src));
  return out;
}
