// @runs: the audit dashboard's Audit (tools/figma-audit/server.mjs serves it at /scripts), as well as a session.
// Scanner — SHARED by every project. Produces CANDIDATES only; every one still
// has to survive judgement against the project's recorded rulings.
// The caller prepends `const TARGETS`, `const SCALES` and `const TOKENS`:
// TARGETS is which component sets to scan; SCALES is the project's recorded
// option order; TOKENS is {semantic, spacing, radius, textRole, allowedKeys, …} — the semantic
// collection's NAME and the value scales. All three are project rules, and
// this file must hold none of them.
//
// A missing rule SKIPS its check. It never falls back to a default, because
// any default here is some other project's answer: this file shipped with
// one project's semantic collection name hardcoded and reported 210 findings
// against a second project, whose collection was named differently and whose
// every binding was correct. A shared scanner carrying one library's constants is not shared.
//
// Facts are gathered first and judged by checkFacts(), a pure function, so the
// checks run in node against captured facts with no Figma at all: run this
// body with no `figma` in scope and it returns checkFacts itself.
//
//   facts       { pages: [{ name, id, sets: [setNode] }] } — every page of
//               the file in order (the page-name check reads them all; the
//               page filter is a rule, so it runs inside), each with its
//               top-level COMPONENT_SET and COMPONENT nodes. Live these are
//               the nodes themselves; headless, a dump of the properties the
//               rules read.
//   T           the TOKENS object; SCALES and TARGETS as the caller prepends
//               them.
//   resolveVar  async (id, pins, numbers) -> { name, collection, key, zero, colours } | null, `colours` a paint (below, { cols, inModes, more }) read with `pins`' collections in the mode each gives,
//               and `numbers`, asked for, the same of one that holds a number or a word (zero: every mode resolves to 0;
//               the contrast walk reads it only live, where a variant has findAll). Live, a cached read
//               of the variable and its collection; headless, a map.
//   file        { collections: [{ modes: [{ name }] }], variables, pages,
//               textStyles, effectStyles } — the library-level counts the
//               measures carry. File facts, not node facts, passed beside
//               them so the headless run reproduces `measures` whole and the
//               composition of that object stays in one place.
async function checkFacts(facts, T, SCALES, TARGETS, resolveVar, file) {
  const TOKENS = T;
  const TOK=(typeof TOKENS!=="undefined"&&TOKENS)||{};
  const OVERLAY=Array.isArray(TOK.overlayComponents)&&TOK.overlayComponents.length?new Set(TOK.overlayComponents):null;
  // A scale is a non-empty list of finite numbers; anything else ([] from a
  // capture that found no family, a string, a copied placeholder) is no scale,
  // so its verdict is skipped, never a throw from reducing an empty list or a
  // nearest step computed against a string. An invalid one is said in
  // `settings`, apart from an absent key, which is a rule not stated.
  const settingsNotes=[];
  const scaleOf=k=>{const s=TOK[k];if(s===undefined||s===null)return null;
    if(Array.isArray(s)&&s.length&&s.every(x=>typeof x==="number"&&Number.isFinite(x)))return s;
    settingsNotes.push("tokens."+k+" ignored (not a list of numbers)");return null;};
  const SPACING=scaleOf("spacing"), COLL=TOK.semantic?[].concat(TOK.semantic):null, TEXTROLE=TOK.textRole||null;
  const RADIUS=scaleOf("radius");
  const SIZING=scaleOf("sizing");
  const sizeSeen={}; // size name -> [{set, height}], compared across sets after the walk
  // Dev Mode notes, compared across components after the walk: a note's text, whitespace and case aside ->
  // { text, by: Map(component name -> { ids, paths }) }. Keyed by name, so a set's variants are one component.
  const noteSeen=new Map();
  // the plain label first: labelMarkdown carries formatting, so "**Value** table" and "Value table" would differ
  const noteText=a=>String((a&&(a.label||a.labelMarkdown))||"").replace(/\s+/g," ").trim();
  const noteKey=a=>noteText(a).toLowerCase();
  const notesAt=(n,set,at,inherited)=>{ if(!Array.isArray(n.annotations)) return;
    for(const a of n.annotations){ const k=noteKey(a); if(!k||(inherited&&inherited.has(k))) continue;
      const e=noteSeen.get(k)||(noteSeen.set(k,{text:noteText(a),by:new Map()}),noteSeen.get(k));
      const w=e.by.get(set.name)||(e.by.set(set.name,{ids:new Set(),paths:new Set()}),e.by.get(set.name));
      w.ids.add(set.id); w.paths.add(at); } };
  // The collection KEYS a binding may come from — discovery's `allowedKeys`,
  // a list or the object FCA.discover returns. Names are not unique across
  // libraries, so only the key can tell a leaked binding from a good one.
  // Absent, the check does not run.
  const ALLOWED=TOK.allowedKeys?new Set(Array.isArray(TOK.allowedKeys)?TOK.allowedKeys:Object.keys(TOK.allowedKeys)):null;
  // On a scale or off it, and if off, the nearest step — the fix a reader
  // needs, where "off the scale" alone sends them to look the scale up.
  const near=(v,s)=>s.reduce((a,x)=>Math.abs(x-v)<Math.abs(a-v)?x:a,s[0]);
  const onScale=(v,s,scale)=>s?(s.includes(v)?" (on the "+scale+" scale)":" (off the "+scale+" scale; nearest step "+near(v,s)+")"):"";
  // Each candidate carries two sentences (design-standard rule 10): `text`
  // says what goes wrong and what it does to the people using the component,
  // in their words, and `advice` says the fix. The rule stays in `rule` and
  // `key`. A raw value costs the same thing wherever it sits, so its two
  // sentences are written once here. The property names are the Figma
  // panel's, not the plugin API's.
  const SAY={paddingTop:"top padding",paddingRight:"right padding",paddingBottom:"bottom padding",paddingLeft:"left padding",
    topLeftRadius:"top-left radius",topRightRadius:"top-right radius",bottomLeftRadius:"bottom-left radius",bottomRightRadius:"bottom-right radius",
    strokeTopWeight:"top",strokeBottomWeight:"bottom",strokeLeftWeight:"left",strokeRightWeight:"right",
    fontFamily:"font family",fontSize:"font size",fontStyle:"font weight",
    minWidth:"minimum width",maxWidth:"maximum width",minHeight:"minimum height",maxHeight:"maximum height"};
  const RAW={spacing:"so a change to the spacing tokens never reaches it",radius:"so a change to the radius tokens never reaches it",
    colour:"so it ignores the theme's modes and every colour change made in the library",type:"so a change to the type tokens never reaches it",
    stroke:"so a change to the stroke tokens never reaches it"};
  const FIELD={fontWeight:"font weight",fills:"fill",strokes:"stroke colour",effects:"effect",opacity:"opacity",itemSpacing:"gap",strokeWeight:"stroke weight",
    strokeTopWeight:"top stroke weight",strokeBottomWeight:"bottom stroke weight",strokeLeftWeight:"left stroke weight",strokeRightWeight:"right stroke weight"};
  const fieldName=f=>FIELD[f]||SAY[f]||f;
  // The colour variable a raw colour should be bound to: the one holding exactly that
  // colour, else the closest by OKLab distance when it is close enough to be the same
  // colour drawn by hand (NEAR_COLOUR), from the semantic collections when the project
  // names them. The same rule as the nearest spacing step. The caller passes the file's
  // colour variables in file.colours ({name, collection, r, g, b, a}, the collection's
  // default mode); without them no suggestion is made.
  const NEAR_COLOUR=0.03;
  const PALETTE=(file&&Array.isArray(file.colours)?file.colours:[]).filter(c=>c&&typeof c.r==="number");
  // colour.js srgbToOklab and oklabDistance, held to it by tools/shared/test-colour.mjs
  const srgbToOklab = (c) => {
  const r = srgbToLinear(c.r), g = srgbToLinear(c.g), b = srgbToLinear(c.b);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s, 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s];
};
  const oklabDistance = (x, y) => { const p = srgbToOklab(x), q = srgbToOklab(y); return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); };
  const hex=(c,a)=>"#"+[c.r,c.g,c.b].map(x=>Math.round(x*255).toString(16).padStart(2,"0")).join("").toUpperCase()+(a<1?" at "+Math.round(a*100)+"%":"");
  const suggest=(paint)=>{
    if(!paint||!paint.color||!PALETTE.length) return null;
    const a=(paint.opacity===undefined?1:paint.opacity)*(paint.color.a===undefined?1:paint.color.a);
    // the semantic collections first; a colour only a primitive holds is still named
    const pick=(pool)=>{ let best=null;
    for(const c of pool){ if(Math.abs((c.a===undefined?1:c.a)-a)>0.01) continue; const d=oklabDistance(paint.color,c); if(!best||d<best.d) best={c,d}; }
      return best&&best.d<=NEAR_COLOUR?best:null; };
    const sem=COLL?PALETTE.filter(c=>COLL.includes(c.collection)):[];
    const best=(sem.length&&pick(sem))||pick(PALETTE);
    if(!best) return {hex:hex(paint.color,a)};
    return {hex:hex(paint.color,a),name:best.c.collection+"/"+best.c.name,exact:best.d<0.002};
  };
  const bindColour=(label,paint)=>{ const s=suggest(paint);
    if(s&&s.name) return s.exact?"Bind the "+label+" to "+s.name+", which holds this colour ("+s.hex+").":"Bind the "+label+" to "+s.name+", the closest colour variable to "+s.hex+", or record why it differs.";
    return "Bind the "+label+" to a colour variable"+(COLL?" from "+COLL.join(" or "):"")+"."+(s?" No colour variable holds "+s.hex+" or one close to it.":""); };
  const bindTo=(label,v,s,scale)=>s?(s.includes(v)?"Bind the "+label+" to the "+scale+" variable for "+v+".":"Bind the "+label+" to the nearest "+scale+" step, "+near(v,s)+", or record why it is "+v+"."):"Bind the "+label+" to a "+scale+" variable.";
  // Which pages hold components, as a regex source. One project marks them with
  // ❖/🚧 and a second inherited that, but a third library will not — a page
  // filter is a naming convention, which is the definition of a project rule.
  // Absent, every page is walked: scanning too much is a slow audit, while
  // scanning by another project's convention is an EMPTY one that reports clean.
  const PAGES=TOK.componentPages?new RegExp(TOK.componentPages):null;
  // Sections a project keeps out of the audit — a DEPRECATED section, say. A page
  // name cannot tell which section it sits in; only its position can, so the walk
  // remembers the last section header it passed. Both rules come from TOKENS, and
  // either one missing excludes nothing. sweep.js carries the same two lines.
  const SECTION=TOK.sectionHeader?new RegExp(TOK.sectionHeader):null;
  const SKIPSEC=new Set(TOK.excludeSections||[]);
  let section=null;
  // The state axis and its resting value come from the recorded option order:
  // SCALES.State[0] is the resting state by construction, since the scale is
  // written in canonical order. A library calling the axis something else says
  // so in `stateAxis`, and one with no recorded scale skips the check.
  // A component that calls it something else than its library is named in `stateAxes`, null for none: projects.cjs
  // stateAxisIn, copied because Figma imports nothing, held to it by test-audit.mjs.
  const stateAxisIn=name=>TOK.stateAxes&&Object.prototype.hasOwnProperty.call(TOK.stateAxes,name)?TOK.stateAxes[name]:TOK.stateAxis||null;
  // An EMPTY target list means every set. A first run has no fingerprints to
  // enumerate from, and "scan nothing" is never what a caller meant by "audit".
  const want=new Set(TARGETS);
  const all=want.size===0;
  // Which rule families this run could exercise. The state check needs the
  // state axis and its resting value; the option-order check needs a recorded
  // scale; the rest always run. A row of a family that did not run may not
  // be closed by this run, and the writer holds the caller to that.
  const ran=["naming","structure","properties","metadata","tokens","accessibility"];
  if(typeof SCALES!=="undefined"&&SCALES&&[TOK.stateAxis,...Object.values(TOK.stateAxes||{})].some(a=>a&&SCALES[a]&&SCALES[a][0])) ran.push("states");
  if(typeof SCALES!=="undefined"&&SCALES&&Object.keys(SCALES).length) ran.push("schema");
  // A note is compared across the library, so only a full run can say no component shares it.
  if(all) ran.push("annotations");
  const b=(n,k)=>n.boundVariables&&n.boundVariables[k];
  // An unbound zero gap is raw where the library tokenises zero (report ce9e24cb: 45 unbound in a library that bound
  // 3217 of its 3265): its spacing scale has a 0 step, or, without one, most of its zero gaps are bound. The count runs
  // over every set in the file, whatever the run's scope, and only when the scale does not settle it.
  const ZERO_GAP=SPACING&&SPACING.includes(0)?true:(()=>{ let bound=0, raw=0;
    const count=n=>{ if(n.type==="INSTANCE"||n.type==="SLOT") return;
      if(n.layoutMode&&n.layoutMode!=="NONE"&&n.layoutMode!=="GRID"&&n.itemSpacing===0&&n.primaryAxisAlignItems!=="SPACE_BETWEEN"){ if(b(n,"itemSpacing")) bound++; else raw++; }
      for(const c of n.children||[]) count(c); };
    // the variants, as the walk reads them: a set frame's own gap is never checked, so it is not counted either
    for(const p of facts.pages) for(const s of p.sets) for(const v of (s.type==="COMPONENT_SET"?s.children||[]:[s])) count(v);
    return bound>raw; })();
  // Measures accumulate as the walk goes. They are only RETURNED on a full scan:
  // a targeted re-audit of three sets counts three sets, and writing that over a
  // library measure of sixty-four would report a collapse that never happened.
  const M={sets:0,variants:0,described:0,nodes:0,groups:0,hidden:0,bound:0,unbound:0,autoNamed:0,layers:0,frames:0,staticFrames:0,guidable:0,guided:0,contrastTotal:0,contrastPass:0,rtlSets:0,rtlVariants:0};
  // Measures describe the LIBRARY, so they are only honest when nothing was
  // skipped — and "nothing skipped" is not the same as "TARGETS was empty". The
  // dashboard audits everything by naming all 64 sets explicitly, which the
  // empty-list test read as a partial scan, so a completed full audit wrote no
  // measures at all and the page stayed on "Nothing measured yet" forever.
  let skipped=0; const walked=[];
  const def=(v,d)=>v===undefined||v===null?d:v;
  // Slot parts (figma-standard rule 25): a public component every use of which
  // sits inside other components on its own page, in a slot or directly, like
  // `Tabs - Tab item` in `Tabs`. It is chosen through its parent, so the
  // guidance check below asks it for no section. Decided by where it is used,
  // never by its name: the family-name test this replaced missed `Photo upload
  // preview item` and `Dropdown menu item - Checkbox`, and asked them for the
  // sections figma-component-descriptions never writes for a part (2026-10-25).
  // An instance inside another instance belongs to that instance's main, walked
  // as its own set, so a tab item in the Tabs a Page header holds stays Tabs'.
  const slotParts=new Set();
  {
    const mainOf=async n=>typeof n.getMainComponentAsync==="function"?await n.getMainComponentAsync().catch(()=>null):(n.mainComponent||null);
    const setName=m=>m?(m.parent&&m.parent.type==="COMPONENT_SET"?m.parent.name:m.name):null;
    const home=new Map(), users=new Map();
    for(const p of facts.pages) for(const set of p.sets) home.set(set.name,p);
    for(const p of facts.pages) for(const set of p.sets){
      const look=async n=>{
        if(n.type==="INSTANCE"){ const part=setName(await mainOf(n));
          if(part&&part!==set.name){ if(!users.has(part)) users.set(part,new Set()); users.get(part).add(p); } return; }
        for(const c of n.children||[]) await look(c);
      };
      for(const v of (set.type==="COMPONENT_SET"?set.children:[set])) for(const c of v.children||[]) await look(c);
    }
    for(const [part,pages] of users) if(home.has(part)&&[...pages].every(p=>p===home.get(part))) slotParts.add(part);
  }
  // WCAG relative luminance and contrast (figma-standard rule 32), for an
  // opaque surface and a text colour already blended over it: the toolkit's one
  // formula (tools/shared/colour.js), a copy because Figma imports nothing, held
  // to it character for character by tools/shared/test-colour.mjs.
  const srgbToLinear = (c) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  const relativeLuminance = (c) => 0.2126 * srgbToLinear(c.r) + 0.7152 * srgbToLinear(c.g) + 0.0722 * srgbToLinear(c.b);
  const contrastRatio = (a, b) => { const x = relativeLuminance(a), y = relativeLuminance(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  // A variant's name as its prop values: the toolkit's one reader (tools/shared/names.js), a copy
  // for the same reason, held to it by tools/shared/test-names.mjs.
  const variantValues = (name) => Object.fromEntries(String(name ?? '').split(/,\s*/).filter((p) => p.includes('=')).map((p) => { const i = p.indexOf('='); return [p.slice(0, i).trim(), p.slice(i + 1).trim()]; }));
  // A text painted or sized in parts, as one layer-like object a part: Figma answers `figma.mixed` for what its parts
  // do not share, and a stored text brings them as `fillRuns`. Any other layer is its own one part. A part of spaces
  // alone draws nothing. The caller keeps the layer itself for its path, name and node.
  const APART=["fills","fontSize","fontWeight"]; // what its parts may differ in
  const runsOf=n=>{
    if(n.type!=="TEXT") return [n];
    let segs=Array.isArray(n.fillRuns)?n.fillRuns:null;
    if(!segs&&APART.some(k=>typeof n[k]==="symbol")&&typeof n.getStyledTextSegments==="function")
      segs=n.getStyledTextSegments([...APART,"fontName","boundVariables"]).map(s=>Object.assign({},s,{own:{fontName:s.fontName,boundVariables:s.boundVariables||{}},boundVariables:null}));
    if(!segs) return [n];
    return segs.filter(s=>String(s.characters).trim()).map(s=>{
      const bound=s.boundVariables?s.boundVariables.fills:s.fills.map(p=>p.boundVariables&&p.boundVariables.color);
      return {type:"TEXT",name:n.name,fills:s.fills,fontSize:def(s.fontSize,n.fontSize),fontWeight:def(s.fontWeight,n.fontWeight),boundVariables:bound&&bound.some(Boolean)?{fills:bound}:{},own:s.own}; }); };
  const solid=n=>Array.isArray(n.fills)?n.fills.filter(f=>f.visible!==false&&f.type==="SOLID").pop()||null:null;
  // ---- Colour in every mode, for the WCAG checks below (figma-standard rules 32, 39). A paint is read, never stored:
  // { cols, inModes, more }. `cols` ({ id: { name, modes, base } }) are the collections of several modes it is read through and no
  // layer pins, `inModes(modes)` its { r, g, b, a } where each is in the mode given ({ id: mode name }), or { unread: why }, and
  // `more` why some mode of it is not known at all. A bound paint is its variable's (resolveVar's `colours`), with the
  // variable's own alpha; a raw one is the colour on screen, in no collection. `still`: it is known only where every collection is in
  // its default, so whatever it is measured against is too.
  const NONTEXT=typeof TOK.nonTextContrast==="number"?TOK.nonTextContrast:null;
  const STATED=new Set(Array.isArray(TOK.stated)?TOK.stated:[]);
  const A11Y_UNDETERMINED=[];
  const UNREAD=new Map(); // why a colour is not judged in every mode -> each place it was met, `set / layer`
  const unjudged=(why,at)=>{ if(!why) return; if(!UNREAD.has(why)) UNREAD.set(why,new Set()); UNREAD.get(why).add(at); };
  const places=at=>[...at].slice(0,3).join(", ")+(at.size>3?" and "+(at.size-3)+" more":"");
  const raw=value=>({cols:{},inModes:()=>value}), under=(a,b)=>({cols:Object.assign({},a.cols,b&&b.cols),more:a.more||(b&&b.more),still:a.still||!!(b&&b.still)});
  // Which axis a collection's modes make: tools/tokens/modes.cjs axisKey, a copy because Figma imports nothing, held to it by
  // tests/test-audit.mjs. Two collections with the same key move together, any other two each on their own.
  /* mode-slug generated start — written by tools/tokens/sync-mode-slug.mjs, held to tools/tokens/modes.cjs; never edit by hand */
  const modeSlug=name=>{ const n=String(name).normalize("NFC").replace(/[\u200C\u200D]/g,"").trim();
    return (/^-\s*(?=[0-9])/.test(n)?"minus-":"")+n.replace(/([\p{Ll}\p{N}])(\p{Lu})/gu,"$1-$2").toLowerCase()
      .replace(/(?:[^\p{L}\p{Mn}\p{Mc}\p{N}]|[\uFE00-\uFE0F\u{E0100}-\u{E01EF}])+/gu,"-").replace(/^-+|-+$/g,""); };
  /* mode-slug generated end */
  const axisKey=modes=>modes.map(modeSlug).sort().join("|");
  // The combinations of modes a page can show `cols` in: each axis in each of its modes, and, where its collections do not
  // rest in the same one, as they are when nobody sets it, with every other axis in each of its own.
  // -> { axes: [[label of each step]], list: [{ modes: { id: mode name }, on: [the step each axis is at] }], partial }
  // Five axes of four modes: the most one colour has in the three public libraries stored is 37 (2026-12-24), and eight such
  // axes (65,536) took a quarter of a second a layer. Past it each axis is moved with the others at rest, and `partial` says so.
  const MOST_COMBINATIONS=1024;
  const combosMet=new Map();
  const combosOf=cols=>{ const id=JSON.stringify(cols); if(combosMet.has(id)) return combosMet.get(id);
    const byKey=new Map();
    for(const [c,{name,modes,base}] of Object.entries(cols)){ const k=axisKey(modes); if(!byKey.has(k)) byKey.set(k,[]);
      byKey.get(k).push({c,base,name:def(name,c),modes:modes.map(m=>[modeSlug(m),m]).sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:0).map(x=>x[1])}); }
    const axes=[...byKey.values()].map(of=>{ const [first]=of, order=cols[first.c].modes;
      const steps=first.modes.map((label,i)=>({label,name:first.name,modes:Object.fromEntries(of.map(x=>[x.c,x.modes[i]]))})).sort((a,b)=>order.indexOf(a.label)-order.indexOf(b.label));
      let rest=steps.findIndex(s=>of.every(x=>s.modes[x.c]===x.base));
      if(rest<0) rest=steps.push({unset:of.filter((x,i)=>of.findIndex(y=>y.base===x.base)===i).map(x=>x.name+": "+x.base).join(" with "),modes:Object.fromEntries(of.map(x=>[x.c,x.base]))})-1;
      return {steps,rest}; });
    const all=axes.reduce((n,a)=>n*a.steps.length,1), rest=axes.map(a=>a.rest);
    const ons=all<=MOST_COMBINATIONS?axes.reduce((l,a)=>l.flatMap(on=>a.steps.map((_,i)=>[...on,i])),[[]])
      :[rest,...axes.flatMap((a,x)=>a.steps.map((_,i)=>rest.map((r,y)=>y===x?i:r)).filter(on=>on[x]!==a.rest))];
    // (a mode's name two axes have says whose it is)
    const twice=(s,a)=>axes.some(o=>o!==a&&o.steps.some(x=>x.label&&modeSlug(x.label)===modeSlug(s.label)));
    const got={axes:axes.map(a=>a.steps.map(s=>s.unset||(twice(s,a)?s.name+": "+s.label:s.label))),
      list:ons.map(on=>({on,modes:Object.assign({},...on.map((i,x)=>axes[x].steps[i].modes))})),
      ...(all>MOST_COMBINATIONS&&{partial:"its colours have "+all+" combinations of modes, over the "+MOST_COMBINATIONS+" judged, so each collection's modes are judged only with the others in their default"})};
    combosMet.set(id,got); return got; };
  // The modes that make a colour fail, as few as say it: each failing combination without every axis whose other modes fail
  // the same. [""] where it fails in all of them. `bad`: the places of the failing ones in `list`.
  const failingModes=({axes,list},bad)=>{ const tallies=new Map(), names=new Set();
    const at=(on,keep)=>keep.map(x=>on[x]).join();
    const tally=keep=>{ const k=keep.join(); if(!tallies.has(k)){ const t=new Map(); list.forEach(({on},i)=>{ const p=at(on,keep), n=t.get(p)||[0,0]; n[0]++; if(bad.has(i)) n[1]++; t.set(p,n); }); tallies.set(k,t); } return tallies.get(k); };
    for(const i of bad){ const {on}=list[i]; let keep=axes.map((_,x)=>x);
      for(const x of [...keep]){ const less=keep.filter(y=>y!==x), [n,failed]=tally(less).get(at(on,less)); if(n===failed) keep=less; }
      names.add(keep.map(x=>axes[x][on[x]]).join(" and ")); }
    return [...names]; };
  // a paint with its alpha times k: a layer's opacity, and its ancestors', over it
  // (k one number, or one a mode moves, read as a paint is; at 0 there the layer is `out`, not shown)
  const numAt=(k,m)=>typeof k==="number"?k:k.inModes(m);
  const fade=(p,k)=>p&&(k>=1?p:Object.assign({},p,typeof k==="number"?{}:under(p,k),{inModes:m=>{ const c=p.inModes(m), x=numAt(k,m); return c.unread?c:x.unread?x:Object.assign({},c,{a:def(c.a,1)*x},x===0&&typeof k!=="number"?{out:true}:{}); }}));
  const times=(a,b)=>typeof a==="number"&&typeof b==="number"?a*b:Object.assign(under(...[a,b].map(k=>typeof k==="number"?raw():k)),{inModes:m=>{ const [x,y]=[a,b].map(k=>numAt(k,m)); return x.unread?x:y.unread?y:x*y; }});
  // A layer's number in the modes that move it, as `as` reads it: `drawn` where none does (never of one a pin holds at 0,
  // which is not shown: its own reading says so), or where its variable cannot be
  // read, which is said. A weight that is a word is known where it is the one drawn.
  const numberModes=async(n,field,pins,drawn,as)=>{ const al=n.boundVariables&&[].concat(n.boundVariables[field]||[])[0]; if(!al||!al.id) return drawn;
    const t=await resolveVar(al.id,pins,true), c=t&&t.numbers;
    if(!c) return Object.assign(raw(drawn),{more:"its "+({opacity:"opacity",fontSize:"font size"}[field]||"font weight")+" is bound to a variable this run cannot read, so it is judged only at the one Figma drew"});
    return Object.keys(c.cols).length||c.more||n[field]===0?Object.assign({},c,{inModes:m=>{ const x=c.inModes(m); return x.unread?x:typeof x==="number"?(as?as(x):x):n.fontName&&x===n.fontName.style?drawn:{unread:"a "+({fontSize:"font size"}[field]||"font weight")+" of "+x+" is no number"}; }}):drawn; };
  // Whether a text is large (WCAG 1.4.3: 24px, or 18.66px bold), a yes or no, or one a mode moves: by the variables its part is
  // bound to (`own`, runsOf), where its parts differ
  const largeIn=async(text,part,pins)=>{ const n=part.own||text, own=!!part.own||part.fontSize===n.fontSize&&part.fontWeight===n.fontWeight, size=own?await numberModes(n,"fontSize",pins,part.fontSize):part.fontSize;
    const near=x=>x.unread||x>=18.66&&x<24, sizes=typeof size==="number"?[size]:combosOf(size.cols).list.map(x=>size.inModes(x.modes));
    const weight=own&&sizes.some(near)?await numberModes(n,n.boundVariables&&n.boundVariables.fontWeight?"fontWeight":"fontStyle",pins,part.fontWeight):part.fontWeight;
    const large=(s,w)=>s>=24||(s>=18.66&&typeof w==="number"&&w>=700), sized=typeof size==="object", weighed=!!weight&&typeof weight==="object";
    if(!sized&&!weighed) return large(size,weight);
    return Object.assign(under(sized?size:raw(),weighed?weight:raw()),{inModes:m=>{ const s=numAt(size,m), w=weighed?weight.inModes(m):weight; return s.unread?s:w&&w.unread?w:large(s,w); }}); };
  const over=(c,g)=>{ const a=def(c.a,1); return {r:c.r*a+g.r*(1-a),g:c.g*a+g.g*(1-a),b:c.b*a+g.b*(1-a)}; };
  // (a page surface with no colour in some mode says so, and one with none in any is no surface)
  const SURFACES=(file&&Array.isArray(file.surfaces)?file.surfaces:[]).filter(s=>{ const got=combosOf(s.colours.cols).list.map(x=>s.colours.inModes(x.modes)); for(const x of got) unjudged(x.unread,"the page surface "+s.name); return got.some(x=>!x.unread); });
  const paintModes=async(n,field,pins)=>{
    const ps=Array.isArray(n[field])?n[field]:[]; let i=-1;
    for(let j=ps.length-1;j>=0;j--) if(ps[j].visible!==false&&ps[j].type==="SOLID"&&ps[j].color){ i=j; break; }
    if(i<0) return null;
    const p=ps[i], bv=n.boundVariables&&n.boundVariables[field], al=bv&&[].concat(bv)[i];
    if(al&&al.id){ const t=await resolveVar(al.id,pins);
      if(t&&t.colours){ const c=t.colours, got=combosOf(c.cols).list.map(x=>c.inModes(x.modes)), read=got.filter(x=>!x.unread);
        // the paint's own opacity on top of the variable's alpha; a paint whose opacity is only the variable's alpha
        // carried over (a stored snapshot writes it so) is not counted twice
        const po=def(p.opacity,1), k=read.some(x=>Math.abs(def(x.a,1)-po)<0.01)?1:po;
        if(read.length) return fade(c,k);
        // (none of it can be read: the colour Figma drew holds for the mode it was drawn in)
        return Object.assign(raw({r:p.color.r,g:p.color.g,b:p.color.b,a:po}),{still:true,more:got[0].unread+", so it is judged only as Figma drew it"}); }
      return Object.assign(raw({r:p.color.r,g:p.color.g,b:p.color.b,a:def(p.opacity,1)}),{still:true,more:"it is bound to a variable this run cannot read, so it is judged only as Figma drew it"}); }
    return raw({r:p.color.r,g:p.color.g,b:p.color.b,a:def(p.opacity,1)});
  };
  const strokeWeightOf=n=>{ if(!(Array.isArray(n.strokes)&&n.strokes.some(p=>p.visible!==false&&p.type==="SOLID"))) return 0;
    const ws=[n.strokeWeight,n.strokeTopWeight,n.strokeRightWeight,n.strokeBottomWeight,n.strokeLeftWeight].filter(x=>typeof x==="number"); return ws.length?Math.max(...ws):0; };
  // A focus ring: a stroke, or a drop shadow with a spread whose colour is known (a stored snapshot keeps neither the
  // shadow's colour nor its size, so a shadow ring is measured live only)
  const ringOf=n=>{ const w=strokeWeightOf(n); if(w>0) return {width:w,stroke:true};
    const sh=(n.effects||[]).find(e=>e.visible!==false&&e.type==="DROP_SHADOW"&&e.spread>0&&e.color);
    return sh?{width:sh.spread,colour:raw({r:sh.color.r,g:sh.color.g,b:sh.color.b,a:def(sh.color.a,1)})}:null; };
  const ringSig=n=>JSON.stringify([(n.strokes||[]).filter(p=>p.visible!==false),strokeWeightOf(n),(n.effects||[]).filter(e=>e.visible!==false&&e.type==="DROP_SHADOW"&&e.spread>0)]);
  const plain=x=>typeof x==="symbol"?"mixed":x;
  // Everything a person sees in a variant but its colours (colour alone, 1.4.1), and its colours
  const shapeSig=async v=>{ const a=[]; const g=async(n,p)=>{ if(n.visible===false){ a.push(p+" hidden"); return; }
      const m=n.type==="INSTANCE"?await mainOf(n):null;
      a.push([p,n.type,Math.round(def(n.width,0)),Math.round(def(n.height,0)),...(n.type==="TEXT"?[n.characters,n.fontSize,n.fontWeight,n.fontName&&n.fontName.style,n.textDecoration]:[]),
        strokeWeightOf(n),n.topLeftRadius,n.topRightRadius,n.bottomLeftRadius,n.bottomRightRadius,m?m.name+"/"+(m.parent&&m.parent.name):"",
        (n.effects||[]).filter(e=>e.visible!==false).map(e=>e.type+(e.spread||0)).join("+")].map(plain).join("|"));
      for(const c of n.children||[]) await g(c,p+"/"+c.name); };
    await g(v,""); return a.join("\n"); };
  const colourSig=v=>{ const a=[]; const pt=x=>Array.isArray(x)?x.filter(y=>y.visible!==false).map(y=>y.type==="SOLID"&&y.color?[y.color.r,y.color.g,y.color.b,def(y.opacity,1)].map(z=>Math.round(z*255)).join(","):y.type).join("/"):"";
    const g=(n,p)=>{ if(n.visible===false) return; const bv=n.boundVariables||{};
      a.push(p+" f["+pt(n.fills)+"] s["+pt(n.strokes)+"] o"+plain(def(n.opacity,1))+" "+JSON.stringify([bv.fills||null,bv.strokes||null]));
      for(const c of n.children||[]) g(c,p+"/"+c.name); };
    g(v,""); return a.join("\n"); };
  // The knowledge base's component pages (tools/shared/kb-facts.mjs componentBlocks) as file.kb, where the caller passes
  // them: the stored scan always, a live one when `const KBLOCKS` is prepended. Without them the checks that need a kind skip.
  const KB=(file&&file.kb&&typeof file.kb==="object")?file.kb:{};
  const hasKind=k=>!!k&&Object.prototype.hasOwnProperty.call(KB,k)&&Array.isArray(KB[k].parts);
  // the kind a component is: its row in the project's Component kinds (TOK.componentKinds), else the page its name names
  // as a slug, as figma-component-descriptions gives it. tools/shared/kb-facts.mjs slugOf, kindRow, kindOf and kindPart,
  // written here by tools/shared/sync-kind-rule.mjs because Figma imports nothing
  /* kind-rule generated start — written by tools/shared/sync-kind-rule.mjs, held to tools/shared/kb-facts.mjs; never edit by hand */
  const slugOf = (name) => String(name || '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  function kindRow(name, kinds) {
    if (!kinds) return null;
    if (Object.prototype.hasOwnProperty.call(kinds, name)) return kinds[name];
    const slug = slugOf(name), key = Object.keys(kinds).find((k) => slugOf(k) === slug);
    return key ? kinds[key] : null;
  }
  function kindOf(name, blocks, kinds = null) {
    const row = kindRow(name, kinds);
    if (row && row.kind) return Object.prototype.hasOwnProperty.call(blocks, row.kind) ? row.kind : null;
    const slug = slugOf(name);
    return Object.prototype.hasOwnProperty.call(blocks, slug) ? slug : null;
  }
  function kindPart(row, parts, kind) {
    const named = (n) => parts.find((p) => p.part === n);
    const keyed = (p) => (p.keys || []).length > 0 || (p.pseudo || []).includes(':focus-visible');
    if (row && row.part === 'none') {
      const placed = (row.layers || []).filter((l) => named(l.part));
      const at = placed.find((l) => keyed(named(l.part))) || placed[0];
      return at ? { part: named(at.part), layer: at.layer } : null;
    }
    const part = (row && row.part && named(row.part)) || named(kind) || parts.find(keyed) || parts[0];
    return part ? { part, layer: null } : null;
  }
  /* kind-rule generated end */
  // The description's Accessibility section (figma-component-descriptions writes it): its keyed lines, and the KB kind
  // and part its sources name (`(source: KB checkbox › checkbox; WCAG 4.1.2)`)
  const a11ySection=d=>{ const ls=String(d||"").split(/\r?\n/); const i=ls.findIndex(l=>/^\s*#{1,6}\s*accessibility\s*:?\s*$/i.test(l)); if(i<0) return null;
    const lines={}; let kind=null, part=null;
    for(const l of ls.slice(i+1)){ if(/^\s*#{1,6}\s/.test(l)) break; const m=l.match(/^\s*[-*]?\s*([A-Z][A-Za-z]*)\s*:\s*(.*)$/); if(!m) continue; lines[m[1]]=m[2];
      const k=m[2].match(/source:\s*KB ([a-z0-9-]+)(?:\s*›\s*([^;)]+))?/); if(k&&!kind){ kind=k[1]; part=k[2]?k[2].trim():null; } }
    return {lines,kind,part}; };
  const A11Y_KIND=set=>{ const s=a11ySection(set.descriptionMarkdown||set.description||""); if(s&&hasKind(s.kind)) return s.kind; const g=kindOf(set.name,KB,TOK.componentKinds&&typeof TOK.componentKinds==="object"?TOK.componentKinds:null); return hasKind(g)?g:null; };
  // WAI-ARIA's form-control roles and HTML's form elements: a kind whose part is one has a boundary 1.4.11 asks to see
  const FORM_ROLE=/^(checkbox|radio|switch|textbox|combobox|searchbox|slider|spinbutton)$/, FORM_ELEMENT=/^(input|select|textarea)\b/;
  // the states the KB's kind takes, by the word a States line and a variant say them in
  const PSEUDO_STATE={":checked":"checked",":indeterminate":"indeterminate",":disabled":"disabled",":user-invalid":"invalid",":invalid":"invalid"};
  const ARIA_STATE=/^aria-(checked|pressed|expanded|selected|invalid|disabled|current|busy)$/;
  const STATE_WORDS={invalid:["invalid","error"],expanded:["expanded","open"]};
  const GLYPH=new Set(["VECTOR","BOOLEAN_OPERATION","STAR","POLYGON","ELLIPSE"]), BOX=new Set(["FRAME","COMPONENT","RECTANGLE","INSTANCE"]);
  // A layer Figma names itself, by its type (tools/shared/names.js hasDefaultName, of which this is a copy).
  // figma-standard rule 18: a word after the first that starts with a capital breaks sentence
  // case unless it is all capitals, an acronym (`Show AM-PM`). Each part between the marks figma-standard rule 20
  // gives a name (` / `, ` - `) starts afresh, so `Context menu item / Default` passes.
  const capsInside=s=>s.replace(/\(.*?\)/g,"").split(/ \/ | - /).some(seg=>seg.trim().split(/\s+/).slice(1).some(w=>/^[A-Z]/.test(w)&&w!==w.toUpperCase()));
  // figma-standard rule 9: inside its parent a part's layer is the part's last word.
  const lastWord=nm=>{ const w=nm.replace(/^[^\p{L}\p{N}_]+/u,"").replace(/^_/,"").split(" / ")[0].trim().split(/\s+/).pop()||""; return w.charAt(0).toUpperCase()+w.slice(1); };
  const hasDefaultName = (n) => { const w = { FRAME: 'Frame', GROUP: 'Group!', RECTANGLE: 'Rectangle!|Image', ELLIPSE: 'Ellipse!', VECTOR: 'Vector!', LINE: 'Line!', POLYGON: 'Polygon', STAR: 'Star', COMPONENT: 'Component', SECTION: 'Section', SLOT: 'Slot', TEXT: 'Text', BOOLEAN_OPERATION: 'Union!|Subtract!|Intersect!|Exclude!' }[n.type]; return Boolean(w) && w.split('|').some((x) => new RegExp('^' + x.replace('!', '') + (x.endsWith('!') ? '(?: \\d+)?' : ' \\d+') + '$').test(n.name)); };
  // The guidance sections the descriptions skill writes, as headings.
  const SECTION_RE={usage:/^\s*(#{1,6}\s*)?usage\s*:?\s*$/im, dont:/^\s*(#{1,6}\s*)?(don['’]?t|do not|avoid)\s*:?\s*$/im, code:/^\s*(#{1,6}\s*)?code gen(eration)? notes\s*:?\s*$/im};
  // Right to left (figma-standard rule 50), only where the project names its
  // right-to-left languages. The names say which in the findings' text.
  const RTL=typeof TOK.rtlLanguages==="string"&&TOK.rtlLanguages?[TOK.rtlLanguages]:Array.isArray(TOK.rtlLanguages)&&TOK.rtlLanguages.length?TOK.rtlLanguages:null;
  const LANG_NAME={ar:"Arabic",fa:"Farsi",he:"Hebrew",ur:"Urdu"};
  const LANGS=RTL?RTL.map(c=>LANG_NAME[c]||c).join(" and "):"";
  // A side as a word ("Icon left"), or inside camelCase ("iconLeft", "leftIcon").
  const SIDE_G=/(?<![\p{L}])(left|right)(?![\p{L}])|(?<=\p{Ll})(Left|Right)(?!\p{Ll})|^([Ll]eft|[Rr]ight)(?=\p{Lu})/gu;
  const SIDE_W=/(?<![\p{L}])(left|right)(?![\p{L}])/giu;
  const SIDE={test:nm=>{SIDE_G.lastIndex=0;SIDE_W.lastIndex=0;return SIDE_W.test(nm)||(SIDE_G.lastIndex=0,SIDE_G.test(nm));}};
  const caseAs=(m,w)=>m===m.toUpperCase()?w.toUpperCase():m[0]===m[0].toUpperCase()?w[0].toUpperCase()+w.slice(1):w;
  const bySide=nm=>nm.replace(SIDE_W,m=>/^l/i.test(m)?caseAs(m,"leading"):caseAs(m,"trailing")).replace(SIDE_G,m=>/^l/i.test(m)?caseAs(m,"leading"):caseAs(m,"trailing"));
  const DIR_SHAPE=/(?<![\p{L}])(chevrons?|arrows?|carets?)(?![\p{L}])/iu;
  const DIR_WORD=/(?<![\p{L}])(chevrons?|arrows?|carets?|undo|redo|reply|send|forward|back|next|previous|prev|log-?in|log-?out|sign-?in|sign-?out|indent|outdent|skip|rewind|fast-forward|play|step-back|step-forward|external-link|corner)(?![\p{L}])/iu;
  // Up and down stay in Arabic: only a shape that points sideways mirrors.
  const VERT=/(?<![\p{L}])(up|down|upward|downward)(?![\p{L}])/iu, HORIZ=/(?<![\p{L}])(left|right|forward|back|next|prev|previous)(?![\p{L}])/iu;
  // An instance's direction comes from its main component (and variant) when that names one: a select's "Icon right" layer holding chevron-down points down.
  const pointsSide=nm=>!(VERT.test(nm)&&!HORIZ.test(nm));
  // A camelCase or PascalCase name ("ArrowLeft", "FastForward") as words, so
  // the word tests above, which need a boundary, read it as "Arrow-Left" and
  // "Fast-Forward" (a hyphen, so the media words' own hyphens still match).
  const words=s=>String(s||"").replace(/(\p{Ll})(\p{Lu})/gu,"$1-$2");
  const MEDIA=/(?<![\p{L}])(play|pause|rewind|fast-forward|skip-back|skip-forward|step-back|step-forward|repeat|shuffle|clock|timer)(?![\p{L}])/iu;
  const RTL_NOTE=/^\s*(#{1,6}\s*)?right to left\b/im, ICON_NOTE=/right to left:\s*(mirrors|stays)/i;
  // An icon is a lone component drawn only in shapes, at icon size: the
  // structure says it, not a name or another plugin's data, which this file
  // cannot read.
  const SHAPES=new Set(["VECTOR","BOOLEAN_OPERATION","LINE","ELLIPSE","RECTANGLE","POLYGON","STAR"]);
  const onlyShapes=n=>(n.children||[]).length>0&&n.children.every(c=>SHAPES.has(c.type)||((c.type==="GROUP"||c.type==="FRAME")&&onlyShapes(c)));
  const iconNode=c=>!!c&&Math.max(c.width||0,c.height||0)<=64&&onlyShapes(c);
  // A sized icon set (Size=16, 24) is an icon too: every variant is one.
  const isIcon=set=>set.type==="COMPONENT"?iconNode(set):set.type==="COMPONENT_SET"&&(set.children||[]).length>0&&set.children.every(iconNode);
  if(RTL) ran.push("direction");
  // Where right-to-left screens are drawn in Figma, each component gets one
  // verdict (rtlVerdicts): what it needs, not only which findings it raised.
  // rtlStays names the components that keep their direction (charts),
  // rtlByHand the rows a person decides (media controls, phone numbers), both as
  // patterns on the component's name, so nothing here names a project.
  const RV=[];
  // A pattern that is not a string or does not compile is said in settings, never dropped silently.
  const rxList=k=>{ const a=TOK[k]; if(a==null) return [];
    if(!Array.isArray(a)){ settingsNotes.push(k+" ignored (not a list of patterns)"); return []; }
    return a.map(x=>{ try{ if(typeof x!=="string"||!x) throw 0; return new RegExp(x,"iu"); }catch(e){ settingsNotes.push(k+" pattern "+JSON.stringify(x)+" ignored (not a regular expression)"); return null; } }).filter(Boolean); };
  const STAYS=rxList("rtlStays"), BYHAND=rxList("rtlByHand");
  // Cached once fetched: the layer-name walk and the direction walk both need it.
  const MAINS=new WeakMap();
  // A text layer's style, for its variable bindings. Facts captured without
  // Figma carry it as textStyle.
  const STYLES=new Map(), FONT_SEEN=new Set();
  const CASE_NAME={UPPER:"uppercase",LOWER:"lowercase",TITLE:"title case",SMALL_CAPS:"small caps",SMALL_CAPS_FORCED:"small caps"};
  // Icon fonts and code type keep their face in every script.
  const KEEP_FACE=/mono|code|symbols?|icons?/i;
  const styleOf=async n=>{ if(n.textStyle) return n.textStyle; const id=n.textStyleId; if(typeof id!=="string"||!id||typeof figma==="undefined") return null;
    if(!STYLES.has(id)) STYLES.set(id,await figma.getStyleByIdAsync(id).catch(()=>null)); return STYLES.get(id); };
  const mainOf=async n=>{ if(MAINS.has(n)) return MAINS.get(n); const m=typeof n.getMainComponentAsync==="function"?await n.getMainComponentAsync().catch(()=>null):(n.mainComponent||null); MAINS.set(n,m); return m; };
  const RAW_KEY=/^tokens\|(padding(Top|Right|Bottom|Left)|grid(Row|Column)Gap|itemSpacing|(top|bottom)(Left|Right)Radius|fill|stroke|strokeWeight|fontFamily|fontSize|fontStyle|minWidth|maxWidth|minHeight|maxHeight)\|/;
  const out=[];
  for(const p of facts.pages){
    // a page's name is the file's, not a component's: a targeted run leaves it to the full one
    if(all&&p.name!==p.name.trim()) out.push({set:p.name, id:p.id, variants:0, axes:[], described:true, page:p.name,
      candidates:[{sev:"warning",rule:"naming",key:"naming|page-ws",text:'Page name "'+p.name+'" has a space at its start or end, which nobody sees in the page list and which breaks anything matching the page by name',
        advice:'Rename the page "'+p.name.trim().replace(/\s{2,}/g," ")+'".'}]});
    if(SECTION&&SECTION.test(p.name)) section=p.name;
    if(section&&SKIPSEC.has(section)) continue;
    if(PAGES&&!PAGES.test(p.name)) continue;
    const tops=p.sets;
    for(const set of tops){
      if(!all && !want.has(set.name)){ skipped++; continue; }
      const defs=set.componentPropertyDefinitions||{};
      const SAXIS=stateAxisIn(set.name);
      const SREST=(SAXIS&&typeof SCALES!=="undefined"&&SCALES&&SCALES[SAXIS]&&SCALES[SAXIS][0])||null;
      const vs=set.type==="COMPONENT_SET"?set.children:[set];
      const F=[];
      // The layer paths any variant draws visibly, so a layer one variant hides and another shows is not dead.
      const shown=new Set();
      const showsAt=(n,path)=>{ if(n.visible===false) return; shown.add(path||"/"); if("children" in n&&n.type!=="INSTANCE"&&n.type!=="SLOT") for(const c of n.children) showsAt(c,path+"/"+c.name); };
      for(const v of vs) showsAt(v,"");
      // The variant being walked and whether it is disabled (its disabled axis
      // True, from the settings): disabled text is exempt from the contrast
      // floor (WCAG 1.4.3, figma-standard rule 32).
      let curV=null, curNode=null, curDisabled=false;
      const overlay={};
      const nested=new Set(); let nestedMains=0; // every nested instance's layer and main names, for the Accessibility section's Name line
      const fixedText={}, offPaint={}, orphan={}, rawSize={}, smallText={}, deadSpread={};
      // `on`, on a finding or on what is gathered for one: the variant and the node it was first seen on, for placed() below.
      const walk=async(n,path,par)=>{
        if(n.type==="SLOT") return;
        const from=F.length;
        M.nodes++;
        if(n.type==="INSTANCE"){ nested.add(n.name); const m=await mainOf(n); if(m){ nestedMains++; nested.add(m.name); if(m.parent&&m.parent.type==="COMPONENT_SET") nested.add(m.parent.name); } }
        // NOT on an instance. Every check that can raise an "unbound" finding
        // stops at an instance (the walk below does too), so counting bindings
        // there put 29% of one library's keys into the numerator of a ratio
        // whose denominator could never see them — and the figure then read
        // 100.0 on every run of every project, because the rounding cannot
        // leave 100 until roughly 24 raw values exist.
        if(n.boundVariables&&n.type!=="INSTANCE") M.bound+=Object.keys(n.boundVariables).length;
        if(n.type==="GROUP") M.groups++;
        if(n.visible===false&&!(n.componentPropertyReferences&&n.componentPropertyReferences.visible)) M.hidden++;
        // `key` is what the finding is ABOUT — rule, subject, layer path —
        // and never its wording, so the row writer finds the same row after
        // a check is reworded or a measurement in the text moves.
        const at=path||"/";
        // its own notes only. Figma keeps a note on the layer it was written on (the snapshot plugin's notesOf, checked
        // 2026-11-10), but should an instance ever report its main component's, those are skipped, never counted as copies.
        if(n.type==="INSTANCE"&&Array.isArray(n.annotations)&&n.annotations.length){ const m=await mainOf(n);
          notesAt(n,set,at,new Set([m,m&&m.parent&&m.parent.type==="COMPONENT_SET"?m.parent:null].filter(Boolean).flatMap(x=>(Array.isArray(x.annotations)?x.annotations:[]).map(noteKey)))); }
        else notesAt(n,set,at);
        if(n.type==="GROUP") F.push({sev:"warning",rule:"structure",key:"structure|group|"+at,text:'"'+n.name+'" is a group, so it cannot hold auto layout, padding or a fill, and it resizes by scaling what it holds',
          advice:"Replace the group with a frame (Frame selection, \u2325\u2318G) and give the frame auto layout."});
        // figma-standard rule 34: a layer some sibling variant shows (a focus ring, a spinner) is variant-driven.
        if(n.visible===false&&!(n.componentPropertyReferences&&n.componentPropertyReferences.visible)&&!shown.has(at))
          F.push({every:true,sev:"hygiene",rule:"structure",key:"structure|hidden|"+at,text:'"'+n.name+'" is hidden in every variant and no property shows it, so it ships in every instance and nobody can turn it on',
            advice:"Delete the layer, or wire its visibility to a boolean property if people should be able to show it."});
        // Text with a fixed height clips a longer label or a translation instead of
        // growing (probes.js §3.10f, moved here 2026-11-20). textAutoResize alone
        // decides; FILL in auto layout grows with its parent, and a truncation is a choice.
        if(shown.has(at)&&n.type==="TEXT"&&n.textAutoResize==="NONE"&&n.layoutSizingVertical!=="FILL"&&n.textTruncation!=="ENDING"&&!(typeof n.maxLines==="number"&&n.maxLines>0)){
          const e=(fixedText[at]=fixedText[at]||{name:n.name,w:Math.round(n.width),h:Math.round(n.height),variants:[],on:{v:curNode,n}}); e.variants.push(curV); }
        // figma-standard rule 26: text under the settings' minText is hard to read at
        // all, whatever its contrast (probes.js §3.7b, moved here 2026-11-20). Disabled
        // variants are exempt, as for contrast. A text of mixed sizes is read by its
        // smallest run. Without minText the check does not run.
        if(TOK.minText&&shown.has(at)&&n.type==="TEXT"&&!curDisabled){
          let fs=typeof n.fontSize==="number"?n.fontSize:null;
          if(fs===null&&typeof n.getStyledTextSegments==="function"){ try{ fs=Math.min(...n.getStyledTextSegments(["fontSize"]).map(x=>x.fontSize)); }catch(e){ fs=null; } }
          if(typeof fs==="number"&&Number.isFinite(fs)&&fs<TOK.minText){ const e=(smallText[at]=smallText[at]||{name:n.name,sizes:new Set(),variants:[],on:{v:curNode,n}}); e.sizes.add(fs); e.variants.push(curV); } }
        // A paint, stroke or effect switched off in the panel still carries its colour
        // and binding into Dev Mode and generated code (probes.js §3.10a).
        if(n.type!=="INSTANCE"&&shown.has(at)) for(const prop of ["fills","strokes","effects"]){ const arr=n[prop];
          if(Array.isArray(arr)&&arr.some(x=>x&&x.visible===false)){ const k=at+"|"+prop; const e=(offPaint[k]=offPaint[k]||{name:n.name,prop,variants:[],on:{v:curNode,n}}); e.variants.push(curV); } }
        // A shadow's spread draws only on a rectangle or an ellipse, or on a frame or component that clips its content
        // and has a visible fill of 1% or more (knowledge/ui/design/visual.md, from the Plugin API's Effect page and
        // Figma's help); anywhere else it is kept and nothing draws. A spread bound to a variable counts even when the
        // effect's own value reads 0 (a re-bound colour zeroes it). Instances are skipped as the other paint checks skip
        // them: the main is audited itself; an instance override that adds a spread or drops the fill or clip is not seen.
        if(n.type!=="INSTANCE"&&shown.has(at)&&Array.isArray(n.effects)&&n.effects.some(x=>x&&x.visible!==false&&(x.type==="DROP_SHADOW"||x.type==="INNER_SHADOW")&&((typeof x.spread==="number"&&x.spread!==0)||(x.boundVariables&&x.boundVariables.spread)))){
          const shape=n.type==="RECTANGLE"||n.type==="ELLIPSE";
          const filled=Array.isArray(n.fills)&&n.fills.some(p=>p&&p.visible!==false&&def(p.opacity,1)>=0.01);
          const frame=n.type==="FRAME"||n.type==="COMPONENT";
          const KIND={TEXT:"a text layer",VECTOR:"a vector",GROUP:"a group",BOOLEAN_OPERATION:"a boolean shape",LINE:"a line",POLYGON:"a polygon",STAR:"a star",COMPONENT_SET:"a component set",SECTION:"a section"};
          if(!shape&&!(frame&&n.clipsContent===true&&filled)){ const e=(deadSpread[at]=deadSpread[at]||{name:n.name,frame,why:!frame?"it is "+(KIND[n.type]||"a layer of that kind"):!filled?"it has no visible fill":"Clip content is off",variants:[],on:{v:curNode,n}}); e.variants.push(curV); } }
        // An instance whose main component cannot be resolved, or sits outside the
        // document with no publish key, stops receiving updates while it keeps looking
        // right (probes.js §3.10d). A remote main with a key is not judged: proving it
        // gone means importing it, and the scanner writes nothing to the file.
        if(n.type==="INSTANCE"&&typeof n.getMainComponentAsync==="function"){
          const m=await mainOf(n);
          if(!m||(!m.parent&&!m.key)){ const e=(orphan[at]=orphan[at]||{name:n.name,variants:[],on:{v:curNode,n}}); e.variants.push(curV); } }
        // min/max width and height are layout constraints a size token should hold;
        // fixed geometry (an icon, a ring) is drawn, not constrained, so only these four are read.
        if(n.type!=="INSTANCE") for(const k of ["minWidth","maxWidth","minHeight","maxHeight"])
          if(typeof n[k]==="number"&&n[k]>0&&!b(n,k)){ const e=(rawSize[k+"|"+at]=rawSize[k+"|"+at]||{k,name:n.name,values:new Set(),variants:[],on:{v:curNode,n}}); e.values.add(n[k]); e.variants.push(curV); }
        if(n.type!=="INSTANCE"){
          if("layoutMode" in n&&n.layoutMode!=="NONE"){
            // An off-scale padding of the settings' mechanismPadding or more is
            // usually a mechanism — a progress or slider fill driven by padding —
            // so it is a question (review), not a defect; judgement decides which it is.
            for(const k of ["paddingTop","paddingRight","paddingBottom","paddingLeft"])
              if(!b(n,k)&&n[k]!==0){const mech=SPACING&&TOK.mechanismPadding&&!SPACING.includes(n[k])&&n[k]>=TOK.mechanismPadding;
                F.push({sev:mech?"review":"error",rule:"tokens",key:"tokens|"+k+"|"+at,
                  text:n.name+" has a raw "+SAY[k]+" of "+n[k]+onScale(n[k],SPACING,"spacing")+(mech?", which may drive a fill (a progress bar or slider) rather than space anything":", "+RAW.spacing),
                  advice:mech?"If the padding drives a fill, record it as a mechanism; if it spaces content, bind it to a spacing variable.":bindTo(SAY[k],n[k],SPACING,"spacing")});}
            // A GRID frame spaces its cells with gridRowGap and gridColumnGap.
            // itemSpacing survives from before the frame became a grid and does
            // nothing: a calendar whose gaps were 0 and bound was reported as
            // "raw gap=40" from that leftover, and the maintainer could not
            // find a gap that was never drawn.
            if(n.layoutMode==="GRID"){
              for(const [k,label] of [["gridRowGap","row gap"],["gridColumnGap","column gap"]])
                if(!b(n,k)&&n[k]) F.push({sev:"error",rule:"tokens",key:"tokens|"+k+"|"+at,text:n.name+" has a raw "+label+" of "+n[k]+", "+RAW.spacing,advice:bindTo(label,n[k],SPACING,"spacing")});
            } else if(!b(n,"itemSpacing")&&(n.itemSpacing!==0||ZERO_GAP)&&n.primaryAxisAlignItems!=="SPACE_BETWEEN")
            { const live=(n.children||[]).filter(c=>c.visible!==false).length>=2;
              const byLibrary=n.itemSpacing===0&&!(SPACING&&SPACING.includes(0));
              F.push({sev:live?"error":"hygiene",rule:"tokens",key:"tokens|itemSpacing|"+at,text:n.name+" has a raw gap of "+n.itemSpacing+(byLibrary?"":onScale(n.itemSpacing,SPACING,"spacing"))+", "+RAW.spacing,
                advice:(byLibrary?"Bind the gap to the variable the library's other zero gaps use.":bindTo("gap",n.itemSpacing,SPACING,"spacing"))+(live?"":" With one child it spaces nothing yet; it does the moment a second child arrives.")}); }
          }
          for(const k of ["topLeftRadius","topRightRadius","bottomLeftRadius","bottomRightRadius"])
            if(k in n&&typeof n[k]==="number"&&n[k]!==0&&!b(n,k)) F.push({sev:"error",rule:"tokens",key:"tokens|"+k+"|"+at,text:n.name+" has a raw "+SAY[k]+" of "+n[k]+onScale(n[k],RADIUS,"radius")+", "+RAW.radius,advice:bindTo(SAY[k],n[k],RADIUS,"radius")});
          const said=new Set(), once=f=>{ if(!said.has(f.key)){ said.add(f.key); F.push(f); } };   // one row a layer, however many of its parts have it
          for(const part of runsOf(n)) if(Array.isArray(part.fills)&&part.fills.some(f=>f.visible!==false&&f.type==="SOLID")){
            const fb=b(part,"fills");
            if(!fb) once({sev:"error",rule:"tokens",key:"tokens|fill|"+at,text:n.name+" has a raw fill colour, "+RAW.colour,advice:bindColour("fill",part.fills.filter(f=>f.visible!==false&&f.type==="SOLID").pop())});
            else{const t=await resolveVar([].concat(fb).find(Boolean).id);
              // `semantic` is a name or a list: a project can publish more than one
              // semantic collection (a brand layer can sit beside the base one).
              if(COLL&&t&&!COLL.includes(t.collection)) once({sev:"warning",rule:"tokens",key:"tokens|fill-collection|"+at,text:n.name+" takes its fill from "+t.collection+"/"+t.name+", outside "+COLL.join(" or ")+", so it skips the theme's colour roles and misses a change made there",
                advice:"Rebind the fill to the matching colour in "+COLL.join(" or ")+"."});
              // The role SEGMENT is project vocabulary, and so is where it sits
              // in the path: one project writes Colour/Text/Neutral/strong, another
              // writes Text/Neutral/strong. A leading-slash test passes the first
              // and fails the second, which is why this matched a segment anywhere.
              if(TEXTROLE&&t&&n.type==="TEXT"&&!new RegExp("(^|/)"+TEXTROLE+"/").test(t.name))
                once({sev:"warning",rule:"tokens",key:"tokens|text-role|"+at,text:n.name+" is text coloured with "+t.name+", not a "+TEXTROLE+" colour, so a change to text colours passes it by and nothing promises its contrast",
                  advice:"Rebind it to the "+TEXTROLE+" colour for its emphasis."});
              // The other direction: a text-role colour on a shape. Only these
              // two are asserted — inferring icon or background roles from a
              // node's type is wrong too often (a radio dot takes a background).
              if(TEXTROLE&&t&&n.type!=="TEXT"&&new RegExp("(^|/)"+TEXTROLE+"/").test(t.name))
                F.push({sev:"warning",rule:"tokens",key:"tokens|text-role-shape|"+at,text:n.name+" ("+n.type.toLowerCase()+") is coloured with "+t.name+", a "+TEXTROLE+" colour, so a change meant for text recolours this shape too",
                  advice:"Rebind it to a colour meant for its job: an icon, border or background colour."});}
          }
          if(Array.isArray(n.strokes)&&n.strokes.some(x=>x.visible!==false)){
            if(!b(n,"strokes")) F.push({sev:"error",rule:"tokens",key:"tokens|stroke|"+at,text:n.name+" has a raw stroke colour, "+RAW.colour,advice:bindColour("stroke",(n.strokes||[]).filter(f=>f.visible!==false&&f.type==="SOLID").pop())});
            const sides=["strokeTopWeight","strokeBottomWeight","strokeLeftWeight","strokeRightWeight"].filter(k=>k in n);
            if(!b(n,"strokeWeight")&&sides.length===4){const u=sides.filter(k=>!b(n,k)&&n[k]!==0);
              if(u.length) F.push({sev:"error",rule:"tokens",key:"tokens|strokeWeight|"+at,text:n.name+" has an unbound stroke weight ("+u.map(k=>SAY[k]).join(", ")+"), "+RAW.stroke,advice:"Bind the stroke weight to a stroke variable on every side that draws one."});}
            // Vectors, lines and ellipses expose only the shorthand, so there it
            // is the property that carries the binding.
            else if(!b(n,"strokeWeight")&&sides.length===0&&typeof n.strokeWeight==="number"&&n.strokeWeight!==0)
              F.push({sev:"error",rule:"tokens",key:"tokens|strokeWeight|"+at,text:n.name+" ("+n.type.toLowerCase()+") has an unbound stroke weight of "+n.strokeWeight+", "+RAW.stroke,advice:"Bind the stroke weight to a stroke variable."});
          }
          // Every binding, by collection KEY (§3.5c). Only with ALLOWED.
          if(ALLOWED&&n.boundVariables) for(const [field,bv] of Object.entries(n.boundVariables))
            for(const a of [].concat(bv)){ if(!a||!a.id) continue; const t=await resolveVar(a.id);
              if(t&&t.key&&!ALLOWED.has(t.key))
                F.push({sev:"warning",rule:"tokens",key:"tokens|off-library|"+field+"|"+at,text:n.name+" binds its "+fieldName(field)+" to "+t.collection+"/"+t.name+", from a library this project does not use, so it changes or breaks when that library does",
                  advice:"Rebind the "+fieldName(field)+" to the matching variable in the project's own library."}); }
          if(n.type==="TEXT"){
            if(!n.textStyleId) F.push({sev:"error",rule:"tokens",key:"tokens|textStyle|"+at,text:n.name+" has no text style, "+RAW.type,advice:"Apply the text style this text is meant to use."});
            // a weight is bound as a string style or a number (Font/Weight/medium = 500); either is a binding
            for(const k of ["fontFamily","fontSize","fontStyle"]) if(!b(n,k)&&!(k==="fontStyle"&&b(n,"fontWeight"))) F.push({sev:"error",rule:"tokens",key:"tokens|"+k+"|"+at,text:n.name+" has an unbound "+SAY[k]+", "+RAW.type,
              advice:"Apply a text style whose "+SAY[k]+" is bound, or bind the "+SAY[k]+" to its typography variable."});
          }
          if(path) M.layers++;
          if(hasDefaultName(n)){ M.autoNamed++; F.push({sev:"warning",rule:"naming",key:"naming|default|"+at,text:'"'+n.name+'" keeps the name Figma gave it, so the layers panel, Dev Mode and code generated from the file say nothing about what it is',
            advice:"Rename it for what it holds or does: Label, Icon, Content."}); }
          // figma-standard rule 33: a frame that holds layers lays them out with
          // auto layout; without it an agent reading the file through Figma's
          // MCP gets absolute positions it can only copy. A review: an overlay
          // or an illustration may be absolute by design.
          if((n.type==="FRAME"||n.type==="COMPONENT")&&"layoutMode" in n&&(n.children||[]).some(c=>c.visible!==false)){
            M.frames++;
            if(n.layoutMode==="NONE"){ M.staticFrames++; F.push({sev:"review",rule:"structure",key:"structure|no-autolayout|"+at,text:(path?'Frame "'+n.name+'"':"The variant frame")+" has no auto layout, so its layers stay where they were drawn when text grows, and code read from the file gets fixed positions",
              advice:"Add auto layout (\u21e7A), or record the frame as absolute by design, such as an overlay or an illustration."}); }
          }
          // Whitespace nobody can see. A leading space is invisible in the layers
          // panel and survives indefinitely; on a component it also broke the
          // export's page-name comparison and produced a doubled component in the
          // consuming repo. Quoted so the reader can see where the edge is.
          if(n.name!==n.name.trim()) F.push({sev:"warning",rule:"naming",key:"naming|layer-ws|"+at,text:'Layer "'+n.name+'" has a space at its start or end, which nobody sees in the layers panel and which breaks anything matching the layer by name',
            advice:'Rename the layer "'+n.name.trim().replace(/\s{2,}/g," ")+'".'});
          if(/\s{2,}/.test(n.name)) F.push({sev:"hygiene",rule:"naming",key:"naming|layer-double|"+at,text:'Layer "'+n.name+'" has a double space, which nobody sees in the layers panel and which breaks anything matching the layer by name',
            advice:'Rename the layer "'+n.name.trim().replace(/\s{2,}/g," ")+'".'});
          if(path&&TOK.propertyCase==="sentence"&&capsInside(n.name)) F.push({sev:"preference",rule:"naming",key:"naming|layer-case|"+at,text:'Layer "'+n.name+'" is not in sentence case, so it reads unlike the layers beside it and unlike the names code takes from it',
            advice:"Rename it in sentence case, keeping acronyms in capitals."});
        }
        // A part's layer still carrying the part's full name, which is Figma's default for a new
        // instance, repeats the family at every level (figma-standard rule 9). Only the full name
        // is flagged: copies told apart by a role or a number (`Up`, `Section 1`) are left alone.
        if(n.type==="INSTANCE"&&path){
          const m=await mainOf(n);
          const pn=m?(m.parent&&m.parent.type==="COMPONENT_SET"?m.parent.name:m.name):null;
          const part=pn&&(slotParts.has(pn)||(TOK.internalPrefix&&pn.replace(/^[^\p{L}\p{N}_]+/u,"").startsWith(TOK.internalPrefix)));
          const want=part?lastWord(pn):"";
          if(want&&n.name!==want&&(n.name===pn||n.name===pn.replace(/^_/,"")))
            F.push({sev:"preference",rule:"naming",key:"naming|part-layer|"+at,text:'Layer "'+n.name+'" carries the whole name of the part it holds, so the layers panel repeats the family at every level',
              advice:'Rename the layer "'+want+'".'});
        }
        // figma-standard rule 38: a nested instance with variants of its own, whose text is set by
        // override. The override is stored per variant and dropped when that instance changes
        // variant inside its parent; per-item text belongs in a slot or a property.
        if(n.type==="INSTANCE"&&Array.isArray(n.overrides)&&n.overrides.some(o=>(o.overriddenFields||[]).includes("characters"))){
          const m=typeof n.getMainComponentAsync==="function"?await n.getMainComponentAsync().catch(()=>null):n.mainComponent;
          const set=m&&m.parent&&m.parent.type==="COMPONENT_SET"?m.parent:null;
          if(set&&set.children.length>1)
            F.push({sev:"review",rule:"structure",key:"overrides|nested-text|"+at,text:'"'+n.name+'" sets its text, by override or its own property, on an instance of '+set.name+', so the text is lost whenever that instance switches variant',
              advice:"Expose the text as a property of "+set.name+", or place the part in a slot, so the text survives a variant change."});
        }
        // overlayComponents: an overlay part (a state layer) is locked, stretched both
        // ways, at 0,0 and the size of the layer it sits in. A project's own rule: the
        // parts are named in its settings, and without them the check does not run.
        if(n.type==="INSTANCE"&&par&&OVERLAY){
          const m=typeof n.getMainComponentAsync==="function"?await n.getMainComponentAsync().catch(()=>null):n.mainComponent;
          const nm=m?(m.parent&&m.parent.type==="COMPONENT_SET"?m.parent.name:m.name):null;
          if(nm&&OVERLAY.has(nm)){
            const c=n.constraints||{}, off=[];
            if(n.locked!==true) off.push("unlocked");
            if(c.horizontal!=="STRETCH"||c.vertical!=="STRETCH") off.push("not stretched left and right, top and bottom");
            if(Math.abs(def(n.x,0))>0.01||Math.abs(def(n.y,0))>0.01) off.push("not at 0,0");
            if(Math.abs(n.width-par.width)>0.01||Math.abs(n.height-par.height)>0.01) off.push("not the size of its parent");
            if(off.length){ const e=(overlay[nm]=overlay[nm]||{n:0,how:new Set(),first:curV+" \u203a "+(path||"/"),on:{v:curNode,n}}); e.n++; off.forEach(x=>e.how.add(x)); }
          }
        }
        for(const f of F.slice(from)) f.on={v:curNode,n};
        if("children" in n&&n.type!=="INSTANCE") for(const c of n.children) await walk(c,path+"/"+c.name,n);
      };
      if(set.type==="COMPONENT_SET") notesAt(set,set,"the component set");
      // figma-standard rule 33 on the set frame itself (report 92643de8): the variant walk below never reads it, and a
      // set without auto layout keeps its variants where they were dropped. Not read where the facts carry no layoutMode.
      if(set.type==="COMPONENT_SET"&&set.layoutMode==="NONE"&&vs.filter(v=>v.visible!==false).length>1)
        F.push({sev:"review",rule:"structure",key:"structure|no-autolayout|set",text:"The component set has no auto layout, so its variants sit where they were placed by hand and a new variant lands wherever it is dropped",
          advice:"Give the set a grid layout, one variant axis per dimension, or auto layout with wrap. A grid placed by hand can reorder the variant options; FCA.fix.gridLayout keeps their order and the default."});
      const axisDisabled=v=>!!(TOK.disabledAxis&&(v.name||"").split(",").some(x=>x.trim().toLowerCase()===(TOK.disabledAxis+"=true").toLowerCase()));
      for(const v of vs){ curV=v.name; curNode=v;
        // Its disabled axis True, in any case ("true" happens), from the settings.
        curDisabled=axisDisabled(v);
        await walk(v,""); }
      const nV=n=>n+" variant"+(n===1?"":"s");
      for(const [kk,e] of Object.entries(rawSize)){ const vals=[...e.values], v=vals[0];
        F.push({on:e.on,sev:"warning",rule:"tokens",key:"tokens|"+kk,
          text:e.name+" has a raw "+SAY[e.k]+" of "+vals.join(", ")+(vals.length===1&&SIZING?(SIZING.includes(v)?" (on the sizing scale)":" (on no step of the sizing scale)"):"")+" in "+nV(e.variants.length)+", so a change to the size tokens never reaches it",
          // a value on no step is no control height: the nearest step would resize the component (knowledge/code/tokens.md, height tokens)
          advice:vals.length===1&&SIZING&&!SIZING.includes(v)?"Bind the "+SAY[e.k]+" to a size primitive of "+v+", or to a component token that aliases one.":vals.length===1?bindTo(SAY[e.k],v,SIZING,"sizing"):"Bind the "+SAY[e.k]+" in each variant to a size variable."}); }
      for(const [at,e] of Object.entries(smallText)){ const sz=[...e.sizes].sort((a,b)=>a-b);
        F.push({on:e.on,sev:"warning",rule:"accessibility",visible:true,key:"accessibility|small-text|"+at,
          text:'Text "'+e.name+'" is '+sz.join(", ")+"px in "+nV(e.variants.length)+", under the "+TOK.minText+"px minimum, so many people cannot read it comfortably at any contrast — e.g. "+e.variants.slice(0,3).join("; "),
          advice:"Use a text style of "+TOK.minText+"px or more, or record why this text may be smaller (a badge count, a legal line)."}); }
      for(const [at,e] of Object.entries(fixedText))
        F.push({on:e.on,sev:"warning",rule:"structure",visible:true,key:"structure|fixed-text|"+at,
          text:'Text "'+e.name+'" is fixed at '+e.w+"\u00d7"+e.h+" in "+nV(e.variants.length)+", so a longer label or a translation is clipped instead of growing \u2014 e.g. "+e.variants.slice(0,3).join("; "),
          advice:"Set its resizing to Auto width or Auto height, or Fill in auto layout; truncate it only on purpose."});
      for(const [k,e] of Object.entries(offPaint)){ const what={fills:"fill",strokes:"stroke",effects:"effect"}[e.prop];
        F.push({on:e.on,sev:"hygiene",rule:"structure",key:"structure|disabled-paint|"+k,
          text:'"'+e.name+'" keeps a switched-off '+what+" in "+nV(e.variants.length)+", which still carries its colour and binding into Dev Mode and generated code \u2014 e.g. "+e.variants.slice(0,3).join("; "),
          advice:"Delete the switched-off "+what+"."}); }
      for(const [at,e] of Object.entries(deadSpread))
        F.push({on:e.on,sev:"warning",rule:"structure",visible:true,key:"structure|dead-spread|"+at,
          text:'"'+e.name+'" has a shadow with a spread, but Figma draws a spread only on a rectangle, an ellipse, or a frame that clips its content and has a visible fill; '+e.why+", so the ring or spread draws nothing in "+nV(e.variants.length)+" \u2014 e.g. "+e.variants.slice(0,3).join("; "),
          advice:e.frame?"Give the frame a fill of 1% or more and turn on Clip content, checking nothing drawn outside it is cut off; or move the effect onto a filled layer inside it.":"Move the effect onto a filled rectangle, or a filled frame that clips its content, or set the spread to 0."});
      for(const [at,e] of Object.entries(orphan))
        F.push({on:e.on,sev:"error",rule:"structure",key:"structure|orphan|"+at,
          text:'"'+e.name+'" is an instance of a component that is gone from the file, so it no longer receives updates while it keeps looking right \u2014 e.g. '+e.variants.slice(0,3).join("; "),
          advice:"Swap it for the component it should be, or detach it if it was meant to be drawn here."});
      // figma-standard rule 50: a library meant to mirror keeps order in auto
      // layout and names sides by role. Only with rtlLanguages: a project that
      // never mirrors gets none of these, since every library has a left padding.
      if(RTL){
        const D=[], dk=new Set(), add=f=>{ if(!dk.has(f.key)){ dk.add(f.key); D.push(f); } };
        const icon=isIcon(set), desc=set.description||"";
        let revVariants=0;
        // Side by side: two visible children whose x ranges do not overlap and
        // whose y ranges do. That is a row, and only auto layout gives it an
        // order code can reverse.
        const sideBySide=f=>{ const k=(f.children||[]).filter(c=>c.visible!==false&&typeof c.x==="number");
          for(let i=0;i<k.length;i++) for(let j=i+1;j<k.length;j++){ const a=k[i],b=k[j];
            if((a.x+a.width<=b.x||b.x+b.width<=a.x)&&a.y<b.y+b.height&&b.y<a.y+a.height) return true; } return false; };
        let alRow=false, visRow=false, boolRow=false; const uneven=new Map(), nestIds=new Set();
        // A Direction axis holding RTL: its RTL variants are the mirror, checked
        // against their LTR twins below, so their sides are not noted again (an
        // RTL bubble's 8/12 padding beside the LTR 12/8 is one fact, not two).
        const dirAxis=Object.entries(defs).find(([k,d])=>d.type==="VARIANT"&&/^direction$/i.test(k)&&(d.variantOptions||[]).some(o=>/^rtl$/i.test(o)));
        const props=v=>v.variantProperties||Object.fromEntries((v.name||"").split(/,\s*/).map(kv=>{const k=kv.indexOf("=");return [kv.slice(0,k).trim(),kv.slice(k+1).trim()];}));
        let sided=true;
        const rwalk=async(n,path,par)=>{
          if(n.type==="SLOT") return false;
          // A hidden instance is still inside: a boolean shows it, so it still covers the set.
          // So is one inside a hidden frame, at any depth.
          if(path&&n.visible===false){ const hid=async h=>{ if(h.type==="INSTANCE"){ const hm=await mainOf(h); if(hm) nestIds.add(hm.parent&&hm.parent.type==="COMPONENT_SET"?hm.parent.id:hm.id); } else for(const c of h.children||[]) await hid(c); }; await hid(n); return false; }
          const at=path||"/", nm=path?n.name:set.name; let rev=false;
          const main=n.type==="INSTANCE"?await mainOf(n):null;
          const mn=main?(main.parent&&main.parent.type==="COMPONENT_SET"?main.parent.name:main.name):"";
          if(path&&main) nestIds.add(main.parent&&main.parent.type==="COMPONENT_SET"?main.parent.id:main.id);
          const free=n.type!=="INSTANCE"&&"layoutMode" in n&&n.layoutMode==="NONE"&&"children" in n;
          // The structure family raises every frame without auto layout as a
          // review; a row is the stronger case here, so it replaces that row.
          if(!icon&&free&&sideBySide(n)&&!onlyShapes(n)){ rev=true; const d=F.findIndex(f=>f.key==="structure|no-autolayout|"+at); if(d>=0) F.splice(d,1); add({sev:"warning",rule:"direction",key:"direction|no-autolayout|"+at,
            text:'"'+(path?n.name:set.name)+'" lays its layers side by side without auto layout, so they keep their order when the layout mirrors for '+LANGS,
            advice:'Select "'+(path?n.name:set.name)+'" and add auto layout (Shift+A), so the row has an order code can reverse.'}); }
          // A text layer is named after what it says ("3 days left"), and an
          // instance after its component until renamed ("arrow-left"): neither
          // is a name anyone chose for a side.
          if(!icon&&path&&n.type!=="TEXT"&&!(n.type==="INSTANCE"&&(!main||n.name===(main.name||"")||n.name===mn))&&SIDE.test(n.name)) add({sev:"warning",rule:"direction",key:"direction|side-name|"+at,
            text:'Layer "'+n.name+'" names a side, so the name is false once the layout mirrors for '+LANGS+', and it travels into Dev Mode and code',
            advice:'Rename it by role: "'+bySide(n.name)+'".'});
          // A layer taken out of the flow and pinned to one edge stays on that
          // edge when the row mirrors. A stretched or centred one (a focus ring,
          // a state layer) covers both sides and is not pinned: counting those
          // put a 120-variant icon-only set in the wrong column.
          const h=n.constraints&&n.constraints.horizontal;
          // In a frame without auto layout every layer is pinned; one that sits
          // off-centre on one side (a badge on an avatar) is the same bug. A
          // centred one is not, and a row is raised once as no-autolayout.
          // Centred, or covering both edges (a focus ring drawn 2px outside), is
          // on no side, whatever its constraint says.
          const even=par&&typeof n.x==="number"&&typeof par.width==="number"&&(Math.abs(n.x-(par.width-n.x-n.width))<=1||(n.x<=0&&n.x+n.width>=par.width));
          const covers=c=>c.visible!==false&&typeof c.x==="number"&&c.x<=0&&c.y<=0&&c.x+c.width>=par.width&&c.y+c.height>=par.height;
          const loose=!icon&&par&&par.layoutMode==="NONE"&&!sideBySide(par)&&!onlyShapes(par)&&(par.children||[]).some(c=>c!==n&&covers(c));
          if(sided&&path&&!icon&&!even&&(n.layoutPositioning==="ABSOLUTE"||loose)&&(h==="MIN"||h==="MAX")) add({sev:"warning",rule:"direction",key:"direction|pinned|"+at,
            text:'"'+n.name+'" is '+(loose&&n.layoutPositioning!=="ABSOLUTE"?"placed in a frame without auto layout":"positioned absolutely")+' and pinned to the '+(h==="MIN"?"left":"right")+", so in "+LANGS+" it stays on that side while the layout around it mirrors",
            advice:(loose&&n.layoutPositioning!=="ABSOLUTE"?'Add auto layout to "'+par.name+'" (Shift+A) and put "'+n.name+'" in the flow':'Set its position to Auto (in the flow)')+', or keep it '+(loose&&n.layoutPositioning!=="ABSOLUTE"?"where it is":"absolute")+' and add to the description\'s Right to left section: "'+n.name+': pinned to the '+(h==="MIN"?"leading":"trailing")+' edge."',line:n.name+": pinned to the "+(h==="MIN"?"leading":"trailing")+" edge"});
          if(!icon&&path&&DIR_SHAPE.test(words(n.name))&&pointsSide(words(n.name))&&(n.type==="VECTOR"||n.type==="BOOLEAN_OPERATION")) add({sev:"warning",rule:"direction",key:"direction|flat-icon|"+at,
            text:'"'+n.name+'" is a directional icon drawn into the component, so it can only face the other way in '+LANGS+" by forking the component",
            advice:'Replace "'+n.name+'" with an instance of the library\'s icon, and expose it as an instance-swap property so the icon can face the other way.'});
          if(n.type!=="INSTANCE"&&"layoutMode" in n){
            const flow=(n.children||[]).filter(c=>c.layoutPositioning!=="ABSOLUTE");
            if(sided&&n.layoutMode!=="NONE"&&typeof n.paddingLeft==="number"&&n.paddingLeft!==n.paddingRight){ const k=nm+": "+n.paddingLeft+" leading, "+n.paddingRight+" trailing"; if(!uneven.has(k)) uneven.set(k,{at,name:nm,l:n.paddingLeft,r:n.paddingRight}); }
            if(n.layoutMode==="HORIZONTAL"){
              if(flow.length>=2){ rev=true; alRow=true; if(flow.filter(c=>c.visible!==false).length>=2) visRow=true; else if(flow.some(c=>c.visible===false&&c.componentPropertyReferences&&c.componentPropertyReferences.visible)) boolRow=true; }
              if(sided&&n.primaryAxisAlignItems==="MAX") add({sev:"review",rule:"direction",key:"direction|end-align|"+at,
                text:'"'+nm+'" aligns its content to the right, which code mirrors to the left in '+LANGS+" only if it is written as end, not right",
                advice:'Add to the description\'s Right to left section: "'+nm+': aligned to the trailing side."',line:nm+": aligned to the trailing side"});
            }
            if(sided&&n.layoutMode==="VERTICAL"&&n.counterAxisAlignItems==="MAX") add({sev:"review",rule:"direction",key:"direction|end-align|"+at,
              text:'"'+nm+'" aligns its content to the right, which code mirrors to the left in '+LANGS+" only if it is written as end, not right",
              advice:'Add to the description\'s Right to left section: "'+nm+': aligned to the trailing side."',line:nm+": aligned to the trailing side"});
          }
          const cr=["topLeftRadius","topRightRadius","bottomLeftRadius","bottomRightRadius"].map(k=>n[k]);
          if(sided&&!icon&&n.type!=="INSTANCE"&&cr.every(x=>typeof x==="number")&&(cr[0]!==cr[1]||cr[2]!==cr[3])) add({sev:"review",rule:"direction",key:"direction|corners|"+at+"|"+cr.join(" "),
            text:'"'+nm+'" rounds its corners differently on the left and the right, so the shape faces the wrong way in '+LANGS+" unless the corners mirror too",
            advice:'Add to the description\'s Right to left section: "'+nm+": corners "+cr[0]+" "+cr[1]+" "+cr[3]+" "+cr[2]+' (top leading, top trailing, bottom trailing, bottom leading)."',line:nm+": corners "+cr[0]+" "+cr[1]+" "+cr[3]+" "+cr[2]+" (top leading, top trailing, bottom trailing, bottom leading)"});
          // An icon instance that no instance-swap property controls can only face
          // the other way by detaching it or forking the component.
          // Type that cannot follow the script. A mode switches a typeface only
          // through a variable; tracking pulls joined Arabic letters apart; and
          // Arabic has no capitals. One row per text style, not per layer.
          if(!icon&&n.type==="TEXT"){
            const st=await styleOf(n), sb=(st&&st.boundVariables)||{}, lb=n.boundVariables||{}, sn=st?st.name:n.name;
            const fam=n.fontName&&typeof n.fontName==="object"?n.fontName.family||"":"";
            const fk=(st&&st.id)||sn;
            // A style is fixed once for the file, not once per set that uses it.
            if(st&&!sb.fontFamily&&!lb.fontFamily&&!KEEP_FACE.test(fam+" "+sn)&&!FONT_SEEN.has(fk)&&FONT_SEEN.add(fk)) add({sev:"warning",rule:"direction",key:"direction|font-fixed|"+sn,
              text:'Text style "'+sn+'" names its typeface directly, so a frame set to '+LANGS+" keeps the Latin typeface, and "+LANGS+" letters fall back to whatever font the device has",
              advice:(st.remote?'In the library that publishes text style "'+sn+'"':'In text style "'+sn+'"')+', bind Font family to a string variable (font/family) whose '+LANGS+" mode names the "+LANGS+" typeface."});
            const ls=n.letterSpacing&&typeof n.letterSpacing==="object"?n.letterSpacing:null;
            if(ls&&ls.value>0&&!sb.letterSpacing&&!lb.letterSpacing) add({sev:"review",rule:"direction",key:"direction|tracking|"+sn,
              text:'"'+sn+'" adds letter spacing ('+ls.value+(ls.unit==="PERCENT"?"%":"px")+"), which pulls joined "+LANGS+" letters apart",
              advice:(st?'In text style "'+sn+'"':'Select "'+sn+'" (it has no text style)')+', bind Letter spacing to a variable that is 0 in the '+LANGS+" mode."});
            const cn=typeof n.textCase==="string"?CASE_NAME[n.textCase]:null;
            if(cn) add({sev:"review",rule:"direction",key:"direction|text-case|"+sn,
              text:'"'+sn+'" sets its text in '+cn+", which "+LANGS+" does not have",
              advice:'Add to the description\'s Right to left section: "'+sn+': '+cn+' in Latin only."',line:sn+": "+cn+" in Latin only"});
          }
          // Alignment is physical in Figma and no mode changes it. It only shows
          // where the box is wider than its text, so a hugging label is exempt.
          if(sided&&!icon&&n.type==="TEXT"&&(n.textAlignHorizontal==="LEFT"||n.textAlignHorizontal==="RIGHT")&&n.textAutoResize!=="WIDTH_AND_HEIGHT"){
            const side=n.textAlignHorizontal==="LEFT"?"leading":"trailing";
            add({sev:"review",rule:"direction",key:"direction|text-align|"+side,
              text:'"'+n.name+'" is wider than its text and aligned '+n.textAlignHorizontal.toLowerCase()+", which stays "+n.textAlignHorizontal.toLowerCase()+" in "+LANGS+" unless code writes it as "+(side==="leading"?"start":"end"),
              advice:'Add to the description\'s Right to left section: "Text: aligned to the '+side+' side."',line:"Text: aligned to the "+side+" side"}); }
          // Only an icon: a Next button in a pager is a button, not an icon.
          if(!icon&&path&&main&&iconNode(main)&&!(n.componentPropertyReferences&&n.componentPropertyReferences.mainComponent)){
            const md=words(mn+(main.parent&&main.parent.type==="COMPONENT_SET"?" "+main.name:"")), all=words(n.name)+" "+md;
            const nm=[DIR_WORD,MEDIA,VERT,HORIZ].some(r=>r.test(md))?md:all;
            if(DIR_WORD.test(nm)&&pointsSide(nm)&&!MEDIA.test(nm)) add({sev:"warning",rule:"direction",key:"direction|fixed-icon|"+at,
              text:'"'+n.name+'" is a directional icon'+(mn&&mn!==n.name?" ("+mn+")":"")+" that no instance-swap property controls, so nobody using the component can make it face the other way in "+LANGS,
              advice:'Select "'+n.name+'", and in the Design panel\'s instance section choose Create instance swap property; name it Icon.'});
          }
          if("children" in n&&n.type!=="INSTANCE") for(const c of n.children) if(await rwalk(c,path+"/"+c.name,n)) rev=true;
          return rev;
        };
        for(const v of vs){ sided=!(dirAxis&&/^rtl$/i.test(props(v)[dirAxis[0]]||"")); if(await rwalk(v,"")) revVariants++; }
        sided=true;
        // Property names and variant options are the component's interface, so a
        // side in them reaches every consumer and Code Connect; renaming one is a
        // breaking change, which is why it stays in bucket 3.
        if(!icon) for(const [k,d] of Object.entries(defs)){ const nm=k.replace(/#[^#]*$/,"");
          if(SIDE.test(nm)) add({sev:"warning",rule:"direction",key:"direction|side-prop|"+nm,
            text:'Property "'+nm+'" names a side, so it is false once the layout mirrors for '+LANGS+", and code takes the name from it",
            advice:'Rename the property "'+bySide(nm)+'", and tell consumers: it is a breaking change.'});
          const so=d.type==="VARIANT"?(d.variantOptions||[]).filter(o=>SIDE.test(o)):[];
          if(so.length) add({sev:"warning",rule:"direction",key:"direction|side-option|"+nm,
            text:nm+" = "+so.join(", ")+" name"+(so.length>1?"":"s")+" a side, so "+(so.length>1?"they are":"it is")+" false once the layout mirrors for "+LANGS+", and code takes the value"+(so.length>1?"s":"")+" from "+(so.length>1?"them":"it"),
            advice:"Rename "+so.map(o=>'"'+o+'" to "'+bySide(o)+'"').join(", ")+", and tell consumers: it is a breaking change."}); }
        // One row per set, every distinct pair named: Size S at 8/4 and L at
        // 12/8 are two lines, or the note would give one size's values for all.
        if(uneven.size){ const u=[...uneven.values()], one=u.length===1&&u[0].name===set.name;
          const line="Padding: "+(one?u[0].l+" leading, "+u[0].r+" trailing":[...uneven.keys()].join("; "));
          add({sev:"review",rule:"direction",key:"direction|padding|"+u[0].at,
          text:'"'+u[0].name+'" has '+u[0].l+" padding on the left and "+u[0].r+" on the right"+(u.length>1?" ("+u.length+" uneven paddings in the set)":"")+", so in "+LANGS+" the two must swap, which code does only if it writes them as leading and trailing",
          advice:'Add to the description\'s Right to left section: "'+line+'."',line}); }
        if(revVariants){ M.rtlSets++; M.rtlVariants+=revVariants; }
        // Where designers draw right-to-left screens before code, an instance
        // cannot reverse its own parts, so the set carries both directions.
        // An RTL twin is drawn by hand or by a plugin, so check it against its
        // LTR twin layer by layer: every row's in-flow parts reversed, and every
        // wide text aligned to the other side. Layers are matched by name, and
        // siblings of one name by their place among them, counted from the other
        // end in a row, where the twin's first is this one's last.
        if(TOK.rtlInFigma===true&&dirAxis){ const ax=dirAxis[0];
          const others=o=>Object.entries(o).filter(([k])=>k!==ax).map(([k,x])=>k+"="+x).sort().join(",");
          const across=f=>f.type!=="INSTANCE"&&f.layoutMode==="HORIZONTAL";
          const pairs=(n,t,path,nth,out)=>{ if(path&&(n.visible===false||t.visible===false)) return out; out.push({n,t,path,nth}); if(n.type==="INSTANCE"||t.type==="INSTANCE") return out;
            // (a pinned layer takes no part in a row's order: it is counted among the pinned, from the start)
            const pinned=c=>c.layoutPositioning==="ABSOLUTE", named=(f,c)=>(f.children||[]).filter(x=>x.name===c.name), flips=across(n)&&across(t);
            for(const c of n.children||[]){ const all=named(n,c), k=all.indexOf(c)+1, like=x=>pinned(x)===pinned(c), theirs=named(t,c).filter(like), at=all.filter(like).indexOf(c);
              const o=theirs[flips&&!pinned(c)?theirs.length-1-at:at]; if(o) pairs(c,o,path+"/"+c.name+(k>1?"["+k+"]":""),all.length>1?" ("+k+" of "+all.length+")":"",out); }
            return out; };
          const parts=f=>(f.children||[]).filter(c=>c.layoutPositioning!=="ABSOLUTE").map(c=>c.name);
          const FLIP={LEFT:"RIGHT",RIGHT:"LEFT"};
          for(const v of vs){ const pv=props(v); if(!/^rtl$/i.test(pv[ax]||"")) continue;
            const twin=vs.find(w=>w!==v&&/^ltr$/i.test(props(w)[ax]||"")&&others(props(w))===others(pv));
            if(!twin){ add({sev:"review",rule:"direction",key:"direction|rtl-twin|"+v.name,
              text:'"'+v.name+'" has no Direction=LTR twin with the same other properties, so nothing says what it mirrors',
              advice:'Add the LTR variant matching "'+v.name+'", or remove this RTL one.'}); continue; }
            for(const {n,t,path,nth} of pairs(v,twin,"","",[])){ const where=path===""?'"'+v.name+'"':'"'+n.name+'"'+nth+' in "'+v.name+'"';
              // An instance's parts come from its component, which is checked there.
              const same=JSON.stringify(parts(n).slice().sort())===JSON.stringify(parts(t).slice().sort());
              if(across(n)&&across(t)&&!same) add({sev:"warning",rule:"direction",key:"direction|rtl-parts|"+v.name+"|"+path,
                  text:where+" holds "+parts(n).join(", ")+" where its LTR twin holds "+parts(t).join(", ")+", so the two directions differ in more than order",
                  advice:"Rename or replace the layers of "+where+" so it holds "+parts(t).slice().reverse().join(", ")+", the LTR parts reversed."});
              else if(across(n)&&across(t)&&JSON.stringify(parts(n))!==JSON.stringify(parts(t).slice().reverse()))
                add({sev:"warning",rule:"direction",key:"direction|rtl-order|"+v.name+"|"+path,
                  text:where+" does not hold its LTR twin's parts in reverse ("+parts(n).join(", ")+" against "+parts(t).join(", ")+"), so the "+LANGS+" mockup shows an order code will not produce",
                  advice:"Reorder the layers of "+where+" to "+parts(t).slice().reverse().join(", ")+"."});
              if(n.type==="TEXT"&&t.type==="TEXT"&&FLIP[t.textAlignHorizontal]&&n.textAutoResize!=="WIDTH_AND_HEIGHT"&&n.textAlignHorizontal!==FLIP[t.textAlignHorizontal])
                add({sev:"warning",rule:"direction",key:"direction|rtl-align|"+v.name+"|"+path,
                  text:where+" is wider than its text and aligned "+String(n.textAlignHorizontal).toLowerCase()+", the same as its LTR twin, so the "+LANGS+" mockup shows it on the wrong side",
                  advice:"Select "+where+" and set its alignment to "+FLIP[t.textAlignHorizontal].toLowerCase()+"."});
            } } }
        // Anything that mirrors needs the variant, not only a row: an instance
        // cannot swap its padding, flip its alignment or corners, move a pinned
        // layer or turn an icon either. A row of two only when a boolean shows a
        // hidden part still counts, and is said, since instances turn it on.
        const REASON={"flat-icon":"a directional icon drawn into the component","no-autolayout":"a row without auto layout",pinned:"a layer pinned to one side",padding:"uneven left and right padding","end-align":"content aligned to the right","text-align":"text aligned to a side in a box wider than it",corners:"corners rounded on one side","fixed-icon":"a directional icon"};
        const why=[]; if(alRow) why.push(visRow?"a row of parts":boolRow?"a row of parts once a boolean shows a hidden one":"a row of parts, one of them hidden");
        for(const [k,t] of Object.entries(REASON)) if(D.some(f=>f.key.startsWith("direction|"+k+"|")||f.key==="direction|"+k)) why.push(t);
        if(TOK.rtlInFigma===true&&!icon){
          const verdict=STAYS.some(r=>r.test(set.name))?"stays":dirAxis?"has variant":!why.length?"none":BYHAND.some(r=>r.test(set.name))?"by hand":"variant";
          RV.push({set:set.name,id:set.id,page:p.name,variants:vs.length,verdict,why,nested:[...nestIds]});
          if(verdict==="variant") add({sev:"warning",rule:"direction",key:"direction|no-variant",
            text:set.name+" has "+why.join(", ")+", which must mirror in "+LANGS+", and the project draws "+LANGS+" screens in Figma, where an instance cannot mirror its own parts",
            advice:"Add a variant property Direction with options LTR and RTL, and draw each RTL variant mirrored (or generate them with a mirroring plugin), following the set's Right to left note."});
          if(verdict==="by hand") add({sev:"review",rule:"direction",key:"direction|by-hand",
            text:set.name+" has "+why.join(", ")+", but its name matches rtlByHand: a row such as media controls or a phone number may keep its order in "+LANGS,
            advice:"Decide whether it mirrors; if it does, add the Direction variant, and either way say so in its Right to left note."});
        }
        if(icon&&DIR_WORD.test(words(set.name))&&pointsSide(words(set.name))&&!ICON_NOTE.test(desc)) add({sev:"warning",rule:"direction",key:"direction|icon-decision",
          text:"Icon "+set.name+" points a direction, and nothing records whether it mirrors in "+LANGS+", so a developer guesses",
          advice:'Add "Right to left: '+(MEDIA.test(words(set.name))?"stays":"mirrors")+'" to its description'+(MEDIA.test(words(set.name))?", since playback controls keep their direction":", since it points the way the reader moves")+'; write the other word if this icon is the exception.'});
        if(!icon&&(D.length||revVariants)&&!RTL_NOTE.test(desc)) add({sev:"review",rule:"direction",key:"direction|note",
          text:set.name+" has parts that change, or must not change, when it mirrors for "+LANGS+", and its description does not say which",
          advice:"Add to the description:\n\n## Right to left\n"+["- Mirrors: "+(alRow?"the order of its parts":"nothing beyond what follows")].concat(D.filter(f=>f.line).map(f=>"- "+f.line)).concat(["- Stays: nothing"]).join("\n")+"\n\nIf a part must keep its direction (playback controls, a chart), name it on the Stays line."});
        F.push(...D);
      }
      for(const [nm,e] of Object.entries(overlay))
        F.push({on:e.on,sev:"warning",rule:"structure",key:"structure|overlay|"+nm,
          text:e.n+" "+nm+" instance"+(e.n===1?" is":"s are")+" "+[...e.how].join(", ")+", so the tint drifts off the shape it covers or gets dragged instead of the content, e.g. "+e.first,
          advice:"Lock each "+nm+", set its constraints to Left and right and Top and bottom, and place it at 0,0 at its parent's size."});
      // ---- WCAG checks measured in every mode: text contrast (1.4.3, 1.4.6), non-text contrast (1.4.11), the focus ring's contrast (1.4.11) and
      // thickness (2.4.13), colour alone (1.4.1), contrast over the page where the component draws no surface of its
      // own, and the Accessibility section against its kind (4.1.2). figma-standard rules 32, 39, 61 and 62.
      // Each colour is its variable's in every mode (resolveVar's `colours`), the scanner's colour.js copy measuring it.
      const kindOfSet=A11Y_KIND(set);
      const formKind=!!(kindOfSet&&KB[kindOfSet].parts.some(p=>FORM_ROLE.test(p.role||"")||FORM_ELEMENT.test(p.element||"")));
      const interactive=!!(SAXIS&&defs[SAXIS]);
      const glyphSet=isIcon(set);
      const contrast={}, nonText={}, onPage={}, ringLow={}, ringThin=[], alone=[]; let unsurfaced=0;
      // disabled: its disabled axis True, or the state axis at the disabled axis's word (State=Disabled)
      const disabledVariant=v=>{ if(!TOK.disabledAxis) return false; const q=variantValues(v.name), d=String(TOK.disabledAxis).toLowerCase();
        return Object.entries(q).some(([k,x])=>(k.toLowerCase()===d&&String(x).toLowerCase()==="true")||(k===SAXIS&&String(x).toLowerCase()===d)); };
      const privateSet=!!(TOK.internalPrefix&&set.name.replace(/^[^\p{L}\p{N}_]+/u,"").startsWith(TOK.internalPrefix));
      const restOf=v=>{const q=variantValues(v.name);return vs.find(o=>{const r=variantValues(o.name);return r[SAXIS]===SREST&&Object.keys(q).every(k=>k===SAXIS||r[k]===q[k]);});};
      // Focus variant -> its ring layers by path ({colour map, width}), a layer that strokes or rings where its Rest sibling does not
      const rings=new Map();
      if(interactive&&SREST&&TOK.focusState){
        for(const v of vs){ if(variantValues(v.name)[SAXIS]!==TOK.focusState) continue; const r=restOf(v); if(!r) continue;
          const rest=new Map(); const mapAt=(n,p)=>{ if(n.visible===false) return; rest.set(p||"/",n); for(const c of n.children||[]) mapAt(c,p+"/"+c.name); }; mapAt(r,"");
          const found=new Map();
          const look=(n,p)=>{ if(n.visible===false) return; const at=p||"/", o=rest.get(at), ring=ringOf(n);
            if(ring&&(!o||ringSig(o)!==ringSig(n))) found.set(at,ring);
            for(const c of n.children||[]) look(c,p+"/"+c.name); };
          look(v,""); if(found.size) rings.set(v,found); }
      }
      for(const v of vs){
        // text on the component's own surface is exempt by the disabled axis alone, all else also by the state and in an icon library
        if(axisDisabled(v)) continue;
        const textAlone=disabledVariant(v)||glyphSet;
        // an icon beside a text label in an interactive component repeats the label, so 1.4.11 does not ask it to be seen
        const labelled=interactive&&(function t(n){ return n.visible!==false&&(n.type==="TEXT"||(n.children||[]).some(t)); })(v);
        const hid=new Set();
        for(const h of (v.findAll?v.findAll(x=>x.opacity===0&&b(x,"opacity")):[])){ const t=await resolveVar(h.boundVariables.opacity.id); if(t&&t.zero) hid.add(h); }
        const myRings=rings.get(v)||new Map();
        // what each layer is judged as, and against which surface: `bg` a paint, or null where nothing
        // opaque lies under it inside the component
        const subjects=[];
        // `op` is the opacity of the layer and every ancestor, multiplied; `outer` the surface outside the parent
        const walkA=async(n,path,bg,pins,into,op0=1,outer=null,par=null)=>{
          if(n.type==="SLOT"||n.visible===false||(n.opacity===0&&(!b(n,"opacity")||hid.has(n)))) return;
          const at=path||"/";
          const pn=n.explicitVariableModes&&Object.keys(n.explicitVariableModes).length?Object.assign({},pins,n.explicitVariableModes):pins;
          // (an opacity variable counts to 100 whatever its size, figma-fact:opacity-variable-counts-to-100, and a layer's own opacity to 1; one drawn at 0 whose variable cannot be read is judged as shown)
          const op=times(op0,await numberModes(n,"opacity",pn,n.opacity===0&&b(n,"opacity")?1:def(n.opacity,1),x=>x/100));
          if(n.type==="TEXT"){ for(const [i,part] of runsOf(n).entries()){ const f=fade(await paintModes(part,"fills",pn),op); if(f&&typeof part.fontSize==="number") into.push({kind:"text",at,part:i,n,name:n.name,fg:[f],bg,large:await largeIn(n,part,pn)}); } return; }
          const ring=myRings.get(at);
          // a ring drawn past its parent's bounds sits on what is outside the parent, not on the parent's own fill
          const num=x=>typeof x==="number";
          const past=!!(par&&[n.x,n.y,n.width,n.height,par.width,par.height].every(num)&&(n.x<0||n.y<0||n.x+n.width>par.width||n.y+n.height>par.height));
          if(ring) into.push({kind:"ring",at,n,name:n.name,fg:[fade(ring.stroke?await paintModes(n,"strokes",pn):ring.colour,op)],bg:past?outer:bg});
          if(GLYPH.has(n.type)&&Math.max(n.width||0,n.height||0)<=64){
            const fg=labelled?[]:[await paintModes(n,"fills",pn), strokeWeightOf(n)>0?await paintModes(n,"strokes",pn):null].filter(Boolean).map(f=>fade(f,op));
            if(fg.length) into.push({kind:"glyph",at,n,name:n.name,fg,bg});
            return; }
          const own=await paintModes(n,"fills",pn);
          if(formKind&&interactive&&!ring&&strokeWeightOf(n)>0&&BOX.has(n.type)){ const s=fade(await paintModes(n,"strokes",pn),op); if(s) into.push({kind:"border",at,n,name:n.name,fg:[s],fill:own,op,bg}); }
          let surf=bg;
          // (its own fill over what lies under it; see-through in some mode, with nothing under it, it is no surface)
          if(own){ const seen=fade(own,op), whole=x=>x.unread||def(x.a,1)>=1;
            surf=bg||combosOf(seen.cols).list.every(x=>whole(seen.inModes(x.modes)))?Object.assign(under(seen,bg),{inModes:m=>{ const f=seen.inModes(m); if(whole(f)) return f; const g=bg.inModes(m); return g.unread?g:over(f,g); }}):null; }
          for(const c of n.children||[]) await walkA(c,path+"/"+c.name,surf,pn,into,op,bg,n);
        };
        await walkA(v,"",null,{},subjects);
        // a subject is measured where its surface is known; where it is not, over each page surface the settings name.
        // -> { got: its lowest contrast, need, fails, modes: those it fails in }, or null where nothing of it is measured
        const judge=(s,bg)=>{ const moves=!!s.large&&typeof s.large==="object", needAt=l=>s.kind==="text"?(l?TOK.largeTextContrast:TOK.textContrast):NONTEXT; let need=needAt(!moves&&s.large); if(!need) return null;
          const all=[...s.fg,bg,...(s.fill?[s.fill]:[]),...(moves?[s.large]:[])], {cols,still}=all.reduce((u,p)=>under(p,u),raw()), bad=new Set(); let low=null;
          const combos=still?{axes:[],list:[{on:[],modes:Object.fromEntries(Object.entries(cols).map(([id,c])=>[id,c.base]))}]}:combosOf(cols);
          const unread=why=>unjudged(why,set.name+" / "+s.name);
          for(const p of all) unread(p.more);
          unread(combos.partial);
          for(const [i,{modes}] of combos.list.entries()){ const [g,...cs]=[bg,...s.fg].map(p=>p.inModes(modes)), f=s.kind==="border"&&s.fill?s.fill.inModes(modes):null, big=moves?s.large.inModes(modes):s.large;
            const lost=[g,...cs,...(f?[f]:[]),...(moves?[big]:[])].find(c=>c.unread); if(lost){ unread(lost.unread); continue; }
            if(cs.some(c=>c.out)) continue; // (its opacity is 0 in this mode: nothing of it is shown)
            const asked=needAt(big);
            // a shape is seen by whichever of its paints stands out (an outlined radio by its stroke, a filled icon by its fill)
            let got=Math.max(...cs.map(c=>contrastRatio(over(c,g),g)));
            // a border shows the control's edge where the fill does that already
            if(f) got=Math.max(got,contrastRatio(over(Object.assign({},f,{a:def(f.a,1)*numAt(s.op,modes)}),g),g));
            if(low===null||got/asked<low/need){ low=got; need=asked; }
            if(got<asked) bad.add(i); }
          return low===null?null:{got:low,need,fails:bad.size>0,modes:bad.size?failingModes(combos,bad):[]}; };
        // text on a surface of the component's own (figma-standard rule 32), inside nested instances too: a text in parts is
        // one in the measure, and passes where its every part does
        const texts=new Map();
        for(const s of subjects) if(s.bg&&s.kind==="text"&&TOK.textContrast&&TOK.largeTextContrast){ const w=judge(s,s.bg); if(w) texts.set(s.n,[...(texts.get(s.n)||[]),{s,w}]); }
        for(const [n,parts] of texts){ M.contrastTotal++;
          const failed=parts.filter(x=>x.w.fails).sort((a,b)=>a.w.got-b.w.got); if(!failed.length){ M.contrastPass++; continue; }
          const {s,w}=failed[0], e=(contrast[s.at]=contrast[s.at]||{name:s.name,need:w.need,min:w.got,modes:new Set(),variants:[],on:{v,n}}); e.min=Math.min(e.min,w.got); for(const x of failed) for(const m of x.w.modes) e.modes.add(m); e.variants.push(v.name); }
        if(textAlone) continue;
        const late=subjects.filter(s=>!s.bg);
        for(const s of subjects.filter(s=>s.bg&&s.kind!=="text")){ const w=judge(s,s.bg); if(!w||!w.fails) continue;
          const bag=s.kind==="ring"?ringLow:nonText; const e=(bag[s.at]=bag[s.at]||{name:s.name,kind:s.kind,need:w.need,min:w.got,modes:new Set(),variants:[],on:{v,n:s.n}}); e.min=Math.min(e.min,w.got); for(const m of w.modes) e.modes.add(m); e.variants.push(v.name); }
        if(late.length){
          if(!SURFACES.length) unsurfaced+=late.filter(s=>!(s.kind==="text"&&(privateSet||s.part))).length;
          else for(const S of SURFACES){ const over_=[]; await walkA(v,"",S.colours,{},over_); const again=new Map(over_.map(x=>[x.kind+def(x.part,"")+x.at,x]));
            for(const s of late){ if(s.kind==="text"&&privateSet) continue; const s2=again.get(s.kind+def(s.part,"")+s.at); if(!s2||!s2.bg) continue; const w=judge(s2,s2.bg); if(!w||!w.fails) continue;
              const bag=s.kind==="ring"?ringLow:onPage, k=s.at;
              const e=(bag[k]=bag[k]||{name:s.name,kind:s.kind,need:w.need,min:w.got,modes:new Set(),surfaces:new Set(),variants:[],on:{v,n:s.n}}); e.min=Math.min(e.min,w.got); for(const m of w.modes) e.modes.add(m); (e.surfaces=e.surfaces||new Set()).add(S.name); if(!s.part||!e.variants.includes(v.name)) e.variants.push(v.name); } }
        }
        if(TOK.focusWidth&&myRings.size){ const thin=Math.min(...[...myRings.values()].map(r=>r.width)); if(thin<TOK.focusWidth) ringThin.push({v:v.name,w:thin}); }
      }
      // colour alone (1.4.1): a state that differs from its Rest sibling in colour and in nothing else. A pointer state
      // (hover, press) and focus are not information, so the check needs the settings' pointerStates to run.
      if(interactive&&SREST&&Array.isArray(TOK.pointerStates)){
        const POINTER=new Set([].concat(TOK.pointerStates||[],TOK.focusState||[]).map(x=>String(x).toLowerCase()));
        for(const v of vs){ const st=variantValues(v.name)[SAXIS]; if(!st||st===SREST||POINTER.has(st.toLowerCase())||(TOK.disabledAxis&&st.toLowerCase()===String(TOK.disabledAxis).toLowerCase())) continue;
          const r=restOf(v); if(!r) continue;
          if(await shapeSig(v)===await shapeSig(r)&&colourSig(v)!==colourSig(r)) alone.push(v.name); }
      }
      const inModes=e=>e.modes.size&&!e.modes.has("")?" in "+[...e.modes].slice(0,6).join(", ")+(e.modes.size>6?" and "+(e.modes.size-6)+" more":""):"";
      for(const [at,e] of Object.entries(contrast))
        F.push({on:e.on,sev:"error",rule:"accessibility",key:"accessibility|contrast|"+at,
          text:'Text "'+e.name+'" has '+(Math.floor(e.min*10)/10)+":1 contrast against its surface"+inModes(e)+", below the "+e.need+":1 minimum, so many people cannot read it, in "+e.variants.length+" variant"+(e.variants.length===1?"":"s")+" \u2014 e.g. "+e.variants.slice(0,3).join("; "),
          advice:"Darken the text or lighten its surface, with a colour pair the library already passes, until it reaches "+e.need+":1"+(inModes(e)?" in every mode.":".")});
      const nonTextSev=STATED.has("nonTextContrast")?"error":"review";
      for(const [at,e] of Object.entries(nonText))
        F.push({on:e.on,sev:nonTextSev,rule:"accessibility",key:"accessibility|non-text|"+at,
          text:(e.kind==="border"?'The border of "'+e.name+'"':'Icon "'+e.name+'"')+" has "+(Math.floor(e.min*10)/10)+":1 contrast against its surface"+inModes(e)+", below the "+e.need+":1 non-text minimum (WCAG 1.4.11), so people with low vision may not see "+(e.kind==="border"?"where the control is":"it")+", in "+nV(e.variants.length)+" — e.g. "+e.variants.slice(0,3).join("; "),
          advice:e.kind==="border"?"Darken the border, or give the control a fill that stands apart from its surface, until one reaches "+e.need+":1 in every mode.":"Darken the icon or lighten its surface, with a colour pair the library already passes, until it reaches "+e.need+":1 in every mode."});
      for(const [at,e] of Object.entries(onPage))
        F.push({on:e.on,sev:e.kind==="text"?"review":nonTextSev,rule:"accessibility",key:"accessibility|on-page|"+at,
          text:(e.kind==="text"?'Text "':e.kind==="border"?'The border of "':'Icon "')+e.name+'"'+" draws on no surface of its own, and over "+[...e.surfaces].join(", ")+" it has "+(Math.floor(e.min*10)/10)+":1 contrast"+inModes(e)+", below the "+e.need+":1 minimum (WCAG "+(e.kind==="text"?(TOK.a11yLevel==="AAA"?"1.4.6":"1.4.3"):"1.4.11")+"), in "+nV(e.variants.length)+" — e.g. "+e.variants.slice(0,3).join("; "),
          advice:"Give the component a surface of its own, or change the colour until it reaches "+e.need+":1 over every page surface, in every mode."});
      if(unsurfaced) A11Y_UNDETERMINED.push({set:set.name,layers:unsurfaced});
      const rl=Object.entries(ringLow);
      if(rl.length){ const [,e]=rl.reduce((m,x)=>x[1].min<m[1].min?x:m,rl[0]);
        F.push({sev:nonTextSev,rule:"accessibility",key:"accessibility|focus-ring-contrast",
          text:"The focus ring has "+(Math.floor(e.min*10)/10)+":1 contrast against the surface it sits on"+(e.surfaces?" ("+[...e.surfaces].join(", ")+")":"")+inModes(e)+", below the "+e.need+":1 minimum (WCAG 1.4.11), so a keyboard user can lose where focus is, in "+nV(new Set(rl.flatMap(([,x])=>x.variants)).size)+" — e.g. "+e.variants.slice(0,3).join("; "),
          advice:"Draw the ring in a colour that reaches "+e.need+":1 against every surface it sits on, in every mode."}); }
      if(ringThin.length){ const w=Math.min(...ringThin.map(x=>x.w)), aaa=TOK.a11yLevel==="AAA";
        F.push({sev:aaa?"error":"preference",rule:"accessibility",key:"accessibility|focus-ring-width",
          text:"The focus ring is "+w+"px thick in "+nV(ringThin.length)+", under the "+TOK.focusWidth+"px WCAG 2.4.13 (Focus Appearance, AAA) asks"+(aaa?", the project's target":"; the project's target is "+(TOK.a11yTarget||"AA")+", so this is a note")+" — e.g. "+ringThin.slice(0,3).map(x=>x.v).join("; "),
          advice:"Draw the ring at least "+TOK.focusWidth+"px thick."}); }
      if(alone.length) F.push({sev:"review",rule:"accessibility",key:"accessibility|colour-alone",
        text:nV(alone.length)+" differ"+(alone.length===1?"s":"")+" from "+SREST+" only in colour, with no icon, text, weight, shape or border width of their own, so people who cannot tell the colours apart cannot tell the state (WCAG 1.4.1) — e.g. "+alone.slice(0,3).join("; "),
        advice:"Add a second cue to each: an icon, a text change, a heavier weight or a thicker border, or record that code adds one."});
      // the Accessibility section against its kind (figma-standard rule 62): each state the KB's kind takes and the set draws has a States line, and a Name line names a text property the set has
      const sec=a11ySection(set.descriptionMarkdown||set.description||"");
      if(sec&&kindOfSet){
        // the part: the project's Component kinds row's, else the one an older description's `KB kind › part` source names
        const row=TOK.componentKinds&&typeof TOK.componentKinds==="object"?kindRow(set.name,TOK.componentKinds):null;
        // else the part the descriptions take (kindPart); a root that is no part (Part `none`) is judged on its layer's, or on none
        const at=kindPart(row&&row.part?row:{part:sec.part},KB[kindOfSet].parts,kindOfSet), parts=at?[at.part]:[];
        const want=new Set(); for(const p of parts){ for(const x of p.pseudo||[]) if(PSEUDO_STATE[x]) want.add(PSEUDO_STATE[x]); for(const x of p.aria||[]){ const s=String(x).split("=")[0]; if(ARIA_STATE.test(s)) want.add(s.slice(5)); } }
        const drawn=new Set(); for(const [k,d] of Object.entries(defs)){ const nm=k.split("#")[0].toLowerCase(); drawn.add(nm); for(const o of d.variantOptions||[]) drawn.add(String(o).toLowerCase()); }
        const states=(sec.lines.States||"").toLowerCase();
        for(const s of want){ if(!(STATE_WORDS[s]||[s]).some(w=>drawn.has(w))) continue; if(states.includes(s)) continue;
          F.push({sev:"review",rule:"accessibility",key:"accessibility|section-state|"+s,
            text:"The Accessibility section has no States line for "+s+", though the set draws it and the KB's "+kindOfSet+" takes it, so code built from the description never sets it and a screen reader is not told (WCAG 4.1.2)",
            advice:"Add the "+s+" state to the States line: which prop and value it is, and the attribute it sets."}); }
        const nm=(sec.lines.Name||"").match(/`([^`]+)` text property/);
        const texts=Object.entries(defs).filter(([,d])=>d.type==="TEXT").map(([k])=>k.split("#")[0]);
        if(nm&&!texts.includes(nm[1])) F.push({sev:"review",rule:"accessibility",key:"accessibility|section-name",
          text:"The Accessibility section's Name line points at the `"+nm[1]+"` text property, which the set does not have, so code built from it names the component from nothing (WCAG 4.1.2)",
          advice:"Point the Name line at the text property that holds the label"+(texts.length?" ("+texts.join(", ")+")":"")+", or add that property."});
        const np=(sec.lines.Name||"").match(/`([^`]+)` part's text/);
        if(np&&(nestedMains||!nested.size)&&!nested.has(np[1])) F.push({sev:"review",rule:"accessibility",key:"accessibility|section-name-part",
          text:"The Accessibility section's Name line points at the `"+np[1]+"` part, which the set no longer contains, so code built from it names the component from nothing (WCAG 4.1.2)",
          advice:"Point the Name line at the part or text property that holds the label, or put the part back."});
      }
      // states that render nothing
      if(set.type==="COMPONENT_SET"&&SAXIS&&SREST&&defs[SAXIS]){
        const parse=n=>variantValues(n.name);
        const sig=v=>{const a=[];const g=(n,path)=>{const pt=x=>Array.isArray(x)?x.filter(y=>y.visible!==false).map(y=>y.type==="SOLID"?[Math.round(y.color.r*255),Math.round(y.color.g*255),Math.round(y.color.b*255),Math.round(def(y.opacity,1)*100)].join(","):y.type).join("/"):"";
            // The root's NAME is "Axis=Value" and must not enter the signature; its
            // fills, strokes, effects and opacity must, because that is where states
            // render (§3.5a). Dropping the whole root line reported two navigation
            // components' Hover and Press as identical to Rest when the state fill
            // sat on the root itself, 2026-09-08.
            a.push(path+" "+(path===""?"(root)":n.name)+" f["+pt(n.fills)+"] s["+pt(n.strokes)+"] e["+def(n.effects,[]).filter(e=>e.visible!==false).length+"] o"+def(n.opacity,1)+" v"+(n.visible!==false));
            if("children" in n)n.children.forEach((c,i)=>g(c,path+"/"+i));};
          g(v,""); return a.join("\n");};
        for(const v of vs){const q=parse(v);
          if(!SREST) continue;
          if(!q[SAXIS]||q[SAXIS]===SREST) continue;
          const rest=vs.find(o=>{const r=parse(o);return r[SAXIS]===SREST&&Object.keys(q).every(k=>k===SAXIS||r[k]===q[k]);});
          if(rest&&sig(v)===sig(rest)) F.push({sev:"error",rule:"states",key:"states|"+v.name,text:v.name+" looks identical to its "+SREST+" sibling, so people get no sign the component is in that state",visible:true,
            advice:"Give the "+q[SAXIS]+" variant a visible change from "+SREST+": a fill, a border or a ring."});}
        // figma-standard rule 48: a variant binds the tokens of its own state.
        // A token names a state when one piece of its name (split on / and -)
        // is one of the axis's values. Two shapes are mistakes: another
        // non-resting state's token (Hover in Press), and a resting token
        // that the resting sibling does not carry on the same layer, i.e.
        // one added in this state only (a square Rest fill painted behind a
        // rounded Hover button). A part that keeps its resting token in
        // every state (a switch knob) carries it in Rest too, so it passes.
        // Hidden layers and nested instances are skipped: a focus ring
        // hidden at Rest still holds its Focus binding. Layers pair by their
        // name path, not their index: a Loading spinner or a Focus ring
        // inserted ahead of the content shifts every index after it, and the
        // index pairing raised 47 false hits on the library this came from.
        // A state no token in the set names (Loading, Drag over) borrows the
        // resting tokens by design, so it is not checked.
        const SVALS=(SCALES[SAXIS]||[]).map(x=>x.toLowerCase());
        const stateOf=nm=>{const ps=(nm||"").toLowerCase().split(/[\/\-]/);return SVALS.find(s=>ps.includes(s))||null;};
        const binds=async v=>{const out=[];const g=async(n,path)=>{if(n.visible===false) return;
            for(const [field,bv] of Object.entries(n.boundVariables||{})) for(const a of [].concat(bv)){ if(!a||!a.id) continue;
              const t=await resolveVar(a.id); if(t) out.push({path,field,layer:path===""?"(root)":n.name,name:t.name}); }
            if(n.type!=="INSTANCE"&&"children" in n) for(const c of n.children) await g(c,path+"/"+c.name);};
          await g(v,""); return out;};
        const tokenStates=new Set();
        for(const v of vs) for(const x of await binds(v)){const s=stateOf(x.name); if(s) tokenStates.add(s);}
        const restBinds={};
        for(const v of vs){const q=parse(v); if(!q[SAXIS]||q[SAXIS]===SREST||!tokenStates.has(q[SAXIS].toLowerCase())) continue;
          const rest=vs.find(o=>{const r=parse(o);return r[SAXIS]===SREST&&Object.keys(q).every(k=>k===SAXIS||r[k]===q[k]);});
          if(rest&&!restBinds[rest.name]) restBinds[rest.name]=new Set((await binds(rest)).map(x=>x.path+"|"+x.field+"|"+x.name));
          const mine=q[SAXIS].toLowerCase(), wrong=[];
          for(const x of await binds(v)){ const s=stateOf(x.name); if(!s||s===mine) continue;
            if(s!==SREST.toLowerCase()||(rest&&!restBinds[rest.name].has(x.path+"|"+x.field+"|"+x.name))) wrong.push(x.layer+" "+x.field+" → "+x.name); }
          if(wrong.length) F.push({sev:"warning",rule:"states",key:"states|token|"+v.name,
            text:v.name+" binds another state's token ("+wrong.slice(0,3).join("; ")+"), so it shows the wrong state's colour",
            advice:"Bind the "+q[SAXIS]+" token, or remove the binding if that layer should not change in this state."});}
      }
      // A state the set draws for some combinations of its other axes and not for
      // others (probes.js §3.5d, within one set: the set's own pattern is the
      // baseline, never a fixed table). Disabled variants are set aside, since a
      // disabled component takes no hover, press or focus. A gap may be a decision,
      // so it is a question (bucket 3); a missing Focus is one a keyboard user meets.
      if(set.type==="COMPONENT_SET"&&SAXIS&&defs[SAXIS]){
        const DA=TOK.disabledAxis;
        const live=vs.map(v=>variantValues(v.name)).filter(q=>q[SAXIS]&&!(DA&&String(q[DA]).toLowerCase()==="true"));
        const others=q=>Object.keys(q).filter(k=>k!==SAXIS&&k!==DA).sort();
        const combo=q=>others(q).map(k=>k+"="+q[k]).join(", ");
        const groups={}, rowOf={};
        for(const q of live){ const g=combo(q); (groups[g]=groups[g]||new Set()).add(q[SAXIS]); rowOf[g]=q; }
        const all=new Set(live.map(q=>q[SAXIS]));
        // A state drawn only in its own row, one axis away (Focus only as Menu=True),
        // is coupled to that axis, so the row without it is not missing it.
        const coupled=(q,st)=>others(q).some(k=>Object.keys(groups).some(g2=>{ const r=rowOf[g2];
          return r[k]!==q[k]&&others(q).every(j=>j===k||r[j]===q[j])&&groups[g2].size===1&&groups[g2].has(st); }));
        if(Object.keys(groups).length>1) for(const [g,have] of Object.entries(groups)){
          // A combination drawing one state only is a static row by design (a disabled row
          // where the settings name no disabled axis, or a coupled row): only a row with two or more is judged.
          if(have.size<2) continue;
          const miss=[...all].filter(x=>!have.has(x)&&!coupled(rowOf[g],x));
          if(miss.length) F.push({sev:"warning",rule:"states",visible:true,key:"states|gap|"+g,
            text:g+" has no "+miss.join(", ")+" variant, though the set draws "+(miss.length>1?"them":"it")+" for its other combinations, so an instance set to "+g+" cannot show "+(miss.length>1?"those states":"that state")+(TOK.focusState&&miss.includes(TOK.focusState)?", and a keyboard user loses sight of focus there":""),
            advice:"Add the "+miss.join(", ")+" variant"+(miss.length>1?"s":"")+" for "+g+", or record why that combination does without."});
        }
      }
      // figma-standard rule 2: a disabled component takes no hover and no press, so a variant that pairs them is a cell
      // for a state nobody can reach. Focus is left out: code may keep a disabled control focusable (aria-disabled).
      if(set.type==="COMPONENT_SET"&&SAXIS&&TOK.disabledAxis&&Array.isArray(TOK.pointerStates)){
        const dead=vs.map(v=>({v,st:variantValues(v.name)[SAXIS]})).filter(x=>x.st&&x.st!==SREST&&x.st!==TOK.focusState&&TOK.pointerStates.includes(x.st)&&axisDisabled(x.v));
        if(dead.length) F.push({on:{v:dead[0].v,n:dead[0].v},sev:"warning",rule:"states",breaking:true,key:"states|impossible",
          text:dead.length+" variant"+(dead.length===1?" pairs ":"s pair ")+TOK.disabledAxis+" with "+[...new Set(dead.map(x=>x.st))].join(" and ")+", which a disabled component never enters, so the grid documents a combination nobody can reach \u2014 e.g. "+dead.slice(0,3).map(x=>x.v.name).join("; "),
          advice:"Delete "+(dead.length===1?"it":"them")+", keeping "+TOK.disabledAxis+" with "+(SREST||"the resting state")+" alone; an instance set to "+(dead.length===1?"it":"one")+" loses its variant."}); }
      // Interactive components: a set with the state axis. Three WCAG checks
      // a library can make before anything is built, each skipped without
      // its setting.
      if(SAXIS&&defs[SAXIS]){
        const opts=defs[SAXIS].variantOptions||[];
        // figma-standard rule 39 (WCAG 2.4.7): a focus state exists. Whether
        // it renders differently from Rest is the states check above.
        if(TOK.focusState&&!opts.includes(TOK.focusState))
          F.push({sev:"error",rule:"accessibility",key:"accessibility|focus",text:"This interactive component has no "+TOK.focusState+" state ("+SAXIS+": "+opts.join(" \u00b7 ")+"), so people using a keyboard cannot see when it has focus",
            advice:"Add a "+TOK.focusState+" variant with a visible ring at 3:1 or more against what surrounds it."});
        // figma-standard rule 26 (WCAG 2.5.8): each variant at least the
        // minimum target on both sides. A review: a transparent hit area
        // around a smaller shape can meet it.
        if(TOK.minTarget){
          const small=vs.filter(v=>typeof v.width==="number"&&typeof v.height==="number"&&(v.width<TOK.minTarget||v.height<TOK.minTarget));
          if(small.length){ const v=small.reduce((m,x)=>Math.min(x.width,x.height)<Math.min(m.width,m.height)?x:m,small[0]);
            F.push({sev:STATED.has("minTarget")?"error":"review",rule:"accessibility",key:"accessibility|target",text:small.length+" variant"+(small.length===1?" is":"s are")+" under the "+TOK.minTarget+"px target, smallest "+Math.round(v.width)+"\u00d7"+Math.round(v.height)+" ("+v.name+"), so people with a finger or an unsteady hand miss it",
              advice:"Give each variant a hit area of at least "+TOK.minTarget+"\u00d7"+TOK.minTarget+": grow the frame, or record that a transparent area around the shape meets it."}); }
        }
        // figma-standard rule 40 (WCAG 4.1.2): an interactive component with no
        // text of its own (an icon button) takes its accessible name from its
        // caller in code, which the generated type requires; Figma states none,
        // so none is asked of it here.
      }
      // unused non-variant properties. `linked`: facts read from a stored snapshot, which keeps no hidden layer, carry
      // the properties its spec's `links` says some layer takes, hidden ones included (scripts/from-snapshot.mjs).
      const refs=new Set(set.linked||[]); const sc=n=>{const r=n.componentPropertyReferences;if(r)for(const k of Object.keys(r))if(r[k])refs.add(r[k]);if("children" in n)n.children.forEach(sc);}; vs.forEach(sc);
      // An error, and the text carries the consequence: Figma drops the whole
      // component at publication while one exists. As a bare "warning" the judge
      // wrote "adds noise to the props table" and filed it beside questions,
      // on the one check whose result is a component consumers never receive.
      for(const k of Object.keys(defs)) if(defs[k].type!=="VARIANT"&&defs[k].type!=="SLOT"&&!refs.has(k))
        F.push({sev:"error",rule:"properties",key:"properties|unused|"+k.split("#")[0],text:'Property "'+k.split("#")[0]+'" is declared but no layer uses it, so the component will not publish while it exists',
          advice:"Delete the property, or connect it to the layer it was meant for."});
      // A layer WIRED IN SOME VARIANTS AND NOT IN OTHERS. The check above passes
      // the moment ONE layer references a property, so a set can declare
      // "Label text", have a single variant use it, and leave the other hundred
      // labels hard-coded with nothing anywhere saying so. Read the other
      // direction: within one set, a layer carrying a reference in some variants
      // and not in others is a wiring that was missed, never a design.
      //
      // Keyed by PATH, never by name, and that distinction is the whole check.
      // One variant of a text field holds four layers called "Label" — the part
      // instance, its inner text, the field's static placeholder and the error
      // message's text — and keying by name collapsed them into one 9-on/9-off
      // finding on three different components, every one of them wrong. The
      // path below the variant root is what a twin shares across variants; the
      // root's own name is left out because it IS the variant name.
      //
      // A path alone is still not an identity, because the SET of children is
      // not stable across variants even when their order is. Two shapes of that
      // on one library, five rows, all false: a Button's Loading variants hold
      // one "Icon container" in Content — the spinner — where the others hold
      // the left icon, a label and the right icon, so the same path named the
      // spinner in 18 variants and the left icon in 90; and an input whose
      // leading icon exists only with a value made "Field > Icon container"
      // the chevron when the value was absent and the leading icon when it was
      // there. So a layer is keyed by its path AND what it is — its type, and
      // for an instance the names of what it holds — and, for `visible` only,
      // whether it is its parent's only child: a boolean cannot hide the only
      // child of a container without emptying it, so an icon that stands alone
      // in Icon-only variants and beside a label elsewhere is two slots. That
      // last class is a class, not an exemption — a wrapper's only child that
      // is wired in six variants and forgotten in four still fires.
      //
      // Per reference KIND, because a layer can legitimately take its text from
      // a property and its visibility from nothing. The both-lists-non-empty
      // guard is what keeps it quiet: a layer no variant wires (a spinner, a
      // static caption) never fires, and neither does one every variant wires,
      // and a layer that only exists in some variants is only counted where it
      // exists. Found by a maintainer's eye on a Button whose three size sets
      // had just been merged into one: the md and sm labels lost their
      // `characters` reference when three text properties collapsed to one, 36
      // of 108 stayed bound, and every check in this file reported it clean.
      const KINDS=["characters","mainComponent","visible"];
      const KINDNAME={characters:"a text property",mainComponent:"an instance-swap property",visible:"a boolean property"};
      const wired={}, late=[];
      for(const v of vs){const g=(n,at,alone)=>{
        const r=n.componentPropertyReferences||{};
        const what=n.type+(n.type==="INSTANCE"?":"+(n.children||[]).map(c=>c.name).join("|"):"");
        for(const k of KINDS){
          if(k==="characters"&&n.type!=="TEXT") continue;
          if(k==="mainComponent"&&n.type!=="INSTANCE") continue;
          const base=at+"\u0000"+what, key=base+(k==="visible"&&alone?"\u0000alone":"");
          // `alone` spares an only child from being asked for a boolean, which holds of one that shows: a hidden one
          // nothing wires joins whichever group is wired, once every variant is read.
          if(k==="visible"&&!r[k]&&n.visible===false){ late.push({base,name:v.name,n}); continue; }
          const s=(wired[key]=wired[key]||{at:at,key:key}), t=(s[k]=s[k]||{on:0,off:[]});
          if(r[k]) t.on++; else { t.off.push(v.name); }
        }
        // Same-named SIBLINGS get an ordinal. A dialog footer holds two layers
        // both called "Button" — the primary, always visible, and the secondary,
        // wired to a boolean — and a path alone reads them as one layer wired in
        // half its variants. The ordinal tells present twins apart; the identity
        // key above covers the variants where one of them is missing.
        if("children" in n&&n.type!=="INSTANCE"){
          const seen={};
          for(const c of n.children){
            const i=(seen[c.name]=(seen[c.name]||0)+1);
            const step=c.name+(i>1?"["+i+"]":"");
            g(c,at?at+" > "+step:step,n.children.length===1);
          }
        }
      }; g(v,"",false);}
      const order=vs.map(v=>v.name);
      for(const l of late){ const t=[l.base,l.base+"\u0000alone"].map(k=>(wired[k]||{}).visible).find(x=>x&&x.on); if(!t) continue;
        t.off.push(l.name); t.off.sort((a,b)=>order.indexOf(a)-order.indexOf(b)); (t.nodes=t.nodes||[]).push(l.n); }
      for(const kinds of Object.values(wired))
        for(const k of KINDS){
          const at=kinds.at, t=kinds[k]; if(!t||!t.on||!t.off.length) continue;
          // The same layer is wired in other variants, so "no property shows it" is false of it: this row says what is wrong.
          if(t.nodes) for(let i=F.length;i--;) if(F[i].key.startsWith("structure|hidden|")&&F[i].on&&t.nodes.some(n=>n===F[i].on.n||(n.id&&n.id===F[i].on.n.id))) F.splice(i,1);
          F.push({sev:"error",rule:"properties",visible:true,key:"properties|wired|"+k+"|"+kinds.key.replace(/\u0000/g,"|"),
            text:'"'+at+'" ignores '+KINDNAME[k]+' in '+t.off.length+' of '+(t.on+t.off.length)+' variants, so setting the property on an instance leaves those unchanged'+
                 " \u2014 e.g. "+t.off.slice(0,3).join("; "),
            advice:'Connect "'+at+'" to '+KINDNAME[k]+' in '+(t.off.length===1?"the variant that misses it":"the "+t.off.length+" variants that miss it")+'.'});
        }
      // figma-standard rule 25: a public component's missing description is an error, a private part's is hygiene.
      const isPrivate=!!(TOK.internalPrefix&&set.name.replace(/^[^\p{L}\p{N}_]+/u,"").startsWith(TOK.internalPrefix));
      // figma-standard rule 25: a placeholder is no description — one matching the project's
      // descriptionPlaceholder, shorter than its minDescription, or only the component's own name —
      // and tiered as an empty one is. Each setting skips its half when absent; a description that
      // repeats the name is one anywhere. It does not stand in for the guidance sections below,
      // which a placeholder lacks as well.
      const d0=(set.description||"").trim();
      if(d0&&((TOK.descriptionPlaceholder&&new RegExp(TOK.descriptionPlaceholder,"i").test(d0))||d0.toLowerCase()===set.name.toLowerCase()||(TOK.minDescription&&d0.length<TOK.minDescription)))
        F.push({sev:isPrivate?"hygiene":"error",rule:"metadata",key:"metadata|placeholder",
          text:'The description is a placeholder ("'+d0+'"), so people and agents reading the library cannot tell what the component is for',
          advice:isPrivate?"Replace it with a sentence or two saying what the part is and which component it belongs to.":"Replace it with the description: what it is, when to use it and when not to, and how to build it."});
      if(!(set.description||"").trim()) F.push({sev:isPrivate?"hygiene":"error",rule:"metadata",key:"metadata|description",
        text:"No description, so people and agents reading the library cannot tell what the component is for",
        advice:isPrivate?"Write a sentence or two saying what the part is and which component it belongs to.":"Write the description: what it is, when to use it and when not to, and how to build it."});
      // figma-standard rule 25: a public component's description says when to
      // use it (Usage), when not to and what instead (Don't), and how to build
      // it (Code gen notes) — the parts that steer a person's or an agent's
      // choice. A slot part is chosen through its parent, so owes none.
      // Only where the project names its private prefix: without it a private
      // part reads as public and would be asked for sections it never owes.
      else if(TOK.internalPrefix&&!isPrivate&&!slotParts.has(set.name)){
        const d=set.descriptionMarkdown||set.description||"";
        const has=k=>SECTION_RE[k].test(d);
        M.guidable++;
        if(has("usage")&&has("dont")&&has("code")) M.guided++;
        const miss=[["usage","Usage"],["dont","Don't"]].filter(([k])=>!has(k)).map(([,l])=>l);
        if(miss.length) F.push({sev:"warning",rule:"metadata",key:"metadata|guidance",text:"The description has no "+miss.join(" or ")+" section, so whoever picks a component cannot tell when this one fits and when another does",
          advice:"Add "+miss.join(" and ")+" as headings in the description, each with a line or two."});
        if(!has("code")) F.push({sev:"review",rule:"metadata",key:"metadata|guidance-code",text:"The description has no Code gen notes section, so code generated from the library has to guess how the component is built",
          advice:"Add a Code gen notes heading saying how to build it: the element, its props and what it composes."});
      }
      // A variant can hold a description of its own, read in its place wherever that variant is
      // selected or read. Rewriting the set's leaves those copies saying what it used to: five
      // sets of one library carried them, one a different component's text (2026-10-25).
      if(set.type==="COMPONENT_SET"){
        const own=vs.filter(v=>(v.description||"").trim()&&v.description!==set.description);
        if(own.length) F.push({sev:"warning",rule:"metadata",key:"metadata|variant-description",
          text:own.length+" of "+vs.length+" variants carry a description that differs from the set's, so whoever reads "+(own.length===1?"that variant":"those variants")+" gets text the set's description does not say \u2014 e.g. "+own.slice(0,3).map(v=>v.name).join("; "),
          advice:"Clear the variants' descriptions so the set's is the one read, or give each the set's text."});
      }
      // The component's OWN name. This is the one that reaches consumers and the
      // export: a set named " List item - Selection" is indistinguishable from a
      // clean one on the canvas, and the exporter composed it with its page name
      // into a component nobody could account for.
      if(set.name!==set.name.trim()) F.push({sev:"error",rule:"naming",visible:true,key:"naming|component-ws",
        text:'Component name "'+set.name+'" has a space at its start or end, which nobody sees on the canvas and which doubles the component in exports and code',
        advice:'Rename the component "'+set.name.trim().replace(/\s{2,}/g," ")+'".'});
      if(/\s{2,}/.test(set.name)) F.push({sev:"warning",rule:"naming",key:"naming|component-double",text:'Component name "'+set.name+'" has a double space, which nobody sees on the canvas and which breaks search and anything matching the component by name',
        advice:'Rename the component "'+set.name.trim().replace(/\s{2,}/g," ")+'".'});
      // the case is read past a status marker ("🚧 ") and the internal prefix, which the foundations audit asks for and
      // which put a capital second (report 1fe5e25c: one stage's fix raised the other's finding)
      const lead=/^[^\p{L}\p{N}_]+/u, b0=set.name.replace(lead,"");
      const caseName=(TOK.internalPrefix&&b0.startsWith(TOK.internalPrefix)?b0.slice(TOK.internalPrefix.length):b0).replace(lead,"");
      if(TOK.propertyCase==="sentence"&&capsInside(caseName)) F.push({sev:"preference",rule:"naming",key:"naming|component-case",text:'Component name "'+set.name+'" is not in sentence case, so it reads unlike the rest of the assets panel and unlike the name code takes from it',
        advice:"Rename it in sentence case, keeping acronyms in capitals."});
      // An axis with one option offers no choice (probes.js schemaFindings). Removing
      // it changes the component's API, so it is a question, marked breaking.
      for(const [k,d] of Object.entries(defs)) if(d.type==="VARIANT"&&(d.variantOptions||[]).length===1)
        F.push({sev:"warning",rule:"properties",breaking:true,key:"properties|single-option|"+k,
          text:'Axis "'+k+'" has one option ("'+d.variantOptions[0]+'"), so it offers no choice and still adds a row to the properties panel and a prop to code',
          advice:"Remove the axis, or add the options it was meant to hold; removing it is breaking for code that sets it."});
      // An axis whose every pair of variants differing on it alone differs only in
      // which layers show is a boolean drawn as variants (probes.js §3.10e): it
      // doubles the grid. One pair proves nothing; every pair must agree.
      if(set.type==="COMPONENT_SET"){
        // Paints and text, never size: hiding a layer resizes the frame that hugs it.
        const vsig=v=>{const out=[];(function g(n,d,path){ if(n.type==="INSTANCE"||d>6) return;
            const pt=x=>Array.isArray(x)?x.filter(y=>y&&y.visible!==false).map(y=>y.type==="SOLID"&&y.color?[y.color.r,y.color.g,y.color.b,def(y.opacity,1)].map(z=>Math.round(z*255)).join(","):y.type).join("/"):"";
            if(d>0) out.push(path+"|"+n.name+"|"+n.type+"|f"+pt(n.fills)+"|s"+pt(n.strokes)+"|"+(n.characters||"")+"|"+(n.visible!==false));
            if(n.children) n.children.forEach((c,i)=>g(c,d+1,path+"/"+i)); })(v,0,""); return out;};
        const rows=vs.map(v=>({props:variantValues(v.name),sig:vsig(v)})), tally={};
        for(let i=0;i<rows.length;i++) for(let j=i+1;j<rows.length;j++){ const a=rows[i],c=rows[j];
          const keys=[...new Set(Object.keys(a.props).concat(Object.keys(c.props)))], diff=keys.filter(k=>a.props[k]!==c.props[k]);
          if(diff.length!==1) continue;
          const t=(tally[diff[0]]=tally[diff[0]]||{pairs:0,hits:0}); t.pairs++;
          if(a.sig.length!==c.sig.length) continue;
          const dd=a.sig.map((x,k)=>[x,c.sig[k]]).filter(([x,y])=>x!==y);
          if(dd.length&&dd.every(([x,y])=>x.slice(0,x.lastIndexOf("|"))===y.slice(0,y.lastIndexOf("|")))) t.hits++; }
        for(const [axis,t] of Object.entries(tally)) if(axis!==SAXIS&&axis!==TOK.disabledAxis&&t.pairs&&t.hits===t.pairs)
          F.push({sev:"warning",rule:"properties",breaking:true,key:"properties|visibility-axis|"+axis,
            text:'Axis "'+axis+'" only shows or hides layers, so it doubles the variant grid where a boolean property would do the same',
            advice:"Replace it with a boolean property wired to those layers' visibility; this is breaking for instances and code that set the axis."});
      }
      // Option ORDER against the recorded scale. Membership is not checked: a set
      // uses whichever subset of the scale it needs, and a missing step is a
      // coverage question, not an ordering one.
      // figma-standard rule 1: the state axis is last, the disabled axis immediately
      // before it, and a True/False axis without a recorded order lists its default first.
      const axes=Object.entries(defs).filter(([,d])=>d.type==="VARIANT").map(([k])=>k);
      if(SAXIS&&axes.includes(SAXIS)&&axes[axes.length-1]!==SAXIS)
        F.push({sev:"warning",rule:"schema",key:"schema|axis-order|state",text:SAXIS+" is not the last axis ("+axes.join(" \u00b7 ")+"), so its variant picker and properties read in a different order from every other component",advice:"Move "+SAXIS+" to the end of the axes."});
      if(TOK.firstAxis&&axes.includes(TOK.firstAxis)&&axes[0]!==TOK.firstAxis)
        F.push({sev:"warning",rule:"schema",key:"schema|axis-order|first",text:TOK.firstAxis+" is not the first axis ("+axes.join(" \u00b7 ")+"), so its variant picker and properties read in a different order from every other component",advice:"Move "+TOK.firstAxis+" to the front of the axes."});
      if(SAXIS&&TOK.disabledAxis&&axes.includes(SAXIS)&&axes.includes(TOK.disabledAxis)&&axes.indexOf(TOK.disabledAxis)!==axes.indexOf(SAXIS)-1)
        F.push({sev:"warning",rule:"schema",key:"schema|axis-order|disabled",text:TOK.disabledAxis+" is not immediately before "+SAXIS+" ("+axes.join(" \u00b7 ")+"), so its variant picker and properties read in a different order from every other component",advice:"Move "+TOK.disabledAxis+" to just before "+SAXIS+"."});
      for(const [axis,d] of Object.entries(defs)){
        if(d.type!=="VARIANT") continue;
        const opts0=d.variantOptions||[];
        const isBool=opts0.length===2&&opts0.indexOf("True")>-1&&opts0.indexOf("False")>-1;
        const scale=(typeof SCALES!=="undefined"&&SCALES&&SCALES[axis])||null;
        if(!scale&&isBool&&d.defaultValue&&opts0[0]!==d.defaultValue)
          F.push({sev:"warning",rule:"schema",key:"schema|bool-default|"+axis,text:axis+" lists "+opts0.join(" \u00b7 ")+", putting its default, "+d.defaultValue+", second, so the picker leads with the option an instance does not start on",
            advice:"Reorder the options so "+d.defaultValue+" comes first."});
        if(!scale) continue;
        const opts=d.variantOptions||[];
        const known=opts.filter(o=>scale.indexOf(o)>-1);
        const expected=scale.filter(o=>opts.indexOf(o)>-1);
        if(known.join("|")!==expected.join("|"))
          F.push({sev:"warning",rule:"schema",key:"schema|order|"+axis,
            text:axis+" lists "+opts.join(" \u00b7 ")+", out of the recorded order "+expected.join(" \u00b7 ")+", so its picker reads differently from every other component with "+axis,
            advice:"Reorder the options to "+expected.join(" \u00b7 ")+"."});
      }
      // figma-standard rule 3: each disabled variant sits immediately after its
      // rest sibling (the variant equal on every other axis). The order of a
      // set's children is its variant order. Rest is the state scale's first step.
      if(set.type==="COMPONENT_SET"&&TOK.disabledAxis&&SREST){
        const D=TOK.disabledAxis, S=SAXIS, rest=SREST;
        const props=(v)=>variantValues(v.name);
        const others=(p)=>Object.keys(p).filter(k=>k!==D&&k!==S).sort().map(k=>k+"="+p[k]).join(", ");
        const kids=set.children.map(props);
        // a set laid out as a grid (variants on more than one row and more than one column) pairs by place, not child
        // order: the disabled variant is the next cell after its rest sibling, right of it in its row or below it in its
        // column (report b0d24a57: a wrapping grid in rows by State, Disabled under Rest, was told to reorder, and
        // reordering scrambled it), or the next child, which a wrap may carry to the next row's start; a single row or
        // column, or positions not known, keeps the child order
        // within a pixel is one row or column: a centred wrap with unequal heights puts a row's cells a fraction apart
        const snap=(vs)=>{const s=[...new Set(vs)].sort((a,b)=>a-b),m=new Map();let k=null;for(const v of s){if(k===null||v-k>1)k=v;m.set(v,k);}return vs.map(v=>m.get(v));};
        const xs=snap(set.children.map(c=>+c.x||0)), ys=snap(set.children.map(c=>+c.y||0));
        const at=xs.map((x,i)=>({x,y:ys[i]}));
        const grid=new Set(at.map(c=>c.x)).size>1&&new Set(at.map(c=>c.y)).size>1;
        const nextTo=(r,i)=>{
          const a=at[r],b=at[i],between=(k,j,lo,hi)=>at.some((c,n)=>n!==r&&n!==i&&c[k]===a[k]&&c[j]>lo&&c[j]<hi);
          if(b.y===a.y&&b.x>a.x) return !between("y","x",a.x,b.x);
          if(b.x===a.x&&b.y>a.y) return !between("x","y",a.y,b.y);
          return false;
        };
        kids.forEach((p,i)=>{
          if(p[D]!=="True") return;
          const r=kids.findIndex(q=>q[S]===rest&&q[D]!=="True"&&others(q)===others(p));
          if(r>-1&&(grid?!(nextTo(r,i)||i===r+1):i!==r+1)) F.push({sev:"warning",rule:"schema",key:"schema|disabled-order|"+others(p),
            text:"The "+D+"=True variant"+(others(p)?" ("+others(p)+")":"")+" is not immediately after its "+S+"="+rest+" sibling, so the grid no longer pairs each variant with its disabled form",
            advice:"Move it to sit right after its "+S+"="+rest+" sibling."});
        });
      }
      // Property names, each check from its setting and skipped without it.
      // A property's name is the component's API (code and Code Connect read it,
      // and a renamed option resets instances that set it), so each finding here
      // carries rule "properties" (bucket 3 in buckets.json, so every path that
      // buckets by rule agrees) and breaking:true (the mark). As "naming" (bucket
      // 1), a live Audit lite run filed "Close Button" as a batch fix, unmarked.
      // Each check from its setting and skipped without it:
      // booleanPrefix (every BOOLEAN property starts with it), textPropertyAvoid
      // with textPropertyExceptions (a TEXT property does not end with it unless
      // excepted), swapAvoid (an INSTANCE_SWAP does not end with it), and
      // propertyCase "sentence" (no capitalised word after the first).
      const element=n=>n.type==="TEXT"||n.type==="INSTANCE"||n.type==="SLOT"||(n.children||[]).some(element);
      const revealsElement=k=>{let hit=false;const sc=n=>{const r=n.componentPropertyReferences;if(r&&r.visible===k&&element(n))hit=true;if(!hit&&n.type!=="INSTANCE")(n.children||[]).forEach(sc);};vs.forEach(sc);return hit;};
      for(const [k,d] of Object.entries(defs)){
        const nm=k.split("#")[0];
        // Only a boolean that reveals an element (text, an instance or a slot) takes the
        // prefix; one that switches a style, such as a decorative stroke, stays a bare
        // word (figma-standard rule 21).
        const reveals=d.type==="BOOLEAN"&&revealsElement(k);
        if(reveals&&TOK.booleanPrefix&&!nm.startsWith(TOK.booleanPrefix)){
          const base=nm.replace(/^(Is|Has)\s+/,"");
          F.push({sev:"preference",rule:"properties",breaking:true,key:"naming|prop-boolean|"+nm,text:'Boolean property "'+nm+'" does not start with "'+TOK.booleanPrefix.trim()+'", so it does not read as an on-off switch beside the others',
            advice:'Rename it "'+TOK.booleanPrefix+(/^[A-Z0-9]{2,}\b/.test(base)?base:base.charAt(0).toLowerCase()+base.slice(1))+'".'});
        }
        // A state is a bare word, never "Is …"; "Has" is kept for a True/False variant
        // that reflects content (`Has value`), so a style-switching boolean drops it
        // too (figma-standard rule 21). A revealing boolean is the check above; both
        // run where the project sets booleanPrefix.
        const stateWord=!TOK.booleanPrefix?null:d.type==="VARIANT"?/^Is\s+/:(d.type==="BOOLEAN"&&!reveals?/^(Is|Has)\s+/:null);
        if(stateWord&&stateWord.test(nm)){
          const bare=nm.replace(stateWord,"");
          F.push({sev:"preference",rule:"properties",breaking:true,key:"naming|prop-state|"+nm,text:'Property "'+nm+'" starts with "'+nm.split(/\s/)[0]+'", so it reads unlike the bare states beside it (Disabled, Selected, Open)',
            advice:'Rename it "'+bare.charAt(0).toUpperCase()+bare.slice(1)+'".'});
        }
        if(d.type==="TEXT"&&TOK.textPropertyAvoid&&nm.endsWith(TOK.textPropertyAvoid)&&(TOK.textPropertyExceptions||[]).indexOf(nm)<0)
          F.push({sev:"preference",rule:"properties",breaking:true,key:"naming|prop-text|"+nm,text:'Text property "'+nm+'" ends in "'+TOK.textPropertyAvoid.trim()+'", a word the properties panel already shows, so its names read unlike the rest',
            advice:'Rename it "'+nm.slice(0,nm.length-TOK.textPropertyAvoid.length)+'".'});
        if(d.type==="INSTANCE_SWAP"&&TOK.swapAvoid&&nm.endsWith(TOK.swapAvoid))
          F.push({sev:"preference",rule:"properties",breaking:true,key:"naming|prop-swap|"+nm,text:'Swap property "'+nm+'" ends in "'+TOK.swapAvoid.trim()+'", a word the properties panel already shows, so its names read unlike the rest',
            advice:'Rename it "'+nm.slice(0,nm.length-TOK.swapAvoid.length)+'".'});
        // A later word starting with a capital breaks sentence case, unless it is all capitals:
        // an acronym keeps them (figma-standard rule 18: `Show AM-PM`, `Button - CTA`).
        if(TOK.propertyCase==="sentence"&&capsInside(nm))
          F.push({sev:"preference",rule:"properties",breaking:true,key:"naming|prop-case|"+nm,text:'Property "'+nm+'" is not in sentence case, so it reads unlike the rest of the properties panel',
            advice:"Rename it in sentence case, keeping acronyms in capitals."});
        if(TOK.propertyCase==="sentence"&&d.type==="VARIANT") for(const o of (d.variantOptions||[]).filter(capsInside))
          F.push({sev:"preference",rule:"properties",breaking:true,key:"naming|value-case|"+nm+"|"+o,text:'Option "'+o+'" of '+nm+' is not in sentence case, so it reads unlike the other options in the picker',
            advice:"Rename it in sentence case, keeping acronyms in capitals."});
      }
      // Sizes. The size property's name, the pattern for size properties under
      // another name, and the scale of size names all come from the settings;
      // each part is skipped when its setting is absent.
      const SZA=TOK.sizeAxis||null;
      const SZM=TOK.sizeAxisMatch?new RegExp(TOK.sizeAxisMatch):null;
      const SIZES=(SZA&&typeof SCALES!=="undefined"&&SCALES&&SCALES[SZA])||null;
      for(const [axis,d] of Object.entries(defs)){
        if(d.type!=="VARIANT"||!SZA) continue;
        const isSize=axis===SZA||(SZM&&SZM.test(axis));
        if(!isSize) continue;
        const opts=d.variantOptions||[];
        if(axis!==SZA) F.push({sev:"warning",rule:"schema",key:"schema|size-name|"+axis,
          text:'The size property is named "'+axis+'", not the recorded "'+SZA+'", so it does not line up with the sizes of other components',
          advice:'Rename the property "'+SZA+'".'});
        const off=SIZES?opts.filter(o=>SIZES.indexOf(o)<0):[];
        if(off.length) F.push({sev:"warning",rule:"schema",key:"schema|size-values|"+axis,
          text:axis+" options "+off.join(" \u00b7 ")+" are not on the recorded size scale ("+SIZES.join(" \u00b7 ")+"), so a size picked here means something different elsewhere",
          advice:"Rename each option to the step on the scale it matches."});
        // The steps a component uses are one unbroken run of the scale.
        if(SIZES&&!off.length&&opts.length>1){
          const ix=opts.map(o=>SIZES.indexOf(o)).sort((x,y)=>x-y);
          const gaps=SIZES.slice(ix[0],ix[ix.length-1]+1).filter(o=>opts.indexOf(o)<0);
          if(gaps.length) F.push({sev:"warning",rule:"schema",key:"schema|size-gap|"+axis,
            text:axis+" skips "+gaps.join(" \u00b7 ")+" between "+SIZES[ix[0]]+" and "+SIZES[ix[ix.length-1]]+", so people cannot pick a size its neighbours offer",
            advice:"Add "+gaps.join(" and ")+", or record why the component leaves "+(gaps.length===1?"it":"them")+" out."});
        }
        for(const o of opts){
          if(!/^\d+$/.test(o)) continue;
          const drawn=[...new Set(vs.filter(v=>(v.name||"").split(", ").some(x=>x===axis+"="+o)).map(v=>Math.round(Math.max(v.width||0,v.height||0))))];
          if(drawn.length&&drawn.some(n=>n!==+o)) F.push({sev:"error",rule:"schema",visible:true,key:"schema|size-drawn|"+axis+"|"+o,
            text:axis+"="+o+" draws "+drawn.join("/")+"px, so its name promises a size it does not have",
            advice:"Resize those variants to "+o+"px, or rename the option to the size drawn."});
        }
        // Only a set the knowledge base knows the kind of (a button, an input, a chip): a chart's size is its
        // chart's height, not a control's, and drew "312px here and 44px elsewhere" (report feba7fb1, 2026-12-08).
        // Without the KB's pages no set has a kind, so nothing is compared, as the other kind checks skip.
        if(axis===SZA&&SIZES&&TOK.sizeShared&&A11Y_KIND(set)) for(const o of opts){ if(SIZES.indexOf(o)<0) continue;
          const hs=vs.filter(v=>(v.name||"").split(", ").some(x=>x===SZA+"="+o)).map(v=>Math.round(v.height||0));
          if(hs.length){ const h=hs.sort((a,b)=>a-b)[Math.floor(hs.length/2)]; (sizeSeen[o]=sizeSeen[o]||[]).push({set:set.name,h}); } }
      }
      // ONE KEY, ONE CANDIDATE. The row writer finds a row by its key, so two under one key overwrite each other and
      // the record keeps the last (report 17562997: the frame of every variant is the path "/", worded by its own
      // name). The worst one leads, the first of equals, and names the other variants it was raised in; a finding worded
      // otherwise there (another value on the same layer) says so in its own words. Lists are cut as "and N more".
      // By key alone, never by the text first: two layers of one name on two paths are two things to fix, each shown
      // with its own path. `every` marks a finding whose own words say it holds in every variant.
      const WORST=["error","warning","review","preference","hygiene"], byKey=new Map();
      for(const f of F){ if(!byKey.has(f.key)) byKey.set(f.key,[]); byKey.get(f.key).push(f); }
      // The layer a finding is about, for the queue's Where cell (report a1baaaad): its names from the variant down, and
      // its node. Found by the node itself, never by the path in the key: a layer's own name may hold a "/" or a "|".
      const down=(n,to)=>{ if(n===to) return [n]; for(const c of n.children||[]){ const r=down(c,to); if(r) return [n,...r]; } return null; };
      const placed=on=>{ const line=on&&down(on.v,on.n); if(!line) return {};
        const layer=line.length>1?line.slice(1).map(x=>x.name).join(" \u203a "):on.v!==set?on.v.name:null;
        return Object.assign({},layer?{layer}:{},layer&&on.n.id?{node:on.n.id}:{}); };
      const cut=(l,n)=>l.slice(0,n).join("; ")+(l.length>n?" and "+(l.length-n)+" more":"");
      const merged=[...byKey.values()].map(all=>{
        const f=all.reduce((a,x)=>WORST.indexOf(x.sev)<WORST.indexOf(a.sev)?x:a), {on,every,...lead}=f;
        const bare=x=>x.on?x.text.split(x.on.v.name).join("\u0000"):x.text, same=new Set(), other=new Set();
        for(const x of all){ if(x===f) continue;
          if(bare(x)!==bare(f)) other.add((x.on?x.on.v.name+": ":"")+x.text); else if(!every&&x.on&&on&&x.on.v!==on.v) same.add(x.on.v.name); }
        const also=(same.size?" \u2014 also "+(same.size===vs.length-1&&same.size>1?"the other "+same.size+" variants":cut([...same],12)):"")+(other.size?" \u2014 also "+cut([...other],3):"");
        return Object.assign(lead,placed(on),{text:f.text+also}); });
      M.sets++; M.variants+=vs.length; walked.push(set.name);
      if((set.description||"").trim()) M.described++;
      // The token checks for a value that could have carried a variable and
      // did not — the same events coverage counts. Matched by key, not by the
      // sentence, so rewording a finding cannot move the coverage figure. FROM `F`, NOT `merged`: the merge exists so the queue does not
      // carry twenty identical rows, and counting the merged list made twenty
      // raw fills on one layer of twenty variants one event against a numerator that counted
      // all twenty bindings. Coverage is a ratio of events; the queue is a list
      // of things to fix, and they are not the same list.
      M.unbound+=F.filter(f=>RAW_KEY.test(f.key)).length;
      out.push({set:set.name, id:set.id, variants:vs.length,
        axes:Object.keys(defs).filter(k=>defs[k].type==="VARIANT"),
        described:!!(set.description||"").trim(),
        page:p.name,
        candidates:merged});
    }
  }
  // A component with nothing of its own to mirror is covered when a component
  // inside it gets the variant, followed any depth: its own variant would add
  // nothing an instance swap does not.
  if(RV.length){ const by=new Map(RV.map(r=>[r.id,r])); let moved=true;
    while(moved){ moved=false; for(const r of RV){ if(r.verdict!=="none") continue;
      const c=r.nested.map(i=>by.get(i)).filter(x=>x&&["variant","has variant","covered"].includes(x.verdict));
      if(c.length){ r.verdict="covered"; r.by=[...new Set(c.map(x=>x.set))]; moved=true; } } } }
  // One size name, one value (figma-standard rule 6's ideal): where sets draw the same
  // name at different heights, each set off the most common height is a review.
  // Across the library only: on a targeted run the few sets walked are no majority.
  if(all) for(const [o,list] of Object.entries(sizeSeen)){
    const hs=[...new Set(list.map(x=>x.h))]; if(hs.length<2) continue;
    const count={}; for(const x of list) count[x.h]=(count[x.h]||0)+1;
    const ranked=Object.keys(count).map(Number).sort((a,b)=>count[b]-count[a]||a-b);
    // A majority height is the reference; with no majority every set is asked.
    const common=count[ranked[0]]>count[ranked[1]]?ranked[0]:null;
    for(const x of list){ if(x.h===common) continue; const e=out.find(z=>z.set===x.set); if(!e) continue;
      const others=common!==null?common+"px in "+count[common]+" other component"+(count[common]===1?"":"s"):hs.filter(h=>h!==x.h).join("/")+"px elsewhere";
      e.candidates.push({sev:"review",rule:"schema",key:"schema|size-shared|"+o,
        text:TOK.sizeAxis+"="+o+" is "+x.h+"px here and "+others+", so components of one size do not line up side by side",
        advice:common!==null?"Make it "+common+"px, or record why this component differs.":"Agree one height for "+TOK.sizeAxis+"="+o+" and draw each component at it."}); }
  }
  // A Dev Mode note copied from a sibling component (the same text on layers of two or more differently
  // named components) shows one component's spec on another. One review per component per note, naming the
  // others; which side owns it is the maintainer's call. Across the library only, as above.
  if(all) for(const [k,e] of noteSeen){ if(e.by.size<2) continue;
    let h=5381; for(let i=0;i<k.length;i++) h=((h*33)^k.charCodeAt(i))>>>0;
    const cp=[...e.text.replace(/"([^"]*)"/g,"\u201C$1\u201D").replace(/"/g,"\u201D")], quote=cp.length>80?cp.slice(0,79).join("")+"\u2026":cp.join("");
    for(const [name,w] of e.by){ const others=[...e.by.keys()].filter(x=>x!==name);
      const paths=[...w.paths], on=paths[0]==="/"?"the variant frame":paths[0]==="the component set"?paths[0]:'"'+paths[0].replace(/^\//,"")+'"';
      for(const id of w.ids){ const z=out.find(x=>x.id===id); if(!z) continue;
        z.candidates.push({sev:"review",rule:"annotations",key:"annotations|copied|"+h.toString(36),
          text:'The Dev Mode note "'+quote+'" on '+on+(paths.length>1?" and "+(paths.length-1)+" other layer"+(paths.length===2?"":"s"):"")+" is also on "+others.join(", ")+", so a developer reading one component is handed another's spec",
          advice:"Keep the note on the component it describes and rewrite or remove it here, or record why "+(others.length===1?"both components share":"these components share")+" it."}); } } }
  // Every key written out here: tools/docs-site's check reads this literal for the metrics the scanner records.
  const colls=file.collections;
  let measures={
    sets:M.sets, variants:M.variants, described:M.described, nodes:M.nodes,
    groups:M.groups, hidden:M.hidden, bound:M.bound, unbound:M.unbound,
    autoNamed:M.autoNamed, layers:M.layers, named:M.layers-M.autoNamed, frames:M.frames, staticFrames:M.staticFrames, framesAuto:M.frames-M.staticFrames,
    guidable:M.guidable, guided:M.guided, contrastTotal:M.contrastTotal, contrastPass:M.contrastPass,
    coverage: (M.bound+M.unbound) ? Math.round(M.bound/(M.bound+M.unbound)*1000)/10 : null,
    collections:colls.length, variables:file.variables,
    modes:colls.map(c=>c.modes.map(m=>m.name).join("/")).join(" \u00b7 "),
    pages:file.pages,
    textStyles:file.textStyles,
    effectStyles:file.effectStyles,
    ...(RTL?{rtlSets:M.rtlSets,rtlVariants:M.rtlVariants}:{}),
    ...(RV.length?{rtlVerdicts:RV.map(r=>({set:r.set,page:r.page,variants:r.variants,verdict:r.verdict,why:r.why,...(r.by?{by:r.by}:{})}))}:{})
  };
  // A scoped run still owes the report its Coverage line (report d2f987af): the walk's own counts, without the file's,
  // apart from `measures` (which stays null) and labelled with the scope, so nothing takes them for the library's.
  let scoped=null;
  if(skipped>0){ const {collections,variables,modes,pages,textStyles,effectStyles,rtlSets,rtlVariants,rtlVerdicts,...walk}=measures;
    scoped={scope:walked.length+" of "+(walked.length+skipped)+" components on the pages read: "+walked.join(", "), ...walk}; measures=null; }
  // contrast over the page, where a component draws no surface of its own and the settings name none: undetermined, never a pass
  const named=Array.isArray(TOK.pageSurfaces)?TOK.pageSurfaces:[], unfound=named.filter(x=>!SURFACES.some(s=>s.name===x));
  if(UNREAD.size) settingsNotes.push("contrast is not judged in every mode: "+[...UNREAD].slice(0,3).map(([why,at])=>places(at)+" ("+why+")").join("; ")+(UNREAD.size>3?"; and "+(UNREAD.size-3)+" more":""));
  const shared=new Map((file&&Array.isArray(file.surfacesShared)?file.surfacesShared:[]).map(s=>[s.name,s.collections]));
  for(const x of unfound) settingsNotes.push("pageSurfaces: "+x+(shared.has(x)?" is in the collections "+shared.get(x).join(" and ")+", and the settings do not say which":" is no colour variable this file can read")+", so nothing is measured over it");
  if(!Object.keys(KB).length) settingsNotes.push("KBLOCKS not given: the knowledge base's component pages did not reach the scan, so form-control borders and the Accessibility section were not checked");
  if(A11Y_UNDETERMINED.length) settingsNotes.push((named.length?"pageSurfaces not found":"pageSurfaces unset")+": "+A11Y_UNDETERMINED.reduce((a,x)=>a+x.layers,0)+" layers in "+A11Y_UNDETERMINED.length+" component"+(A11Y_UNDETERMINED.length===1?"":"s")+" draw on no surface of their own, so their contrast over the page is undetermined (e.g. "+A11Y_UNDETERMINED.slice(0,3).map(x=>x.set).join(", ")+")");
  return {audited:out, measures:measures, ...(scoped?{scopeMeasures:scoped}:{}), ran:ran, ...(settingsNotes.length?{settings:settingsNotes}:{}), ...(UNREAD.size?{unread:[...UNREAD].map(([why,at])=>({at:places(at),why}))}:{}), at:new Date().toISOString()};
}
if (typeof figma === "undefined") return checkFacts;

await figma.loadAllPagesAsync();
const idc={};
async function tn(id,depth=0){if(idc[id])return idc[id];const v=await figma.variables.getVariableByIdAsync(id);const c=v?await figma.variables.getVariableCollectionByIdAsync(v.variableCollectionId):null;if(!v)return idc[id]=null;
  // zero: every mode resolves to 0, an alias only when every mode of its target does (any mode may be active), so a layer bound to it never shows
  let zero=true;for(const x of Object.values(v.valuesByMode)){const z=x&&x.type==="VARIABLE_ALIAS"?(depth<4&&(await tn(x.id,depth+1))?.zero===true):x===0;if(!z){zero=false;break;}}
  // a colour variable as checkFacts reads one, in every mode of every collection it is read through
  const colours=v.resolvedType==="COLOR"&&c?await valuesOf(id):null;
  return idc[id]={name:v.name,collection:c&&c.name,key:c&&c.key,zero,collectionId:c&&c.id,colours};}
// A variable's colour, number or word as checkFacts' paint ({ cols, inModes }): each collection met on the way through its aliases, but those `pins`
// ({ collection id: mode id }) sets, which a layer or an ancestor holds in that mode whatever the page's.
const vars=new Map();
const loaded=id=>{ if(!vars.has(id)) vars.set(id,(async()=>{ const v=await figma.variables.getVariableByIdAsync(id).catch(()=>null), c=v&&await figma.variables.getVariableCollectionByIdAsync(v.variableCollectionId).catch(()=>null);
  return c?{v,c}:null; })()); return vars.get(id); };
async function valuesOf(id,pins={}){ const met=new Map(), cols={};
  const base=c=>c.modes.find(m=>m.modeId===c.defaultModeId)||c.modes[0], held=c=>c.modes.find(m=>m.modeId===pins[c.id]);
  const walk=async x=>{ if(met.has(x)) return; const it=await loaded(x); met.set(x,it); if(!it) return;
    const pin=held(it.c); if(!pin&&it.c.modes.length>1) cols[it.c.id]={name:it.c.name,modes:it.c.modes.map(m=>m.name),base:base(it.c).name};
    for(const m of pin?[pin]:it.c.modes){ const t=it.v.valuesByMode[m.modeId]; if(t&&t.type==="VARIABLE_ALIAS") await walk(t.id); } };
  await walk(id);
  const name=(met.get(id)||{v:{name:id}}).v.name;
  // (a layer set to a mode of a collection that extends one of these takes that one's own values, which are not read here)
  for(const p of Object.keys(pins)){ const c=await figma.variables.getVariableCollectionByIdAsync(p).catch(()=>null);
    if(c&&c.isExtension&&[...met.values()].some(it=>it&&it.c.id===c.rootVariableCollectionId)){ const unread=name+" is in a mode of "+c.name+", an extended collection, whose own values this run does not read"; return {cols:{},more:unread,inModes:()=>({unread})}; } }
  return {cols,inModes:modes=>{ const via=new Set(); let x=id;
    for(;;){ const it=met.get(x); if(!it) return {unread:name+" points to a variable this file cannot read"};
      if(via.has(x)) return {unread:name+" aliases itself"}; via.add(x);
      const m=held(it.c)||it.c.modes.find(y=>y.name===modes[it.c.id])||base(it.c), t=it.v.valuesByMode[m.modeId];
      if(t&&t.type==="VARIABLE_ALIAS"){ x=t.id; continue; }
      return ["number","string"].includes(typeof t)||t&&typeof t.r==="number"?t:{unread:name+" has no value in "+it.c.name+"'s "+m.name}; } }}; }
// what a layer's bound variable is: tn's, its colours read with the modes the layer and its ancestors set
const pinned=new Map();
async function resolveVar(id,pins,numbers){ const t=await tn(id);
  if(numbers&&t) return Object.assign({},t,{numbers:(await figma.variables.getVariableByIdAsync(id)).resolvedType==="COLOR"?null:await valuesOf(id,pins)});
  if(!t||!t.colours||!pins||!Object.keys(pins).length) return t;
  const key=id+JSON.stringify(pins); if(!pinned.has(key)) pinned.set(key,Object.assign({},t,{colours:await valuesOf(id,pins)}));
  return pinned.get(key); }
const pages=[];
for(const p of figma.root.children){
  await p.loadAsync();
  pages.push({name:p.name, id:p.id, sets:p.findAllWithCriteria({types:["COMPONENT_SET","COMPONENT"]})
    .filter(n=>!(n.type==="COMPONENT"&&n.parent&&n.parent.type==="COMPONENT_SET"))});
}
const colls=await figma.variables.getLocalVariableCollectionsAsync();
// Each local colour variable's value in its default mode, and that of each collection it is read through
// (by mode name, then the target's default), for the raw-colour suggestion.
const collById=Object.fromEntries(colls.map(c=>[c.id,c]));
// The palette: the file's own colour variables, and every colour variable its components already bind. A file whose
// variables all come from a linked library has no local ones (the workshop's example library, 2026-11-20), yet the
// variables its components use are readable by id, so the advice can still name one.
// A value that cannot be read (an alias into a library the file cannot reach) is left out, never the scan.
const usedIds=new Set();
const inScope=s=>!TARGETS.length||TARGETS.includes(s.name);
// one walk over the layers checkFacts reads (it stops at an instance and a slot, which are another set's), collecting
// the colour variables bound and whether any paint is raw
const rawPaint=n=>["fills","strokes"].some(k=>Array.isArray(n[k])&&n[k].some((p,i)=>p.type==="SOLID"&&p.visible!==false&&!(n.boundVariables&&n.boundVariables[k]&&[].concat(n.boundVariables[k])[i])));
let anyRaw=false;
const visit=n=>{ if(n.type==="TEXT"&&typeof n.fills==="symbol") for(const s of n.getStyledTextSegments(["fills"])) for(const p of s.fills){
    const a=p.boundVariables&&p.boundVariables.color; if(a&&a.id) usedIds.add(a.id); else if(p.type==="SOLID"&&p.visible!==false) anyRaw=true; }
  for(const k of ["fills","strokes"]){ const bv=n.boundVariables&&n.boundVariables[k]; for(const a of [].concat(bv||[])) if(a&&a.id) usedIds.add(a.id); }
  if(!anyRaw&&rawPaint(n)) anyRaw=true;
  if(n.type!=="INSTANCE"&&n.type!=="SLOT"&&"children" in n) for(const c of n.children) visit(c); };
for(const p of pages) for(const s of p.sets.filter(inScope)) visit(s);
const localColour=await figma.variables.getLocalVariablesAsync("COLOR"), localIds=new Set(localColour.map(v=>v.id));
const used=(await Promise.all([...usedIds].filter(id=>!localIds.has(id)).map(id=>figma.variables.getVariableByIdAsync(id).catch(()=>null)))).filter(v=>v&&v.resolvedType==="COLOR");
// First choice: the linked library's own semantic colours, every one it publishes, where the file has the library
// enabled (figma.teamLibrary needs the "teamlibrary" permission; a listing has no values, so each is imported to read
// it, and the docs do not say whether an import counts as an edit). Only collections TOKENS.semantic names, so a large
// palette is never imported whole. All three sources are merged; suggest() ranks the semantic collections first, so
// the library's colours lead wherever the file can reach them.
const SEM=typeof TOKENS!=="undefined"&&TOKENS&&TOKENS.semantic?[].concat(TOKENS.semantic):[];
const fromLibrary=[];
// Imports cost a round trip each the first time a file asks (one first run took 249s, 2026-11-20), so they happen only
// when some layer in scope has a raw colour for the advice to name.
// An import can neither resolve nor reject in a file that has not enabled the library
// (figma-fact:import-variable-hangs-without-library; five imports past 120 s took a whole scan down, report bc4aa1cc),
// so each library read is held to 4 s; what did not come in time is skipped, and the library named in `settings`.
// A library's imports are held together, to 4 s with none arriving: a large enabled library arrives slowly but steadily.
const STALL={}, held=p=>Promise.race([p,new Promise(r=>setTimeout(()=>r(STALL),4000))]), stalled=[];
const importAll=keys=>new Promise(res=>{ const got=keys.map(()=>STALL); let left=keys.length, t=null;
  const arm=()=>{ if(t!==null) clearTimeout(t); t=setTimeout(()=>res(got),4000); };
  if(!left) return res(got); arm();
  keys.forEach((k,i)=>figma.variables.importVariableByKeyAsync(k).catch(()=>null).then(v=>{ got[i]=v; if(--left===0){ clearTimeout(t); res(got); } else arm(); })); });
const reach=", so a raw colour's advice names only the colours the file already reaches";
try{ if(anyRaw&&SEM.length&&figma.teamLibrary){
  const libs=await held(figma.teamLibrary.getAvailableLibraryVariableCollectionsAsync());
  if(libs===STALL) stalled.push("libraries: the available libraries were not listed within 4 s"+reach);
  else for(const lc of libs.filter(c=>SEM.includes(c.name))){
    const where="library "+(lc.libraryName||"(unnamed)")+", collection "+lc.name;
    const listed=await held(figma.teamLibrary.getVariablesInLibraryCollectionAsync(lc.key));
    if(listed===STALL){ stalled.push(where+": its variables were not listed within 4 s"+reach); continue; }
    const want=listed.filter(x=>x.resolvedType==="COLOR");
    const got=(await importAll(want.map(lv=>lv.key))).slice();
    const late=got.filter(x=>x===STALL).length;
    if(late) stalled.push(where+": "+late+" of "+want.length+" colour variables had not imported when 4 s passed with none arriving (figma-fact:import-variable-hangs-without-library)"+reach);
    fromLibrary.push(...got.filter(x=>x&&x!==STALL)); } } }
catch(e){ /* no access to the library: the components' own variables stand in */ }
const seen=new Set();
const colours=(await Promise.all([...fromLibrary,...localColour,...used].filter(v=>!seen.has(v.id)&&seen.add(v.id)).map(async v=>{ const x=(await valuesOf(v.id)).inModes({});
  const c=collById[v.variableCollectionId]||await figma.variables.getVariableCollectionByIdAsync(v.variableCollectionId).catch(()=>null);
  return !x.unread?{name:v.name,collection:c&&c.name,r:x.r,g:x.g,b:x.b,a:x.a===undefined?1:x.a}:null; }))).filter(Boolean);
// The page surfaces the settings name (pageSurfaces), each in every mode, for a component that draws no surface of its own
const surfaceVars=[...fromLibrary,...localColour,...used];
const surfaces=[], surfacesShared=[];
for(const nm of (typeof TOKENS!=="undefined"&&TOKENS&&Array.isArray(TOKENS.pageSurfaces)?TOKENS.pageSurfaces:[])){
  // (a name several variables hold is none of them: the first would be a guess)
  const held=[...new Map(surfaceVars.filter(x=>x.name===nm).map(x=>[x.id,x])).values()], v=held[0]; if(!v) continue;
  if(held.length>1){ surfacesShared.push({name:nm,collections:await Promise.all(held.map(async x=>((await tn(x.id).catch(()=>null))||{}).collection||x.variableCollectionId))}); continue; }
  const t=await tn(v.id).catch(()=>null);
  if(t&&t.colours) surfaces.push({name:nm,colours:t.colours}); }
const file={
  colours, surfaces, surfacesShared, kb:typeof KBLOCKS!=="undefined"?KBLOCKS:null,
  collections:colls.map(c=>({modes:c.modes.map(m=>({name:m.name}))})),
  variables:(await figma.variables.getLocalVariablesAsync()).length,
  pages:figma.root.children.length,
  textStyles:(await figma.getLocalTextStylesAsync()).length,
  effectStyles:(await figma.getLocalEffectStylesAsync()).length
};
const result=await checkFacts({pages}, typeof TOKENS!=="undefined"?TOKENS:undefined, typeof SCALES!=="undefined"?SCALES:undefined,
                   typeof TARGETS!=="undefined"?TARGETS:undefined, resolveVar, file);
if(stalled.length) result.settings=(result.settings||[]).concat(stalled);
return Object.assign(result, { fileKey:figma.fileKey||null, fileName:figma.root.name });
