/**
 * properties-table.js — Figma Properties table generator.
 *
 * PASTE THIS ONCE PER FILE, EVER. It caches its own source into the document's
 * plugin data, so every later call — this session or any future one — loads it
 * with the two-line bootstrap below instead of another 33KB paste:
 *
 *   if (typeof PT === 'undefined') { var s = figma.root.getPluginData('pt.src.v1');
 *     if (s) (0, eval)('(' + s + ')')(); }
 *
 * Then drive it with:
 *
 *   PT.rows({...})          load the rows, printed by `node tools/component-contract/contract-rows.mjs --live`
 *                           from the snapshot plugin's own walk of the open file
 *   PT.profile()            learn this file's scaffolding (once per file, persisted)
 *   PT.pages()              pages that have a Properties table
 *   PT.plan('page name')    dry run, returns proposed rows, writes nothing
 *   PT.apply()              generate, resumable, returns {done, remaining}
 *   PT.audit()              verify output + report component-hygiene findings
 *
 * Why a named factory rather than a bare IIFE: a function can hand back its own
 * source via toString(), which is what lets the script cache itself. An IIFE
 * cannot, so the agent would have to re-transmit the whole file every session —
 * expensive, and unverifiable, since nothing downstream can tell a faithful
 * 33KB transcription from a subtly corrupted one.
 *
 * The load returns `sourceHash`. Compare it against `node scripts/hash.js`
 * before trusting a first paste: equal means the bytes that reached the file
 * are the bytes on disk. Whitespace is normalised out, so reformatting by the
 * engine is not a false alarm, while truncation and substitution still are.
 *
 * Nothing about a specific file is hardcoded. The scaffolding is discovered by
 * profile(); every row's content comes from the component's contract, read
 * live and loaded with PT.rows(). This script only draws.
 */
