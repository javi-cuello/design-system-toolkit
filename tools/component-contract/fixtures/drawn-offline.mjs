// What the suites of to-figma.mjs share: their one count of what passed, a contract to draw, and its drawing against the
// stand-in for Figma (offline-figma.mjs).
import assert from 'node:assert/strict';
import { pluginCode } from '../to-figma.mjs';
import { fakeFigma, runOffline } from '../offline-figma.mjs';

let n = 0;
export const ok = (name, cond, detail) => { n++; if (!cond && detail !== undefined) console.error(detail); assert.ok(cond, name); console.log('ok', name); };
export const passed = () => console.log(`${n}/${n} passed`);
// the drawing run against the stand-in for Figma (offline-figma.mjs): what each node it makes is, and what the drawing set on it
// (`at(name)`: the node a part of that name made); a drawing the stand-in refuses throws, said
export const drawnOffline = async (contract, keys = {}, fakeOpts = {}) => {
  const r = await runOffline(pluginCode(contract, keys), fakeFigma(fakeOpts)); if (r.error) throw new Error(r.error);
  return { ...r, at: (name) => Object.entries(r.shape).find(([k]) => k.endsWith(`/${name}`))[1] }; };
// (its root lays its parts out in a row, as a contract states it: a box with no layout whose parts carry no point is said, no-guess audit row 30)
// (a walked contract's variables come by its walk's table, by key, snapshot 0.135.0 on: keys a test gives by name, given
// so too, each name's one variable of that key)
export const byTable = (vars, more = {}) => ({ vars, idsRecorded: true, varTable: Object.fromEntries(Object.entries(vars).map(([n, k]) => [n, [{ id: `V:${k}`, key: k, collectionId: 'C:0', collection: null }]])), ...more });
export const bare = (anatomy, extra = {}) => ({ contract: 1, component: 'X', props: {}, variants: [], anatomy: { root: { kind: 'container', width: 100, height: 40, layout: { direction: 'row', align: 'start', crossAlign: 'start' } }, ...anatomy }, ...extra });
