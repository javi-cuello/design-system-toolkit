/* Tests for the load protocol — run: node tests/test-properties-table.js
 *
 * Only the protocol is testable here. Everything PT does needs a live Figma
 * node, so this covers the one part that does not: getting the script into the
 * file intact. That step used to be unverifiable, which is why it is the part
 * worth testing.
 */
const path = require('path');
const { factory, hash } = require('../scripts/properties-table.js');

let pass = 0, fail = 0; const failures = [];
function eq(actual, expected, label) {
  if (JSON.stringify(actual) === JSON.stringify(expected)) { pass++; return; }
  fail++; failures.push(label + '\n    expected ' + JSON.stringify(expected) + '\n    actual   ' + JSON.stringify(actual));
}
function ok(c, label) { eq(!!c, true, label); }

/* --- the file must load in node without touching Figma ---------------------
   node computing the expected hash is the whole point; if requiring the file
   executed the factory it would throw on `figma` and the check would be
   impossible. */
ok(typeof factory === 'function', 'factory is exported for node');
ok(typeof hash === 'function', 'hash is exported for node');
ok(typeof globalThis.PT === 'undefined',
  'requiring the file must NOT run the factory — it would throw on figma and make the hash uncomputable');

/* --- toString round-trips, which is what lets the script cache itself ------ */
const src = factory.toString();
ok(src.length > 20000, 'factory source is the real body, not a stub');
ok(src.indexOf('PT.profile') !== -1, 'source carries the API it is supposed to define');
const revived = (0, eval)('(' + src + ')');
ok(typeof revived === 'function', 'source round-trips back into a callable factory');

/* --- the variant-name reader is the toolkit's one, written out because Figma imports nothing --- */
ok(src.indexOf('const variantValues = ' + require('../../../tools/shared/names.js').variantValues.toString() + ';') !== -1,
  'the variant-name reader is tools/shared/names.js variantValues, character for character');

/* --- the hash is stable, and blind to formatting but not to content --------
   Whitespace is normalised out so the engine reformatting the source is not a
   false alarm; anything else must still register, or the check is decorative. */
eq(hash(src), hash(src), 'hash is stable across calls');
eq(hash('a b  c'), hash('abc'), 'hash ignores whitespace — reformatting is not corruption');
eq(hash('  a\n\tb c '), hash('abc'), 'hash ignores newlines and tabs too');
ok(hash(src) !== hash(src.replace('PT.profile', 'PT.prof1le')),
  'a single altered character changes the hash — substitution is caught');
ok(hash(src) !== hash(src.slice(0, -200)),
  'a truncated paste changes the hash — the likeliest corruption of a large paste');
ok(hash('') !== hash('x'), 'empty is distinguishable from non-empty');

const STRIP = globalThis.__PT_STRIP, HASH = hash, FAC = factory;

/* --- the hash covers CODE, not prose -------------------------------------
   Comments were 6,667 of the 24,330 characters an agent had to transcribe
   exactly, and none of them execute. Counting them made the gate reject
   functionally correct pastes over a reworded sentence. A state machine, not
   a regex, because a regex cannot tell a comment from "//" inside a string or
   a slash inside a regex literal. */
eq(STRIP('a; // gone'), 'a; ', 'strip: line comment removed');
eq(STRIP('a /* gone */ b'), 'a   b', 'strip: block comment removed');
eq(STRIP("var u='http://x';"), "var u='http://x';", 'strip: // inside a string survives');
eq(STRIP('var u="a/*b*/c";'), 'var u="a/*b*/c";', 'strip: /* */ inside a string survives');
eq(STRIP('s.replace(/\\s+/g,"");'), 's.replace(/\\s+/g,"");', 'strip: regex literal survives');
eq(STRIP('var r=/[/]/;'), 'var r=/[/]/;', 'strip: slash inside a regex char class survives');
eq(STRIP('var t=`a//b`;'), 'var t=`a//b`;', 'strip: // inside a template literal survives');
eq(STRIP('x = a / b; // c'), 'x = a / b; ', 'strip: division is not mistaken for a regex');

const REAL = FAC.toString();
ok(HASH(REAL.replace(/\/\/ [A-Z][^\n]{20,}/, '// completely different wording, much longer than the original was')) === HASH(REAL),
  'rewording a comment does NOT change the hash — the point of the change');
ok(HASH(REAL) !== HASH(REAL.replace('function', 'functi0n')), 'altered code is still caught');
ok(HASH("var a='http://x';") !== HASH("var a='';"), 'content inside strings is still hashed');

/* --- hash.js must agree with the library, or the comparison is meaningless -- */
const { execSync } = require('child_process');
const printed = execSync('node ' + path.join(__dirname, '..', 'scripts', 'hash.js'))
  .toString().split('\n')[0].trim();
eq(printed, hash(src), 'scripts/hash.js prints exactly what the library computes');

/* --- one broken layer does not end an audit --------------------------------
   A layer three instances deep can throw "does not exist" on every read of its
   children, name or parent; Figma's own findAll then throws as a whole. The
   audit must finish, count it, and still see the table and component beside it. */