globalThis.__PT_FACTORY = function () {
  const PT = {};
  const CFG_KEY = 'pt.config.v2';
  const SCHEMA = 5; // bump when the config shape changes; forces a re-profile
  const QUEUE_KEY = 'pt.queue.v2';

  // A variant's name as its prop values, as the toolkit's one reader has it (tools/shared/names.js variantValues;
  // this runs in Figma, which imports nothing, so tests/test-properties-table.js holds this copy to that one).
  const variantValues = (name) => Object.fromEntries(String(name ?? '').split(/,\s*/).filter((p) => p.includes('=')).map((p) => { const i = p.indexOf('='); return [p.slice(0, i).trim(), p.slice(i + 1).trim()]; }));
  PT.variantValues = variantValues;

  // Resolve a component property id from its human-readable name. Ids carry a
  // "#0:7" suffix that changes whenever the library is republished; the prefix
  // does not. Never store or compare full ids.
  const pid = (node, name) => {
    const src = node.componentProperties || node.componentPropertyDefinitions || {};
    return Object.keys(src).find(k => k.split('#')[0].toLowerCase() === String(name).toLowerCase());
  };
  const nameOf = key => String(key).split('#')[0];
  // Pages may share a name. `refOf` is what plan() and applyPage() take back:
  // the name where it is the page's alone, else its id. `sayPage` is for reading.
  const sharedName = page => figma.root.children.filter(p => p.name === page.name).length > 1;
  const refOf = page => (sharedName(page) ? page.id : page.name);
  const sayPage = page => (sharedName(page) ? page.name + ' (' + page.id + ')' : page.name);
  // A title shows a component's name without its leading status marker, when the
  // config records one (`statusMarker`, set from the project's settings with
  // setConfig): the marker is a status, not part of the name. Without one,
  // names are shown as they stand.
  // The marker leads the name or follows the private prefix (`_🚧 Picker`, figma-standard rule 13).
  const shown = name => { const m = ((PT.config && PT.config()) || {}).statusMarker; const n = String(name); const at = m ? n.indexOf(m) : -1; return at >= 0 && !/[\p{L}\p{N}]/u.test(n.slice(0, at)) ? n.slice(0, at) + n.slice(at + m.length).trimStart() : n; };

  // A broken instance layer can throw "does not exist" on any read of its
  // children, name or parent, and one throw used to end a whole audit. Every
  // read of an arbitrary node goes through `safe`; what it cannot read it
  // skips and names, by layer id, in the public calls' `unstated.gaps`
  // (toolkit-standard §D 15).
  // Only "does not exist" is caught: any other error is a fault in this script
  // or in Figma, and swallowing it would name a healthy node as unreadable.
  let unread = new Map(), firstOfSlots = new Set(), skips = 0;
  const skip = (n, kind, e) => { skips++; unread.set(kind + ' ' + n.id, { at: n.id, kind, why: String(e && e.message || e) }); };
  // A value or a row the source states and nothing here can carry.
  const gap = (n, kind, why) => { unread.set(kind + ' ' + n.id + ' ' + why, { at: n.id, kind, why }); };
  // A page's own: the order where no component carries its name rests on a
  // rule, and a component its scan could not settle is a gap.
  const unstated = (ordered = []) => {
    const assisted = {};
    for (const o of ordered) if (o.primaryGuessed) (assisted['primary-by-order'] = assisted['primary-by-order'] || []).push(o.page);
    if (firstOfSlots.size) assisted['rows-slot-by-order'] = [...firstOfSlots];
    return { gaps: [...unread.values(), ...ordered.flatMap(o => o.unproven)], assisted };
  };
  const GONE = /does not exist/;
  const gone = e => GONE.test(String(e && e.message || e));
  const safe = (n, fn, fallback) => { try { return fn(); } catch (e) { if (!gone(e)) throw e; skip(n, 'layer', e); return fallback; } };
  const kids = n => safe(n, () => ('children' in n ? n.children : []), []);
  // Figma's own findAll throws as a whole when its traversal meets such a
  // layer, so the fallback is a walk that skips it.
  const walkAll = (node, test) => {
    const out = [];
    const step = (n) => { for (const c of kids(n)) { if (safe(c, () => test(c), false)) out.push(c); step(c); } };
    step(node);
    return out;
  };
  const descendants = (node, test) => {
    if (typeof node.findAll !== 'function') return [];
    try { return node.findAll(n => safe(n, () => test(n), false)); }
    catch (e) { if (!gone(e)) throw e; return walkAll(node, test); }
  };
  const firstSlot = (node, slotName) =>
    descendants(node, n => n.type === 'SLOT').find(n => !slotName || n.name === slotName);
  // The table's rows slot: of the slots with its name, the first whose rows
  // carry cells. A table can hold another slot of that name with none, and
  // writing or counting rows there is wrong. With no rows anywhere, an empty
  // slot of the name is the rows slot before one holding something else. Where
  // several fit alike, the first by order is taken and its table is said.
  const rowsSlot = (table, cfg) => {
    const named = descendants(table, n => n.type === 'SLOT' && n.name === cfg.rowsSlotName);
    const holding = named.filter(sl => kids(sl).some(r => safe(r, () => r.type, null) === 'INSTANCE' && cellsOf(r, cfg.cellTextProp).length));
    const empty = named.filter(sl => !kids(sl).length), fit = holding.length ? holding : empty.length ? empty : named;
    if (fit.length > 1) firstOfSlots.add(table.id);
    return fit[0];
  };

  // ---------------------------------------------------------------- discovery

  const componentsOn = (page) => {
    const out = [];
    const walk = (n) => {
      const type = safe(n, () => n.type, null);
      if (type === 'COMPONENT_SET') { out.push(n); return; }
      if (type === 'COMPONENT' && safe(n, () => !n.parent || n.parent.type !== 'COMPONENT_SET', false)) { out.push(n); return; }
      kids(n).forEach(walk);
    };
    walk(page);
    return out;
  };


  // A row is an instance holding several cell instances, each exposing exactly
  // one TEXT property. That shape is what we look for, rather than any name.
  //
  // Only the outermost matches count. A cell can itself contain an instance
  // that fits the same description, a badge or an icon with a label, and
  // counting that as a fifth column silently shifts every value one place to
  // the left. Depth is the difference between a column and a column's contents.
  const cellsOf = (row, textPropName) => {
    const hits = descendants(row, n => n.type === 'INSTANCE' && (
      textPropName ? pid(n, textPropName)
                   : Object.values(n.componentProperties || {}).filter(p => p.type === 'TEXT').length === 1
    ));
    const inside = (node, ancestor) => safe(node, () => {
      for (let p = node.parent; p; p = p.parent) if (p === ancestor) return true;
      return false;
    }, false);
    return hits.filter(h => !hits.some(other => other !== h && inside(h, other)));
  };


  // Candidates are found by shape, then scored. A documentation table recurs on
  // nearly every page and has a handful of columns; a data-table example on one
  // page can look identical structurally, so frequency and column count settle it.
  PT.detect = async (opts = {}) => {
    const budget = opts.budgetMs || 14000, started = Date.now();
    const candidates = new Map();
    let scanned = 0, truncated = false;

    for (const page of figma.root.children) {
      if (Date.now() - started > budget) { truncated = true; break; }
      await page.loadAsync();
      scanned++;
      let slots;
      try { slots = page.findAllWithCriteria({ types: ['SLOT'] }); }
      catch (e) { if (!gone(e)) throw e; slots = descendants(page, n => n.type === 'SLOT'); }

      const seenHere = new Set();
      for (const slot of slots) {
        if (!slot.children.length) continue;
        let node = slot, outer = null;
        while (node.parent) { if (node.parent.type === 'INSTANCE') outer = node.parent; node = node.parent; }
        if (!outer || seenHere.has(outer.name)) continue;
        const rows = slot.children.filter(r => r.type === 'INSTANCE');
        if (rows.length < 2) continue;
        const cells = cellsOf(rows[0]);
        if (cells.length < 3) continue;
        seenHere.add(outer.name);
        const rec = candidates.get(outer.name)
          || { name: outer.name, pages: new Set(), sample: outer, sampleSlot: slot, slotName: slot.name, cells: cells.length };
        rec.pages.add(page.id);
        candidates.set(outer.name, rec);
      }
    }

    const scored = [...candidates.values()].map(c => ({
      rec: c,
      pageCount: c.pages.size,
      score: c.pages.size * 10 + (c.cells >= 3 && c.cells <= 8 ? 20 : 0)
    })).sort((a, b) => b.score - a.score);
    const chosen = opts.table && scored.find(s => s.rec.name === opts.table);
    if (chosen) scored.splice(0, scored.length, chosen, ...scored.filter(s => s !== chosen));
    const none = { none: true, scannedPages: scanned, scanTruncated: truncated };
    if (!scored.length) return none;

    const best = scored[0].rec;
    const learned = figma.root.children.find(p => p.id === [...best.pages][0]);
    const inst = best.sample;
    const level = scored.filter(s => s.score === scored[0].score);
    if (level.length > 1 && !chosen) gap(inst, 'table', 'several kinds of table score the same: ' + level.map(s => s.rec.name).join(', ') + '. The first is taken; if it is another, PT.profile({ force: true, table: its name })');
    // The slot the scan measured, not the first of its name: a table can hold
    // another slot of that name with no cells in it.
    const slot = best.sampleSlot;
    const rows = slot.children.filter(r => r.type === 'INSTANCE');
    const cells = cellsOf(rows[0]);
    const textProp = Object.entries(cells[0].componentProperties).find(([, v]) => v.type === 'TEXT');
    if (!textProp) return none;
    // What a person chose is kept for the table they chose it on, no other.
    const keep = opts.keep && opts.keep.tableName === inst.name ? opts.keep : {};

    const main = await inst.getMainComponentAsync();
    const set = main && main.parent && main.parent.type === 'COMPONENT_SET' ? main.parent : null;

    // A cell may carry more than its text: a display variant, a swatch toggle.
    // Rows are grown by cloning an existing row, so anything a person set by
    // hand on the donor propagates. Record the cell component's own defaults
    // and restore them on write, so a property row always renders as plain text.
    let cellResetProps = [];
    const cellMain = await cells[0].getMainComponentAsync();
    const cellOwner = cellMain && cellMain.parent && cellMain.parent.type === 'COMPONENT_SET' ? cellMain.parent : cellMain;
    if (cellOwner) {
      cellResetProps = Object.entries(cellOwner.componentPropertyDefinitions || {})
        .filter(([, d]) => d.type === 'VARIANT' || d.type === 'BOOLEAN')
        .map(([k, d]) => ({ name: nameOf(k), type: d.type, value: d.defaultValue }));
    }

    // The title holds the documented component's name, so it is the one text whose
    // value is a component on the page the table was learned from. Without one it is
    // what a person named, or the only text left once the label's own is set aside.
    // Before a first profile no status marker is set, so a leading one (an emoji, a
    // symbol) is also read past here: `Time input` titles `🚧 Time input`.
    const names = componentsOn(learned).flatMap(c => [c.name, shown(c.name), c.name.replace(/^[\p{Extended_Pictographic}\p{So}\uFE0F\s]+/u, '')]).filter(Boolean);
    const boolsOf = n => Object.entries(n.componentProperties || {}).filter(([, v]) => v.type === 'BOOLEAN').map(([k]) => nameOf(k));
    const texts = inst.children.filter(c => c.type === 'INSTANCE').flatMap(n => Object.entries(n.componentProperties || {}).filter(([, v]) => v.type === 'TEXT').map(([k, v]) => ({ node: n, layer: n.name, property: nameOf(k), value: String(v.value) })));
    const named = texts.filter(x => names.includes(x.value));
    const asked = opts.title || keep.title;
    const told = asked ? texts.filter(x => x.layer === asked.layer && x.property === asked.property) : [];
    const rest = texts.filter(x => { const b = boolsOf(x.node); return !(b.length === 1 && x.property.toLowerCase().startsWith(b[0].toLowerCase())); });
    const only = list => list.length === 1 ? list[0] : null;
    const byValue = only(named) || only(named.filter(x => rest.includes(x)));
    const byName = !named.length && only(rest);
    const [found, foundBy] = told.length === 1 ? [told[0], 'person'] : byValue ? [byValue, 'value match'] : byName ? [byName, 'name heuristic'] : [null, null];
    // The title is found again by its layer and property, so two texts sharing both
    // cannot be told apart when a table is written, whichever is the title here.
    const shared = x => texts.some(y => y !== x && y.layer === x.layer && y.property === x.property);
    const title = found && !shared(found) ? found : null, titleResolvedBy = title && foundBy;
    const titleCandidates = !title && texts.length ? texts.map(x => ({ layer: x.layer, property: x.property, ...(shared(x) ? { shared: true } : {}) })) : null;
    if (titleCandidates) gap(texts[0].node, 'title property', 'which text is the title is not known: ' + titleCandidates.map(x => x.layer + ' / ' + x.property).join(', '));
    const titleNode = title && title.node;
    const others = title ? texts.filter(x => x.node === titleNode && x !== title) : [];

    // The empty state: the variant axis whose values split the variants with a
    // rows slot from those without, one value on each side. A slot no variant with
    // rows has may hold rows under another name, so that variant is not taken as empty.
    let emptyProp = null, emptyValue = null, filledValue = null, emptyCandidates = null;
    if (set) {
      const variants = set.children.map(v => ({ values: variantValues(v.name), has: !!firstSlot(v, slot.name), slots: descendants(v, n => n.type === 'SLOT').map(n => n.name) }));
      const known = new Set(variants.filter(v => v.has).flatMap(v => v.slots));
      const odd = variants.some(v => !v.has && v.slots.some(name => !known.has(name)));
      const axes = Object.entries(inst.componentProperties).filter(([, v]) => v.type === 'VARIANT').map(([key]) => key);
      const splits = odd ? [] : axes.map(key => {
        const side = has => [...new Set(variants.filter(v => v.has === has).map(v => v.values[key]))];
        return { key, filled: side(true), empty: side(false) };
      }).filter(a => a.filled.length === 1 && a.empty.length === 1 && a.filled[0] !== undefined && a.empty[0] !== undefined && a.filled[0] !== a.empty[0]);
      if (splits.length === 1) { emptyProp = splits[0].key; emptyValue = splits[0].empty[0]; filledValue = splits[0].filled[0]; }
      else if (axes.length) {
        emptyCandidates = axes;
        const e = keep.empty, at = value => variants.filter(v => v.values[e.emptyProp] === value);
        if (e && axes.includes(e.emptyProp) && at(e.emptyValue).length && at(e.filledValue).some(v => v.has)) ({ emptyProp, emptyValue, filledValue } = e);
        else if (variants.some(v => v.has) && variants.some(v => !v.has)) gap(inst, 'empty state', 'some variants of the table have no rows slot, and no one property has a single value for those and another for the rest: set emptyProp, emptyValue and filledValue with PT.setConfig');
      }
    }

    const cfg = {
      tableName: inst.name,
      ...(chosen ? { tableResolvedBy: 'person' } : {}),
      rowsSlotName: slot.name,
      columns: cells.length,
      cellTextProp: nameOf(textProp[0]),
      cellResetProps,
      titleNodeName: titleNode ? titleNode.name : null,
      titleTextProp: title ? title.property : null,
      titleResolvedBy,
      ...(titleCandidates ? { titleCandidates } : {}),
      labelTextProp: others.length === 1 ? others[0].property : null,
      labelBoolProp: null,
      emptyProp: emptyProp ? nameOf(emptyProp) : null,
      emptyValue, filledValue,
      ...(emptyCandidates ? { emptyCandidates } : {}),
      learnedFrom: sayPage(learned),
      seenOnPages: best.pages.size,
      scannedPages: scanned,
      scanTruncated: truncated,
      rejected: scored.slice(1, 4).map(s => s.rec.name + ' (' + s.pageCount + 'pp, ' + s.rec.cells + ' cells)')
    };

    if (titleNode) {
      // Nothing in the file says which boolean marks a subcomponent. The only one
      // is taken; of several, the one a person has set, else none.
      const bools = boolsOf(titleNode);
      cfg.labelBoolProp = bools.length === 1 ? bools[0] : bools.includes(keep.labelBoolProp) ? keep.labelBoolProp : null;
      if (bools.length > 1) cfg.labelBoolCandidates = bools;
      if (bools.length > 1 && !cfg.labelBoolProp) gap(titleNode, 'label property', 'the title has several booleans (' + bools.join(', ') + '): set the one that marks a subcomponent with PT.setConfig({ labelBoolProp })');
    }
    return cfg;
  };

  const storedConfig = () => { try { return JSON.parse(figma.root.getPluginData(CFG_KEY) || '{}'); } catch (e) { return {}; } };
  PT.config = () => {
    const cfg = storedConfig();
    // A config written by an older script may not mean what this one expects.
    // Discard it rather than acting on stale assumptions.
    return cfg.schema === SCHEMA ? cfg : null;
  };

  PT.profile = async (opts = {}) => {
    if (!opts.force) {
      const existing = PT.config();
      if (existing) return { cached: true, config: existing };
    }
    // A re-profile re-detects the scaffolding and keeps what the project set: the
    // status marker, the table and title a person named, and the label or empty state
    // where the config lists candidates: only then was it a person's choice.
    const prev = storedConfig();
    const same = prev.schema === SCHEMA;
    unread = new Map(); firstOfSlots = new Set();
    const wanted = opts.table || (same && prev.tableResolvedBy === 'person' ? prev.tableName : null);
    const cfg = await PT.detect({
      budgetMs: opts.budgetMs,
      table: wanted,
      title: opts.title,
      keep: same && {
        tableName: prev.tableName,
        title: prev.titleResolvedBy === 'person' ? { layer: prev.titleNodeName, property: prev.titleTextProp } : null,
        labelBoolProp: prev.labelBoolCandidates ? prev.labelBoolProp : null,
        empty: prev.emptyCandidates && prev.emptyProp ? { emptyProp: prev.emptyProp, emptyValue: prev.emptyValue, filledValue: prev.filledValue } : null
      }
    });
    const kept = PT.config() ? 'the stored config is unchanged' : 'nothing was stored';
    if (cfg.scanTruncated && (cfg.none || (wanted && cfg.tableName !== wanted))) return { error: 'The scan ran out of time after ' + cfg.scannedPages + ' of ' + figma.root.children.length + ' pages, before it met ' + (wanted ? 'the table "' + wanted + '"' : 'a properties table') + '; ' + kept + '. Run it again with a larger budgetMs (14000 by default; the bridge stops waiting at about 30000).' };
    if (cfg.none) return { error: 'No properties table found. Detection needs one table whose rows slot holds at least two row instances, each with at least three cells. Build one by hand, then re-profile.' };
    if (opts.table && cfg.tableName !== opts.table) return { error: 'No table is named "' + opts.table + '" among those found: ' + [cfg.tableName, ...cfg.rejected].join(', ') + '; ' + kept + '.' };
    cfg.schema = SCHEMA;
    if (prev.statusMarker) cfg.statusMarker = prev.statusMarker;
    const candidates = cfg.titleCandidates || [], distinct = candidates.filter(x => !x.shared);
    const call = 'PT.profile({ force: true' + (cfg.tableResolvedBy ? ', table: ' + JSON.stringify(cfg.tableName) : '');
    const nameTitle = [
      distinct.length && 'run ' + call + ', title: { layer, property } }) naming one of ' + distinct.map(x => x.layer + ' / ' + x.property).join(', '),
      distinct.length < candidates.length && 'rename the layers of the table\'s component that share the name ' + [...new Set(candidates.filter(x => x.shared).map(x => x.layer))].join(', ') + ', then run ' + call + ' })'
    ].filter(Boolean).join('; or, if it is another, ');
    // Seen on one page, its title naming no component there: what was found is
    // a component's own instance, not a documentation table. A file with no
    // properties table produced exactly this. Nothing is stored; PT.setConfig
    // stores it when a person has read it and says it is the table.
    if (cfg.seenOnPages === 1 && !['value match', 'person'].includes(cfg.titleResolvedBy)) {
      return { error: 'What was found on ' + cfg.learnedFrom + ' (' + cfg.tableName + ') is on one page and its title names no component there (a placeholder title, or none, reads the same), so it is probably not a properties table; ' + kept + '. Build one by hand and re-profile, or, if it is the table, ' + (cfg.titleCandidates ? nameTitle : 'run PT.setConfig(config)') + '.', config: cfg, unstated: unstated() };
    }
    // A title nobody can tell from its neighbour would be written over the wrong text.
    if (cfg.titleCandidates) return { error: 'Which text of ' + cfg.tableName + ' is its title is not known; ' + kept + '. Ask the person, then ' + nameTitle + '.', config: cfg, unstated: unstated() };
    figma.root.setPluginData(CFG_KEY, JSON.stringify(cfg));
    const said = unstated();
    if (cfg.titleResolvedBy === 'name heuristic') said.assisted['title-by-name'] = [cfg.titleTextProp];
    if (cfg.labelBoolProp && !cfg.labelBoolCandidates) said.assisted['label-by-only-boolean'] = [cfg.labelBoolProp];
    return { cached: false, config: cfg, unstated: said };
  };

  PT.setConfig = (patch) => {
    const { statusMarker } = storedConfig();
    const cfg = Object.assign(statusMarker ? { statusMarker } : {}, PT.config() || {}, patch);
    figma.root.setPluginData(CFG_KEY, JSON.stringify(cfg));
    return cfg;
  };

  // ------------------------------------------------------------- page reading

  const tablesOn = (page, cfg) => {
    let found;
    try { found = page.findAllWithCriteria({ types: ['INSTANCE'] }).filter(n => safe(n, () => n.name === cfg.tableName, false)); }
    catch (e) { if (!gone(e)) throw e; found = descendants(page, n => n.type === 'INSTANCE' && n.name === cfg.tableName); }
    // No shape-based fallback here on purpose. If the named table is absent the
    // page is skipped. Matching "anything table-shaped" would sooner or later
    // find a data-table example and overwrite its cells with property rows.
    return found;
  };

  // Which component a page is about is a judgement, so it is made from signals
  // that belong to Figma rather than to any one file's naming habits:
  //
  //   1. the page name, matched against the component name in full or against
  //      it followed by a separator, since files namespace differently
  //   2. containment: a component instantiated inside a sibling on the same
  //      page is a part of that sibling, whatever either of them is called
  //
  // Tree order breaks what remains, and among parts it is the author's own
  // arrangement, which is better evidence than anything inferable here. A file
  // that follows neither convention still gets a stable answer, and says so
  // through primaryGuessed.
  const norm = s => String(s).replace(/^[^\p{L}\p{N}]+/u, '').trim().toLowerCase();

  // A namespace is the page name followed by a separator, whatever that
  // separator happens to be: "Top bar / Modal", "Dropdown menu - Multiple
  // selection", "Sidebar (Primary)". Naming the separators a file may use would
  // be guessing, so any non-alphanumeric character counts, and the page name
  // must match in full to rule out a component that merely starts similarly.
  const owns = (page, comp) => {
    const target = norm(page.name);
    if (!target) return false;
    const name = norm(comp.name);
    if (name === target) return true;
    return name.startsWith(target) && /[^\p{L}\p{N}]/u.test(name.charAt(target.length));
  };

  // Every variant is scanned, not just one. A part is often swapped in by a
  // single variant and absent from the rest: an open state, a vertical layout,
  // a hug-width cell. Reading only the first variant silently demotes exactly
  // those parts, and they are the ones most worth documenting. The cost of
  // reading them all is small, because the budget is spent on resolving
  // instances rather than on walking the tree.
  //
  // The cap is divided across a set's variants rather than spent on the first,
  // so a component with many variants samples all of them instead of exhausting
  // its budget before it reaches the interesting ones.
  //
  // `used` is what the scan proved contained. `unfinished` says, by component,
  // why its instances were not all read: out of time, past the cap, or a layer
  // or main component Figma would not give. A component not in `used` is proved
  // no part only when every other component was read whole.
  const containedComponents = async (comps, opts = {}) => {
    const budgetMs = opts.budgetMs || 6000;
    const cap = opts.cap || 800;
    const started = Date.now();
    const own = new Set(comps.map(c => c.id));
    const used = new Set(), unfinished = new Map();
    for (const c of comps) {
      if (Date.now() - started > budgetMs) { unfinished.set(c.id, 'the scan ran out of time before ' + c.name); continue; }
      const before = skips;
      const variants = c.type === 'COMPONENT_SET' ? c.children : [c];
      const per = Math.max(20, Math.floor(cap / Math.max(1, variants.length)));
      const insts = [];
      for (const v of variants) {
        const found = descendants(v, n => n.type === 'INSTANCE');
        if (found.length > per) unfinished.set(c.id, 'the scan reads ' + per + ' instances a variant and ' + c.name + ' holds more');
        insts.push(...found.slice(0, per));
      }
      // a main that "does not exist" is a broken instance, named; any
      // other error ends the audit (it used to read as "no main component")
      const mains = await Promise.all(insts.map(i => i.getMainComponentAsync().catch(e => { if (!gone(e)) throw e; skip(i, 'main component', e); })));
      for (const [i, m] of mains.entries()) {
        if (m === null) skip(insts[i], 'main component', 'Figma returned no main component');
        if (!m) continue;
        const holder = m.parent && m.parent.type === 'COMPONENT_SET' ? m.parent : m;
        if (holder.id !== c.id && own.has(holder.id)) used.add(holder.id);
      }
      if (skips !== before && !unfinished.has(c.id)) unfinished.set(c.id, 'a layer or main component in ' + c.name + ' could not be read');
    }
    return { used, unfinished };
  };

  const orderComponents = async (page, comps, opts = {}) => {
    const { used, unfinished } = comps.length > 1 ? await containedComponents(comps, opts) : { used: new Set(), unfinished: new Map() };
    // true, false, or null where the scan proved neither
    const isSub = c => used.has(c.id) || ([...unfinished.keys()].some(id => id !== c.id) ? null : false);
    const unproven = comps.filter(c => isSub(c) === null).map(c => ({ at: c.id, kind: 'containment', why: 'whether ' + c.name + ' is a part of another component is not known: ' + [...unfinished].filter(([id]) => id !== c.id).map(([, why]) => why).join('; ') }));
    // Two signals, not three. An earlier version also demoted components Figma
    // hides from the assets panel, which sounded reasonable and turned out to
    // do nothing except reorder parts against the arrangement their author
    // chose. Containment already decides what leads; among parts, the file's
    // own order is better evidence than a naming convention.
    // The page's exact name comes before a name that starts with it.
    const rank = c => (norm(page.name) && norm(c.name) === norm(page.name) ? 0 : owns(page, c) ? 2 : 4) + (isSub(c) ? 1 : 0);
    const first = Math.min(...comps.map(rank));
    const ordered = comps
      .map((c, i) => ({ c, i, r: rank(c) }))
      .sort((a, b) => a.r - b.r || a.i - b.i)
      .map(x => x.c);
    // A miss means nothing on the page carries the page's name, or several do
    // alike, so the primary rests on the weaker signals alone. Usually right, but it also catches a
    // page name and a component name that have drifted apart, which is worth
    // fixing at source.
    return {
      ordered,
      isSub,
      unproven,
      primaryGuessed: first > 3 || comps.filter(c => rank(c) === first).length > 1,
      containmentScanned: !unproven.length
    };
  };

  // ------------------------------------------------------------- row content

  // The rows come from the component's contract, derived from the snapshot
  // plugin's own walk of the open file (tools/component-contract/contract-rows.mjs
  // --live, through the audit service): the one reader of a Figma file, run now
  // rather than read from the store, and never this script. PT.rows() keeps them in the
  // document's plugin data, one entry per component under its key alone
  // (a name can be another component's), so a resumable apply() finds them on
  // every later call.
  const ROWS_KEY = 'pt.rows.v1:';
  PT.rows = (map) => {
    let n = 0;
    const gaps = [];
    for (const [id, e] of Object.entries(map || {})) {
      if (!e.key) { gaps.push({ at: id, kind: 'rows', why: 'the rows of ' + (e.name || id) + ' carry no component key, so they were not stored' }); continue; }
      figma.root.setPluginData(ROWS_KEY + e.key, JSON.stringify({ name: e.name, key: e.key, rows: e.rows }));
      n++;
    }
    return { loaded: n, unstated: { gaps, assisted: {} } };
  };
  const rowsFor = (comp) => {
    const s = comp.key && figma.root.getPluginData(ROWS_KEY + comp.key);
    return s ? JSON.parse(s).rows : null;
  };
  // A table's title layer and what it says: { node, title }, either null. The layer
  // is the one with the profile's name and property; two of them are a gap.
  const titleOf = (t, cfg) => {
    const is = n => n.type === 'INSTANCE' && n.name === cfg.titleNodeName;
    const direct = kids(t).filter(c => safe(c, () => is(c), false));
    const layers = direct.length ? direct : descendants(t, is);
    const holding = layers.filter(n => pid(n, cfg.titleTextProp));
    if (holding.length > 1) { gap(t, 'title', holding.length + ' layers of this table are named "' + cfg.titleNodeName + '" with a property "' + cfg.titleTextProp + '": rename the one that is not the title'); return { node: null, title: null, shared: true }; }
    const node = holding[0] || layers[0] || null;
    const tk = node && pid(node, cfg.titleTextProp);
    return { node, title: tk ? node.componentProperties[tk].value : null };
  };
  // A component with no rows loaded is not drawn from the file instead: the page waits for its rows
  // (tools/component-contract/contract-rows.mjs --live, then PT.rows).
  const waiting = (prep, pageName) => {
    const missing = prep.comps.filter(c => !rowsFor(c));
    if (!missing.length) return null;
    for (const c of missing) gap(c, 'rows', 'no rows loaded for the key of ' + c.name);
    return { page: pageName, skipped: 'no rows loaded for ' + missing.map(c => c.name).join(', ') + ': run contract-rows.mjs --live for the page ' + prep.page.name + ', then PT.rows()', unstated: unstated([{ ...prep, page: pageName }]) };
  };

  // ------------------------------------------------------------------ writing

  const loadFonts = async (node) => {
    const seen = new Set();
    for (const t of descendants(node, n => n.type === 'TEXT')) {
      const key = JSON.stringify(t.fontName);
      if (t.fontName && t.fontName.family && !seen.has(key)) { seen.add(key); await figma.loadFontAsync(t.fontName); }
    }
  };

  // Write only what differs. Setting a VARIANT property rebuilds the instance
  // subtree even when the value is unchanged, which on a page with several
  // tables costs more than everything else combined. Skipping unchanged values
  // also makes a re-run over an already-correct file effectively free, so the
  // script is safe to run repeatedly.
  const setIfChanged = (node, key, value) => {
    if (!key) return 0;
    const current = node.componentProperties[key];
    if (current && String(current.value) === String(value)) return 0;
    node.setProperties({ [key]: value });
    return 1;
  };

  // Returns the writes made and the rows whose every value has its cell. A value
  // with nothing to carry it is a gap, never dropped in silence.
  const noLabelProp = (name, cfg) => 'the label of ' + name + ' is not known to be any of ' + cfg.labelBoolCandidates.join(', ') + ': set it with PT.setConfig({ labelBoolProp })';
  const writeTable = async (table, comp, isSub, rows, cfg, donor) => {
    let writes = 0;
    let fontsLoaded = false;
    const ensureFonts = async () => { if (!fontsLoaded) { await loadFonts(table); fontsLoaded = true; } };

    if (cfg.emptyProp) {
      // Empty state before any row work: trimming rows to zero would otherwise
      // leave exactly the blank table the empty variant exists to prevent.
      const ek = pid(table, cfg.emptyProp);
      if (!ek) gap(table, 'empty state', 'the table of ' + comp.name + ' has no property "' + cfg.emptyProp + '"');
      writes += setIfChanged(table, ek, rows.length ? cfg.filledValue : cfg.emptyValue);
    } else if (!rows.length) gap(table, 'empty state', comp.name + ' has no properties and no empty variant of the table is known, so what the table shows is left');

    if (cfg.titleNodeName && cfg.titleTextProp) {
      const { node: titleNode } = titleOf(table, cfg);
      if (titleNode) {
        const tk = pid(titleNode, cfg.titleTextProp);
        if (!tk) gap(titleNode, 'title', 'the title of ' + comp.name + ' has no property "' + cfg.titleTextProp + '"');
        if (tk && String(titleNode.componentProperties[tk].value) !== shown(comp.name)) await ensureFonts();
        writes += setIfChanged(titleNode, tk, shown(comp.name));
        // null: containment was not proved and no table here was this component's
        // alone, so the label stays as it is, whichever component it was written for
        const lk = cfg.labelBoolProp && pid(titleNode, cfg.labelBoolProp);
        if (cfg.labelBoolProp && !lk) gap(titleNode, 'label', 'the title of ' + comp.name + ' has no property "' + cfg.labelBoolProp + '"');
        else if (lk && isSub === null) gap(titleNode, 'label', 'whether ' + comp.name + ' is a subcomponent is not known, and no table was its alone: the label is left as this table had it');
        else if (lk) writes += setIfChanged(titleNode, lk, isSub);
        else if (cfg.labelBoolCandidates) gap(titleNode, 'label', noLabelProp(comp.name, cfg));
      } else {
        const why = 'the table of ' + comp.name + ' has no layer "' + cfg.titleNodeName + '"';
        gap(table, 'title', why);
        if (cfg.labelBoolProp && isSub !== null) gap(table, 'label', why);
      }
    } else gap(table, 'title', 'the profile found no title layer, so the title of ' + comp.name + ' is not written');

    if (!rows.length) return { writes, drawn: 0 };
    // Named only. A table's header row can itself be built on a slot, and the
    // header sits above the rows, so an unnamed fallback finds the wrong one
    // and writes property rows over the column headings.
    const slot = rowsSlot(table, cfg);
    if (!slot) { gap(table, 'rows slot', 'the table of ' + comp.name + ' has no slot "' + cfg.rowsSlotName + '", so none of its rows is written'); return { writes, drawn: 0 }; }

    if (slot.children.length !== rows.length) {
      await ensureFonts();
      while (slot.children.length < rows.length) {
        const source = slot.children[0] || donor;
        if (!source) break;
        slot.appendChild(source.clone());
        writes++;
      }
      while (slot.children.length > rows.length) { slot.children[slot.children.length - 1].remove(); writes++; }
    }

    const plan = rows.map((row, i) => {
      const target = slot.children[i];
      const cells = target ? cellsOf(target, cfg.cellTextProp) : [];
      return row.values.map((val, j) => {
        const cell = cells[j];
        const key = cell && pid(cell, cfg.cellTextProp);
        if (!key) {
          gap(target || slot, 'value', comp.name + ', row ' + (i + 1) + ' (' + row.values[0] + '), value ' + (j + 1) + ' "' + val + '": ' + (target ? 'the row has no cell for it' : 'the table has no such row and none to copy'));
          return null;
        }
        const changed = String(cell.componentProperties[key].value) !== String(val);
        const resets = (cfg.cellResetProps || []).map(r => {
          const k = pid(cell, r.name);
          if (!k) return null;
          const cv = cell.componentProperties[k];
          return cv && String(cv.value) !== String(r.value) ? { k, v: r.value } : null;
        }).filter(Boolean);
        return { cell, key, val, changed, resets };
      });
    });
    if (plan.some(r => r.some(c => c && c.changed))) await ensureFonts();
    for (const row of plan) {
      for (const c of row) {
        if (!c) continue;
        if (c.changed) { c.cell.setProperties({ [c.key]: c.val }); writes++; }
        for (const r of c.resets) { c.cell.setProperties({ [r.k]: r.v }); writes++; }
      }
    }
    return { writes, drawn: plan.filter(r => r.every(Boolean)).length };
  };

  // ------------------------------------------------------------- entry points

  // `pageName` is a page's name or its id. A name several pages share picks none
  // of them: each is a gap, and its id names it.
  const preparePage = async (pageName, cfg) => {
    const byId = figma.root.children.find(p => p.id === pageName);
    const named = byId ? [byId] : figma.root.children.filter(p => p.name === pageName);
    if (!named.length) return { page: pageName, skipped: 'no such page' };
    if (named.length > 1) {
      for (const p of named) gap(p, 'page', named.length + ' pages are named ' + pageName);
      return { page: pageName, skipped: named.length + ' pages have this name: pass the id of one, ' + named.map(p => p.id).join(' or '), unstated: unstated() };
    }
    const page = named[0];
    await page.loadAsync();
    const tables = tablesOn(page, cfg);
    if (!tables.length) return { page: pageName, skipped: 'no properties table' };
    const comps = componentsOn(page);
    if (!comps.length) return { page: pageName, skipped: 'no components' };
    const ord = await orderComponents(page, comps);
    // A table is labelled a subcomponent because something on the page contains
    // it, not because it is second in a list. Sibling families sit side by side
    // as peers and none of them is a part of another.
    return {
      page, tables, comps: ord.ordered, isSub: ord.isSub, unproven: ord.unproven,
      primaryGuessed: ord.primaryGuessed,
      containmentScanned: ord.containmentScanned
    };
  };

  PT.pages = async () => {
    const cfg = PT.config();
    if (!cfg) return { error: 'Run PT.profile() first.' };
    const out = [];
    for (const page of figma.root.children) {
      await page.loadAsync();
      if (tablesOn(page, cfg).length) out.push(refOf(page));
    }
    return out;
  };

  PT.plan = async (pageName) => {
    const cfg = PT.config();
    if (!cfg) return { error: 'Run PT.profile() first.' };
    unread = new Map(); firstOfSlots = new Set();
    const prep = await preparePage(pageName, cfg);
    if (prep.skipped) return prep;
    const wait = waiting(prep, pageName);
    if (wait) return wait;
    return {
      page: pageName,
      primaryGuessed: prep.primaryGuessed,
      containmentScanned: prep.containmentScanned,
      unstated: unstated([{ ...prep, page: pageName }]),
      tables: prep.comps.map(comp => ({
        component: comp.name,
        subcomponent: prep.isSub(comp),
        rows: rowsFor(comp)
      }))
    };
  };

  PT.applyPage = async (pageName) => {
    const cfg = PT.config();
    if (!cfg) return { error: 'Run PT.profile() first.' };
    unread = new Map(); firstOfSlots = new Set();
    const prep = await preparePage(pageName, cfg);
    if (prep.skipped) return prep;
    const wait = waiting(prep, pageName);
    if (wait) return wait;
    const { page, comps } = prep;
    let tables = prep.tables;
    const section = tables[0].parent;
    // The tables are filled in the components' order, whichever component each
    // showed before. A label containment does not settle is carried from the one
    // table that showed the component, read before any table changes.
    const labels = tables.map(t => {
      const { node, title, shared } = titleOf(t, cfg);
      const lk = node && cfg.labelBoolProp && pid(node, cfg.labelBoolProp);
      return { title, shared, label: lk ? node.componentProperties[lk].value === true : null };
    });
    // Rows under a title that cannot be written would sit under another component's name.
    if (labels.some(l => l.shared)) return { page: pageName, skipped: 'a table has two title layers of one name: rename the one that is not the title, then run it again', unstated: unstated([{ ...prep, page: pageName }]) };
    const labelOf = (comp) => {
      const own = labels.filter(l => l.title !== null && shown(l.title) === shown(comp.name));
      return own.length === 1 && comps.filter(c => shown(c.name) === shown(comp.name)).length === 1 ? own[0].label : null;
    };

    while (tables.length < comps.length) {
      const clone = tables[0].clone();
      section.appendChild(clone);
      tables.push(clone);
    }
    while (tables.length > comps.length) tables.pop().remove();

    // A row is grown by cloning one that already exists. A page whose table is
    // currently in its empty state has none to clone, and switching it to the
    // filled state produces an empty slot rather than a template row, so
    // without a donor from elsewhere the page would silently gain a filled
    // table with no rows in it.
    let donor = tables
      .map(t => rowsSlot(t, cfg))
      .filter(s => s && s.children.length)
      .map(s => s.children[0])[0];

    if (!donor) {
      for (const other of figma.root.children) {
        if (other.id === page.id) continue;
        await other.loadAsync();
        donor = tablesOn(other, cfg)
          .map(t => rowsSlot(t, cfg))
          .filter(s => s && s.children.length)
          .map(s => s.children[0])[0];
        if (donor) break;
      }
    }

    const report = [];
    for (let i = 0; i < comps.length; i++) {
      const rows = rowsFor(comps[i]);
      const sub = prep.isSub(comps[i]);
      const { writes, drawn } = await writeTable(tables[i], comps[i], sub === null ? labelOf(comps[i]) : sub, rows, cfg, donor);
      report.push({
        component: comps[i].name,
        subcomponent: sub,
        rows: drawn,
        writes,
        notes: rows.filter(r => r.values[3] !== '-').map(r => r.values[0] + ': ' + r.values[3])
      });
    }
    return { page: pageName, primaryGuessed: prep.primaryGuessed, containmentScanned: prep.containmentScanned, tables: report, unstated: unstated([{ ...prep, page: pageName }]) };
  };

  // Resumable so a long file can't be lost to an execution timeout.
  PT.apply = async (opts = {}) => {
    const cfg = PT.config();
    if (!cfg) return { error: 'Run PT.profile() first.' };
    const budget = opts.budgetMs || 9000;
    const started = Date.now();

    let queue;
    if (opts.pages) queue = opts.pages.slice();
    else {
      // A name in a run saved by an earlier version stands for every page that
      // has it. A finished run saved an empty list: nothing is left to resume.
      const saved = opts.restart ? [] : JSON.parse(figma.root.getPluginData(QUEUE_KEY) || '[]');
      queue = [...new Set(saved.flatMap(s => { const named = figma.root.children.filter(p => p.name === s); return named.length ? named.map(refOf) : [s]; }))];
      if (!queue.length) queue = await PT.pages();
    }

    const done = [];
    while (queue.length && Date.now() - started < budget) {
      const name = queue.shift();
      try { done.push(await PT.applyPage(name)); }
      catch (e) { done.push({ page: name, error: String(e && e.message || e) }); }
    }
    // Only a full-file run owns the saved queue. An ad-hoc page list is a
    // one-off and must not overwrite a resumable run that is half finished.
    if (!opts.pages) figma.root.setPluginData(QUEUE_KEY, JSON.stringify(queue));
    return {
      done: queue.length === 0,
      processed: done.length,
      remaining: queue.length,
      results: done.map(r => ({
        page: r.page,
        skipped: r.skipped,
        error: r.error,
        tables: r.tables && r.tables.map(t => t.component + ' (' + t.rows + ')'),
        notes: r.tables ? [].concat(...r.tables.map(t => t.notes || [])) : undefined
      })),
      unstated: done.reduce((all, { unstated: u }) => {
        if (!u) return all;
        all.gaps.push(...u.gaps);
        for (const k of Object.keys(u.assisted)) all.assisted[k] = [...(all.assisted[k] || []), ...u.assisted[k]];
        return all;
      }, { gaps: [], assisted: {} })
    };
  };

  // opts.labels: also hold each table's subcomponent label to containment, as plan() would
  // set it (a containment scan per page, so off by default: the check before a first apply()
  // over a file documented by hand asks for it).
  PT.audit = async (opts = {}) => {
    const cfg = PT.config();
    if (!cfg) return { error: 'Run PT.profile() first.' };
    unread = new Map(); firstOfSlots = new Set();
    const problems = [], orderDisagreements = [], labelsUnchecked = [], ordered = [];
    let pages = 0, tables = 0, rows = 0;

    for (const page of figma.root.children) {
      await page.loadAsync();
      const found = tablesOn(page, cfg);
      const comps = componentsOn(page);

      for (const comp of comps) {
        if (comp.type !== 'COMPONENT_SET') continue;
        const defs = comp.componentPropertyDefinitions || {};
        const vmap = comp.children.map(v => variantValues(v.name));
        for (const [k, d] of Object.entries(defs)) {
          if (d.type !== 'VARIANT') continue;
          const api = d.variantOptions || [];
          const canvas = [];
          for (const m of vmap) { const v = m[k]; if (v && !canvas.includes(v)) canvas.push(v); }
          if (canvas.join() !== api.join()) {
            orderDisagreements.push({ component: comp.name, axis: k, stored: api.join('/'), grid: canvas.join('/') });
          }
        }
      }

      if (!found.length) continue;
      pages++;
      tables += found.length;
      const at = sayPage(page);
      const ord = opts.labels && cfg.labelBoolProp ? await orderComponents(page, comps) : null;
      if (ord) ordered.push({ unproven: ord.unproven });
      const unset = opts.labels && !cfg.labelBoolProp && cfg.labelBoolCandidates;
      if (unset || (ord && !ord.containmentScanned)) labelsUnchecked.push(refOf(page));
      for (const name of new Set(comps.map(c => shown(c.name)))) {
        const has = found.filter(t => { const { title } = titleOf(t, cfg); return title !== null && shown(title) === name; }).length;
        const needs = comps.filter(c => shown(c.name) === name).length;
        if (!has) problems.push(at + ': no table is titled ' + name);
        else if (has < needs) problems.push(at + ': ' + has + ' of the ' + needs + ' components named ' + name + ' have a table');
      }
      if (found.length !== comps.length) {
        problems.push(at + ': ' + found.length + ' tables vs ' + comps.length + ' components');
      }
      for (const t of found) {
        const { node: titleNode, title, shared } = titleOf(t, cfg);
        // The title is all a table says of its component: where several share it,
        // which one the table shows is not known, so its label and rows are not checked.
        const sharing = title ? comps.filter(c => shown(c.name) === title) : [];
        const comp = sharing.length === 1 ? sharing[0] : null;
        if (sharing.length > 1) gap(t, 'component', sharing.length + ' components on ' + at + ' are named ' + title + ': the label and rows of this table are not checked');
        if (shared) problems.push(at + ': table with two title layers of one name');
        else if (!title) problems.push(at + ': table with no title');
        else if (comps.some(c => c.name === title && shown(c.name) !== title)) problems.push(at + ': title "' + title + '" carries the status marker');
        else if (!sharing.length) problems.push(at + ': title "' + title + '" matches no component');

        if (unset && titleNode) gap(titleNode, 'label', noLabelProp(title, cfg));
        if (ord && titleNode) {
          const lk = pid(titleNode, cfg.labelBoolProp);
          if (lk && comp) {
            const has = titleNode.componentProperties[lk].value === true, want = ord.isSub(comp);
            if (want !== null && has !== want) problems.push(at + '/' + title + ': labelled ' + (has ? 'a subcomponent' : 'a component') + ', but containment makes it ' + (want ? 'a subcomponent' : 'a component'));
          }
        }

        const ek = cfg.emptyProp && pid(t, cfg.emptyProp);
        const isEmpty = ek ? t.componentProperties[ek].value === cfg.emptyValue : false;
        const slot = rowsSlot(t, cfg);
        const n = isEmpty ? 0 : (slot ? kids(slot).length : -1);
        rows += Math.max(0, n);
        if (!isEmpty && n === 0) problems.push(at + '/' + title + ': empty table not using the empty variant');
        // The rows must name the properties the component's contract holds: a
        // renamed property leaves a well-formed table that no other check sees.
        const stored = comp && rowsFor(comp);
        if (comp && slot && !isEmpty && !stored) problems.push(at + '/' + title + ': no rows loaded to compare with; run contract-rows.mjs --live for the page ' + page.name + ', then PT.rows()');
        if (stored && slot && !isEmpty) {
          const want = stored.map(r => r.values[0]);
          const have = kids(slot).map(r => { const c = cellsOf(r, cfg.cellTextProp)[0]; const k = c && pid(c, cfg.cellTextProp); return k ? String(c.componentProperties[k].value) : null; }).filter(Boolean);
          const missing = want.filter(x => !have.includes(x)), extra = have.filter(x => !want.includes(x));
          if (missing.length || extra.length) problems.push(at + '/' + title + ': rows do not match the properties' + (missing.length ? '; missing ' + missing.join(', ') : '') + (extra.length ? '; stale ' + extra.join(', ') : ''));
        }
      }
    }
    return opts.labels ? { pages, tables, rows, problems, orderDisagreements, labelsUnchecked, unstated: unstated(ordered) } : { pages, tables, rows, problems, orderDisagreements, unstated: unstated() };
  };

  globalThis.PT = PT;
  return PT;
};

