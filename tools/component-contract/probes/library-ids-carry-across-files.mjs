/* figma-fact:library-ids-carry-across-files — what of a library's own ids a file that imports from it sees. A
   component imported by key (importComponentByKeyAsync, which only reads the library) and placed: are its main's layer
   ids, and the placed instance's sublayer ids (`I<instance>;<layer>`), the ids the library's own file gives those
   layers? And a variable imported by key: are its collection's mode ids the library file's own mode ids?
   It needs a library: run it with --file on a file that has the library enabled (the round trip's scratch copy of a
   project's library). LIB holds what the library's own file says, read from it through Figma's REST API (GET
   /v1/files/<key>/nodes for the layers, and a frame's explicitVariableModes for the modes, as the variables endpoint
   needs a scope the token lacks), 2026-12-14: one input variant, whose layers nest a frame in a frame and an instance
   with layers of its own, and one collection of two modes. Run by probe.mjs. */
const LIB = {
  componentKey: '68d723f3a0e80595c6e6cb83a053920801867dda',
  // the variant's layers in the library's own file, by path of names from the variant
  main: '9:633',
  layers: { Label: '9:618', 'Label/Label': 'I9:618;9:599', 'Label/*': 'I9:618;9:604', Field: '9:622', 'Field/Label container': '32:1703', 'Field/Label container/Label': '32:1704', 'Field/Suffix': '32:1665' },
  // the Semantic collection in the library's own file: its id and its two modes', as a frame there holds them
  collection: { name: 'Semantic', id: 'VariableCollectionId:2:75', modes: ['2:2', '4:4'] },
};

export const code = `
const LIB = ${JSON.stringify(LIB)};
const walk = (n, path, out) => { for (const c of ('children' in n ? n.children : [])) { const p = path ? path + '/' + c.name : c.name; out[p] = c.id; walk(c, p, out); } return out; };
const main = await figma.importComponentByKeyAsync(LIB.componentKey);
const inst = main.createInstance(); page.appendChild(inst);
const local = await figma.getNodeByIdAsync(LIB.main);
const out = { main: { id: main.id, remote: main.remote, layers: walk(main, '', {}) }, inst: { id: inst.id, layers: walk(inst, '', {}) },
  localAtLibraryId: local ? local.type + ' ' + local.name + (local.remote ? ' (remote)' : '') : null };
// (the library's variables reached through the imported component's bindings: a library a file imports from need not
// list its variable collections to teamLibrary, which here lists none)
const bound = []; const seek = (n) => { for (const v of Object.values(n.boundVariables || {})) for (const x of [].concat(v)) if (x && x.id) bound.push(x.id); for (const c of ('children' in n ? n.children : [])) seek(c); }; seek(main);
const vs = (await Promise.all([...new Set(bound)].map((id) => figma.variables.getVariableByIdAsync(id)))).filter(Boolean);
const cs = await Promise.all(vs.map((x) => figma.variables.getVariableCollectionByIdAsync(x.variableCollectionId)));
const k = cs.findIndex((c) => c && c.name === LIB.collection.name);
if (k < 0) return { ...out, error: 'no binding of the imported component reaches a collection named ' + LIB.collection.name + ': ' + JSON.stringify(cs.map((c) => c && c.name)) };
const v = vs[k];
out.localCollections = (await figma.variables.getLocalVariableCollectionsAsync()).filter((c) => c.name === LIB.collection.name).map((c) => c.id + ' ' + c.modes.map((m) => m.modeId).join(','));
const col = await figma.variables.getVariableCollectionByIdAsync(v.variableCollectionId);
const f = figma.createFrame(); page.appendChild(f); f.setExplicitVariableModeForCollection(col, col.modes[1].modeId);
out.collection = { id: col.id, remote: col.remote, modes: col.modes.map((m) => m.modeId + ' ' + m.name), variableId: v.id, explicit: f.explicitVariableModes };
return out;`;

export function holds(s) {
  const mainSame = Object.entries(LIB.layers).filter(([p, id]) => s.main.layers[p] === id).map(([p]) => p);
  const instSame = Object.entries(LIB.layers).filter(([p, id]) => s.inst.layers[p] === `I${s.inst.id};${id.replace(/^I/, '')}`).map(([p]) => p);
  const n = Object.keys(LIB.layers).length, modes = s.collection.modes.map((m) => m.split(' ')[0]);
  const modesSame = modes.join() === LIB.collection.modes.join();
  // the claim: the placed instance's sublayer ids carry the library's own layer ids, its mode ids are the library's,
  // and the imported main's own layer ids are not the library's (figma-fact:remote-main-ids-differ)
  const ok = instSame.length === n && modesSame && mainSame.length === 0 && s.main.id !== LIB.main;
  return { holds: ok, said: `imported main ${s.main.id} (library ${LIB.main}), remote ${s.main.remote}; its ${n} layers at the library's ids: ${mainSame.length} (${JSON.stringify(s.main.layers)}); the placed instance ${s.inst.id}, its sublayers \`I<instance>;<library id>\`: ${instSame.length} of ${n} (${JSON.stringify(s.inst.layers)}); this file's node at the library's main id: ${s.localAtLibraryId}; collection ${s.collection.id} (library ${LIB.collection.id}), remote ${s.collection.remote}, modes ${s.collection.modes.join(', ')} (library ${LIB.collection.modes.join(', ')}): ${modesSame ? 'the same' : 'different'}; a frame set to the second mode holds ${JSON.stringify(s.collection.explicit)}; a variable ${s.collection.variableId}; this file's own collections of that name ${JSON.stringify(s.localCollections)}` };
}