(async () => {
  const gone = () => { throw new Error('in get_children: The node (instance sublayer or table cell) with id I1:2;3:4 does not exist'); };
  const node = (props, children = []) => {
    const n = Object.assign({ children, setProperties(o) { for (const k of Object.keys(o)) n.componentProperties[k] = { ...n.componentProperties[k], value: o[k] }; } }, props);
    children.forEach(c => { if (!Object.getOwnPropertyDescriptor(c, 'parent')) c.parent = n; });
    return n;
  };
  const broken = { id: 'I1:2;3:4', type: 'INSTANCE' };
  ['children', 'name', 'parent'].forEach(k => Object.defineProperty(broken, k, { get: gone }));
  const variant = node({ id: '2:1', type: 'COMPONENT', name: 'Size=md' });
  const set = node({ id: '2:0', type: 'COMPONENT_SET', name: 'Badge', componentPropertyDefinitions: { Size: { type: 'VARIANT', variantOptions: ['md'] } } }, [variant]);
  const title = node({ id: '3:1', type: 'INSTANCE', name: 'Title', componentProperties: { 'Text#0:1': { type: 'TEXT', value: 'Badge' } } });
  const table = node({ id: '3:0', type: 'INSTANCE', name: 'Properties table', componentProperties: {} }, [title]);
  const example = node({ id: '4:0', type: 'FRAME', name: 'Example' }, [broken]);
  const page = node({ id: '0:1', type: 'PAGE', name: 'Badge', loadAsync: async () => {} }, [set, table, example]);
  // Figma's traversal throws when it meets the broken layer, as it does live.
  const all = (n) => { const out = []; for (const c of n.children) { out.push(c); out.push(...all(c)); } return out; };
  page.findAll = (fn) => all(page).filter(fn);
  page.findAllWithCriteria = () => all(page).filter(n => n.type === 'INSTANCE');
  table.findAll = (fn) => all(table).filter(fn);
  const SCHEMA = Number(/const SCHEMA = (\d+)/.exec(src)[1]);
  const cfg = { schema: SCHEMA, tableName: 'Properties table', titleNodeName: 'Title', titleTextProp: 'Text', rowsSlotName: null, emptyProp: null, statusMarker: '🚧' };
  // Plugin data by key: the config, and the rows PT.rows() loads from the contract.
  const data = {};
  const pluginData = (c) => ({ getPluginData: (k) => (k === 'pt.config.v2' ? JSON.stringify(c) : data[k] || ''), setPluginData: (k, v) => { data[k] = v; } });
  globalThis.figma = { root: Object.assign({ children: [page] }, pluginData(cfg)) };
  delete globalThis.PT;
  const PT = factory();
  let out, threw = null;
  try { out = await PT.audit(); } catch (e) { threw = e.message; }
  ok(!threw, 'a broken instance layer does not end PT.audit (' + threw + ')');
  ok(out && JSON.stringify(out.unstated.gaps.map(g => [g.at, g.kind])) === '[["I1:2;3:4","layer"]]' && /does not exist/.test(out.unstated.gaps[0].why) && JSON.stringify(out.unstated.assisted) === '{}', 'the skipped layer is named once in unstated.gaps, by its id');
  {
    // the page is applied through PT.apply: what applyPage could not read, and the order it took by rule, reach the caller
    delete globalThis.PT;
    const run = factory(); let n = 0;
    run.applyPage = async (page) => ({ page, tables: [], unstated: { gaps: [{ at: 'g' + n++, kind: 'layer', why: 'x' }], assisted: { 'primary-by-order': [page] } } });
    const all = await run.apply({ pages: ['A', 'B'] });
    ok(JSON.stringify(all.unstated) === '{"gaps":[{"at":"g0","kind":"layer","why":"x"},{"at":"g1","kind":"layer","why":"x"}],"assisted":{"primary-by-order":["A","B"]}}', 'PT.apply carries every page\'s unstated (' + JSON.stringify(all.unstated) + ')');
  }
  ok(out && out.tables === 1 && !out.problems.some(p => /no title|matches no component/.test(p)), 'the table beside it is still read and its title still matched');
  // Only "does not exist" is a broken layer (review S13): any other error is a
  // fault, and naming it as unreadable would hide it behind a green audit.
  const odd = { id: '4:9', type: 'INSTANCE', children: [] };
  Object.defineProperty(odd, 'name', { get: () => { throw new TypeError('something else'); } });
  example.children.push(odd); odd.parent = example;
  delete globalThis.PT;
  let threwOdd = null;
  try { await factory().audit(); } catch (e) { threwOdd = e; }
  ok(threwOdd instanceof TypeError, 'any other error in a node read ends PT.audit rather than reading as a gap');
  example.children.pop();
  // Round 4 of the 2026-10-02 review: the containment scan turned every error
  // from getMainComponentAsync into "no main component". A second family on
  // the page makes the scan run; its variant holds an instance whose main
  // cannot be read.
  const inner = node({ id: '5:2', type: 'INSTANCE', name: 'Icon', componentProperties: {} });
  const chipVariant = node({ id: '5:1', type: 'COMPONENT', name: 'Size=md' }, [inner]);
  const chipSet = node({ id: '5:0', type: 'COMPONENT_SET', name: 'Chip', componentPropertyDefinitions: { Size: { type: 'VARIANT', variantOptions: ['md'] } } }, [chipVariant]);
  page.children.push(chipSet); chipSet.parent = page;
  chipVariant.findAll = (fn) => all(chipVariant).filter(fn);
  inner.getMainComponentAsync = async () => { throw new TypeError('something else'); };
  delete globalThis.PT;
  let threwMain = null;
  try { await factory().plan('Badge'); } catch (e) { threwMain = e; }
  ok(threwMain instanceof TypeError, 'a main that cannot be read for any reason but "does not exist" ends PT.plan');
  inner.getMainComponentAsync = async () => { throw new Error('The node with id "I5:2;1:1" does not exist'); };
  delete globalThis.PT;
  let planned = null, threwGone = null;
  try { planned = await factory().plan('Badge'); } catch (e) { threwGone = e.message; }
  ok(!threwGone && planned, 'and a main that does not exist is skipped (' + threwGone + ')');
  page.children.pop();
  // Round 4: the three fallbacks from Figma's own search to the walk catch
  // "does not exist" only; a search failing any other way ends the call.
  const search = page.findAllWithCriteria, tableSearch = table.findAll;
  page.findAllWithCriteria = () => { throw new TypeError('search broke'); };
  delete globalThis.PT; let threwSearch = null;
  try { await factory().audit(); } catch (e) { threwSearch = e; }
  ok(threwSearch instanceof TypeError, "a page search failing any other way than \"does not exist\" ends PT.audit (tablesOn)");
  delete globalThis.PT; threwSearch = null;
  try { await factory().detect(); } catch (e) { threwSearch = e; }
  ok(threwSearch instanceof TypeError, 'and PT.detect (the slot scan)');
  page.findAllWithCriteria = search;
  table.findAll = () => { throw new TypeError('search broke'); };
  delete globalThis.PT; threwSearch = null;
  try { await factory().audit(); } catch (e) { threwSearch = e; }
  ok(threwSearch instanceof TypeError, 'and a node search (descendants)');
  table.findAll = tableSearch;
  // A8: a leading status marker is a status, not part of the name (figma-standard rule 13).
  // A table titled without the marker matches its component; one titled with it
  // is reported, so a table written before the rule shows up in the audit.
  example.children.splice(example.children.indexOf(broken), 1);
  set.name = '🚧 Badge';
  delete globalThis.PT;
  let marked = await factory().audit();
  ok(!marked.problems.some(p => /matches no component|status marker/.test(p)), 'A8: a title without the status marker matches a 🚧 component');
  title.componentProperties['Text#0:1'].value = '🚧 Badge';
  delete globalThis.PT;
  marked = await factory().audit();
  ok(marked.problems.some(p => /carries the status marker/.test(p)), 'A8: a title that keeps the marker is reported');
  set.name = '_🚧 Badge'; title.componentProperties['Text#0:1'].value = '_Badge';
  delete globalThis.PT;
  marked = await factory().audit();
  ok(!marked.problems.some(p => /matches no component|status marker/.test(p)), 'A8: a private part marked after its _ matches a title without the marker');
  set.name = '🚧 Badge'; title.componentProperties['Text#0:1'].value = 'Badge';
  delete cfg.statusMarker; title.componentProperties['Text#0:1'].value = 'Badge';
  delete globalThis.PT;
  marked = await factory().audit();
  ok(marked.problems.some(p => /matches no component/.test(p)), 'A8: without a statusMarker in the config, nothing is stripped, so the unmarked title matches no component');
  cfg.statusMarker = '🚧';
  set.name = '[🚫 DEPRECATED] - Badge'; title.componentProperties['Text#0:1'].value = '[🚫 DEPRECATED] - Badge';
  delete globalThis.PT;
  marked = await factory().audit();
  ok(!marked.problems.length, 'A8: a name that starts with a bracket keeps its marker in the title');
  // A9: a renamed property leaves a well-formed table with a stale row; the
  // audit compares each row's name with the component's properties.
  {
    const tagSet = node({ id: '7:0', key: 'k-tag', type: 'COMPONENT_SET', name: 'Tag', componentPropertyDefinitions: { Size: { type: 'VARIANT', variantOptions: ['md'] }, 'Show icon#0:0': { type: 'BOOLEAN' } } }, [node({ id: '7:1', type: 'COMPONENT', name: 'Size=md' })]);
    const cell = (id, v) => node({ id, type: 'INSTANCE', name: 'Cell', componentProperties: { 'Text#0:0': { type: 'TEXT', value: v } } });
    const row = (id, v) => { const r = node({ id, type: 'INSTANCE', name: 'Row', componentProperties: {} }, [cell(id + 'a', v), cell(id + 'b', 'Variant')]); r.findAll = (fn) => all(r).filter(fn); return r; };
    const rowsSlot = node({ id: '8:2', type: 'SLOT', name: 'Rows' }, [row('8:3', 'Size'), row('8:4', 'Icon')]);
    const tTitle = node({ id: '8:1', type: 'INSTANCE', name: 'Title', componentProperties: { 'Text#0:1': { type: 'TEXT', value: 'Tag' } } });
    const tTable = node({ id: '8:0', type: 'INSTANCE', name: 'Properties table', componentProperties: {} }, [tTitle, rowsSlot]);
    tTable.findAll = (fn) => all(tTable).filter(fn);
    const tPage = node({ id: '0:2', type: 'PAGE', name: 'Tag', loadAsync: async () => {} }, [tagSet, tTable]);
    tPage.findAll = (fn) => all(tPage).filter(fn);
    tPage.findAllWithCriteria = () => all(tPage).filter(n => n.type === 'INSTANCE');
    const tcfg = Object.assign({}, cfg, { rowsSlotName: 'Rows', cellTextProp: 'Text' });
    const PT10 = async () => { delete globalThis.PT; return factory().plan('Tag'); };
    globalThis.figma = { root: Object.assign({ children: [tPage] }, pluginData(tcfg)) };
    delete globalThis.PT;
    let a9 = await factory().audit();
    ok(a9.problems.some(p => /Tag: no rows loaded to compare with/.test(p)), 'A10: a table whose component has no rows loaded is reported, not compared with the file');
    const planned10 = await PT10();
    ok(planned10.skipped && /no rows loaded for Tag: run contract-rows.mjs --live/.test(planned10.skipped), 'A10: PT.plan skips a page whose component has no rows loaded, saying how to load them live');
    // the contract's rows: Size and Show icon (the file's definitions are not read)
    tagSet.componentPropertyDefinitions = {};
    factory().rows({ 'k-tag': { name: 'Tag', key: 'k-tag', rows: [{ values: ['Size', 'Variant', 'md', '-'] }, { values: ['Show icon', 'Boolean', 'False (default)\nTrue', '-'] }] } });
    delete globalThis.PT;
    a9 = await factory().audit();
    ok(a9.problems.some(p => /rows do not match the properties; missing Show icon; stale Icon/.test(p)), 'A9: a row naming a renamed property is reported, with what is missing and what is stale');
    rowsSlot.children[1] = row('8:5', 'Show icon'); rowsSlot.children[1].parent = rowsSlot;
    delete globalThis.PT;
    a9 = await factory().audit();
    ok(!a9.problems.some(p => /rows do not match/.test(p)), 'A9: rows that match the properties raise nothing');
    // A25: two slots of the rows slot's name fit alike: the first is taken, and its table is said, never a gap
    ok(!(a9.unstated.assisted['rows-slot-by-order'] || []).length, 'A25: a table with one rows slot says nothing of it');
    const second = node({ id: '8:9', type: 'SLOT', name: 'Rows' }, [row('0:810', 'Size'), row('0:811', 'Icon')]);
    tTable.children.push(second); second.parent = tTable;
    delete globalThis.PT;
    a9 = await factory().audit();
    ok(JSON.stringify(a9.unstated.assisted['rows-slot-by-order']) === '["8:0"]' && !a9.unstated.gaps.some(g => g.kind === 'rows slot'), 'A25: of two slots that hold rows the first is taken, and its table is said');
    second.children = []; rowsSlot.children = [];
    delete globalThis.PT;
    a9 = await factory().audit();
    ok(JSON.stringify(a9.unstated.assisted['rows-slot-by-order']) === '["8:0"]', 'A25: of two empty slots of the name, the same');
  }
  // A13: audit({ labels: true }) holds each table's subcomponent label to containment, as
  // plan() sets it, so a file documented by hand is checked before apply() rewrites it.
  {
    const chipMain = node({ id: '9:1', type: 'COMPONENT', name: 'Size=md' });
    const chipSet = node({ id: '9:0', key: 'k-chip', type: 'COMPONENT_SET', name: 'Chip', componentPropertyDefinitions: { Size: { type: 'VARIANT', variantOptions: ['md'] } } }, [chipMain]);
    const inner = node({ id: '9:5', type: 'INSTANCE', name: 'Chip', getMainComponentAsync: async () => chipMain });
    const groupVariant = node({ id: '9:3', type: 'COMPONENT', name: 'Size=md' }, [inner]);
    const groupSet = node({ id: '9:2', key: 'k-group', type: 'COMPONENT_SET', name: 'Chip group', componentPropertyDefinitions: { Size: { type: 'VARIANT', variantOptions: ['md'] } } }, [groupVariant]);
    const titled = (id, name, sub) => node({ id, type: 'INSTANCE', name: 'Title', componentProperties: { 'Text#0:1': { type: 'TEXT', value: name }, 'Subcomponent#0:2': { type: 'BOOLEAN', value: sub } } });
    const table = (id, t) => { const x = node({ id, type: 'INSTANCE', name: 'Properties table', componentProperties: {} }, [t]); x.findAll = (fn) => all(x).filter(fn); return x; };
    const groupTitle = titled('0:911', 'Chip group', false), chipTitle = titled('0:913', 'Chip', false);
    const gPage = node({ id: '0:3', type: 'PAGE', name: 'Chip group', loadAsync: async () => {} }, [groupSet, chipSet, table('0:910', groupTitle), table('0:912', chipTitle)]);
    gPage.findAll = (fn) => all(gPage).filter(fn);
    gPage.findAllWithCriteria = ({ types }) => all(gPage).filter(n => (types || ['INSTANCE']).includes(n.type));
    groupSet.findAll = (fn) => all(groupSet).filter(fn); groupVariant.findAll = (fn) => all(groupVariant).filter(fn); chipMain.findAll = () => []; chipSet.findAll = (fn) => all(chipSet).filter(fn);
    const lcfg = Object.assign({}, cfg, { labelBoolProp: 'Subcomponent' });
    globalThis.figma = { root: Object.assign({ children: [gPage] }, pluginData(lcfg)) };
    delete globalThis.PT;
    const plain = await factory().audit();
    ok(!('labelsUnchecked' in plain) && !plain.problems.some(p => /labelled/.test(p)), 'A13: without opts.labels the audit makes no containment scan and says nothing of labels');
    delete globalThis.PT;
    const l1 = await factory().audit({ labels: true });
    ok(l1.problems.some(p => p === 'Chip group/Chip: labelled a component, but containment makes it a subcomponent') && !l1.problems.some(p => /Chip group\/Chip group: labelled/.test(p)), 'A13: a contained component\'s table not labelled a subcomponent is reported; the container\'s is not');
    chipTitle.componentProperties['Subcomponent#0:2'].value = true;
    delete globalThis.PT;
    const l2 = await factory().audit({ labels: true });
    ok(!l2.problems.some(p => /labelled/.test(p)) && Array.isArray(l2.labelsUnchecked) && !l2.labelsUnchecked.length, 'A13: labels that follow containment raise nothing');
    // the containment scan meets a main that does not exist: both callers name the instance
    inner.getMainComponentAsync = async () => { throw new Error('The node with id "9:9" does not exist'); };
    const rowsOf = (name, key) => ({ name, key, rows: [{ values: ['Size', 'Variant', 'md', '-'] }] });
    factory().rows({ 'k-group': rowsOf('Chip group', 'k-group'), 'k-chip': rowsOf('Chip', 'k-chip') });
    delete globalThis.PT;
    const l3 = await factory().audit({ labels: true });
    delete globalThis.PT;
    const p3 = await factory().plan('Chip group');
    ok(!('primary-by-order' in p3.unstated.assisted), 'a page whose component carries its name is not marked as ordered by rule');
    {
      const now = Date.now; let t = 0; Date.now = () => (t += 7000);
      try {
        delete globalThis.PT;
        const late = await factory().plan('Chip group');
        delete globalThis.PT;
        const lateAudit = await factory().audit({ labels: true });
        ok(late.containmentScanned === false && [late, lateAudit].every(r => ['9:2', '9:0'].every(id => r.unstated.gaps.some(g => g.at === id && g.kind === 'containment'))), 'a containment scan that ran out of time is a gap on each component it did not prove, by plan and by audit');
      } finally { Date.now = now; }
      const [chips] = globalThis.figma.root.children.filter(p => p.name === 'Chip group'); chips.name = 'Elsewhere';
      delete globalThis.PT;
      const by = await factory().plan('Elsewhere'); chips.name = 'Chip group';
      ok(by.primaryGuessed && JSON.stringify(by.unstated.assisted) === '{"primary-by-order":["Elsewhere"]}', 'an order no component name settles is marked, by page (' + JSON.stringify(by.unstated) + ')');
      delete globalThis.PT;
      const w3 = await factory().applyPage('Chip group').catch(e => ({ threw: e.message }));
      ok(w3.unstated && w3.unstated.gaps.some(g => g.at === '9:5' && g.kind === 'main component'), 'applyPage names it too (' + JSON.stringify(w3).slice(0, 200) + ')');
    }
    ok([l3, p3].every(r => r.unstated && r.unstated.gaps.some(g => g.at === '9:5' && g.kind === 'main component')), 'a main the containment scan cannot read is named in unstated.gaps, by audit and by plan');
  }
  // A14: detect reads the slot it measured. A table holding an earlier slot of
  // the same name with no cells used to be re-found by name and throw.
  {
    const cell = (id, v) => node({ id, type: 'INSTANCE', name: 'Cell', componentProperties: { 'Text#0:0': { type: 'TEXT', value: v } }, getMainComponentAsync: async () => null });
    const row = (id) => node({ id, type: 'INSTANCE', name: 'Row', componentProperties: {} }, [cell(id + 'a', 'Size'), cell(id + 'b', 'Variant'), cell(id + 'c', 'md')]);
    const bare = (id) => node({ id, type: 'INSTANCE', name: 'Tab', componentProperties: {} });
    const early = node({ id: '10:1', type: 'SLOT', name: 'Rows' }, [bare('10:2'), bare('10:3'), bare('10:7')]);
    const rows = node({ id: '10:4', type: 'SLOT', name: 'Rows' }, [row('10:5'), row('10:6')]);
    const dTable = node({ id: '10:0', type: 'INSTANCE', name: 'Properties table', componentProperties: {}, getMainComponentAsync: async () => null }, [early, rows]);
    const dPage = node({ id: '0:4', type: 'PAGE', name: 'Size', loadAsync: async () => {} }, [dTable]);
    for (const n of [dPage, ...all(dPage)]) n.findAll = (fn) => all(n).filter(fn);
    dPage.findAllWithCriteria = ({ types }) => all(dPage).filter(n => types.includes(n.type));
    globalThis.figma = { root: Object.assign({ children: [dPage] }, pluginData(null)) };
    delete globalThis.PT;
    let found, threw14 = null;
    try { found = await factory().detect(); } catch (e) { threw14 = e.message; }
    ok(!threw14 && found && found.tableName === 'Properties table' && found.columns === 3, 'A14: detect reads the slot it measured, not an earlier one of the same name (' + threw14 + ')');
    globalThis.figma = { root: Object.assign({ children: [dPage] }, pluginData(Object.assign({ schema: SCHEMA }, found))) };
    delete globalThis.PT;
    const counted = await factory().audit();
    eq(counted.rows, 2, 'A14: the audit counts the rows slot with cells, not an earlier one of the same name');
    rows.children.length = 0;
    delete globalThis.PT;
    const emptied = await factory().audit();
    ok(emptied.problems.some(p => /empty table not using the empty variant/.test(p)), 'A14: with its rows gone, the empty rows slot is the one read, not the earlier one of the name');
  }
  // A15: a table seen on one page whose title names no component there is not
  // stored; one titled with a component on its page is.
  {
    const cell = (id, v) => node({ id, type: 'INSTANCE', name: 'Cell', componentProperties: { 'Text#0:0': { type: 'TEXT', value: v } }, getMainComponentAsync: async () => null });
    const row = (id) => node({ id, type: 'INSTANCE', name: 'Row', componentProperties: {} }, [cell(id + 'a', 'Size'), cell(id + 'b', 'Variant'), cell(id + 'c', 'md')]);
    const head = node({ id: '11:1', type: 'INSTANCE', name: 'Heading', componentProperties: { 'Text#0:1': { type: 'TEXT', value: 'Title' } } });
    const pTable = node({ id: '11:0', type: 'INSTANCE', name: 'Side panel', componentProperties: {}, getMainComponentAsync: async () => null }, [head, node({ id: '11:2', type: 'SLOT', name: 'Content' }, [row('11:3'), row('11:4')])]);
    const pSet = node({ id: '11:9', type: 'COMPONENT_SET', name: 'Pill', componentPropertyDefinitions: {} }, [node({ id: '11:10', type: 'COMPONENT', name: 'Size=md' })]);
    const pPage = node({ id: '0:5', type: 'PAGE', name: 'Pill', loadAsync: async () => {} }, [pSet, pTable]);
    for (const n of [pPage, ...all(pPage)]) n.findAll = (fn) => all(n).filter(fn);
    pPage.findAllWithCriteria = ({ types }) => all(pPage).filter(n => types.includes(n.type));
    const stored = {};
    globalThis.figma = { root: { children: [pPage], getPluginData: (k) => stored[k] || '', setPluginData: (k, v) => { stored[k] = v; } } };
    delete globalThis.PT;
    const refused = await factory().profile();
    ok(refused.error && /probably not a properties table/.test(refused.error) && refused.config && !stored['pt.config.v2'], 'A15: a one-page table titled with no component on its page is not stored, and its config is returned');
    head.componentProperties['Text#0:1'].value = 'Pill';
    delete globalThis.PT;
    const kept = await factory().profile();
    ok(!kept.error && kept.config.titleResolvedBy === 'value match' && !!stored['pt.config.v2'], 'A15: a one-page table titled with a component on its page is stored');
    pSet.name = '🚧 Pill';
    delete stored['pt.config.v2']; delete globalThis.PT;
    const marked15 = await factory().profile();
    ok(!marked15.error && !!stored['pt.config.v2'], 'A15: before any status marker is set, a title matches its component past a leading marker');
    pSet.name = '.Pill';
    delete stored['pt.config.v2']; delete globalThis.PT;
    const dotted = await factory().profile();
    ok(dotted.error && !stored['pt.config.v2'], 'A15: a leading . is part of the name, not a marker read past');
    pSet.name = '🚧 Pill';
    await factory().profile();
    head.componentProperties['Text#0:1'].value = 'Title';
    delete globalThis.PT;
    const again = await factory().profile({ force: true });
    ok(again.error && /the stored config is unchanged/.test(again.error), 'A15: a forced re-profile refused says the stored config is unchanged');
  }
  // A17 to A19 draw on one page: a set per entry, a table per set, its label as given.
  const drawn = (sets, { cells = 4, slot = true, titleProp = 'Text#0:1', rowCount = 1, cfgPatch = {}, pageId = '0:9', pageName = sets[0].name } = {}) => {
    const comps = sets.map(({ id, key, name, holds = [] }) => node({ id, key, type: 'COMPONENT_SET', name, componentPropertyDefinitions: {} }, [node({ id: id + 'v', type: 'COMPONENT', name: 'Size=md' }, holds)]));
    const titles = sets.map(({ id, name, title = name, sub }) => node({ id: id + 't', type: 'INSTANCE', name: 'Title', componentProperties: { [titleProp]: { type: 'TEXT', value: title }, 'Subcomponent#0:2': { type: 'BOOLEAN', value: !!sub } } }));
    const rowOf = (id) => node({ id, type: 'INSTANCE', name: 'Row', componentProperties: {} }, Array.from({ length: cells }, (_, i) => node({ id: id + 'c' + i, type: 'INSTANCE', name: 'Cell', componentProperties: { 'Value#0:0': { type: 'TEXT', value: 'old' } } })));
    const tables = sets.map(({ id }, i) => node({ id: id + 'table', type: 'INSTANCE', name: 'Properties table', componentProperties: {} }, [titles[i], ...(slot ? [node({ id: id + 'slot', type: 'SLOT', name: 'Rows' }, Array.from({ length: rowCount }, (_, j) => rowOf(id + 'r' + j)))] : [])]));
    const dPage = node({ id: pageId, type: 'PAGE', name: pageName, loadAsync: async () => {} }, [...comps, ...tables]);
    // as Figma does: a clone is a new layer with its own values, and a removed layer leaves its parent
    const copy = (n) => { const { children, parent, setProperties, findAll, clone, remove, appendChild, ...own } = n; return node({ ...own, id: n.id + '+', ...(own.componentProperties ? { componentProperties: structuredClone(own.componentProperties) } : {}) }, children.map(copy)); };
    const alive = (n) => { for (const x of [n, ...all(n)]) Object.assign(x, { findAll: (fn) => all(x).filter(fn), clone: () => alive(copy(x)), remove: () => { x.parent.children.splice(x.parent.children.indexOf(x), 1); }, appendChild: (c) => { x.children.push(c); c.parent = x; } }); return n; };
    alive(dPage);
    dPage.findAllWithCriteria = ({ types }) => all(dPage).filter(n => types.includes(n.type));
    globalThis.figma = { root: Object.assign({ children: [dPage] }, pluginData(Object.assign({}, cfg, { rowsSlotName: 'Rows', cellTextProp: 'Value', labelBoolProp: 'Subcomponent' }, cfgPatch))) };
    delete globalThis.PT;
    return { run: factory(), page: dPage, comps, shows: () => dPage.findAll(n => n.name === 'Title').map(n => [n.componentProperties[titleProp].value, n.componentProperties['Subcomponent#0:2'].value]), labels: () => titles.map(t => t.componentProperties['Subcomponent#0:2'].value) };
  };
  const entry = (name, key) => ({ name, key, rows: [{ values: ['Size', 'Variant', 'md', '-'] }] });
  const gapsOf = (out, kind) => out.unstated ? out.unstated.gaps.filter(g => g.kind === kind) : [];
  // A17: rows belong to a component by its key; a name two components share gives neither the other's rows.
  {
    const twins = [{ id: '20:1', key: 'k-a', name: 'Card' }, { id: '20:2', key: 'k-b', name: 'Card' }];
    const { run } = drawn(twins);
    data['pt.rows.v1:Card'] = JSON.stringify(entry('Card', 'k-a')); // as 1.16.2 stored it, beside the key
    run.rows({ 'k-a': entry('Card', 'k-a') });
    for (const call of ['plan', 'applyPage']) {
      const out = await run[call]('Card');
      eq([!!out.skipped, gapsOf(out, 'rows').map(g => g.at)], [true, ['20:2']], 'A17: ' + call + ' gives a component no rows loaded under another of its name, and names it by id');
    }
    const keyless = run.rows({ Lone: entry('Lone', null) });
    eq([keyless.loaded, gapsOf(keyless, 'rows').map(g => g.at), data['pt.rows.v1:Lone']], [0, ['Lone'], undefined], 'A17: rows carrying no component key are named, not stored under a name');
    run.rows({ 'k-b': entry('Card', 'k-b') });
    ok(!(await run.plan('Card')).skipped, 'A17: with rows for each key, the page is planned');
  }
  // A18: a label is written only where the containment scan proved it.
  {
    const chipMain = { id: '21:2v', parent: { id: '21:2', type: 'COMPONENT_SET' } }, other = { id: '99:1', parent: null };
    const inst = (id, main) => node({ id, type: 'INSTANCE', name: 'Part', componentProperties: {}, getMainComponentAsync: async () => main });
    const page18 = (holds, groupSub, chipSub) => {
      const p = drawn([{ id: '21:1', key: 'k-g', name: 'Group', holds, sub: groupSub }, { id: '21:2', key: 'k-c', name: 'Chip', sub: chipSub }]);
      p.run.rows({ 'k-g': entry('Group', 'k-g'), 'k-c': entry('Chip', 'k-c') });
      return p;
    };
    const clocked = async (ticks, fn) => { const now = Date.now; let i = 0; Date.now = () => ticks[Math.min(i++, ticks.length - 1)]; try { return await fn(); } finally { Date.now = now; } };
    const read = (out, p) => [out.tables.map(t => t.subcomponent), p.labels(), gapsOf(out, 'containment').map(g => g.at)];
    let p = page18([inst('21:5', chipMain)], true, false);
    eq(read(await clocked([0, 7000], () => p.run.applyPage('Group')), p), [[null, null], [true, false], ['21:1', '21:2']], 'A18: a scan cut by time leaves both labels as they are, neither on nor off');
    p = page18([inst('21:5', chipMain)], true, false);
    eq(read(await clocked([0, 0, 7000], () => p.run.applyPage('Group')), p), [[null, true], [true, true], ['21:1']], 'A18: what a cut scan proved contained is labelled, and only the rest is a gap');
    p = page18([...Array.from({ length: 800 }, (_, i) => inst('21:9' + i, other)), inst('21:5', chipMain)], true, true);
    eq(read(await p.run.applyPage('Group'), p), [[false, null], [false, true], ['21:2']], 'A18: instances the cap dropped leave the label they could settle');
    p = page18([inst('21:5', null)], true, true);
    const out = await p.run.applyPage('Group');
    eq([...read(out, p), gapsOf(out, 'main component').map(g => g.at)], [[false, null], [false, true], ['21:2'], ['21:5']], 'A18: a main component that comes back null is named and leaves the label it could settle');
    eq((await p.run.audit({ labels: true })).problems.filter(x => /labelled/.test(x)), [], 'A18: the audit holds no label to a containment nobody proved');
    const shut = { id: '21:7', type: 'FRAME', name: 'Shut' };
    Object.defineProperty(shut, 'children', { get: gone });
    p = page18([], true, true);
    p.comps[0].children[0].children.push(shut);
    eq(read(await p.run.applyPage('Group'), p), [[false, null], [false, true], ['21:2']], 'A18: a layer the scan could not open leaves the label it could settle');
    // the page is named for neither, the part is listed first, and holds a broken instance, so the other is not settled
    p = drawn([{ id: '21:2', key: 'k-c', name: 'Chip', holds: [inst('21:6', null)] }, { id: '21:1', key: 'k-g', name: 'Group', holds: [inst('21:5', chipMain)] }]);
    p.run.rows({ 'k-g': entry('Group', 'k-g'), 'k-c': entry('Chip', 'k-c') });
    globalThis.figma.root.children[0].name = 'Elsewhere';
    const led = await p.run.plan('Elsewhere');
    eq([led.containmentScanned, led.tables.map(t => t.component)], [false, ['Group', 'Chip']], 'A18: a proved part follows what holds it, though another component is not settled');
    p = page18([], true, true);
    eq(read(await p.run.applyPage('Group'), p), [[false, false], [false, false], []], 'A18: a finished scan still turns a wrong label off');
  }
  // A19: a value the table has no place for is a gap, and its row is not counted as written.
  {
    const one = [{ id: '22:1', key: 'k-t', name: 'Tag' }];
    const apply19 = async (opts) => { const { run } = drawn(one, opts); run.rows({ 'k-t': entry('Tag', 'k-t') }); return run.applyPage('Tag'); };
    const read = (out) => [out.tables[0].rows, out.unstated.gaps.map(g => [g.at, g.kind])];
    eq(read(await apply19()), [1, []], 'A19: a table with a place for every value has no gap');
    eq(read(await apply19({ cells: 2 })), [0, [['22:1r0', 'value'], ['22:1r0', 'value']]], 'A19: a value with no cell is a gap, one each');
    eq(read(await apply19({ slot: false })), [0, [['22:1table', 'rows slot']]], 'A19: a missing rows slot is one gap for its table');
    eq(read(await apply19({ rowCount: 0 })), [0, Array(4).fill(['22:1slot', 'value'])], 'A19: with no row to grow from, each value is a gap');
    eq(read(await apply19({ titleProp: 'Heading#0:1' })), [1, [['22:1t', 'title']]], 'A19: a title with no property to carry it is a gap');
    eq(read(await apply19({ cfgPatch: { titleNodeName: 'Header' } })), [1, [['22:1table', 'title'], ['22:1table', 'label']]], 'A19: with no title layer, the title and the label are each a gap');
    eq(read(await apply19({ cfgPatch: { titleNodeName: null } })), [1, [['22:1table', 'title']]], 'A19: with no title layer in the profile, the title is a gap');
    eq(read(await apply19({ cfgPatch: { labelBoolProp: 'Part' } })), [1, [['22:1t', 'label']]], 'A19: a label with no property to carry it is a gap');
    eq(read(await apply19({ cfgPatch: { emptyProp: 'Empty', emptyValue: 'Yes', filledValue: 'No' } })), [1, [['22:1table', 'empty state']]], 'A19: an empty state with no property to carry it is a gap');
    eq(read(await apply19({ cfgPatch: { cellTextProp: 'Gone' } })), [0, Array(4).fill(['22:1r0', 'value'])], 'A19: cells without the text property carry nothing, and each value is a gap');
  }
  // A21: a page or a component is found by a name only where one has it.
  {
    const two = (label) => {
      const p = drawn([{ id: '23:1', key: 'k-a', name: 'Card', sub: label }, { id: '23:2', key: 'k-b', name: 'Card' }]);
      p.run.rows({ 'k-a': { name: 'Card', key: 'k-a', rows: [{ values: ['Size', 'Variant', 'md', '-'] }] }, 'k-b': { name: 'Card', key: 'k-b', rows: [{ values: ['Tone', 'Variant', 'red', '-'] }] } });
      return p;
    };
    let p = two(true);
    await p.run.applyPage('Card');
    const seen = await p.run.audit({ labels: true });
    eq([seen.problems, gapsOf(seen, 'component').map(g => g.at)], [[], ['23:1table', '23:2table']], 'A21: a table whose title two components share is a gap, never checked against the first of them');
    // Two pages of one name, each with its own component and table.
    const pair = () => {
      const second = drawn([{ id: '23:4', key: 'k-d', name: 'Tile' }], { pageId: '0:10', pageName: 'Card' }).page;
      const q = drawn([{ id: '23:3', key: 'k-c', name: 'Card' }]);
      globalThis.figma.root.children.push(second);
      q.run.rows({ 'k-c': { name: 'Card', key: 'k-c', rows: [{ values: ['Size', 'Variant', 'md', '-'] }] }, 'k-d': { name: 'Tile', key: 'k-d', rows: [{ values: ['Tone', 'Variant', 'red', '-'] }] } });
      q.first = () => globalThis.figma.root.children.map(pg => pg.findAll(n => n.name === 'Cell')[0].componentProperties['Value#0:0'].value);
      return q;
    };
    p = pair();
    const both = await p.run.plan('Card');
    eq([/2 pages/.test(both.skipped || ''), gapsOf(both, 'page').map(g => g.at)], [true, ['0:9', '0:10']], 'A21: a name two pages share picks neither, and each is named by id');
    eq([await p.run.pages(), ((await p.run.plan('0:10')).tables || []).map(t => t.component)], [['0:9', '0:10'], ['Tile']], 'A21: pages() gives such a page by its id, which plan() takes');
    const full = await p.run.apply({ restart: true });
    eq([full.results.map(r => [r.page, (r.tables || []).join()]), p.first()], [[['0:9', 'Card (1)'], ['0:10', 'Tile (1)']], ['Size', 'Tone']], 'A21: a full run reaches both pages');
    p = pair();
    data['pt.queue.v2'] = JSON.stringify(['Card', 'Card']); // as 2.0.0 saved it
    await p.run.apply();
    eq(p.first(), ['Size', 'Tone'], 'A21: a run saved under names by an earlier version still reaches both pages');
    globalThis.figma.root.children[1].findAll(n => n.name === 'Cell')[0].componentProperties['Value#0:0'].value = 'edited';
    await p.run.apply();
    eq(p.first(), ['Size', 'Tone'], 'A21: a finished run leaves nothing saved, so the next call starts a new one');
    data['pt.rows.v1:k-d'] = '';
    ok((await p.run.audit()).problems.some(x => /--live for the page Card,/.test(x)), 'A21: and so does the audit');
    eq(/for Tile: run contract-rows\.mjs --live for the page Card/.test((await p.run.plan('0:10')).skipped), true, 'A21: a page asked for by id is named where its rows are to be loaded by name');
    p.page.findAll(n => n.name === 'Title')[0].componentProperties['Text#0:1'].value = 'Old';
    ok((await p.run.audit()).problems.some(x => x.startsWith('Card (0:9): title "Old"')), 'A21: the audit tells two pages of one name apart by id');
  }
  // A22: the order of the tables on the page is not the components'; a label left alone is the component's own.
  {
    const lost = (id) => [node({ id, type: 'INSTANCE', name: 'Part', componentProperties: {}, getMainComponentAsync: async () => null })];
    const open22 = (chip, group, opts) => {
      const p = drawn([{ id: '24:2', key: 'k-c', name: 'Chip', sub: true, holds: lost('24:6'), ...chip }, { id: '24:1', key: 'k-g', name: 'Group', sub: false, holds: lost('24:5'), ...group }], { pageName: 'Group', ...opts });
      p.run.rows({ 'k-g': entry('Group', 'k-g'), 'k-c': entry('Chip', 'k-c') });
      return p;
    };
    const after = async (p) => { const out = await p.run.applyPage('Group'); return [p.shows(), gapsOf(out, 'label').map(g => g.at)]; };
    const p = open22();
    const done = await p.run.applyPage('Group');
    eq([done.tables.map(t => t.subcomponent), p.shows(), gapsOf(done, 'label')], [[null, null], [['Group', false], ['Chip', true]], []], 'A22: a label nobody proved moves with its component, not with the table\'s place');
    eq(await after(open22({ title: '🚧 Chip' })), [[['Group', false], ['Chip', true]], []], 'A22: a title still carrying the status marker is its component\'s');
    eq(await after(open22({ title: 'Old chip' })), [[['Group', false], ['Chip', false]], ['24:1t']], 'A22: where no table showed the component, the label its table keeps is another\'s, and a gap');
    let q = open22();
    q.page.findAll(n => n.id === '24:1table')[0].remove();
    eq(await after(q), [[['Group', true], ['Chip', true]], ['24:2t']], 'A22: a cloned table carries its component\'s own label, and one nobody had is a gap');
    q = open22();
    const extra = q.page.findAll(n => n.id === '24:2table')[0].clone();
    extra.findAll(n => n.name === 'Title')[0].componentProperties['Text#0:1'].value = 'Gone';
    q.page.children.splice(q.page.children.findIndex(n => n.id === '24:2table'), 0, extra); extra.parent = q.page;
    eq(await after(q), [[['Group', false], ['Chip', true]], []], 'A22: the label of a table about to be removed is read first');
  }
  // A23: the profile picks no property and no page by its place in a list.
  {
    const profiled = async (booleans, { before = {}, extraPage = false, shape = () => {}, opts = {} } = {}) => {
      const { page } = drawn([{ id: '25:1', key: 'k-t', name: 'Tag' }], { rowCount: 2 });
      const head = page.findAll(n => n.name === 'Title')[0];
      head.componentProperties = { ...Object.fromEntries(booleans.map((b, i) => [b + '#1:' + i, { type: 'BOOLEAN', value: false }])), 'Text#0:1': { type: 'TEXT', value: 'Tag' } };
      for (const n of page.findAll(x => x.type === 'INSTANCE')) n.getMainComponentAsync = async () => null;
      const empty = node({ id: '0:11', type: 'PAGE', name: 'Tag', loadAsync: async () => {}, findAllWithCriteria: () => [] });
      const stored = before.schema ? { 'pt.config.v2': JSON.stringify(before) } : {};
      globalThis.figma = { root: { children: extraPage ? [empty, page] : [page], getPluginData: (k) => stored[k] || '', setPluginData: (k, v) => { stored[k] = v; } } };
      delete globalThis.PT;
      shape(page, head, stored);
      const run = factory();
      return Object.assign(await run.profile({ force: true, ...opts }), { stored, run });
    };
    const said = (out) => [out.config && out.config.labelBoolProp, gapsOf(out, 'label property').map(g => g.at)];
    const only = await profiled(['Subcomponent']);
    eq([said(only), only.unstated && only.unstated.assisted], [['Subcomponent', []], { 'label-by-only-boolean': ['Subcomponent'] }], 'A23: the title\'s only boolean is the label, taken by rule and said so');
    const several = await profiled(['Show icon', 'Subcomponent']);
    eq([said(several), /Show icon, Subcomponent/.test((gapsOf(several, 'label property')[0] || {}).why)], [[null, ['25:1t']], true], 'A23: of several booleans none is taken, and all are named');
    eq(said(await profiled(['Show icon', 'Subcomponent'], { before: { schema: SCHEMA, tableName: 'Properties table', labelBoolProp: 'Subcomponent', labelBoolCandidates: ['Show icon', 'Subcomponent'] } })), ['Subcomponent', []], 'A23: the one a person set is kept when the file is profiled again');
    eq(said(await profiled(['Show icon', 'Subcomponent'], { before: { schema: 4, labelBoolProp: 'Show icon' } })), [null, ['25:1t']], 'A23: one an earlier version took by its place is not');
    eq(said(await profiled(['Show icon', 'Subcomponent'], { before: { schema: SCHEMA, labelBoolProp: 'Show icon' } })), [null, ['25:1t']], 'A23: one taken as the only boolean is asked again once there are two');
    // The title: by the component's name, else by the one reading left, else asked.
    const twoPages = (page) => { const more = page.clone(); more.id = '0:12'; more.name = 'Pill'; more.loadAsync = async () => {}; more.findAllWithCriteria = ({ types }) => more.findAll(n => types.includes(n.type)); globalThis.figma.root.children.push(more); };
    const texts = (...pairs) => (page, head) => { for (const k of Object.keys(head.componentProperties)) if (k.startsWith('Text')) delete head.componentProperties[k]; pairs.forEach(([k, v], i) => { head.componentProperties[k + '#5:' + i] = { type: 'TEXT', value: v }; }); twoPages(page); };
    const titled = (out) => [out.config && out.config.titleTextProp, !!out.stored['pt.config.v2'], gapsOf(out, 'title property').map(g => g.at)];
    const vague = [['Subcomponent label', 'Label'], ['Heading', 'Title']];
    eq(titled(await profiled(['Subcomponent'], { shape: texts(...vague) })), ['Heading', true, []], 'A23: the text that is not the label\'s is the title');
    const byName = await profiled(['Subcomponent'], { shape: texts(...vague) });
    eq(byName.unstated.assisted['title-by-name'], ['Heading'], 'A23: and is said to be taken by its name');
    const unsure = await profiled(['Show icon', 'Subcomponent'], { shape: texts(...vague) });
    eq([titled(unsure), /Title \/ Subcomponent label, Title \/ Heading/.test(unsure.error)], [[null, false, ['25:1t']], true], 'A23: with nothing to tell two texts apart, neither is the title and nothing is stored');
    const answered = await profiled(['Show icon', 'Subcomponent'], { shape: texts(...vague), opts: { title: { layer: 'Title', property: 'Heading' } } });
    eq([titled(answered), said(answered)], [['Heading', true, []], [null, ['25:1t']]], 'A23: the title a person names is stored, and the label is still asked');
    eq(titled(await profiled(['Show icon', 'Subcomponent'], { shape: texts(...vague), before: JSON.parse(answered.stored['pt.config.v2']) })), ['Heading', true, []], 'A23: and kept when the file is profiled again');
    const badged = await profiled(['Subcomponent'], { shape: (page, head) => { const b = node({ id: '25:9', type: 'INSTANCE', name: 'Badge', componentProperties: { 'Text#0:0': { type: 'TEXT', value: 'New' } } }); head.parent.children.unshift(b); b.parent = head.parent; } });
    eq(badged.config.titleNodeName, 'Title', 'A23: the title layer is the one naming a component, not the first with a text');
    // The empty state: the one axis whose values split the variants with rows from those without.
    const axes = (names, props) => (page) => { const t = page.findAll(n => n.name === 'Properties table')[0]; t.componentProperties = props; const set = node({ id: '25:8', type: 'COMPONENT_SET', name: 'T' }, names.map(([name, has], i) => { const v = node({ id: '25:8' + i, type: 'COMPONENT', name }, has ? [node({ id: '25:8s' + i, type: 'SLOT', name: 'Rows' })] : []); v.findAll = (fn) => all(v).filter(fn); return v; })); const drawn = set.children[0]; t.getMainComponentAsync = async () => drawn; };
    const V = (v) => ({ type: 'VARIANT', value: v });
    const emptied = (out) => [out.config.emptyProp, out.config.emptyValue, out.config.filledValue, gapsOf(out, 'empty state').length];
    eq(emptied(await profiled(['Subcomponent'], { shape: axes([['Size=md, State=Filled', true], ['Size=md, State=Empty', false]], { Size: V('md'), State: V('Filled') }) })), ['State', 'Empty', 'Filled', 0], 'A23: the empty state is the axis that splits the variants, not the first axis');
    eq(emptied(await profiled(['Subcomponent'], { shape: axes([['State=Filled', true], ['State=Hover', true], ['State=Empty', false]], { State: V('Filled') }) })), [null, null, null, 1], 'A23: with two filled values neither is taken, and it is a gap');
    eq(emptied(await profiled(['Subcomponent'], { shape: axes([['State=Filled', true]], { State: V('Filled') }) })), [null, null, null, 0], 'A23: a table whose every variant has rows has no empty state to name');
    // What a person set outlives a new schema, a refusal and setConfig.
    const marker = { before: { schema: 4, statusMarker: '🚧' } };
    const refusedM = await profiled(['Subcomponent'], { ...marker, shape: (page, head) => { head.componentProperties['Text#0:1'].value = 'Title'; } });
    eq([!!refusedM.error, refusedM.config.statusMarker], [true, '🚧'], 'A23: a refused profile gives back the status marker in its config');
    const vagueLabel = await profiled(['Show icon', 'Subcomponent'], { shape: (page, head) => { head.componentProperties['Text#0:1'].value = 'Title'; } });
    eq(gapsOf(vagueLabel, 'label property').length, 1, 'A23: a refused profile still names its gaps');
    vagueLabel.stored['pt.config.v2'] = JSON.stringify({ schema: 4, statusMarker: '🚧' });
    eq(vagueLabel.run.setConfig({ rowsSlotName: 'Rows' }).statusMarker, '🚧', 'A23: setConfig keeps the marker an older config holds');
    const tie = await profiled(['Subcomponent'], { shape: (page) => { const t = page.findAll(n => n.name === 'Properties table')[0].clone(); t.name = 'Prices'; page.appendChild(t); } });
    eq(gapsOf(tie, 'table').length, 1, 'A23: two kinds of table that score the same are named');
    const picked = await profiled(['Subcomponent'], { opts: { table: 'Prices' }, shape: (page) => { const t = page.findAll(n => n.name === 'Properties table')[0].clone(); t.name = 'Prices'; page.appendChild(t); } });
    eq([picked.config.tableName, gapsOf(picked, 'table').length], ['Prices', 0], 'A23: the table a person names is the one learned');
    // A choice a person made outlives the next profile, and a refusal's own instruction leads out of it.
    const again = (out) => JSON.parse(out.stored['pt.config.v2']);
    const prices = (page) => { const t = page.findAll(n => n.name === 'Properties table')[0].clone(); t.name = 'Prices'; page.appendChild(t); };
    const pickedAgain = await profiled(['Subcomponent'], { before: again(picked), shape: prices });
    eq([pickedAgain.config.tableName, gapsOf(pickedAgain, 'table').length], ['Prices', 0], 'A23: and is still the one when the file is profiled again');
    eq((await profiled(['Subcomponent'], { before: again(picked) })).config.tableName, 'Properties table', 'A23: a chosen table the file no longer holds is detected afresh');
    ok(/no table is named "Gone"/i.test((await profiled(['Subcomponent'], { opts: { table: 'Gone' } })).error), 'A23: a table named that is not there is said, not swapped for another');
    const unclear = await profiled(['Show icon', 'Subcomponent'], { opts: { table: 'Prices' }, shape: (page, head) => { texts(...vague)(page, head); prices(page); } });
    ok(/table: "Prices", title: \{/.test(unclear.error), 'A23: the call a refusal prints names the table it was run for');
    const three = axes([['State=Filled', true], ['State=Hover', true], ['State=Empty', false]], { State: V('Filled') });
    const unsplit = await profiled(['Subcomponent'], { shape: three });
    unsplit.run.setConfig({ emptyProp: 'State', emptyValue: 'Empty', filledValue: 'Filled' });
    eq(emptied(await profiled(['Subcomponent'], { shape: three, before: again(unsplit) })), ['State', 'Empty', 'Filled', 0], 'A23: the empty state a person set is kept when the file is profiled again');
    eq(emptied(await profiled(['Subcomponent'], { shape: axes([['Kind=Filled', true], ['Kind=Hover', true], ['Kind=Empty', false]], { Kind: V('Filled') }), before: again(unsplit) })), [null, null, null, 1], 'A23: unless the table no longer has that property');
    const headed = (page) => { axes([['State=Filled', true], ['State=Empty', false]], { State: V('Filled') })(page); const t = page.findAll(n => n.name === 'Properties table')[0], get = t.getMainComponentAsync; t.getMainComponentAsync = async () => { const m = await get(); for (const v of m.parent.children) if (!v.children.some(c => c.name === 'Header')) { const h = node({ id: v.id + 'h', type: 'SLOT', name: 'Header' }); h.parent = v; v.children.push(h); } return m; }; };
    eq(emptied(await profiled(['Subcomponent'], { shape: headed })), ['State', 'Empty', 'Filled', 0], 'A23: a header slot in the empty variant is not its rows slot');
    // The title: one text is it; the label's own text naming a component too does not hide it.
    eq(titled(await profiled(['Subcomponent'], { shape: texts(['Subcomponent label', 'Label']) })), [null, false, ['25:1t']], 'A23: an only text named like the label is asked about, not taken as the title');
    const soleTold = await profiled(['Title'], { shape: texts(['Title text', 'Title']), opts: { title: { layer: 'Title', property: 'Title text' } } });
    eq(titled(soleTold), ['Title text', true, []], 'A23: and is the title once a person says so');
    // A choice is kept for the table it was made on, and only while it still holds.
    const slotted = (rows) => (page) => { axes(rows.map(([name, s]) => [name, s === 'Rows']), { State: V('Filled') })(page); const t = page.findAll(n => n.name === 'Properties table')[0], get = t.getMainComponentAsync; t.getMainComponentAsync = async () => { const m = await get(); rows.forEach(([, s], i) => { const v = m.parent.children[i]; if (s && s !== 'Rows' && !v.children.length) { const h = node({ id: v.id + 'x', type: 'SLOT', name: s }); h.parent = v; v.children.push(h); } }); return m; }; };
    eq(emptied(await profiled(['Subcomponent'], { shape: slotted([['State=Filled', 'Rows'], ['State=Compact', 'Content']]) })), [null, null, null, 1], 'A23: a variant whose slot has another name is not taken as the empty one');
    eq(emptied(await profiled(['Subcomponent'], { shape: slotted([['State=Filled', null], ['State=Hover', 'Rows'], ['State=Bare', 'Rows'], ['State=Empty', null]]), before: again(unsplit) })), [null, null, null, 1], 'A23: a filled value that lost its rows slot is asked again');
    eq(emptied(await profiled(['Subcomponent'], { shape: three, before: { ...again(unsplit), tableName: 'Prices' } })), [null, null, null, 1], 'A23: an empty state set for another table is not carried over');
    const allSlots = slotted([['State=Filled', 'Rows'], ['State=Empty', 'Rows']]);
    const everySlot = await profiled(['Subcomponent'], { shape: allSlots });
    everySlot.run.setConfig({ emptyProp: 'State', emptyValue: 'Empty', filledValue: 'Filled' });
    eq(emptied(await profiled(['Subcomponent'], { shape: allSlots, before: again(everySlot) })), ['State', 'Empty', 'Filled', 0], 'A23: an empty state set where every variant has the slot is kept');
    // A scan cut short before the chosen table stores no other in its place.
    const cut = async (o) => { const now = Date.now; let i = 0; Date.now = () => (i++ < 2 ? 0 : 20000); try { return await profiled(['Subcomponent'], { shape: twoPages, ...o }); } finally { Date.now = now; } };
    const cutKept = await cut({ before: again(picked) }), cutNamed = await cut({ opts: { table: 'Prices' } });
    eq([cutKept, cutNamed].map(o => [/1 of 2 pages/.test(o.error), /budgetMs/.test(o.error)]), [[true, true], [true, true]], 'A23: a scan cut before the chosen table says so');
    eq([JSON.parse(cutKept.stored['pt.config.v2']).tableName, cutNamed.stored['pt.config.v2']], ['Prices', undefined], 'A23: and stores nothing');
    ok(!(await cut({ opts: { budgetMs: 30000 } })).config.scanTruncated, 'A23: the budget given to the profile is the scan\'s');
    eq(titled(await profiled(['Subcomponent'], { shape: texts(['Subcomponent of', 'Tag'], ['Name', 'Tag']) })), ['Name', true, []], 'A23: of two texts naming a component, the one that is not the label\'s');
    // Two layers of one name and property: no name says which, so neither is written.
    const alike = (first, second) => (page, head) => { const n = head.clone(); n.id = '25:9'; n.name = head.name = 'Text'; head.componentProperties = { 'Text#0:1': { type: 'TEXT', value: second } }; n.componentProperties = { 'Text#0:1': { type: 'TEXT', value: first } }; head.parent.children.unshift(n); n.parent = head.parent; twoPages(page); };
    for (const [first, second] of [['Component', 'Tag'], ['Component', 'Title']]) {
      const out = await profiled([], { shape: alike(first, second) });
      eq([titled(out), /rename/i.test(out.error), /naming one of/.test(out.error)], [[null, false, ['25:9']], true, false], 'A23: two title layers of one name are refused, asking for a new name, one titled ' + second);
    }
    const alikePrices = await profiled([], { opts: { table: 'Prices' }, shape: (page, head) => { alike('Component', 'Tag')(page, head); prices(page); } });
    ok(/PT\.profile\(\{ force: true, table: "Prices" \}\)/.test(alikePrices.error), 'A23: a refusal asking for a new name prints the call to run after it');
    const late = drawn([{ id: '25:1', key: 'k-t', name: 'Tag' }]);
    late.run.rows({ 'k-t': entry('Tag', 'k-t') });
    const lateHead = late.page.findAll(n => n.name === 'Title')[0], other = lateHead.clone();
    other.id = '25:9'; other.componentProperties['Text#0:1'].value = 'Component'; lateHead.parent.children.unshift(other); other.parent = lateHead.parent;
    const lateOut = await late.run.applyPage('Tag');
    ok(/title/.test(lateOut.skipped || ''), 'A23: a page with such a table is skipped whole, so no rows sit under another component\'s title');
    eq([gapsOf(lateOut, 'title').map(g => g.at), other.componentProperties['Text#0:1'].value], [['25:1table'], 'Component'], 'A23: a table that gained a second such layer is not written over');
    const twin = await profiled(['Subcomponent'], { extraPage: true });
    eq([twin.error, twin.config && twin.config.titleResolvedBy], [undefined, 'value match'], 'A23: the title is read against the page its table is on, not the first of that name');
    eq(twin.config.learnedFrom, 'Tag (0:9)', 'A23: the page learned from is told apart from another of its name');
    const p = drawn([{ id: '25:1', key: 'k-t', name: 'Tag' }], { cfgPatch: { labelBoolProp: null, labelBoolCandidates: ['Show icon', 'Subcomponent'] } });
    p.run.rows({ 'k-t': entry('Tag', 'k-t') });
    eq(gapsOf(await p.run.applyPage('Tag'), 'label').map(g => g.at), ['25:1t'], 'A23: until one is set, each label not written is a gap');
    const read = await p.run.audit({ labels: true });
    eq([read.labelsUnchecked, gapsOf(read, 'label').map(g => g.at)], [['Tag'], ['25:1t']], 'A23: and the audit says it checked none');
  }
  // A24: which component leads, and which has no table.
  {
    const lead = async (names, pageName) => {
      const p = drawn(names.map((name, i) => ({ id: '26:' + i, key: 'k' + i, name })), { pageName });
      p.run.rows(Object.fromEntries(names.map((name, i) => ['k' + i, entry(name, 'k' + i)])));
      const out = await p.run.plan(pageName);
      return [out.tables.map(t => t.component), out.primaryGuessed];
    };
    eq(await lead(['Card / Item', 'Card'], 'Card'), [['Card', 'Card / Item'], false], 'A24: the component with the page\'s exact name leads one that starts with it');
    eq(await lead(['Card / Item', 'Card / Head'], 'Card'), [['Card / Item', 'Card / Head'], true], 'A24: of two that only start with it, the first leads by order, and the page says so');
    eq(await lead(['Card / Item', 'Chip'], 'Card'), [['Card / Item', 'Chip'], false], 'A24: the only one that starts with it leads by its name');
    eq(await lead(['+', 'Tag'], '---'), [['+', 'Tag'], true], 'A24: a page name with no letters matches no component');
    const p = drawn([{ id: '26:1', key: 'k-a', name: 'Card' }, { id: '26:2', key: 'k-b', name: 'Chip', title: 'Card' }]);
    p.run.rows({ 'k-a': entry('Card', 'k-a'), 'k-b': entry('Chip', 'k-b') });
    ok((await p.run.audit()).problems.includes('Card: no table is titled Chip'), 'A24: a component with no table is reported, though the counts agree');
    const audited = async (sets) => { const q = drawn(sets); q.run.rows(Object.fromEntries(sets.map(s => [s.key, entry(s.name, s.key)]))); return (await q.run.audit()).problems; };
    ok((await audited([{ id: '26:1', key: 'k-a', name: 'Card' }, { id: '26:2', key: 'k-b', name: 'Card', title: 'Chip' }, { id: '26:3', key: 'k-c', name: 'Chip' }])).includes('Card: 1 of the 2 components named Card have a table'), 'A24: of two components of one name, the one with no table is counted');
    eq((await audited([{ id: '26:1', key: 'k-a', name: 'Card', title: '🚧 Card' }])).filter(x => /no table is titled/.test(x)), [], 'A24: a title still carrying the marker counts as its component\'s table');
    const bare = drawn([{ id: '26:1', key: 'k-a', name: 'Card' }]);
    bare.run.rows({ 'k-a': { name: 'Card', key: 'k-a', rows: [] } });
    eq(gapsOf(await bare.run.applyPage('Card'), 'empty state').map(g => g.at), ['26:1table'], 'A24: a component with no properties and no empty state known is a gap, its old rows left');
  }
  {
    const step7 = require('fs').readFileSync(path.join(__dirname, '..', 'SKILL.md'), 'utf8').split('\n').find(l => l.startsWith('**7.'));
    ok(step7 && step7.includes('`unstated.gaps`') && step7.includes('`unstated.assisted`'), 'A20: the last step names both unstated lists to the person');
  }
  delete globalThis.figma; delete globalThis.PT;
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  if (failures.length) { console.log(failures.join('\n')); process.exit(1); }
})();