// Integrity hash over the factory's own source, whitespace removed. Both this
// and `node scripts/hash.js` compute it the same way, so the two can be
// compared across the paste. FNV-1a: short, dependency-free, and enough to
// catch truncation or a mangled line — this guards a transcription, not an
// adversary.
globalThis.__PT_HASH = (function () {
  // Shared implementation, pasted into three skills (figma-doc-generator's docgen.js, figma-properties-table's
  // properties-table.js and figma-components-audit's probes.js), which run in Figma's sandbox, where nothing is
  // imported; tools/toolkit-check/test-paste-hash.mjs holds the three to one answer.
  // Hash the CODE, not the prose. Comments are 6,667 of the 24,330 characters
  // an agent must transcribe exactly, and none of them execute; counting them
  // made the gate reject functionally correct pastes over a reworded sentence.
  // A state machine rather than a regex, because a regex cannot tell a comment
  // from "//" inside a string or a slash inside a regex literal.
  function stripComments(src) {
    var s = String(src), out = '', i = 0, n = s.length, j;
    var tpl = [], depth = 0; // the brace depth at each open `${`, innermost last
    var regexAfter = /[(,=:[!&|?{};+\-*%<>~^]$/;
    var kw = /(^|[^\w$])(return|typeof|case|in|of|delete|void|throw|new|else|do)$/;
    while (i < n) {
      var c = s.charAt(i), d = s.charAt(i + 1);
      if (c === '/' && d === '/') { while (i < n && s.charAt(i) !== '\n') i++; continue; }
      if (c === '/' && d === '*') { j = s.indexOf('*/', i + 2); i = j < 0 ? n : j + 2; out += ' '; continue; }
      if (c === '"' || c === "'") {
        j = i + 1; while (j < n && s.charAt(j) !== c) { if (s.charAt(j) === '\\') j++; j++; }
        out += s.slice(i, j + 1); i = j + 1; continue;
      }
      // a template literal, and its text again after each `${…}` closes, so a `//` in either is kept
      if (c === '`' || (c === '}' && tpl.length && tpl[tpl.length - 1] === depth)) {
        if (c === '}') tpl.pop();
        j = i + 1;
        while (j < n && s.charAt(j) !== '`') {
          if (s.charAt(j) === '\\') { j += 2; continue; }
          if (s.charAt(j) === '$' && s.charAt(j + 1) === '{') { tpl.push(depth); j += 2; break; }
          j++;
        }
        var closed = s.charAt(j) === '`';
        out += s.slice(i, closed ? j + 1 : j); i = closed ? j + 1 : j;
        continue;
      }
      // a slash opens a regex after an operator or a keyword (`return /x/`), and is division after a value
      if (c === '/') {
        var before = out.replace(/\s+$/, '');
        if (before === '' || regexAfter.test(before) || kw.test(before)) {
          j = i + 1; var cls = false;
          while (j < n) {
            var r = s.charAt(j);
            if (r === '\\') { j += 2; continue; }
            if (r === '[') cls = true; else if (r === ']') cls = false;
            else if (r === '/' && !cls) break;
            j++;
          }
          j++; while (j < n && /[a-z]/i.test(s.charAt(j))) j++;
          out += s.slice(i, j); i = j; continue;
        }
      }
      if (c === '{') depth++;
      if (c === '}') depth--;
      out += c; i++;
    }
    return out;
  }
  globalThis.__PT_STRIP = stripComments;
  return function (s) {
    var h = 0x811c9dc5;
    var t = stripComments(s).replace(/\s+/g, '');
    for (var i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
    return ('0000000' + h.toString(16)).slice(-8);
  };
})();

// node loads this file to compute the expected hash; only Figma runs it.
if (typeof figma !== 'undefined') {
  globalThis.__PT_FACTORY();
  var __src = globalThis.__PT_FACTORY.toString();
  var __h = globalThis.__PT_HASH(__src);
  // Caching is what removes the repeat paste. It also introduces the one
  // failure it must not have — a corrupt source cached and reused forever.
  // So the gate is here, BEFORE the write: set globalThis.__PT_EXPECT to the
  // hash from `node scripts/hash.js` at the top of the paste and a mismatched
  // transcription is refused rather than persisted. Returning the hash for the
  // caller to eyeball is not enough; by then it would already be cached.
  globalThis.__PT_CACHED = (!globalThis.__PT_EXPECT || globalThis.__PT_EXPECT === __h);
  if (globalThis.__PT_CACHED) figma.root.setPluginData('pt.src.v1', __src);
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { factory: globalThis.__PT_FACTORY, hash: globalThis.__PT_HASH };
}

if (typeof figma !== 'undefined') {
  return {
    ready: true,
    cachedSource: globalThis.__PT_CACHED,
    expected: globalThis.__PT_EXPECT || '(none given — set __PT_EXPECT to gate the cache)',
    sourceHash: globalThis.__PT_HASH(globalThis.__PT_FACTORY.toString()),
    sourceBytes: globalThis.__PT_FACTORY.toString().length,
    // Same schema check PT.config() applies, so this never reports a config the
    // script has already decided to discard.
    config: PT.config(),
    next: globalThis.__PT_CACHED ? 'Cached. PT.profile() if config is null, PT.plan(page) to review.' : 'REFUSED — sourceHash does not match __PT_EXPECT; the paste is corrupt. Re-paste, do not proceed.'
      + ' Full sequence: Then PT.profile() if config is null, PT.plan(page) to review, PT.apply() until done.'
  };
}
