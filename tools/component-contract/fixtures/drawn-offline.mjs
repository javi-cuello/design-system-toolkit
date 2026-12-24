// What the suites of to-figma.mjs share: their one count of what passed, a contract to draw, and its drawing against the
// stand-in for Figma (offline-figma.mjs).
import { pluginCode, PATCH_AFTER, trackSizes } from '../to-figma.mjs';
import { GAP_KINDS, gapList } from '../gap-list.mjs';
import { fakeFigma, runOffline } from '../offline-figma.mjs';
import { gives } from '../../shared/fixtures/answers.mjs';

export { ok, passed } from './cases.mjs';
// Figma's answer to a version saved
export const saved = gives({ id: '1' });
// what sendRefusal is told of the libraries where none is known
export const noFacts = () => ({ registered: new Set(), unread: [], toolkitLibraries: new Set() });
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
// the patch's own function on its own, with what the plugin code gives it by name
export const patchSource = `((trackSizes, GAP_KINDS, gapList) => { ${PATCH_AFTER.match(/^const (RUNS|FIELDS|PLACE|TRACKS) = .*;$/gm).join('\n')}
return ${PATCH_AFTER.slice(PATCH_AFTER.indexOf('await (') + 'await ('.length, PATCH_AFTER.indexOf(')(__res, __target'))}; })(${trackSizes.toString()}, ...(() => { const GAP_KINDS = ${JSON.stringify(GAP_KINDS)}; return [GAP_KINDS, ${gapList.toString()}]; })())`;
// the plugin code run on its own, against whatever stands in for `figma`
export const Guarded = Object.getPrototypeOf(async () => {}).constructor;
export const run = (code) => new Guarded(code)();
