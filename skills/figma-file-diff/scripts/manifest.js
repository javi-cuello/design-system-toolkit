// Tier 1 — variables and styles manifest. Run in each file via figma_execute.
// Compare fileHash first. Only descend to perCollection / perVar if it differs.
// To read the fields of the variables whose hashes differ, run it again with
//   const VARS = ['Collection/name', …];
// prepended: it then also returns `bodies`, each listed variable's fields, for report.mjs. Likewise
//   const STYLES = ['textStyles/Body/M', …];
// returns `styleBodies`, each listed style's fields, keyed by its kind and name.

function h(s){ let x=5381; for(let i=0;i<s.length;i++){ x=((x*33)^s.charCodeAt(i))>>>0; } return x.toString(16); }
// Scopes and code syntax are sets: Figma's order is not part of the variable.
function scopesOf(v){ return [...(v.scopes||[])].sort(); }
function syntaxOf(v){ const c=v.codeSyntax||{}, o={}; Object.keys(c).sort().forEach(k => o[k]=c[k]); return o; }
function r(n){ return typeof n==='number' ? Math.round(n*10000)/10000 : n; }
// A variable font's axes: its style reads "Regular" at any weight set beside it (figma-fact:axes-beside-the-style-name).
function axesOf(f){ const v=f.variationSettings; return v ? Object.keys(v).sort().map(k => k+' '+r(v[k])).join(',') : ''; }
// use_figma hands a plain description back HTML-escaped (`&lt;`); read as typed, so the two routes compare equal.
function plain(t){ return String(t||'').replace(/&(lt|gt|amp|quot|#39);/g, (m, e) => ({ lt: '<', gt: '>', amp: '&', quot: '"', '#39': "'" })[e]); }

const cols = await figma.variables.getLocalVariableCollectionsAsync();
const vars = await figma.variables.getLocalVariablesAsync();
const byId = {}; vars.forEach(v => byId[v.id] = v);
const colById = {}; cols.forEach(c => colById[c.id] = c);

// Aliases resolve to the target's NAME, not its id, so the comparison survives id differences.
function fmt(val){
  if (val && val.type === 'VARIABLE_ALIAS'){ const t = byId[val.id]; return t ? '->'+t.name : '->EXTERNAL'; }
  if (val && typeof val === 'object' && 'r' in val){
    return 'rgba(' + [r(val.r),r(val.g),r(val.b),r(val.a===undefined?1:val.a)].join(',') + ')';
  }
  return JSON.stringify(val);
}

const rows = vars.map(v => {
  const c = colById[v.variableCollectionId];
  const vals = (c ? c.modes : []).map(m => m.name+'='+fmt(v.valuesByMode[m.modeId])).join(';');
  const fields = {
    type: v.resolvedType, scopes: scopesOf(v), codeSyntax: syntaxOf(v),
    description: plain(v.description), hidden: !!v.hiddenFromPublishing, values: vals
  };
  return {
    key: (c ? c.name : '?') + '/' + v.name,
    fields,
    body: [
      v.resolvedType,
      scopesOf(v).join('+'),
      JSON.stringify(syntaxOf(v)),
      plain(v.description),
      v.hiddenFromPublishing ? 1 : 0,
      vals
    ].join('|')
  };
}).sort((a,b) => a.key < b.key ? -1 : 1);

const perVar = {}; rows.forEach(x => perVar[x.key] = h(x.body));
const perCollection = {};
rows.forEach(x => { const c = x.key.split('/')[0]; perCollection[c] = (perCollection[c]||'') + x.key + x.body; });
Object.keys(perCollection).forEach(k => perCollection[k] = h(perCollection[k]));

// Modes are part of the collection contract — a renamed or added mode is a real difference.
const collectionShape = cols.map(c => c.name+'['+c.modes.map(m=>m.name).join(',')+']').sort().join(' ; ');

// Each style's fields, which its hash is made of; returned for the styles STYLES names (see the head).
const textStyles = (await figma.getLocalTextStylesAsync()).map(s => ({
  name: s.name,
  fields: { fontFamily: s.fontName.family, fontStyle: s.fontName.style, ...(axesOf(s.fontName) && { fontAxes: axesOf(s.fontName) }), fontSize: s.fontSize, lineHeight: s.lineHeight,
    letterSpacing: s.letterSpacing, textCase: s.textCase, textDecoration: s.textDecoration, description: plain(s.description) },
  h: h([s.fontName.family, s.fontName.style, axesOf(s.fontName), s.fontSize, JSON.stringify(s.lineHeight),
        JSON.stringify(s.letterSpacing), s.textCase, s.textDecoration, plain(s.description)].join('|'))
}));
const effectStyles = (await figma.getLocalEffectStylesAsync()).map(s => {
  // (a bound spread's stored value is dropped: a colour re-bind zeroes it while the variable draws)
  const effects = s.effects.map((e) => (e.boundVariables && e.boundVariables.spread ? { ...e, spread: undefined } : e));
  return { name: s.name, fields: { effects, description: plain(s.description) }, h: h(JSON.stringify(effects) + (plain(s.description))) };
});
const paintStyles = (await figma.getLocalPaintStylesAsync()).map(s => ({
  name: s.name, fields: { paints: s.paints, description: plain(s.description) }, h: h(JSON.stringify(s.paints) + (plain(s.description)))
}));

const wanted = typeof VARS !== 'undefined' && Array.isArray(VARS) ? new Set(VARS) : null;
const bodies = {}; if (wanted) rows.forEach(x => { if (wanted.has(x.key)) bodies[x.key] = x.fields; });
const wantedStyles = typeof STYLES !== 'undefined' && Array.isArray(STYLES) ? new Set(STYLES) : null;
const styleBodies = {};
if (wantedStyles) [['textStyles', textStyles], ['effectStyles', effectStyles], ['paintStyles', paintStyles]]
  .forEach(([kind, list]) => list.forEach(x => { if (wantedStyles.has(kind + '/' + x.name)) styleBodies[kind + '/' + x.name] = x.fields; }));
const strip = (list) => list.map(({ name, h }) => ({ name, h }));

const out = {
  file: figma.root.name,
  total: rows.length,
  collectionShape,
  fileHash: h(rows.map(x => x.key + x.body).join('\n')),
  perCollection,
  perVar,
  textStyles: strip(textStyles),
  effectStyles: strip(effectStyles),
  paintStyles: strip(paintStyles)
};
if (wanted) out.bodies = bodies;
if (wantedStyles) out.styleBodies = styleBodies;
return out;
