// Adoption score — v0.8.38 · skill-standard v1.9.0
// @ts-check
// A widget that scores how closely a file's screens use its design system: system components, detaches, colour,
// spacing and text styles. The scan is figma-components-audit's composed-frame check, copied in below by sync.mjs.
// Data stored: the token in clientStorage (this machine); in synced state the last run (with the libraries it found),
// the libraries unticked on the card, and the libraries added by link.

/* adoption-score generated start — written by plugins/adoption-score/sync.mjs from skills/figma-components-audit/scripts/probes.js and tools/shared/overrides.mjs; never edit by hand */
const FCA_FACTORY = function () {
  const FCA = {};
  const isArr = Array.isArray;

  // ---- integrity hash ---------------------------------------------------
  // Comment-stripped and whitespace-insensitive: a reworded comment or a
  // reflowed paste cannot reject identical code, and a paste may drop its
  // comments to shrink. A changed token anywhere still changes the hash.
  FCA.stripComments = function (src) {
    let out = "", i = 0, prev = "";
    const tpl = []; // brace depth at each open `${`, innermost last
    let depth = 0;
    const regexAfter = /[(,=:[!&|?{};+\-*%<>~^]$/;
    const kw = /(^|[^\w$])(return|typeof|case|in|of|delete|void|throw|new|else|do)$/;
    while (i < src.length) {
      const c = src[i], d = src[i + 1];
      if (c === "/" && d === "/") { while (i < src.length && src[i] !== "\n") i++; continue; }
      if (c === "/" && d === "*") { const e = src.indexOf("*/", i + 2); i = e < 0 ? src.length : e + 2; out += " "; continue; }
      if (c === "'" || c === '"') {
        let j = i + 1; while (j < src.length && src[j] !== c) { if (src[j] === "\\") j++; j++; }
        out += src.slice(i, j + 1); i = j + 1; prev = c; continue;
      }
      if (c === "`" || (c === "}" && tpl.length && tpl[tpl.length - 1] === depth)) {
        if (c === "}") tpl.pop();
        let j = i + 1;
        while (j < src.length && src[j] !== "`") {
          if (src[j] === "\\") { j += 2; continue; }
          if (src[j] === "$" && src[j + 1] === "{") { tpl.push(depth); j += 2; break; }
          j++;
        }
        const closed = src[j] === "`";
        out += src.slice(i, closed ? j + 1 : j); i = closed ? j + 1 : j; prev = "`";
        continue;
      }
      if (c === "/") {
        const before = out.replace(/\s+$/, "");
        if (before === "" || regexAfter.test(before) || kw.test(before)) {
          let j = i + 1, cls = false;
          while (j < src.length) {
            const ch = src[j];
            if (ch === "\\") { j += 2; continue; }
            if (ch === "[") cls = true; else if (ch === "]") cls = false;
            else if (ch === "/" && !cls) break;
            j++;
          }
          j++; while (j < src.length && /[a-z]/i.test(src[j])) j++;
          out += src.slice(i, j); i = j; prev = "/"; continue;
        }
      }
      if (c === "{") depth++;
      if (c === "}") depth--;
      out += c; i++; if (!/\s/.test(c)) prev = c;
    }
    return out;
  };
  FCA.srcHash = function (src) {
    const s = FCA.stripComments(src).replace(/\s+/g, "");
    let h = 0x811c9dc5;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
    return ("0000000" + h.toString(16)).slice(-8);
  };

  // ---- shared -----------------------------------------------------------
  // A plain COMPONENT's `children` are its LAYERS, not its variants. Iterating
  // them as a variant list mis-walks the tree and mislabels every finding —
  // the bug the old §3.8 carried, and §3.7a–c carried it too.
  FCA.variantsOf = (set) => (set.type === "COMPONENT_SET" ? set.children : [set]);
  // A variant's name as its prop values: the toolkit's one reader (tools/shared/names.js), a copy
  // because Figma imports nothing, held to it character for character by tools/shared/test-names.mjs.
  const variantValues = (name) => Object.fromEntries(String(name ?? '').split(/,\s*/).filter((p) => p.includes('=')).map((p) => { const i = p.indexOf('='); return [p.slice(0, i).trim(), p.slice(i + 1).trim()]; }));
  FCA.parseVariant = variantValues;
  const axesOf = (defs) => Object.entries(defs || {}).filter(([, v]) => v.type === "VARIANT")
    .map(([k, v]) => ({ name: k, options: v.variantOptions || [] }));

  // ---- §0.5 discovery: pure halves --------------------------------------
  FCA.numericScales = (names) => {
    const groups = {};
    for (const n of names) { const top = n.split("/")[0]; (groups[top] = groups[top] || []).push(n); }
    return Object.fromEntries(Object.entries(groups).filter(([g]) => /spacing|radius|stroke|opacity|size|font/i.test(g)));
  };
  FCA.colourRoles = (names) => {
    const roles = new Set();
    for (const n of names) if (/colou?r|state/i.test(n)) roles.add(n.split("/").slice(0, 2).join("/"));
    return [...roles].sort();
  };
  // A local collection is legitimate; only a DEFAULT NAME is a finding. Mode
  // names are not (invisible at one mode).
  FCA.isDefaultCollectionName = (name) => /^Collection \d+$/.test(name);

  // ---- §1 variant schema ------------------------------------------------
  // Axis names and the state vocabulary are the project's, from its settings:
  // opts.stateAxis, opts.states (the recorded order), opts.disabledAxis,
  // opts.firstAxis. A missing one SKIPS its check — the prose this replaced
  // hard-coded one library's State/Rest/Focus/Hover/Press/Loading, which a
  // touch-first library (no Hover) would have failed wholesale.
  FCA.schemaFindings = (defs, opts) => {
    opts = opts || {};
    const axes = axesOf(defs), findings = [], S = opts.stateAxis;
    // Axis order and a True/False axis's default-first order are the scanner's
    // (audit.js "schema|axis-order|", "schema|bool-default|"), which runs from the
    // dashboard as well as a session; a second copy here drifted from it.
    for (const a of axes) if (a.options.length === 1)
      findings.push('axis "' + a.name + '" has a single option ("' + a.options[0] + '") — no choice offered; leftover or deliberately staged?');
    const st = S && axes.find((a) => a.name === S);
    if (st && isArr(opts.states) && opts.states.length) {
      const bad = st.options.filter((o) => !opts.states.includes(o));
      if (bad.length) findings.push(S + " has non-standard options: " + bad.join(","));
      // Order among the KNOWN options only: an unknown one is reported above,
      // and ranking it -1 made a correct order read as out of order.
      const idx = st.options.map((o) => opts.states.indexOf(o)).filter((n) => n > -1);
      if (idx.some((n, i) => i > 0 && n < idx[i - 1])) findings.push(S + " options out of canonical order");
    }
    return findings;
  };
  // One set's opts: its own state axis where the settings name one (opts.stateAxes, null for none), whose recorded order
  // is not the library axis's, so opts.states goes with it.
  const optsFor = (set, opts) => { const own = (opts || {}).stateAxes; return own && Object.prototype.hasOwnProperty.call(own, set.name) ? Object.assign({}, opts, { stateAxis: own[set.name], states: undefined }) : opts || {}; };
  FCA.schema = (set, opts) => ({ set: set.name, axes: axesOf(set.componentPropertyDefinitions).map((a) => a.name),
    findings: FCA.schemaFindings(set.componentPropertyDefinitions || {}, optsFor(set, opts)) });

  // ---- §2 property naming -----------------------------------------------
  // A property name's case, prefix and suffix are the scanner's (audit.js
  // "naming|prop-case|", "naming|prop-text|"); this keeps only what the scanner
  // does not read: an instance swap still carrying Figma's default name.
  FCA.propertyNamingFindings = (defs, opts) => {
    opts = opts || {};
    const findings = [];
    for (const [rawKey, v] of Object.entries(defs || {})) {
      const name = rawKey.split("#")[0];
      // Several swaps need unique names, so "Icon (Danger)" is fine: only Figma's defaults are flagged.
      if (v.type === "INSTANCE_SWAP" && /^(Instance|Component)\b/i.test(name.trim()))
        findings.push('SWAP prop "' + name + '" has a default name — give it a descriptive name');
    }
    return findings;
  };
  FCA.propertyNaming = (set, opts) => ({ set: set.name, findings: FCA.propertyNamingFindings(set.componentPropertyDefinitions, opts) });

  // ---- §3.4 the wrap row gap the scanner does not read ------------------
  // audit.js checks itemSpacing and, on GRID, gridRowGap/gridColumnGap. A
  // WRAP frame's cross-axis gap is counterAxisSpacing, and nothing checks it
  // there. Never read on GRID, where it is an inert leftover.
  FCA.wrapRowGaps = (set) => {
    const out = [];
    for (const v of FCA.variantsOf(set)) (function walk(n, path) {
      if (n.type === "INSTANCE" || n.type === "SLOT") return;
      const b = n.boundVariables || {};
      if (n.layoutMode && n.layoutMode !== "NONE" && n.layoutMode !== "GRID" && n.layoutWrap === "WRAP" &&
          typeof n.counterAxisSpacing === "number" && n.counterAxisSpacing !== 0 && !b.counterAxisSpacing)
        out.push({ variant: v.name, layer: path || "/", id: n.id, value: n.counterAxisSpacing });
      if (n.children) for (const c of n.children) walk(c, path ? path + " > " + c.name : c.name);
    })(v, "");
    return { set: set.name, findings: out };
  };

  // ---- §3.5b slot and overlay anatomy -----------------------------------
  // The anatomy is the library's: opts.slotName ("Content slot") and
  // opts.parts (["Header", "Footer"]) come from a sibling that gets it right.
  FCA.anatomy = (set, opts) => {
    opts = opts || {};
    const out = [];
    for (const v of FCA.variantsOf(set)) {
      const kids = (v.children || []).map((c) => ({ name: c.name, type: c.type })), findings = [];
      const slots = kids.filter((k) => k.type === "SLOT");
      if (!slots.length) findings.push("no native SLOT — open content area should be a SLOT, not a plain frame");
      if (opts.slotName) for (const sl of slots) if (sl.name !== opts.slotName) findings.push('SLOT named "' + sl.name + '" (expected "' + opts.slotName + '")');
      const names = kids.map((k) => k.name);
      for (const p of opts.parts || []) if (!names.includes(p)) findings.push("no " + p + " frame");
      if (findings.length) out.push({ set: set.name, variant: v.name, children: names, findings });
    }
    return out;
  };

  // ---- §3.5d state coverage ---------------------------------------------
  // `expected` is the baseline for this component's archetype, discovered from
  // the library's own components — never a fixed table.
  FCA.stateCoverage = (set, expected, opts) => {
    opts = optsFor(set, opts);
    const defs = set.componentPropertyDefinitions || {};
    const st = opts.stateAxis && defs[opts.stateAxis];
    const present = st ? st.variantOptions : [];
    return { set: set.name, present, missing: (expected || []).filter((s) => !present.includes(s)),
      hasDisabledAxis: !!(opts.disabledAxis && opts.disabledAxis in defs) };
  };

  // ---- §3.6 metadata ----------------------------------------------------
  // The description's findings (empty, a placeholder) are scanner/audit.js's
  // metadata|description and metadata|placeholder. This lists what a reader
  // judges: which properties carry a description, and the documentation links.
  FCA.metadata = (set) => {
    const props = Object.entries(set.componentPropertyDefinitions || {}).map(([k, v]) =>
      ({ name: k.split("#")[0], type: v.type, hasDescription: !!(v.description || "").trim() }));
    return { set: set.name, description: (set.description || "").trim(), props, docLinks: (set.documentationLinks || []).map((l) => l.uri) };
  };

  // ---- §3.7a focus renders ----------------------------------------------
  // opts.stateAxis, opts.focus, opts.rest are the project's words; any missing
  // skips the probe. Each Focus variant is matched to the Rest sibling equal
  // on every other axis, and their stroke signatures (paints and per-side
  // weights, depth 4) must differ.
  FCA.focusRings = (set, opts) => {
    opts = optsFor(set, opts);
    const S = opts.stateAxis, F = opts.focus, R = opts.rest;
    if (!S || !F || !R) return { set: set.name, skip: "stateAxis, focus and rest are required" };
    const vs = FCA.variantsOf(set).map((v) => ({ v, p: FCA.parseVariant(v.name) }));
    const focus = vs.filter((x) => x.p[S] === F);
    if (!focus.length) return { set: set.name, skip: "no " + F + " state (coverage is §3.5d's)" };
    const sig = (n) => { const s = []; (function walk(x, d) {
      if (d > 4) return;
      if (isArr(x.strokes) && x.strokes.length)
        s.push(JSON.stringify({ p: x.strokes, w: [x.strokeTopWeight, x.strokeRightWeight, x.strokeBottomWeight, x.strokeLeftWeight] }));
      if (x.children) for (const c of x.children) walk(c, d + 1);
    })(n, 0); return s.join("|"); };
    const same = (a, b) => Object.keys(a).concat(Object.keys(b)).every((k) => k === S || a[k] === b[k]);
    const findings = [], unmatched = [];
    for (const f of focus) {
      const rest = vs.find((x) => x.p[S] === R && same(x.p, f.p));
      if (!rest) unmatched.push(f.v.name);
      else if (sig(f.v) === sig(rest.v)) findings.push({ variant: f.v.name, finding: F + " has no visible ring/stroke difference from " + R });
    }
    // (a Focus with no rest sibling was not judged: said, never a pass)
    if (unmatched.length === focus.length) return { set: set.name, skip: "no " + F + " variant has a " + R + " sibling to be compared with" };
    return { set: set.name, findings, unmatched };
  };

  // §3.7b text size is scanner/audit.js's (accessibility|small-text), moved 2026-11-20.

  // One bound variable in one mode, following aliases BY MODE NAME — into
  // modes[0] returns a real colour that is simply the wrong one. `api` is
  // { variable(id), collection(id) }, async; it defaults to figma.variables.
  // The value is rgba: never drop `a`. A mode is found by its slug, as the token
  // build pairs two collections' modes (tools/tokens/modes.cjs axisKey): `modeSlug`,
  // copied in as Figma imports nothing. A collection of
  // several modes with none of that name, or two its slug fits alike, is read in its default, and `defaulted` on the answer names
  // it and those two (a value that is no colour then comes as { value, defaulted }).
  /* mode-slug generated start — written by tools/tokens/sync-mode-slug.mjs, held to tools/tokens/modes.cjs; never edit by hand */
  const modeSlug=name=>{ const n=String(name).normalize("NFC").replace(/[\u200C\u200D]/g,"").trim();
    return (/^-\s*(?=[0-9])/.test(n)?"minus-":"")+n.replace(/([\p{Ll}\p{N}])(\p{Lu})/gu,"$1-$2").toLowerCase()
      .replace(/(?:[^\p{L}\p{Mn}\p{Mc}\p{N}]|[\uFE00-\uFE0F\u{E0100}-\u{E01EF}])+/gu,"-").replace(/^-+|-+$/g,""); };
  /* mode-slug generated end */
  FCA.resolveInMode = async (varId, modeName, api, hops, defaulted) => {
    defaulted = defaulted || [];
    hops = hops || 0;
    api = api || { variable: (id) => figma.variables.getVariableByIdAsync(id),
                   collection: (id) => figma.variables.getVariableCollectionByIdAsync(id) };
    const v = await api.variable(varId);
    if (!v) return undefined;
    const c = await api.collection(v.variableCollectionId);
    if (!c) return undefined;
    // (no mode of that name, a single-mode primitives collection: its default mode in Figma, not its first)
    const alike = c.modes.filter((x) => modeSlug(x.name) && modeSlug(x.name) === modeSlug(modeName));
    const asked = c.modes.find((x) => x.name === modeName) || (alike.length === 1 ? alike[0] : undefined);
    const m = asked || c.modes.find((x) => x.modeId === c.defaultModeId) || c.modes[0];
    if (!asked && c.modes.length > 1) defaulted.push((c.name || v.variableCollectionId) + ": " + m.name + (alike.length > 1 ? " (" + modeName + " fits " + alike.map((x) => x.name).join(" and ") + ")" : ""));
    const val = v.valuesByMode[m.modeId];
    if (val && val.type === "VARIABLE_ALIAS") return hops < 6 ? FCA.resolveInMode(val.id, modeName, api, hops + 1, defaulted) : undefined;
    if (!defaulted.length || val === undefined) return val;
    return val && typeof val.r === "number" ? Object.assign({}, val, { defaulted }) : { value: val, defaulted };
  };

  // ---- §3.8 text property coverage and overflow -------------------------
  // One walk, both questions: `missing` (no text property) and `overflow`
  // (has one, cannot grow). Slot content needs no property (ruling
  // 2026-08-13); nested instance text is that component's concern.
  FCA.textCoverage = (set) => {
    const missing = [], overflow = [];
    const variants = FCA.variantsOf(set);
    for (const v of variants) (function walk(n, d, inSlot) {
      if (n.type === "INSTANCE" || d > 7) return;
      if (n.type === "SLOT") inSlot = true;
      if (n.type === "TEXT" && !inSlot) {
        const hasProp = !!(n.componentPropertyReferences && n.componentPropertyReferences.characters);
        const row = { variant: v.name, layer: n.name, id: n.id, chars: (n.characters || "").length, sample: (n.characters || "").slice(0, 40) };
        if (!hasProp) missing.push(row);
        else if (n.textAutoResize === "NONE" && n.textTruncation !== "ENDING")
          overflow.push(Object.assign({}, row, { autoResize: n.textAutoResize, truncation: n.textTruncation, maxLines: n.maxLines }));
      }
      if (n.children) for (const c of n.children) walk(c, d + 1, inSlot);
    })(v, 0, false);
    return { set: set.name, variants: variants.length, missing, overflow };
  };

  // ---- §3.8c naming case: classify, never judge -------------------------
  // A segment not starting with a letter carries no case and is excluded.
  FCA.caseShape = (s) =>
    !/^\p{L}/u.test(s) ? null
    : /^[a-z][^A-Z]*$/.test(s) ? "lower"
    : /^[A-Z][^A-Z]*$/.test(s) ? "initial-cap"
    // upper BEFORE camel-inner: "WCAG" also matches the camel pattern, and
    // in the prose order "upper" was unreachable for every acronym.
    : /^[\p{Lu}\s]+$/u.test(s) ? "upper"
    : /^[A-Z][a-z]*[A-Z]/.test(s) ? "camel-inner"
    : "mixed";
  // spaces: [{ space, names }]. Minorities are case shapes outnumbered at the same DEPTH
  // (figma-standard rule 18's evidence — pooling depths reports a convention as its own
  // violation). Two names equal but for case (figma-standard rule 19) are figma-foundations-audit's,
  // never reported here: that skill owns the collision.
  FCA.classifyNameSpaces = (spaces) => spaces.filter((sp) => sp.names.length).map((sp) => {
    const tally = {}, members = {};
    for (const n of sp.names) {
      const segs = n.split("/");
      segs.forEach((seg, i) => {
        const slot = i === segs.length - 1 ? "leaf" : "d" + i;
        const sh = FCA.caseShape(seg.trim());
        if (!sh) return;
        tally[slot] = tally[slot] || {}; members[slot] = members[slot] || {};
        tally[slot][sh] = (tally[slot][sh] || 0) + 1;
        (members[slot][sh] = members[slot][sh] || []).push(n);
      });
    }
    const minorities = {};
    for (const slot of Object.keys(tally)) {
      const counts = Object.entries(tally[slot]);
      if (counts.length < 2) continue;
      const top = counts.slice().sort((a, b) => b[1] - a[1])[0][0];
      for (const [sh, n] of counts) if (sh !== top)
        minorities[slot + ":" + sh] = { count: n, majority: top + " x" + tally[slot][top], examples: [...new Set(members[slot][sh])].slice(0, 8) };
    }
    return { space: sp.space, total: sp.names.length, minorities };
  }).filter((r) => Object.keys(r.minorities).length);

  // ---- §3.9 detached-frame candidates: the decision half ----------------
  // A page's prefix is its first whitespace-free run. A page sharing a
  // component page's prefix IS a component page, whatever the prefix is.
  FCA.pagePrefix = (name) => { const m = String(name).match(/^\S+/); return m ? m[0] : null; };
  FCA.isCandidatePage = (name, prefixes, exemptPages) => {
    // Pages exempt from the scan come from the settings; none by default.
    if ((exemptPages || []).includes(name)) return false;
    const p = FCA.pagePrefix(name);
    return !(p && prefixes.has(p));
  };
  FCA.detachedSuspects = (pageName, frames, componentNames) =>
    frames.filter((n) => componentNames.has(n.name)).map((n) => ({ page: pageName, name: n.name, id: n.id, type: n.type }));

  // ---- §3.10a disabled paints, strokes and effects ----------------------
  // Array.isArray first: `fills` is figma.mixed on per-character text, and
  // indexing it throws mid-walk and loses every finding already collected.
  FCA.disabledPaints = (set) => {
    const findings = [];
    for (const v of FCA.variantsOf(set)) (function walk(n, d) {
      if (n.type === "INSTANCE" || d > 7) return;
      for (const prop of ["fills", "strokes", "effects"]) {
        const arr = n[prop];
        if (!isArr(arr)) continue;
        arr.forEach((e, i) => { if (e && e.visible === false) findings.push({ variant: v.name, layer: n.name, id: n.id, prop, index: i }); });
      }
      if (n.children) for (const c of n.children) walk(c, d + 1);
    })(v, 0);
    return { set: set.name, findings };
  };

  // ---- §3.10d instances whose main component is gone --------------------
  // `!main.parent` is trustworthy only with no publish key: a healthy remote
  // main reads the same whenever its file is not connected. With a key, a
  // null parent means "verify" — importByKey, once per key. A failure is not
  // proof either: retry it once, isolated, before reporting.
  FCA.orphans = async (set, importByKey) => {
    importByKey = importByKey || ((k) => figma.importComponentByKeyAsync(k));
    const orphans = [], keyCache = new Map();
    const stack = set.type === "COMPONENT_SET" ? [...set.children] : [set];
    while (stack.length) {
      const n = stack.pop();
      if (n.type === "INSTANCE") {
        const main = await n.getMainComponentAsync(); // never n.mainComponent — throws under dynamic-page
        if (!main) { orphans.push({ layer: n.name, id: n.id, reason: "main not resolvable" }); continue; }
        if (main.parent) continue;
        if (!main.key) { orphans.push({ layer: n.name, id: n.id, reason: "main detached from the document (local, unpublished)" }); continue; }
        if (!keyCache.has(main.key)) {
          let res = true;
          try { await importByKey(main.key); }
          catch (e) {
            try { await importByKey(main.key); } // the one retry
            catch (e2) { res = (e2 && e2.message) || String(e2); }
          }
          keyCache.set(main.key, res);
        }
        const r = keyCache.get(main.key);
        if (r !== true) orphans.push({ layer: n.name, id: n.id, reason: "remote key " + main.key + " failed to resolve: " + r });
        continue; // never descend into an instance
      }
      if (n.children) stack.push(...n.children);
    }
    return { set: set.name, orphans };
  };

  // ---- §3.13 a composed frame: library instances and bound values only --
  // A screen an agent or a designer composes from the library, not a library
  // component. What the composer authored is the root (unless it is an
  // instance) and whatever they put in a slot of an instance they placed, at
  // any depth; the rest — an instance's own drawing, and a slot's default
  // content — is the library's, checked where it is drawn. A slot child is a
  // default when its id, taken relative to the placed instance, is a node of
  // that instance's main component (seen live: inserted content's is not).
  // In what was authored: a node that is not a frame, component, section or
  // instance is `raw` (a group is raw too, and its children are still read);
  // a frame's non-zero gap, wrap gap, grid gaps, padding and corner radius,
  // and each visible solid fill and stroke without a style, are `unbound`;
  // a placed instance whose main does not resolve, or is a local main gone
  // from the document, is `orphan`; a frame named like a component it uses,
  // or one in `componentNames`, or any frame Figma marks as detached
  // (`detachedInfo`), is `detached`, saying `by` which (`figma` or `name`) and
  // `root` when the root itself is the detached copy; a raw text says whether it has a text
  // style (`styled`). `checked` counts what was judged, bound or not (values,
  // solid paints, texts), so a caller can turn findings into a share, and
  // `keys` counts placed instances by their main component's key. Hidden
  // layers are skipped. What a frame takes from outside its source library
  // (report aab05a29), only when a caller asks with `opts.sources`: a placed instance whose main, a binding whose
  // variable, or a text whose style is the file's own (`remote` false) is
  // `local`; one from a library whose published keys `opts.sources` does not
  // hold ({ components, variables, styles }, Sets, each optional) is
  // `foreign`; each says `what` (component, variable, text style) and its
  // `name`. Lookups are shared across a run through `opts.lookups`. With
  // `opts.overrides` (tools/shared/overrides.mjs, what a screen may set
  // inside a library instance, which its caller carries in), a change inside a
  // placed library instance that no prop of its component sets is `override`, one per layer:
  // `layer` its path inside the instance, `fields` Figma's override fields.
  const FRAME_NUMS = ["paddingLeft", "paddingRight", "paddingTop", "paddingBottom", "topLeftRadius", "topRightRadius", "bottomLeftRadius", "bottomRightRadius"];
  FCA.composedFindings = async (root, mainOf, componentNames, opts) => {
    const findings = [], seen = new Set(componentNames || []), frames = [], detached = new Set();
    const checked = { values: 0, paints: 0, texts: 0 }, keys = {}, uses = {};
    // a caller walking many frames hands one map (`opts.ownOf`), so a main's layers are read once for all of them
    const ownOf = (opts && opts.ownOf) || new Map();
    const sources = (opts && opts.sources) || {};
    // (bound variables and text styles, gathered while walking and resolved after it, each id once)
    const boundIds = [], styleIds = [];
    // (one finding per layer and part: four paddings bound to one variable are one part of that layer)
    const told = new Set();
    const outside = (what, x, keys, path, id) => {
      // (keyed by the part itself: two variables of one name on a layer stay two; four paddings on one variable are one)
      if (!x) return;
      const k = id + "|" + what + "|" + (x.id || x.key || x.name);
      if (told.has(k)) return;
      told.add(k);
      if (x.remote === false) findings.push({ kind: "local", what, name: x.name, path, id });
      else if (keys && x.key && !keys.has(x.key)) findings.push({ kind: "foreign", what, name: x.name, path, id });
    };
    let instances = 0;
    const at = (trail) => trail.join(" / ");
    const num = (n, k, t) => {
      if (typeof n[k] !== "number" || n[k] === 0) return;
      checked.values++;
      const b = (n.boundVariables || {})[k];
      if (!b) findings.push({ kind: "unbound", path: at(t), id: n.id, prop: k, value: n[k] });
      else if (b.id) boundIds.push({ vid: b.id, path: at(t), id: n.id });
    };
    const paints = (n, prop, styleKey, t) => {
      const arr = n[prop];
      if (!isArr(arr)) return;
      const styled = typeof n[styleKey] === "string" && !!n[styleKey];
      arr.forEach((pt, i) => {
        if (!pt || pt.visible === false || pt.opacity === 0 || pt.type !== "SOLID") return;
        checked.paints++;
        if (!styled && !(pt.boundVariables && pt.boundVariables.color)) findings.push({ kind: "unbound", path: at(t), id: n.id, prop: prop + "[" + i + "]" });
        if (pt.boundVariables && pt.boundVariables.color && pt.boundVariables.color.id) boundIds.push({ vid: pt.boundVariables.color.id, path: at(t), id: n.id });
      });
    };
    // (every other variable and text style a layer drawn here takes, for a caller asking what is outside its library: a
    // text's colours, a width, an effect, a gradient's stop, each part of a text styled in parts. A type field of a text
    // with a style is the style's own binding, and the style is the part named; a part with no style binds its own)
    const TYPE = ["fontFamily", "fontSize", "fontStyle", "fontWeight", "letterSpacing", "lineHeight", "paragraphSpacing", "paragraphIndent"];
    const takes = (n, t) => {
      if (!(opts && opts.sources)) return;
      const add = (o) => { for (const a of [].concat(o || [])) if (a && a.id) boundIds.push({ vid: a.id, path: at(t), id: n.id }); };
      const inPaints = (arr) => { for (const p of isArr(arr) ? arr : []) if (p && p.visible !== false && p.opacity !== 0) { add((p.boundVariables || {}).color); for (const g of p.gradientStops || []) add((g.boundVariables || {}).color); } };
      const styled = n.type === "TEXT" && n.textStyleId !== "";
      for (const [k, b] of Object.entries(n.boundVariables || {})) if (!["fills", "strokes", "componentProperties", "textRangeFills"].includes(k) && !(styled && TYPE.includes(k))) add(b);
      inPaints(n.fills); inPaints(n.strokes);
      if (n.type !== "TEXT" || (isArr(n.fills) && typeof n.textStyleId === "string")) return;
      let parts = []; try { parts = n.getStyledTextSegments(["fills", "textStyleId", "boundVariables"]); } catch (e) { parts = []; }
      for (const s of parts) {
        if (!isArr(n.fills)) inPaints(s.fills);
        if (typeof n.textStyleId === "string") continue;
        if (s.textStyleId) styleIds.push({ sid: s.textStyleId, path: at(t), id: n.id }); else for (const k of TYPE) add((s.boundVariables || {})[k]);
      }
    };
    // (a shape drawn wholly in tokens, a divider whose stroke and weight are bound, follows the system as a frame does:
    // every visible paint a solid bound to a variable or a style, at least one, and any stroke weight bound. A picture,
    // a gradient or a raw colour keeps it drawn by hand)
    const SHAPE = ["VECTOR", "LINE", "RECTANGLE", "ELLIPSE", "POLYGON", "STAR"];
    const tokenised = (n) => {
      if (!SHAPE.includes(n.type)) return false;
      const shown = [["fills", "fillStyleId"], ["strokes", "strokeStyleId"]].flatMap(([k, st]) => (isArr(n[k]) ? n[k] : []).filter((p) => p && p.visible !== false && p.opacity !== 0).map((p) => ({ p, styled: typeof n[st] === "string" && !!n[st] })));
      if (!shown.length || shown.some(({ p, styled }) => p.type !== "SOLID" || !(styled || (p.boundVariables && p.boundVariables.color)))) return false;
      const stroked = shown.some(({ p }) => (n.strokes || []).includes(p));
      return !stroked || typeof n.strokeWeight !== "number" || n.strokeWeight === 0 || !!(n.boundVariables || {}).strokeWeight;
    };
    const authored = async (n, trail, isRoot) => {
      if (n.visible === false) return;
      const t = [...trail, n.name];
      if (n.type === "INSTANCE") return instance(n, t);
      if (n.type === "FRAME" || n.type === "COMPONENT") {
        if (!isRoot) frames.push({ n, t });
        if (n.detachedInfo) { detached.add(n.id); findings.push({ kind: "detached", path: at(t), id: n.id, by: "figma", ...(isRoot ? { root: true } : {}) }); }
        const lm = n.layoutMode;
        if ((lm === "HORIZONTAL" || lm === "VERTICAL") && n.primaryAxisAlignItems !== "SPACE_BETWEEN") num(n, "itemSpacing", t);
        if ((lm === "HORIZONTAL" || lm === "VERTICAL") && n.layoutWrap === "WRAP" && n.counterAxisAlignContent !== "SPACE_BETWEEN") num(n, "counterAxisSpacing", t);
        if (lm === "GRID") { num(n, "gridRowGap", t); num(n, "gridColumnGap", t); }
        for (const k of FRAME_NUMS) if (!k.startsWith("padding") || (lm && lm !== "NONE")) num(n, k, t);
        paints(n, "fills", "fillStyleId", t);
        paints(n, "strokes", "strokeStyleId", t);
      } else if (n.type === "TEXT") {
        // a text style id is a string ("" when none) or figma.mixed, read as styled: some range carries one
        checked.texts++;
        findings.push({ kind: "raw", path: at(t), id: n.id, type: n.type, styled: typeof n.textStyleId !== "string" || !!n.textStyleId });
        if (typeof n.textStyleId === "string" && n.textStyleId) styleIds.push({ sid: n.textStyleId, path: at(t), id: n.id });
      } else if (n.type !== "SECTION" && !tokenised(n)) findings.push({ kind: "raw", path: at(t), id: n.id, type: n.type });
      takes(n, t);
      for (const c of n.children || []) await authored(c, t, false);
    };
    // a placed instance: checked itself, then only what was put in its slots
    const instance = async (n, t) => {
      instances++;
      const main = await mainOf(n);
      if (!main || (!main.parent && !main.key)) findings.push({ kind: "orphan", path: at(t), id: n.id });
      if (main && main.key) keys[main.key] = (keys[main.key] || 0) + 1;
      if (main) { seen.add(main.name); if (main.parent && main.parent.type === "COMPONENT_SET") seen.add(main.parent.name); }
      // what was placed, by component (its set when it is a variant), keyed by the component itself so two of one name
      // stay apart: its name, how often, in which variants, and the descriptions its guidelines are in (the set's, else its variants')
      if (main) {
        const set = main.parent && main.parent.type === "COMPONENT_SET" ? main.parent : null;
        const c = set || main, id = c.key || c.id;
        // (a local main gone from the document is an orphan, said above; a library's is known by its set's key or its own)
        // (asked by a caller only: a library, or a prototype's grade, places its own components)
        if (opts && opts.sources && main.remote === false) { if (main.parent) findings.push({ kind: "local", what: "component", name: c.name, path: at(t), id: n.id }); }
        else if (opts && opts.sources && sources.components && !sources.components.has(main.key) && !(set && sources.components.has(set.key))) findings.push({ kind: "foreign", what: "component", name: c.name, path: at(t), id: n.id });
        const u = (uses[id] = uses[id] || { name: c.name, count: 0, variants: {}, descriptions: c.description ? [c.description] : [], byVariant: {} });
        u.count++;
        if (set) u.variants[main.name] = (u.variants[main.name] || 0) + 1;
        // the set's order of variants, read by id (a node read twice need not be the same object)
        if (!c.description && main.description) u.byVariant[main.name] = { d: main.description, at: ((set && set.children) || []).findIndex((v) => v.id === main.id) };
      }
      // a main's own layers, read once per main however often it is placed
      const readOwn = () => { try { return new Set(main && main.findAll ? main.findAll(() => true).map((x) => x.id) : []); } catch (e) { return new Set(); } };
      if (main && main.id && !ownOf.has(main.id)) ownOf.set(main.id, readOwn());
      const own = main && main.id ? ownOf.get(main.id) : readOwn();
      const pre = (String(n.id).startsWith("I") ? n.id : "I" + n.id) + ";"; // an instance inside another is already I-prefixed
      const isDefault = (c) => { if (!String(c.id).startsWith(pre)) return false; const rel = c.id.slice(pre.length); return own.has(rel.includes(";") ? "I" + rel : rel); };
      if (opts && opts.overrides && main) await handMade(n, t, main);
      const stack = [...(n.children || [])];
      while (stack.length) {
        const c = stack.pop();
        if (c.visible === false) continue;
        if (c.type === "SLOT") { for (const k of c.children || []) { if (isDefault(k)) stack.push(k); else await authored(k, [...t, c.name], false); } }
        else if (c.children) stack.push(...c.children);
      }
    };
    // With `opts.overrides` and `opts.verdicts`: what was changed by hand inside a placed instance, judged by Figma's own
    // reset, never modelled (the user, 2026-12-13). `opts.verdicts` is the screen's judgement (figma-screens-audit
    // screens.js judgeScreen: a clone of the screen, its placed and slot-placed instances reset with removeOverrides, the
    // props that differ set back, each listed field compared): a Map of "<layer id>|<field>" to { verdict: "real" |
    // "stale" | "unread", now, truth }, `now` the screen's value and `truth` the reset's. Here each listed field takes
    // its class first: the props, fields that set nothing seen (NOT_LOOKS), a placed instance's own size, place, name
    // and visibility (`own`, screenSets on it), a picture (`content`); every other field its verdict. A real one is an
    // `override` (one per layer, its fields with the reset's value and the screen's), a stale one goes to the placed
    // instance's `stale` (the repair's target), an unjudged one to `override-unread`. Without verdicts, nothing is told.
    const hostName = (m) => (m && m.parent && m.parent.type === "COMPONENT_SET" ? m.parent.name : m && m.name);
    // (each instance's main read once for a whole run, `opts.mainCache`, as `ownOf`)
    const mainCache = (opts && opts.mainCache) || new Map(), O = (opts && opts.overrides) || null;
    const mainAt = async (x) => { if (!mainCache.has(x.id)) { let m = null; try { m = await mainOf(x); } catch (e) { m = null; } mainCache.set(x.id, m); } return mainCache.get(x.id); };
    const handMade = async (n, t, main) => {
      const V = opts && opts.verdicts;
      if (!V) return;
      const up = new Map(), byId = new Map([[n.id, n]]), stack = [n];
      while (stack.length) { const x = stack.pop(); for (const c of x.children || []) { up.set(c.id, x); byId.set(c.id, c); stack.push(c); } }
      const downFrom = (layer) => { const names = []; for (let x = layer; x && x !== n; x = up.get(x.id)) names.unshift(x.name); return names.join(" > "); };
      // (the placed instance that owns a layer, OVERRIDES.ownerOf, the one rule: a template is never one, and a library
      // instance inside it, or in a slot, is placed itself; a layer with none is the file's own, never told)
      const templates = new Set();
      for (const [, x] of byId) if (x.type === "INSTANCE" && O.isTemplateMain(x === n ? main : await mainAt(x))) templates.add(x.id);
      const ownerOf = (layer) => O.ownerOf(layer, (x) => (x === n ? null : up.get(x.id) || null), (x) => templates.has(x.id));
      const placed = (x) => x.type === "INSTANCE" && ownerOf(x) === x;
      const compOf = async (inst) => { const m = inst === n ? main : await mainAt(inst); if (!m) return null; const set = m.parent && m.parent.type === "COMPONENT_SET" ? m.parent : null; return { key: m.key || m.id, name: set ? set.name + " / " + m.name : m.name }; };
      // (what n lists, and what each other instance placed inside it (in a slot, or in a template) lists itself)
      let list = [];
      // (a copy: Figma hands its own lists back frozen, and a swap by hand is added to it below)
      try { list = [...(n.overrides || [])]; } catch (e) { list = []; }
      for (const [, x] of byId) if (x !== n && placed(x)) { try { list = list.concat(x.overrides || []); } catch (e) { /* none read */ } }
      // (a nested instance the reset swapped back: its component is in no list, the judge says it apart)
      for (const [id] of byId) if (V.has(id + "|mainComponent")) list.push({ id, overriddenFields: ["mainComponent"] });
      const toldFields = new Map(), same = [];
      for (const ov of list) {
        const layer = byId.get(ov.id);
        if (!layer || !ownerOf(layer)) continue;
        const seen = toldFields.get(ov.id) || new Set();
        const hand = [], unread = [];
        for (const f of ov.overriddenFields || []) {
          if (seen.has(f)) continue;
          seen.add(f);
          // (the class, OVERRIDES.classOf, as the repair's write takes it)
          let refs = null; try { refs = layer.componentPropertyReferences || null; } catch (e) { refs = null; }
          const cls = O.classOf(f, placed(layer), refs);
          if (cls !== "judged") { tr(layer, f, cls); continue; }
          const v = V.get(layer.id + "|" + f);
          // (dropped content, and what lies under a swap by hand, are not judged: the reset-drops row and the swap say them)
          if (v && (v.verdict === "dropped" || v.verdict === "underSwap")) { tr(layer, f, v.verdict); continue; }
          if (!v || v.verdict === "unread") { tr(layer, f, "unread"); unread.push(f); continue; }
          const fv = V.get(layer.id + "|fills");
          if (v.verdict === "real" && O.screenContent(f, v.now, v.truth, fv ? [fv.now, fv.truth] : null)) { tr(layer, f, "content"); continue; }
          if (f === "boundVariables" && v.verdict === "real" && O.bindingOwn(v.now, v.truth, placed(layer), refs)) { tr(layer, f, "own"); continue; }
          for (const x of [...O.idsIn(f, v.now), ...O.idsIn(f, v.truth)]) await refOf(x.kind, x.id);
          const named = (kind, id) => (refs_.get(kind + id) || {}).name;
          if (v.verdict === "stale") { tr(layer, f, "stale"); same.push({ layer, f, value: f === "mainComponent" ? String(v.now) : O.shortValue(f, v.now, named) }); continue; }
          tr(layer, f, "real");
          hand.push(f);
          seenAs.set(layer.id + "|" + f, f === "mainComponent" ? [String(v.truth), String(v.now)] : [O.shortValue(f, v.truth, named), O.shortValue(f, v.now, named)]);
        }
        toldFields.set(ov.id, seen);
        if (unread.length) { if (!unreadBy.has(layer.id)) { unreadBy.set(layer.id, { kind: "override-unread", path: at(t), layer: downFrom(layer), id: layer.id, fields: [] }); findings.push(unreadBy.get(layer.id)); } for (const f of unread) if (!unreadBy.get(layer.id).fields.includes(f)) unreadBy.get(layer.id).fields.push(f); }
        if (hand.length) {
          if (!overBy.has(layer.id)) { const o = ownerOf(layer); overBy.set(layer.id, { kind: "override", path: at(t), layer: downFrom(layer), id: layer.id, fields: [], component: await compOf(o)}); findings.push(overBy.get(layer.id)); }
          const got = overBy.get(layer.id).fields, vals = overBy.get(layer.id).values = overBy.get(layer.id).values || {};
          for (const f of hand) { if (!got.includes(f)) got.push(f); if (seenAs.has(layer.id + "|" + f)) vals[f] = seenAs.get(layer.id + "|" + f); }
        }
      }
      // stale fields: on the placed instance a reset clears them from (this one, or a slot's item)
      // (once per instance: one a slot holds is walked again as placed, and its list read twice)
      for (const o of [...new Set(same.map((x) => ownerOf(x.layer)))]) {
        if (staleDone.has(o.id)) continue;
        staleDone.add(o.id);
        const mine = same.filter((x) => ownerOf(x.layer) === o);
        const within = (x) => (x.layer === o ? "" : o === n ? downFrom(x.layer) : downFrom(x.layer).slice(downFrom(o).length + 3)), label = (x) => (x.layer === o ? "" : within(x) + ": ") + x.f;
        findings.push({ kind: "stale", path: at(t) + (o === n ? "" : " > " + downFrom(o)), layer: "", id: o.id, component: await compOf(o), fields: mine.map(label), values: Object.fromEntries(mine.map((x) => [label(x), x.value])),
          changes: mine.map((x) => ({ layer: within(x), field: x.f, value: x.value })) });
      }
    };
    const overBy = new Map(), unreadBy = new Map(), seenAs = new Map(), staleDone = new Set();
    // (with `opts.trace`, an array: each listed field's verdict, for scoring the walk against Figma's own reset)
    const tr = (x, f, verdict) => { if (opts && Array.isArray(opts.trace)) opts.trace.push({ id: x.id, field: f, verdict }); };
    // a variable or style for a comparison, each id read once a run (`opts.lookups`): { key, name }, compared by key, said
    // by name; a variable without a key, or with no figma to ask, is unknown
    const refs_ = new Map(), looked = (opts && opts.lookups) || new Map();
    const refOf = async (kind, id) => {
      const k = kind + id;
      if (refs_.has(k)) return refs_.get(k);
      let x = null;
      if (typeof figma !== "undefined" && figma) {
        const lk = (kind === "variable" ? "v" : "s") + id;
        if (!looked.has(lk)) { try { looked.set(lk, kind === "variable" ? await figma.variables.getVariableByIdAsync(id) : await figma.getStyleByIdAsync(id)); } catch (e) { looked.set(lk, null); } }
        x = looked.get(lk);
      }
      // (a variable without a key is unknown, never matched by its name)
      const got = x ? { key: x.key || null, name: x.name || x.key || id } : { key: null, name: id };
      refs_.set(k, got);
      return got;
    };
    if (root.type === "INSTANCE") await instance(root, [root.name]); else await authored(root, [], true);
    // a set with no description of its own: each placed variant's, kept apart (a heading in one never runs into the
    // next), in the set's order of variants, so the order met never decides
    for (const u of Object.values(uses)) {
      if (!u.descriptions.length) u.descriptions = [...new Set(Object.entries(u.byVariant).sort(([a, x], [b, y]) => x.at - y.at || (a < b ? -1 : a > b ? 1 : 0)).map(([, v]) => v.d))];
      delete u.byVariant;
    }
    for (const { n, t } of frames) if (seen.has(n.name) && !detached.has(n.id)) findings.push({ kind: "detached", path: at(t), id: n.id, by: "name" });
    // each variable and text style read once for a whole run (`opts.lookups`, as `ownOf`), and only when a caller asks
    // what is outside its library (`opts.sources`): a caller that never asks pays no lookup
    const got = (opts && opts.lookups) || new Map();
    if (opts && opts.sources) {
    const once = async (k, read) => { if (!got.has(k)) { let x = null; try { x = await read(); } catch (e) { x = null; } got.set(k, x); } return got.get(k); };
    for (const b of boundIds) outside("variable", await once("v" + b.vid, () => figma.variables.getVariableByIdAsync(b.vid)), sources.variables, b.path, b.id);
    for (const st of styleIds) outside("text style", await once("s" + st.sid, () => figma.getStyleByIdAsync(st.sid)), sources.styles, st.path, st.id);
    }
    // an agent's frame carries its receipt (shared plugin data `fca` /
    // `receipt`, JSON, so any plugin or bridge reads it): with
    // `receipt: true` a frame with none, or one naming no reference screen,
    // is a finding — the composer started from the bare template
    if (opts && opts.receipt) {
      let r = null;
      try { r = JSON.parse(root.getSharedPluginData("fca", "receipt") || "null"); } catch (e) { r = null; }
      if (!r) findings.push({ kind: "no-receipt", path: root.name, id: root.id });
      else if (!r.reference) findings.push({ kind: "no-reference", path: root.name, id: root.id });
    }
    return { frame: root.name, instances, checked, keys, uses, findings };
  };
  FCA.composedFrame = (frame, componentNames, opts) => FCA.composedFindings(frame, (n) => n.getMainComponentAsync(), componentNames, opts);
  // What a page holds that is a screen: a visible frame or placed instance at the page's top level, or inside a
  // section there (a section only groups screens). A component, a widget, a sticky or a loose layer is not one.
  FCA.screensIn = (nodes) => nodes.flatMap((n) =>
    n.visible === false ? [] : n.type === "SECTION" ? FCA.screensIn(n.children || []) : n.type === "FRAME" || n.type === "INSTANCE" ? [n] : []);
  // A description's guidelines: a heading alone on its line (Usage, Don't; Behaviour, Composition and Code gen notes
  // close a section unread), then one guideline per line, a leading - • or * dropped. The Component guidelines
  // plugin reads descriptions the same way.
  const GUIDE = { "usage": "usage", "don\u2019t": "dont", "don't": "dont", "dont": "dont", "behavior": null, "behaviour": null, "composition": null, "code gen notes": null };
  FCA.guidelines = (description) => {
    const out = { usage: [], dont: [] };
    let section = null;
    for (const raw of String(description || "").split("\n")) {
      const line = raw.trim(), norm = line.toLowerCase().replace(/:$/, "");
      if (!line) continue;
      if (Object.prototype.hasOwnProperty.call(GUIDE, norm)) { section = GUIDE[norm]; continue; }
      const item = line.replace(/^[-\u2022*]\s*/, "").trim();
      if (section && item) out[section].push(item);
    }
    return out;
  };

  // ---- the reference screens built on a template ------------------------
  // Before composing, list every screen in the file that places the
  // template (a component or a set, local or from a library; a variant is
  // read as its whole set): the composer starts from the closest one, never
  // from the bare template. An instance inside a component, or inside
  // another instance's own drawing, is the library's; one in another
  // instance's slot counts (a slot's default content too: telling it apart
  // needs the main's ids, and no template ships as a default). Hidden ones,
  // or ones in a hidden section, are skipped. One row per instance: the instance, its variant, its screen (the frame just under the
  // page or a section) and page, and `composed` when that screen carries a
  // receipt, so a past prototype is told from a designer's screen.
  FCA.referenceList = async (template, instancesOf) => {
    if (template.type === "COMPONENT" && template.parent && template.parent.type === "COMPONENT_SET") template = template.parent;
    const variants = template.type === "COMPONENT_SET" ? template.children : [template];
    const rows = [];
    for (const v of variants) for (const i of await instancesOf(v)) {
      let top = i, inside = false, hidden = i.visible === false, viaSlot = false;
      for (let p = i.parent; p && p.type !== "PAGE" && p.type !== "DOCUMENT" && p.type !== "SECTION"; p = p.parent) {
        if (p.visible === false) hidden = true;
        if (p.type === "SLOT") viaSlot = true;
        else if (p.type === "COMPONENT" || p.type === "COMPONENT_SET") inside = true;
        else if (p.type === "INSTANCE") { if (!viaSlot) inside = true; viaSlot = false; }
        top = p;
      }
      if (inside || hidden) continue;
      let page = top.parent;
      while (page && page.type !== "PAGE") { if (page.visible === false) hidden = true; page = page.parent; }
      if (hidden) continue;
      const composed = !!(top.getSharedPluginData && top.getSharedPluginData("fca", "receipt"));
      rows.push({ id: i.id, variant: v.name, frame: top.name, frameId: top.id, page: page ? page.name : null, composed });
    }
    return rows.sort((a, b) => (a.composed - b.composed) || (a.page || "").localeCompare(b.page || "") || a.frame.localeCompare(b.frame));
  };
  FCA.references = (template) => FCA.referenceList(template, (v) => v.getInstancesAsync());

  // ---- §3.10f text with a fixed height ----------------------------------
  // textAutoResize alone decides "fixed". layoutSizingVertical is reported,
  // never used to decide — it can read FIXED under a real auto-layout parent
  // while the text hugs (33 false hits on one layer). FILL overrides.
  FCA.fixedText = (set) => {
    const findings = [];
    for (const v of FCA.variantsOf(set)) (function walk(n, d) {
      if (n.type === "INSTANCE" || d > 7) return;
      if (n.type === "TEXT") {
        const autoResize = n.textAutoResize, vertical = n.layoutSizingVertical;
        const hasAL = !!(n.parent && n.parent.layoutMode && n.parent.layoutMode !== "NONE");
        const truncating = n.textTruncation === "ENDING" || (typeof n.maxLines === "number" && n.maxLines > 0);
        if (autoResize === "NONE" && vertical !== "FILL" && !truncating)
          findings.push({ variant: v.name, layer: n.name, id: n.id, textAutoResize: autoResize, layoutSizingVertical: vertical,
            hasAutoLayoutParent: hasAL, height: Math.round(n.height), chars: (n.characters || "").length });
      }
      if (n.children) for (const c of n.children) walk(c, d + 1);
    })(v, 0);
    return { set: set.name, findings };
  };

  // ---- §3.10e axes that only toggle visibility --------------------------
  // The signature skips the variant root (its name IS "Axis=Value", so
  // including it disqualified every pair and the check could never fire) and
  // excludes fills, sizes and text. An axis is reported only when EVERY pair
  // differing on it alone differs only in visibility — one pair proves
  // nothing. The prose said so; its code reported any one pair.
  FCA.visibilityAxes = (set) => {
    if (set.type !== "COMPONENT_SET") return { set: set.name, suspects: {} };
    const sig = (v) => { const out = []; (function walk(n, d, path) {
      if (n.type === "INSTANCE" || d > 6) return;
      if (d > 0) out.push(path + "|" + n.name + "|" + n.type + "|" + (n.visible !== false));
      if (n.children) n.children.forEach((c, i) => walk(c, d + 1, path + "/" + i));
    })(v, 0, ""); return out; };
    const vs = set.children.map((v) => ({ name: v.name, props: FCA.parseVariant(v.name), sig: sig(v) }));
    const tally = {};
    for (let i = 0; i < vs.length; i++) for (let j = i + 1; j < vs.length; j++) {
      const a = vs[i], b = vs[j];
      const keys = [...new Set(Object.keys(a.props).concat(Object.keys(b.props)))];
      const diffAxes = keys.filter((k) => a.props[k] !== b.props[k]);
      if (diffAxes.length !== 1) continue;
      const t = (tally[diffAxes[0]] = tally[diffAxes[0]] || { pairs: 0, hits: [] });
      t.pairs++;
      if (a.sig.length !== b.sig.length) continue;
      const diffs = a.sig.map((s, k) => [s, b.sig[k]]).filter(([x, y]) => x !== y);
      const onlyVisibility = diffs.length > 0 && diffs.every(([x, y]) => x.slice(0, x.lastIndexOf("|")) === y.slice(0, y.lastIndexOf("|")));
      if (onlyVisibility) t.hits.push([a.name, b.name]);
    }
    const suspects = {};
    for (const [axis, t] of Object.entries(tally)) if (t.hits.length && t.hits.length === t.pairs) suspects[axis] = t.hits;
    return { set: set.name, suspects };
  };

  // ---- §4b-2 property wiring: pure halves -------------------------------
  // (which field a prop of each type drives: tools/shared/overrides.mjs PROP_FIELD is its one owner. The plugin sandbox
  // cannot import it, so this copy is held equal to it, key for key, by tests/test-probes.mjs; a change there fails here)
  FCA.PROP_FIELD = {"BOOLEAN":"visible","TEXT":"characters","INSTANCE_SWAP":"mainComponent"};
  FCA.refKind = (type) => FCA.PROP_FIELD[type] || null;
  // Spread, never replace: a layer can carry visible, characters and
  // mainComponent at once, and a fresh object drops the rest silently.
  FCA.mergeRefs = (existing, kind, key) => Object.assign({}, existing || {}, { [kind]: key });

  // ======================================================================
  // Live calls — need `figma`. Syntax-checked only.
  // ======================================================================

  // §0 locate a component set by page name, inside the project's page filter.
  FCA.locate = async (target, componentPages) => {
    const PAGES = componentPages ? new RegExp(componentPages) : null;
    const page = figma.root.children.find((p) => p.name.toLowerCase().includes(String(target).toLowerCase()) && (!PAGES || PAGES.test(p.name)));
    if (!page) return { error: "no page" };
    await page.loadAsync();
    const sets = page.findAllWithCriteria({ types: ["COMPONENT_SET"] });
    return { page: page.name, sets: sets.map((s) => ({ name: s.name, id: s.id, variants: s.children.length })) };
  };

  // The libraries available to the file (teamLibrary's variable collections), read at most once a run and kept in
  // globalThis, which the plugin keeps between calls: a run split into many calls (one screen each) asks once. The
  // lookup is a network call that can be slow or fail (over 8 s live, 2026-12-12, which ended whole screen walks):
  // bounded by `ms`, and a failure is kept as `{ unread }`, never thrown, so a check that needs it says "libraries not
  // read" and every other check, the override judgement included, runs on.
  FCA.LIBRARY_TTL = 15 * 60 * 1000;
  FCA.libraries = async (ms, fig) => {
    const api = fig || (typeof figma !== "undefined" ? figma : null);
    const g = globalThis, now = Date.now();
    if (g.__fcaLibraries && now - g.__fcaLibraries.at < FCA.LIBRARY_TTL) return g.__fcaLibraries.value;
    let value;
    try {
      let timer;
      const ask = api.teamLibrary.getAvailableLibraryVariableCollectionsAsync();
      const late = new Promise((_, no) => { timer = setTimeout(() => no(new Error("no answer in " + Math.round((ms || 20000) / 1000) + " s")), ms || 20000); });
      try { value = { collections: await Promise.race([ask, late]) }; } finally { clearTimeout(timer); }
    } catch (e) { value = { unread: "the available libraries could not be read (" + String((e && e.message) || e) + ")" }; }
    g.__fcaLibraries = { at: now, value };
    return value;
  };

  // §0.5 discovery, from the COMPLETE library (teamLibrary), plus local
  // collections. Collection identity is the KEY. Libraries not read: `unread`
  // says so, and the local collections are still read.
  FCA.discover = async () => {
    const got = await FCA.libraries();
    const libs = got.collections || [];
    const out = { collections: [], scales: {}, colourRoles: {}, allowedKeys: {}, localCollections: [], ...(got.unread && { unread: got.unread }) };
    for (const l of libs) {
      const label = l.libraryName + " :: " + l.name;
      out.collections.push({ name: l.name, key: l.key, library: l.libraryName });
      out.allowedKeys[l.key] = label;
      let vars = [];
      try { vars = await figma.teamLibrary.getVariablesInLibraryCollectionAsync(l.key); } catch (e) { continue; }
      const names = vars.map((v) => v.name);
      out.scales[label] = FCA.numericScales(names);
      const roles = FCA.colourRoles(names);
      if (roles.length) out.colourRoles[label] = roles;
    }
    for (const c of await figma.variables.getLocalVariableCollectionsAsync()) {
      if (c.remote === true) continue;   // a library's collection: never relabelled local
      const names = [];
      for (const id of c.variableIds) { const v = await figma.variables.getVariableByIdAsync(id); if (v) names.push(v.name); }
      const defaultName = FCA.isDefaultCollectionName(c.name);
      out.localCollections.push({ name: c.name, key: c.key, variables: names, defaultName });
      // A library binds its own local variables: their keys are allowed too,
      // or every such binding reads as off-library. A default-named stray is
      // a finding (defaultName), not an allowed source.
      if (!defaultName) out.allowedKeys[c.key] = "local :: " + c.name;
    }
    return out;
  };

  // §3.8c gather: one name space per variable collection, style type, and
  // the components. Then FCA.classifyNameSpaces.
  FCA.nameSpaces = async () => {
    await figma.loadAllPagesAsync();
    const spaces = [];
    for (const c of await figma.variables.getLocalVariableCollectionsAsync()) {
      const names = [];
      for (const id of c.variableIds) { const v = await figma.variables.getVariableByIdAsync(id); if (v) names.push(v.name); }
      spaces.push({ space: "variables: " + c.name, names });
    }
    spaces.push({ space: "text styles", names: (await figma.getLocalTextStylesAsync()).map((s) => s.name) });
    spaces.push({ space: "effect styles", names: (await figma.getLocalEffectStylesAsync()).map((s) => s.name) });
    spaces.push({ space: "components", names: figma.root.findAllWithCriteria({ types: ["COMPONENT_SET", "COMPONENT"] })
      .filter((n) => !(n.type === "COMPONENT" && n.parent && n.parent.type === "COMPONENT_SET")).map((n) => n.name) });
    return FCA.classifyNameSpaces(spaces);
  };

  // §3.9 scan. Each page is LOADED before it is read — the prose version
  // queried a page's children before loadAsync, which under dynamic-page
  // access sees an unloaded page as empty and skips it.
  FCA.detachedScan = async (exemptPages) => {
    const componentNames = new Set(), prefixes = new Set();
    const top = (s) => s.parent && s.parent.type !== "COMPONENT_SET" && ["PAGE", "SECTION", "FRAME"].includes(s.parent.type);
    for (const page of figma.root.children) {
      await page.loadAsync();
      const comps = page.findAllWithCriteria({ types: ["COMPONENT_SET", "COMPONENT"] }).filter(top);
      if (!comps.length) continue;
      for (const s of comps) componentNames.add(s.name);
      const p = FCA.pagePrefix(page.name); if (p) prefixes.add(p);
    }
    const suspects = [];
    for (const page of figma.root.children) {
      if (!FCA.isCandidatePage(page.name, prefixes, exemptPages)) continue;
      await page.loadAsync();
      if (!page.children.length) continue;
      suspects.push(...FCA.detachedSuspects(page.name, page.findAllWithCriteria({ types: ["FRAME", "GROUP"] }), componentNames));
    }
    return suspects;
  };

  // §5 whole-library sweep: schema and property naming, no token walk.
  FCA.sweepSchema = async (componentPages, opts) => {
    const PAGES = componentPages ? new RegExp(componentPages) : null;
    const out = [];
    for (const page of figma.root.children.filter((p) => !PAGES || PAGES.test(p.name))) {
      await page.loadAsync();
      for (const set of page.findAllWithCriteria({ types: ["COMPONENT_SET"] })) {
        const defs = set.componentPropertyDefinitions;
        const findings = FCA.schemaFindings(defs, optsFor(set, opts)).concat(FCA.propertyNamingFindings(defs, opts));
        if (findings.length) out.push({ page: page.name, set: set.name, findings });
      }
    }
    return out;
  };

  // §4 fixes — only after approval. Each re-reads the node FRESH and reports
  // what is now bound, rather than trusting the write call's return.
  const readBinding = async (nodeId, field) => {
    const n = await figma.getNodeByIdAsync(nodeId);
    const b = n && n.boundVariables && n.boundVariables[field];
    const ids = (isArr(b) ? b : b ? [b] : []).map((x) => x.id);
    const names = [];
    for (const id of ids) { const v = await figma.variables.getVariableByIdAsync(id); names.push(v ? v.name : null); }
    return names;
  };
  // A variable id, or { sibling: nodeId } to copy the binding a correctly
  // bound sibling carries — the reliable path for remote tokens.
  const sourceVariable = async (source, field) => {
    let id = source;
    if (source && source.sibling) {
      const s = await figma.getNodeByIdAsync(source.sibling);
      const b = s && s.boundVariables && s.boundVariables[field];
      id = isArr(b) ? b[0] && b[0].id : b && b.id;
    }
    const v = id && (await figma.variables.getVariableByIdAsync(id));
    if (!v) throw new Error("no variable for " + JSON.stringify(source) + " on " + field);
    return v;
  };
  // §4f — the plan for a set's grid layout, pure: each variant's cell from its options' places in the recorded order
  // (rows by rowAxis, columns by colAxis). Figma reads a set's option order back from where its variants sit, and the
  // API cannot set it (§4b; report da8c7a09: Colour and Size came back sorted after a grid placement), so a plan that
  // could not keep it is refused: a variant off both axes' options, two in one cell (a third axis), a first row or
  // column missing an option, or a default (the top-left variant) that would leave the top-left cell.
  FCA.gridPlan = (set, rowAxis, colAxis) => {
    const defs = (set && set.componentPropertyDefinitions) || {};
    if (!set || set.type !== "COMPONENT_SET") return { refused: "not a component set" };
    for (const a of [rowAxis, colAxis]) if (!defs[a] || defs[a].type !== "VARIANT") return { refused: a + " is not a variant axis of " + set.name };
    if (rowAxis === colAxis) return { refused: "the row and column axes are the same" };
    const rows = defs[rowAxis].variantOptions || [], cols = defs[colAxis].variantOptions || [];
    const cells = [], taken = new Map();
    for (const ch of set.children || []) {
      const val = variantValues(ch.name), row = rows.indexOf(val[rowAxis]), col = cols.indexOf(val[colAxis]);
      if (row < 0 || col < 0) return { refused: ch.name + " has no " + (row < 0 ? rowAxis : colAxis) + " option the set lists" };
      if ((ch.gridRowSpan || 1) > 1 || (ch.gridColumnSpan || 1) > 1) return { refused: ch.name + " spans more than one cell, so it would overlap the cell beside it: set its span to 1 first" };
      const k = row + "," + col;
      if (taken.has(k)) return { refused: [taken.get(k), ch.name].sort().join(" and ") + " share one cell, so a grid of " + rowAxis + " by " + colAxis + " cannot hold them" };
      taken.set(k, ch.name); cells.push({ id: ch.id, name: ch.name, row, col });
    }
    const missing = cols.find((_, c) => !taken.has("0," + c)), missingRow = rows.find((_, r) => !taken.has(r + ",0"));
    if (missing !== undefined) return { refused: "the first row has no " + colAxis + "=" + missing + ", so the grid cannot keep the option order: drag the options into place in the Variants panel instead" };
    if (missingRow !== undefined) return { refused: "the first column has no " + rowAxis + "=" + missingRow + ", so the grid cannot keep the option order: drag the options into place in the Variants panel instead" };
    const def = set.defaultVariant || (set.children || [])[0], at = def && cells.find((x) => x.id === def.id);
    if (!at || at.row !== 0 || at.col !== 0) return { refused: "the default variant " + (def ? def.name : "(none)") + " would leave the top-left cell, so the grid cannot keep it" };
    cells.sort((a, b) => a.row - b.row || a.col - b.col);
    return { rows: rows.length, cols: cols.length, cells, defaultId: def.id };
  };

  FCA.fix = {
    // §4f — lay a component set out as a grid, one axis per dimension, keeping its option order and its default.
    // Every variant goes straight to its cell, once, in rows below the ones Figma's own flow filled when the set became
    // a grid (never onto an occupied cell); then those emptied rows move to the end and are dropped. Reads the options
    // and the default before and after, and says whether Figma kept them: what Figma derives the order from is unprobed.
    gridLayout: async (setId, rowAxis, colAxis) => {
      const set = await figma.getNodeByIdAsync(setId);
      const plan = FCA.gridPlan(set, rowAxis, colAxis);
      if (plan.refused) return { set: set ? set.name : setId, refused: plan.refused };
      const options = () => ({ [rowAxis]: set.componentPropertyDefinitions[rowAxis].variantOptions.slice(), [colAxis]: set.componentPropertyDefinitions[colAxis].variantOptions.slice() });
      const before = options();
      // a throw partway leaves the set half laid out: say so, and how far it got, so the maintainer undoes it at once
      let placed = 0;
      try {
        if (set.layoutMode !== "GRID") set.layoutMode = "GRID";
        if ("gridAutoTracks" in set && set.gridAutoTracks !== "NONE") set.gridAutoTracks = "NONE";
        if (set.gridItemsPositioning !== "MANUAL") set.gridItemsPositioning = "MANUAL";
        const spare = set.gridRowCount;
        set.gridColumnCount = Math.max(set.gridColumnCount, plan.cols);
        set.gridRowCount = spare + plan.rows;
        const byId = new Map(set.children.map((ch) => [ch.id, ch]));
        for (const x of plan.cells) { byId.get(x.id).setGridChildPosition(spare + x.row, x.col); placed++; }
        set.reorderRows({ fromIndices: [...Array(spare).keys()], insertionIndex: spare + plan.rows });
        set.gridRowCount = plan.rows;
        set.gridColumnCount = plan.cols;
      } catch (e) {
        return { set: set.name, error: String((e && e.message) || e), before,
          changed: set.layoutMode === "GRID" ? "the set is now a grid of " + set.gridRowCount + " by " + set.gridColumnCount + " with " + placed + " of " + plan.cells.length + " variants placed: undo it (Cmd+Z) before anything else" : "nothing" };
      }
      const after = options(), kept = JSON.stringify(after) === JSON.stringify(before);
      const defaultKept = !!set.defaultVariant && set.defaultVariant.id === plan.defaultId;
      return { set: set.name, before, after, kept, defaultKept,
        ...(kept ? {} : { step: "Figma re-read the options in another order: drag them back into place in the Variants panel (§4b)" }) };
    },
    // §4a — a float field: itemSpacing, padding*, *Radius, stroke*Weight.
    // A uniform stroke binds on all four sides: binding one side of a 1px border
    // made Figma read it as per-side and drop the other three to 0, so the
    // border lost three edges (one library's time picker, 2026-10-08).
    bindVariable: async (nodeId, field, source) => {
      const node = await figma.getNodeByIdAsync(nodeId);
      const v = await sourceVariable(source, field);
      const SIDES = ["strokeTopWeight", "strokeBottomWeight", "strokeLeftWeight", "strokeRightWeight"];
      const fields = SIDES.includes(field) && SIDES.every((s) => node[s] === node[field]) ? SIDES : [field];
      for (const f of fields) node.setBoundVariable(f, v);
      return { node: node.name, field, fields, bound: await readBinding(nodeId, field) };
    },
    // §4a-2 — fills/strokes bind on the PAINT, and the array must be
    // reassigned. Only the paint at `index` changes; the prose replaced the
    // whole array with one paint and dropped any others.
    bindPaint: async (nodeId, prop, source, index) => {
      index = index || 0;
      const node = await figma.getNodeByIdAsync(nodeId);
      const arr = node[prop];
      if (!isArr(arr) || !arr[index]) throw new Error(node.name + ": no " + prop + "[" + index + "] to bind");
      const v = await sourceVariable(source, prop);
      const next = arr.slice();
      next[index] = figma.variables.setBoundVariableForPaint(arr[index], "color", v);
      node[prop] = next;
      return { node: node.name, prop, bound: await readBinding(nodeId, prop) };
    },
    // §4b-2 — declare a property and point every listed layer at its KEY.
    // An INSTANCE_SWAP default is the main's NODE id, never its key.
    addProperty: async (setId, name, type, layerIds, defaultValue) => {
      const kind = FCA.refKind(type);
      if (!kind) throw new Error("addProperty: " + type + " binds no layer");
      const set = await figma.getNodeByIdAsync(setId);
      const layers = [];
      for (const id of layerIds) { const n = await figma.getNodeByIdAsync(id); if (!n) throw new Error("no node " + id); layers.push(n); }
      if (type === "INSTANCE_SWAP" && defaultValue === undefined) defaultValue = (await layers[0].getMainComponentAsync()).id;
      const key = set.addComponentProperty(name, type, defaultValue);
      for (const n of layers) n.componentPropertyReferences = FCA.mergeRefs(n.componentPropertyReferences, kind, key);
      const unbound = [];
      for (const id of layerIds) {
        const n = await figma.getNodeByIdAsync(id);
        if (!(n.componentPropertyReferences && n.componentPropertyReferences[kind] === key)) unbound.push(id);
      }
      return { key, bound: layerIds.length - unbound.length, of: layerIds.length, unbound };
    },
  };

  globalThis.FCA = FCA;
  return FCA;
};
/* adoption-score generated end */

const { widget } = figma;
const { AutoLayout, Text, Span, Rectangle, Ellipse, SVG, useSyncedState, usePropertyMenu, useWidgetNodeId, h } = widget;

// The look is the plugins' (skill-standard §B 4): FigUI3's light-theme values, read from plugins/_shared/figui3/fig.css.
// A widget draws on the canvas and cannot read CSS, so the values are copied here; widget font weights take hundreds,
// so FigUI3's 450 and 550 are 400 and 500.
const UI = {
  bg: '#FFFFFF', bgHover: '#F5F5F5', border: '#E6E6E6', borderTranslucent: '#0000001A',
  text: '#000000E5', textSecondary: '#00000099', textTertiary: '#0000004D', textDanger: '#DC3412',
  brand: '#0D99FF', brandHover: '#007BE5', onBrand: '#FFFFFF',
  radiusWindow: 13, radiusControl: 5, s1: 4, s2: 8, s25: 12, s3: 16,
  body: { fontSize: 11, lineHeight: 16, fontWeight: 400, letterSpacing: 0.055 },
  heading: { fontSize: 13, lineHeight: 22, fontWeight: 500 },
};

// Each check is a share: what passed over what was judged. A check with nothing to judge is left out of the total.
/** @type {{ key: string, label: (t: any) => string, miss: (n: number, t: any) => string, share: (t: any) => [number, number] }[]} */
const CHECKS = [
  { key: 'library', label: (t) => (t.system ? 'System components' : 'Library components'), miss: (n, t) => n.toLocaleString() + (t.system ? ' outside the system' : ' not from a library'), share: (t) => [t.system ? t.systemInstances : t.instances - t.orphans, t.instances + t.raw] },
  { key: 'detach', label: () => 'Not detached', miss: (n) => n.toLocaleString() + ' detached', share: (t) => [t.instances, t.instances + t.detached] },
  { key: 'colour', label: () => 'Colour bound', miss: (n) => n.toLocaleString() + (n === 1 ? ' raw colour' : ' raw colours'), share: (t) => [t.paints - t.unboundPaints, t.paints] },
  { key: 'spacing', label: () => 'Spacing and radius bound', miss: (n) => n.toLocaleString() + (n === 1 ? ' raw value' : ' raw values'), share: (t) => [t.values - t.unboundValues, t.values] },
  { key: 'text', label: () => 'Text style bound', miss: (n) => n.toLocaleString() + (n === 1 ? ' unstyled text' : ' unstyled texts'), share: (t) => [t.styledTexts, t.texts] },
];
// Bands are a reading aid, not a target (README). Each carries a word, so colour is never the only cue;
// the fills are FigUI3's success, warning and danger.
// Google's code-coverage guidelines read 75 as "commendable" and 60 as "acceptable" (knowledge/code/adoption.md):
// no design-system source publishes a pass mark, and coverage is the same kind of share.
const BANDS = [
  { min: 75, word: 'Good', fill: '#14AE5C', ink: '#FFFFFF' },
  { min: 60, word: 'Fair', fill: '#FFCD29', ink: '#000000E5' },
  { min: 0, word: 'Poor', fill: '#F24822', ink: '#FFFFFF' },
];
const bandOf = (/** @type {number} */ pct) => BANDS.find((b) => pct >= b.min) || BANDS[BANDS.length - 1];
// The scope: every page, the page the widget sits on (a click happens on that page), or what is selected on it.
const SCOPES = [{ option: 'file', label: 'All pages' }, { option: 'page', label: 'This page' }, { option: 'selection', label: 'Selection' }];

// A library is named by a link to its file; the key is the part after /design/ or /file/ (a branch link's main file,
// since only a main file publishes).
/** @returns {{ fileKey: string, name: string } | null} */
function parseLink(/** @type {string} */ link) {
  const m = /figma\.com\/(?:design|file)\/([A-Za-z0-9]+)(?:\/branch\/[A-Za-z0-9]+)?(?:\/([^/?#]+))?/.exec(link.trim());
  if (!m) return null;
  let name = m[1];
  try { if (m[2]) name = decodeURIComponent(m[2]).replace(/-/g, ' '); } catch (e) { name = m[2] || m[1]; }
  return { fileKey: m[1], name };
}

// A token no header can carry (a space or a line break kept in it) is refused before it is sent: fetch repeats a bad header
// whole in its error, and this window shows that error.
const BAD_TOKEN = 'The token holds a space, a line break or a character no token has: copy it again from Figma, into Add libraries by link… in the widget’s menu.';
const sendableToken = (/** @type {string} */ t) => /^[\x21-\x7e]+$/.test(t);

// Every published component's key in a library, from Figma's REST API (one call per library, Tier 3).
async function libraryKeys(/** @type {{ fileKey: string, name: string }} */ lib, /** @type {string} */ token) {
  if (!sendableToken(token)) throw new Error(BAD_TOKEN);
  let res;
  try { res = await fetch(`https://api.figma.com/v1/files/${lib.fileKey}/components`, { headers: { 'X-Figma-Token': token } }); }
  catch (e) { throw new Error(`${lib.name}: could not reach Figma (${String((e && /** @type {any} */ (e).message) || e)})`); }
  if (!res.ok) throw new Error(`${lib.name}: Figma answered ${res.status}${res.status === 403 ? ' (the token cannot read this library, or lacks the library_content:read scope)' : res.status === 404 ? ' (no published library at this link)' : ''}`);
  const body = await res.json();
  return ((body.meta && body.meta.components) || []).map((/** @type {any} */ c) => String(c.key));
}

// The libraries the screens' instances come from, without a token. The plugin API names no component's library, but
// it names each enabled library that publishes variables (teamLibrary), and a library's components bind its variables:
// a component is put under the library whose variables it binds most. One that binds none of them is "Other libraries";
// a component of this file is "This file's components". (A library built on another's tokens shows as that one.)
const LOCAL = "This file's components", OTHER = 'Other libraries';
async function librariesOf(/** @type {Map<string, any>} */ mains, /** @type {Record<string, number>} */ counts) {
  /** @type {Map<string, string>} */ const varLib = new Map();
  try {
    const cols = await figma.teamLibrary.getAvailableLibraryVariableCollectionsAsync();
    const lists = await Promise.all(cols.map((c) => figma.teamLibrary.getVariablesInLibraryCollectionAsync(c.key)));
    cols.forEach((c, i) => { for (const v of lists[i]) varLib.set(v.key, c.libraryName); });
  } catch (e) { /* no library access: every library component is Other libraries */ }
  /** @type {Map<string, string | null>} */ const byVar = new Map();
  // each variable a layer binds, once: boundVariables holds aliases, arrays of them (fills, strokes) or, for component
  // properties, an object of them; a paint's own colour binding is the same alias again
  const ids = (/** @type {any} */ n) => {
    const out = new Set();
    const add = (/** @type {any} */ a) => { if (!a) return; if (Array.isArray(a)) a.forEach(add); else if (a.id) out.add(a.id); else if (typeof a === 'object') Object.values(a).forEach(add); };
    add(n.boundVariables || {});
    for (const k of ['fills', 'strokes']) if (Array.isArray(n[k])) for (const f of n[k]) if (f.boundVariables && f.boundVariables.color) out.add(f.boundVariables.color.id);
    return out;
  };
  // the component and its first 60 layers, breadth first: a library binds its tokens throughout, so that is enough
  const sample = (/** @type {any} */ main) => { const out = [], queue = [main]; while (queue.length && out.length < 60) { const n = queue.shift(); out.push(n); for (const c of n.children || []) queue.push(c); } return out; };
  /** @type {Record<string, number>} */ const tally = {};
  for (const [key, n] of Object.entries(counts)) {
    const main = mains.get(key);
    let name = OTHER;
    if (main && !main.remote) name = LOCAL;
    else if (main) {
      /** @type {Record<string, number>} */ const votes = {};
      for (const node of sample(main)) for (const id of ids(node)) {
        if (!byVar.has(id)) { const v = await figma.variables.getVariableByIdAsync(id).catch(() => null); byVar.set(id, (v && varLib.get(v.key)) || null); }
        const lib = byVar.get(id); if (lib) votes[lib] = (votes[lib] || 0) + 1;
      }
      // a tie goes to the name first in order, so the same file always gives the same rows
      const best = Object.entries(votes).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0];
      if (best) name = best[0];
    }
    tally[name] = (tally[name] || 0) + n;
  }
  // the named libraries first, most used first; Other libraries and this file's own last
  const rank = (/** @type {string} */ s) => (s === LOCAL ? 2 : s === OTHER ? 1 : 0);
  return Object.entries(tally).map(([name, instances]) => ({ name, instances })).sort((a, b) => rank(a.name) - rank(b.name) || b.instances - a.instances);
}

async function scan(/** @type {string} */ scope, /** @type {{ fileKey: string, name: string }[]} */ libraries, /** @type {readonly SceneNode[]} */ selected) {
  figma.skipInvisibleInstanceChildren = true;
  /** @type {Set<string> | null} */
  let system = null;
  if (libraries.length) {
    const token = await figma.clientStorage.getAsync('token');
    if (!token) throw new Error('Libraries are added by link, but this computer has no token: open Add libraries by link… in the widget’s menu.');
    system = new Set();
    for (const lib of libraries) for (const k of await libraryKeys(lib, token)) system.add(k);
  }
  const FCA = FCA_FACTORY();
  const t = { pages: 0, screens: 0, instances: 0, systemInstances: 0, orphans: 0, raw: 0, detached: 0, paints: 0, unboundPaints: 0, values: 0, unboundValues: 0, texts: 0, styledTexts: 0, system: !!system, libs: /** @type {any[]} */ ([]) };
  /** @type {Record<string, number>} */ const counts = {};
  /** @type {Map<string, any>} */ const mains = new Map();
  // the selection is scanned as one page: each selected frame, instance or section is a screen, or holds them
  const pages = scope === 'file' ? figma.root.children : [figma.currentPage];
  for (const page of pages) {
    await page.loadAsync();
    const roots = FCA.screensIn(scope === 'selection' ? selected : page.children);
    if (roots.length) t.pages++;
    for (const root of roots) {
      // the composed-frame check, with each main component it reads kept for librariesOf: no second walk
      const r = await FCA.composedFindings(root, async (/** @type {any} */ n) => { const m = await n.getMainComponentAsync(); if (m && m.key && !mains.has(m.key)) mains.set(m.key, m); return m; });
      t.screens++;
      t.instances += r.instances;
      t.paints += r.checked.paints;
      t.values += r.checked.values;
      t.texts += r.checked.texts;
      if (system) for (const [k, n] of Object.entries(r.keys)) if (system.has(k)) t.systemInstances += Number(n);
      for (const [k, n] of Object.entries(r.keys)) counts[k] = (counts[k] || 0) + Number(n);
      for (const f of r.findings) {
        if (f.kind === 'orphan') t.orphans++;
        // a detach is one Figma marks, inside a screen: a whole screen detached from a template was meant to be,
        // and a frame merely named like a component may be the designer's own (README)
        else if (f.kind === 'detached') { if (f.by === 'figma' && !f.root) t.detached++; }
        else if (f.kind === 'raw' && f.type === 'TEXT') { if (f.styled) t.styledTexts++; }
        else if (f.kind === 'raw') t.raw++;
        else if (f.kind === 'unbound') { if (/^(fills|strokes)\[/.test(f.prop)) t.unboundPaints++; else t.unboundValues++; }
      }
    }
  }
  if (!system) t.libs = await librariesOf(mains, counts);
  return t;
}

// With no libraries set by link, the system is the libraries the person leaves ticked on the card (all, at first):
// the score follows the boxes without a scan, from the counts the last scan kept per library.
function score(/** @type {any} */ t0, /** @type {string[]} */ notSystem = []) {
  const t = !t0.system && Array.isArray(t0.libs)
    ? { ...t0, system: true, systemInstances: t0.libs.filter((/** @type {any} */ l) => !notSystem.includes(l.name)).reduce((n, /** @type {any} */ l) => n + l.instances, 0) }
    : t0;
  const rows = CHECKS.map((c) => {
    const [pass, total] = c.share(t);
    return { key: c.key, label: c.label(t), miss: c.miss(total - pass, t), bad: total - pass, pass, total, pct: total ? Math.round((100 * pass) / total) : null };
  });
  const live = rows.filter((r) => r.pct !== null);
  const total = live.length ? Math.round(live.reduce((n, r) => n + /** @type {number} */ (r.pct), 0) / live.length) : null;
  return { total, rows };
}

// The settings window (ui.html, FigUI3): the token stays on this machine, the libraries are the file's choice.
// The returned promise keeps the widget's code alive until the window closes.
function openLibraries(/** @type {any[]} */ libraries, /** @type {(libs: any[]) => void} */ setLibraries, /** @type {(librariesChanged: boolean) => void} */ afterSave) {
  return new Promise((resolve) => {
    figma.showUI(__html__, { themeColors: true, width: 360, height: 320, title: 'Add libraries by link' });
    figma.on('close', () => resolve(null));
    figma.clientStorage.getAsync('token').then((token) => figma.ui.postMessage({ type: 'init', hasToken: !!token, links: libraries.map((l) => l.link).join('\n') }));
    figma.ui.onmessage = async (msg) => {
      try {
        if (msg.type === 'save') {
          const parsed = String(msg.links || '').split(/\s+/).filter(Boolean).map((link) => ({ link, lib: parseLink(link) }));
          const bad = parsed.filter((p) => !p.lib).map((p) => p.link);
          if (bad.length) { figma.ui.postMessage({ type: 'error', message: 'Not a Figma file link: ' + bad.join(', ') }); return; }
          const token = String(msg.token || '').trim();
          if (parsed.length && !token && !(await figma.clientStorage.getAsync('token'))) { figma.ui.postMessage({ type: 'error', message: 'A token is needed to read the libraries.' }); return; }
          if (token && !sendableToken(token)) { figma.ui.postMessage({ type: 'error', message: BAD_TOKEN }); return; }
          if (token) await figma.clientStorage.setAsync('token', token);
          // one entry per library file, however many links name it
          const seen = new Set();
          const next = parsed.filter((p) => { const k = /** @type {any} */ (p.lib).fileKey; return seen.has(k) ? false : (seen.add(k), true); }).map((p) => ({ link: p.link, .../** @type {any} */ (p.lib) }));
          // the last run was counted against the old libraries, so it no longer describes them; a token alone changes nothing counted
          const keysOf = (/** @type {any[]} */ ls) => ls.map((l) => l.fileKey).sort().join();
          setLibraries(next);
          afterSave(keysOf(next) !== keysOf(libraries));
          figma.closePlugin();
        } else if (msg.type === 'forget') {
          await figma.clientStorage.deleteAsync('token');
          figma.ui.postMessage({ type: 'init', hasToken: false, links: msg.links });
        } else if (msg.type === 'cancel') figma.closePlugin();
      } catch (e) {
        figma.ui.postMessage({ type: 'error', message: String((e && /** @type {any} */ (e).message) || e) });
      }
    };
  });
}

const txt = (/** @type {string} */ s, /** @type {any} */ type, /** @type {any} */ extra) => h(Text, { fontFamily: 'Inter', ...type, fill: UI.text, ...extra }, s);

const chip = (/** @type {number} */ pct) => {
  const b = bandOf(pct);
  return h(AutoLayout, { fill: b.fill, cornerRadius: UI.radiusControl, height: 20, padding: { horizontal: 6 }, verticalAlignItems: 'center' },
    txt(b.word, UI.body, { fontWeight: 500, fill: b.ink }));
};

const divider = (/** @type {string} */ key) => h(Rectangle, { key, width: 'fill-parent', height: 1, fill: UI.border });

const row = (/** @type {any} */ r) => h(AutoLayout, { key: r.key, width: 'fill-parent', padding: { vertical: UI.s2 }, spacing: UI.s2, verticalAlignItems: 'center' },
  h(AutoLayout, { direction: 'vertical', width: 'fill-parent' },
    txt(r.label, UI.body, { fontWeight: 500 }),
    // the share stays a pass rate, like the total; the line under it names what failed, which is what someone fixes
    r.total
      ? h(Text, { fontFamily: 'Inter', ...UI.body, fill: UI.textSecondary }, h(Span, { fill: r.bad ? UI.textDanger : UI.textSecondary }, r.miss), ` · ${r.total.toLocaleString()} checked`)
      : txt('Nothing to check', UI.body, { fill: UI.textSecondary })),
  r.pct === null
    ? txt('—', UI.body, { fill: UI.textTertiary })
    : h(AutoLayout, { spacing: UI.s2, verticalAlignItems: 'center' }, txt(r.pct + '%', UI.body, { fontWeight: 500 }), chip(r.pct)));

// FigUI3's radio: a 16px circle, grey under a faint ring, brand with a white dot when chosen. The scope sits above
// Run, as what the next scan covers, so it does not read as a filter on the last result.
const radios = (/** @type {string} */ value, /** @type {(v: string) => void} */ set) =>
  h(AutoLayout, { spacing: UI.s25, verticalAlignItems: 'center' },
    ...SCOPES.map((o) => h(AutoLayout, { key: o.option, spacing: UI.s2, verticalAlignItems: 'center', onClick: () => set(o.option) },
      h(AutoLayout, { width: 16, height: 16, cornerRadius: 8, horizontalAlignItems: 'center', verticalAlignItems: 'center',
        fill: o.option === value ? UI.brand : UI.bgHover, stroke: o.option === value ? UI.brandHover : UI.borderTranslucent },
        o.option === value ? h(Ellipse, { width: 6, height: 6, fill: UI.onBrand }) : null),
      txt(o.label, UI.body))));

// FigUI3's checkbox: a 16px square, grey under a faint ring, brand with a white tick when on; the count at the row's end
const TICK = '<svg width="16" height="16" viewBox="0 0 16 16" xmlns="http://www.w3.org/2000/svg"><path d="M4.5 8.2l2.3 2.3 4.7-4.8" stroke="#FFFFFF" stroke-width="1.5" fill="none"/></svg>';
const checkRow = (/** @type {string} */ name, /** @type {number} */ n, /** @type {boolean} */ on, /** @type {() => void} */ click) =>
  h(AutoLayout, { key: 'lib-' + name, width: 'fill-parent', spacing: UI.s2, padding: { vertical: 2 }, verticalAlignItems: 'center', onClick: click },
    h(AutoLayout, { width: 16, height: 16, cornerRadius: 4, fill: on ? UI.brand : UI.bgHover, stroke: on ? UI.brandHover : UI.borderTranslucent }, on ? h(SVG, { src: TICK }) : null),
    txt(name, UI.body, { width: 'fill-parent' }),
    txt(n.toLocaleString() + (n === 1 ? ' instance' : ' instances'), UI.body, { fill: UI.textSecondary }));

// 16px chevrons in the secondary text colour
const chevron = (/** @type {string} */ d) => `<svg width="16" height="16" viewBox="0 0 16 16" xmlns="http://www.w3.org/2000/svg"><path d="${d}" stroke="#000000" stroke-opacity="0.6" fill="none"/></svg>`;
const CHEVRON_DOWN = chevron('M5 7l3 3 3-3');
const CHEVRON_UP = chevron('M5 9l3-3 3 3');

function AdoptionScore() {
  const [result, setResult] = useSyncedState('result', /** @type {any} */ (null));
  const [error, setError] = useSyncedState('error', '');
  const [scope, setScope] = useSyncedState('scope', 'file');
  const [open, setOpen] = useSyncedState('open', false);
  const [libraries, setLibraries] = useSyncedState('libraries', /** @type {any[]} */ ([]));
  // the libraries found that the person unticked: they do not count as the system
  const [notSystem, setNotSystem] = useSyncedState('notSystem', /** @type {string[]} */ ([]));

  usePropertyMenu([
    { itemType: 'action', propertyName: 'libraries', tooltip: 'Add libraries by link…' },
  ], ({ propertyName }) => {
    if (propertyName === 'libraries') return connect();
  });

  const connect = () => openLibraries(libraries, setLibraries, (changed) => { setError(''); if (changed) setResult(null); });

  const widgetId = useWidgetNodeId();
  const run = async () => {
    try {
      // the widget itself is left out, in case clicking it selected it
      // a layer whose ancestor is also selected is already in that scan: counting it again would score it twice
      const picked = new Set(figma.currentPage.selection.map((n) => n.id));
      const inPicked = (n) => { for (let up = n.parent; up; up = up.parent) if (picked.has(up.id)) return true; return false; };
      const selected = figma.currentPage.selection.filter((n) => n.id !== widgetId && !inPicked(n));
      if (scope === 'selection' && !selected.length) throw new Error('Nothing selected: select frames, then run again.');
      const t = await scan(scope, libraries, selected);
      setResult({ ...t, scope, at: new Date().toISOString() });
      // a box unticked for a library this scan no longer finds is dropped, so it cannot come back unasked
      if (t.libs) setNotSystem(notSystem.filter((n) => t.libs.some((/** @type {any} */ l) => l.name === n)));
      setError('');
    } catch (e) {
      const msg = String((e && /** @type {any} */ (e).message) || e);
      setError(msg);
      figma.notify('Adoption score: ' + msg, { error: true });
    }
  };

  const s = result ? score(result, notSystem) : null;
  // the run's time in UTC, as the ISO string stores it: the widget sandbox's Intl support is not relied on
  const when = result ? String(result.at).slice(0, 16).replace('T', ' ') + ' UTC' : '';
  // libraries set by link name the system; otherwise the last scan's libraries are listed, each with a box for whether it counts
  const toggle = (/** @type {string} */ name) => setNotSystem(notSystem.includes(name) ? notSystem.filter((n) => n !== name) : notSystem.concat([name]));
  const found = result && !result.system && (result.libs || []).length ? result.libs : null;
  // a result kept from before the card named libraries: a scan lists them
  const source = libraries.length
    ? txt('System: ' + libraries.map((/** @type {any} */ l) => l.name).join(', '), UI.body, { fill: UI.textSecondary, width: 'fill-parent' })
    : found
      ? h(AutoLayout, { direction: 'vertical', width: 'fill-parent', spacing: UI.s1 },
          txt('Counts as the system', UI.body, { fontWeight: 500 }),
          ...found.map((/** @type {any} */ l) => checkRow(l.name, l.instances, !notSystem.includes(l.name), () => toggle(l.name))))
      : result && !result.system && !result.libs ? txt('Run again to list the libraries the screens use.', UI.body, { fill: UI.textSecondary, width: 'fill-parent' }) : null;
  const where = result ? `${result.screens} ${result.screens === 1 ? 'screen' : 'screens'} on ${result.scope === 'file' ? result.pages + ' pages' : result.scope === 'page' ? 'this page' : 'the selection'} · ${when}` : '';

  return h(AutoLayout, { direction: 'vertical', width: 360, fill: UI.bg, cornerRadius: UI.radiusWindow, stroke: UI.border, effect: { type: 'drop-shadow', color: { r: 0, g: 0, b: 0, a: 0.15 }, offset: { x: 0, y: 2 }, blur: 6 } },
    h(AutoLayout, { direction: 'vertical', width: 'fill-parent', padding: { horizontal: UI.s3, top: UI.s25, bottom: UI.s2 }, spacing: UI.s2 },
      txt('Adoption score', UI.heading),
      s && s.total !== null
        ? h(AutoLayout, { spacing: UI.s25, verticalAlignItems: 'center' },
            txt(String(s.total), { fontSize: 40, lineHeight: 48, fontWeight: 600 }),
            h(AutoLayout, { direction: 'vertical', spacing: UI.s1 }, chip(s.total), txt('out of 100', UI.body, { fill: UI.textSecondary })))
        : result ? txt('Nothing to score: no screens found.', UI.body, { fill: UI.textSecondary, width: 'fill-parent' }) : null,
      source),
    // the checks fold under the total, so a card left on the canvas can be just the number
    s ? h(AutoLayout, { direction: 'vertical', width: 'fill-parent', padding: { horizontal: UI.s3 } },
        divider('details-line'),
        h(AutoLayout, { width: 'fill-parent', padding: { vertical: UI.s2 }, spacing: UI.s1, verticalAlignItems: 'center', onClick: () => setOpen(!open) },
          txt('Details', UI.body, { fontWeight: 500, width: 'fill-parent' }),
          h(SVG, { src: open ? CHEVRON_UP : CHEVRON_DOWN })),
        ...(open ? s.rows.flatMap((r) => [divider('line-' + r.key), row(r)]) : [])) : null,
    error ? h(AutoLayout, { width: 'fill-parent', padding: { horizontal: UI.s3, vertical: UI.s2 } }, txt('Error: ' + error, UI.body, { fill: UI.textDanger, width: 'fill-parent' })) : null,
    divider('footer-line'),
    h(AutoLayout, { direction: 'vertical', width: 'fill-parent', padding: UI.s25, spacing: UI.s25 },
     radios(scope, setScope),
     h(AutoLayout, { width: 'fill-parent', spacing: UI.s2, verticalAlignItems: 'center' },
      txt(where, UI.body, { fill: UI.textSecondary, width: 'fill-parent' }),
      h(AutoLayout, { fill: UI.brand, cornerRadius: UI.radiusControl, height: 32, padding: { horizontal: UI.s3 }, verticalAlignItems: 'center', onClick: run, hoverStyle: { fill: UI.brandHover } },
        txt(result ? 'Run again' : 'Run scan', UI.body, { fontWeight: 500, fill: UI.onBrand })))));
}

widget.register(AdoptionScore);
// the tests read these (tests/test-adoption-score.mjs); in Figma there is no module
if (typeof module !== 'undefined') module.exports = { score, librariesOf, LOCAL, OTHER };
