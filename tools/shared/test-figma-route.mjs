// tools/shared/figma-route.mjs: the draws' rule as it was in to-figma.mjs, and each need's route.
//   node tools/shared/test-figma-route.mjs
import assert from 'node:assert/strict';
import { drawRoute, chooseRoute, figmaRoute, NEEDS, warnings } from './figma-route.mjs';
import * as T from '../component-contract/to-figma.mjs';

let n = 0;
const ok = (name, cond, why = '') => { n++; assert.ok(cond, name + (why ? '\n' + why : '')); };
const unfit = (cause) => [{ check: 'service', ok: true, said: 'port 9300' }, { check: 'connected', ok: false, cause, said: 'no file' }];

ok('to-figma re-exports the same rule, so its callers keep their import', T.chooseRoute === chooseRoute && T.drawRoute === drawRoute);
ok('a drawing goes by the bridge when it is fit', chooseRoute({}, [{ check: 'service', ok: true }]).route === 'bridge');
ok('…by the cloud when the bridge is unfit for a cause of its own', chooseRoute({}, unfit('plugin')).route === 'cloud');
ok('…refused when the cloud would meet the same cause', chooseRoute({}, unfit('servers')).refuse === true);
ok('…refused when the bridge is asked for by name', chooseRoute({ TOOLKIT_DRAW_ROUTE: 'bridge' }, unfit('plugin')).refuse === true);
ok('…by the cloud when it is asked for', chooseRoute({ TOOLKIT_DRAW_ROUTE: 'cloud' }, unfit('servers')).route === 'cloud');
assert.throws(() => drawRoute({ TOOLKIT_DRAW_ROUTE: 'rest' }), /bridge \(the default\) or cloud/); n++;

ok('reading what is saved goes by REST, with no probe', figmaRoute('read-saved').route === 'rest');
ok('the publish state goes by the bridge alone', figmaRoute('publish-status', [{ check: 'service', ok: true }]).route === 'bridge');
ok('…refused, said why, when the bridge is unfit', figmaRoute('publish-status', unfit('plugin')).refuse === true && /only the Desktop Bridge/.test(figmaRoute('publish-status', unfit('plugin')).said));
ok('writing and importing keep the drawing\'s rule', figmaRoute('write', unfit('plugin')).route === 'cloud' && figmaRoute('import', unfit('servers')).refuse === true);
assert.throws(() => figmaRoute('guess'), /one of/); n++;
// (report 5977a55f, review: a check the probe passed with a warning is said by every job that goes by the bridge past it,
// never passed silently; a refused job and one sent to the cloud say their own line)
{ const warned = [{ check: 'service', ok: true, said: 'port 9300' }, { check: 'library', ok: true, warn: true, said: 'an import never answered (style s1)' }];
  ok('a check passed with a warning is one line, by check', JSON.stringify(warnings(warned)) === JSON.stringify(["the bridge's library check, passed with a warning: an import never answered (style s1)"]));
  ok('…said by an import, a write and a bridge-only job that go by the bridge past it', ['import', 'write', 'publish-status', 'draw'].every((need) => { const r = figmaRoute(need, warned); return r.route === 'bridge' && /passed with a warning: an import never answered/.test(r.said || ''); }));
  ok('…and nothing said where no check warned', figmaRoute('import', [{ check: 'service', ok: true }]).said === undefined); }
ok('every need names its routes in order', Object.values(NEEDS).every((w) => w.length && w.every((r) => ['rest', 'bridge', 'cloud'].includes(r))));
console.log(`pass — ${n} of ${n} assertions`);
