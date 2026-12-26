#!/usr/bin/env node
// node tests/test-engines.mjs — from the skill folder. Runs the workflow's
// figma_execute bodies (scripts/enumerate.js, consumer-usage.js, composition.js,
// apply.js, sync-header.js) against a fake file, the way the bridge runs them:
// as the body of an async function given `figma`; and sweep-diff.mjs in node
// over enumerate.js's result. Each guard the prose names is
// also planted out once, to prove the assertion that covers it can fail.
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { refused } from '../../../tools/shared/fixtures/plugin-file.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const read = (f) => readFileSync(join(HERE, '../scripts', f), 'utf8');
const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
const run = (src, figma) => new AsyncFunction('figma', src)(figma);
const config = (src, obj) => {
  const out = src.replace(/^const CONFIG = \{[\s\S]*?^\};/m, 'const CONFIG = ' + JSON.stringify(obj) + ';');
  assert.notEqual(out, src, 'the CONFIG block is still where the test rewrites it');
  return out;
};
const plant = (src, from, to) => { const out = src.replace(from, to); assert.notEqual(out, src, 'plant site still there: ' + from); return out; };

const node = (props, children = []) => {
  const n = { children, ...props };
  for (const c of children) c.parent = n;
  const all = () => n.children.flatMap((c) => [c, ...(c.findAll ? c.findAll(() => true) : [])]);
  n.findAll = (fn) => all().filter(fn);
  n.findOne = (fn) => all().find(fn) || null;
  n.findAllWithCriteria = ({ types }) => all().filter((x) => types.includes(x.type));
  return n;
};
const fakeFigma = (pages) => {
  const root = node({ id: '0:0', type: 'DOCUMENT' }, pages);
  for (const p of pages) p.loadAsync = async () => {};
  const byId = new Map([root, ...root.findAll(() => true)].map((x) => [x.id, x]));
  const mixed = Symbol('mixed');
  const fonts = [];
  return { root, mixed, fonts, loadAllPagesAsync: async () => {}, getNodeByIdAsync: async (id) => byId.get(id) || null, loadFontAsync: async (f) => { fonts.push(f); } };
};
const instanceOf = (id, name, main) => { const i = node({ id, type: 'INSTANCE', name }); i.getMainComponentAsync = async () => main; return i; };

let n = 0;
const ok = (name, cond) => { n++; assert.ok(cond, name); console.log('ok', name); };

// ── enumerate.js ─────────────────────────────────────────────────────────────
{
  const iconMain = node({ id: '9:1', type: 'COMPONENT', name: 'Icon' });
  const v1 = node({ id: '1:2', type: 'COMPONENT', name: 'Size=S' });
  const v2 = node({ id: '1:3', type: 'COMPONENT', name: 'Size=L' });
  const button = node({ id: '1:1', type: 'COMPONENT_SET', name: 'Button', description: 'A button.' }, [v1, v2]);
  const notes = node({ id: '1:4', type: 'TEXT', name: 'Notes' });
  const docPage = node({ id: '0:1', type: 'PAGE', name: 'Button' }, [node({ id: '1:9', type: 'FRAME', name: 'Wrapper' }, [button, notes])]);
  // A component alone inside a wrapper frame, its own leaf content inside it.
  const chrome = node({ id: '2:1', type: 'COMPONENT', name: 'Status bar' }, [node({ id: '2:2', type: 'TEXT', name: '09:41' })]);
  const barePage = node({ id: '0:2', type: 'PAGE', name: 'Status bar' }, [node({ id: '2:9', type: 'FRAME', name: 'Frame' }, [chrome])]);
  const top = ['Default', 'Main'].map((s, i) => node({ id: '3:' + i, type: 'COMPONENT', name: 'Top bar / ' + s }));
  const priv = ['A', 'B'].map((s, i) => node({ id: '4:' + i, type: 'COMPONENT', name: '_Row / ' + s }));
  const solo = node({ id: '5:1', type: 'COMPONENT', name: 'Solo / Only' });
  const barPage = node({ id: '0:3', type: 'PAGE', name: 'Top bar' }, [...top, ...priv, solo, node({ id: '3:9', type: 'TEXT', name: 'Intro' }), instanceOf('3:8', 'Icon', iconMain)]);
  const empty = node({ id: '0:4', type: 'PAGE', name: 'Empty' });
  const figma = fakeFigma([docPage, barePage, barPage, empty]);
  const src = config(read('enumerate.js'), { internalPrefix: '_', separator: '/' });
  const out = await run(src, figma);
  const page = (name) => out.pages.find((p) => p.page === name);
  ok('enumerate: variants are not components; a set wrapped in a frame is found', JSON.stringify(page('Button').items.map((i) => i.name)) === '["Button"]' && page('Button').items[0].descLen === 9);
  ok('enumerate: empty pages are skipped', !page('Empty'));
  ok('enumerate: a page holding loose content is not alone', page('Button').alone === false && page('Top bar').alone === false);
  ok('enumerate: a component alone inside a wrapper frame is alone (step 2e)', page('Status bar').alone === true);
  ok('enumerate: two slash-siblings form a virtual set; private and lone ones do not', JSON.stringify(out.virtualSets.map((v) => [v.stem, v.members.length])) === '[["Top bar",2]]');
  const leaky = plant(src, '&& !inComponent(n)', '');
  ok('enumerate: (planted) without the inComponent guard the bare page reads as documented', (await run(leaky, figma)).pages.find((p) => p.page === 'Status bar').alone === false);
  for (const prefix of ['', null]) {
    const vs = (await run(config(read('enumerate.js'), { internalPrefix: prefix, separator: '/' }), figma)).virtualSets.map((v) => v.stem);
    ok('enumerate: internalPrefix ' + JSON.stringify(prefix) + ' marks nothing private (no throw, groups still form)', JSON.stringify(vs) === '["Top bar","_Row"]');
  }
  // D26: the cloud route (use_figma) refuses loadAllPagesAsync and hands a plain-only description back escaped.
  const loaded = [];
  for (const p of [docPage, barePage, barPage, empty]) p.loadAsync = async () => { loaded.push(p.name); };
  const cloud = { ...figma, loadAllPagesAsync: async () => { loaded.push('all'); throw new Error('in loadAllPagesAsync: "loadAllPagesAsync" is not a supported API'); } };
  button.description = 'A &lt;button&gt; &amp; more.';
  const viaCloud = await run(src, cloud);
  ok('enumerate: every page is loaded on its own, never all at once (use_figma refuses loadAllPagesAsync)', loaded.length === 4 && !loaded.includes('all') && viaCloud.pages.length === 3);
  ok('enumerate: a plain description handed back escaped is measured as typed', viaCloud.pages.find((p) => p.page === 'Button').items[0].descLen === 'A <button> & more.'.length);
  button.description = 'A button.';

  // step 8: the same sweep diffed against what the run wrote (sweep-diff.mjs)
  const { against } = await import('../scripts/sweep-diff.mjs');
  const d = against(out, ['1:1', '3:0', '2:1', '1:2'], { internalPrefix: '_' });
  const idsOf = (xs) => JSON.stringify(xs.map((x) => x.id));
  ok('sweep-diff: an untargeted public component is missed, with its page', idsOf(d.missed) === '["3:1","5:1"]' && d.missed[0].page === 'Top bar');
  ok('sweep-diff: untargeted private components are listed apart from the missed', idsOf(d.missedPrivate) === '["4:0","4:1"]');
  ok('sweep-diff: a target that is no component in the sweep (a variant) is out of scope', idsOf(d.outOfScope) === '["1:2"]');
  ok('sweep-diff: a target on an alone page is named for step 2e\'s usage check', idsOf(d.onAlonePages) === '["2:1"]' && d.unsure.length === 0);
  const m = against(out, { '1:1': 'A button.' });
  ok('sweep-diff: the --check descriptions map is a target list; with no prefix, every untargeted one is missed', d.swept === 7 && m.targets === 1 && m.missed.length === 5 && idsOf(m.unsure) === '["2:1"]');
  const dir = mkdtempSync(join(tmpdir(), 'sweep-diff-'));
  writeFileSync(join(dir, 'sweep.json'), JSON.stringify(out));
  writeFileSync(join(dir, 'all.json'), JSON.stringify(out.pages.flatMap((p) => p.items.map((i) => i.id))));
  const cli = (t) => spawnSync(process.execPath, [join(HERE, '../scripts/sweep-diff.mjs'), join(dir, 'sweep.json'), '--against', join(dir, t)]);
  writeFileSync(join(dir, 'some.json'), '["1:1"]');
  ok('sweep-diff: the command exits 1 on a miss and 0 when every component was written', cli('some.json').status === 1 && cli('all.json').status === 0);
  const ex = against(out, ['1:1', '3:0', '2:1'], { internalPrefix: '_', exclude: ['3:1', '1:1'] });
  ok('sweep-diff: an --exclude id (a 2b slot filler) is never missed, and one written anyway is out of scope', idsOf(ex.missed) === '["5:1"]' && idsOf(ex.excluded) === '["3:1"]' && ex.outOfScope.some((o) => o.id === '1:1' && /exclude/.test(o.reason)));
  const sc = against(out, ['1:1', '3:0'], { scope: ['Button'] });
  ok('sweep-diff: a one-page --scope run misses nothing on other pages, and a write there is out of scope', sc.missed.length === 0 && idsOf(sc.outOfScope) === '["3:0"]' && /scope/.test(sc.outOfScope[0].reason));
  const url = against(out, { targets: ['1-1'] }, { scope: ['Button'] });
  ok('sweep-diff: a --scope page the sweep never saw is named', JSON.stringify(against(out, ['1:1'], { scope: ['Button', 'Buton'] }).unknownScope) === '["Buton"]' && !('unknownScope' in d));
  const flag = (...a) => spawnSync(process.execPath, [join(HERE, '../scripts/sweep-diff.mjs'), join(dir, 'sweep.json'), ...a]);
  ok('sweep-diff: a flag with no value, or followed by another flag, is a usage error, exit 2', flag('--against', join(dir, 'all.json'), '--scope').status === 2 && flag('--against', '--scope', 'Button').status === 2 && /needs a value/.test(String(flag('--against', join(dir, 'all.json'), '--exclude').stderr)));
  ok('sweep-diff: a { targets } wrapper is unwrapped and a URL-form id reads as a node id', url.targets === 1 && url.outOfScope.length === 0 && url.missed.length === 0);
  ok('sweep-diff: a target object with no id is refused, naming the entry', (() => { try { against(out, [{ id: '1:1' }, { name: 'Button' }]); return false; } catch (e) { return /entry 1 has no id/.test(e.message); } })());
  writeFileSync(join(dir, 'noid.json'), '[{"name":"Button"}]');
  const bad = cli('noid.json');
  ok('sweep-diff: an input it cannot use exits 2 in one line naming the file, a miss exits 1', bad.status === 2 && String(bad.stderr).trim().split('\n').length === 1 && String(bad.stderr).includes("noid.json") && cli('missing.json').status === 2);
  rmSync(dir, { recursive: true });
}

// ── consumer-usage.js ────────────────────────────────────────────────────────
{
  const variant = node({ id: '1:2', type: 'COMPONENT', name: 'Size=S' });
  node({ id: '1:1', type: 'COMPONENT_SET', name: 'Button' }, [variant]);
  const badge = node({ id: '2:1', type: 'COMPONENT', name: 'Badge' });
  const screen = (id, name, kids) => node({ id, type: 'FRAME', name }, kids);
  const p1 = node({ id: '0:1', type: 'PAGE', name: 'Orders' }, [
    screen('5:1', 'Inbox', [screen('5:2', 'Row', [instanceOf('5:3', 'b', variant), instanceOf('5:4', 'c', badge)])]),
    screen('6:1', 'Detail', [instanceOf('6:2', 'b', variant)])
  ]);
  const gone = instanceOf('7:2', 'x', null);
  gone.getMainComponentAsync = async () => { throw new Error('The node with id "7:2" does not exist'); };
  const p2 = node({ id: '0:2', type: 'PAGE', name: 'Reports' }, [screen('7:1', 'List', [instanceOf('7:3', 'b', variant), gone])]);
  const figma = fakeFigma([p1, p2]);
  const out = await run(read('consumer-usage.js'), figma);
  ok('consumer-usage: a variant counts as its set, most used first, with its screens', JSON.stringify(out.components[0]) === JSON.stringify({ name: 'Button', count: 3, screens: ['Orders › Detail', 'Orders › Inbox', 'Reports › List'] }));
  ok('consumer-usage: the result survives JSON, the bridge\'s only channel', JSON.stringify(JSON.parse(JSON.stringify(out))) === JSON.stringify(out) && out.components[1].screens.length === 1);
  ok('consumer-usage: an instance whose main does not exist is counted, not fatal', out.broken === 1);
  gone.getMainComponentAsync = async () => { throw new TypeError('something else'); };
  ok('consumer-usage: any other error ends the read', await run(read('consumer-usage.js'), figma).then(() => false, (e) => e instanceof TypeError));
}

// ── composition.js ───────────────────────────────────────────────────────────
{
  const label = node({ id: '9:1', type: 'COMPONENT', name: 'Label' });
  const iconV = node({ id: '9:3', type: 'COMPONENT', name: 'Kind=Plus' });
  node({ id: '9:2', type: 'COMPONENT_SET', name: 'Icon' }, [iconV]);
  const on = node({ id: '1:2', type: 'COMPONENT', name: 'Icon=True' }, [instanceOf('1:5', 'Label', label), instanceOf('1:6', 'Icon', iconV)]);
  const off = node({ id: '1:3', type: 'COMPONENT', name: 'Icon=False' }, [instanceOf('1:7', 'Label', label)]);
  const set = node({ id: '1:1', type: 'COMPONENT_SET', name: 'Button' }, [off, on]);
  const figma = fakeFigma([node({ id: '0:1', type: 'PAGE', name: 'Button' }, [set])]);
  const src = config(read('composition.js'), { ids: ['1:1', '8:8'] });
  const [btn, missing] = await run(src, figma);
  ok('composition: a part in every variant is unconditional', btn.variantCount === 2 && btn.parts.find((p) => p.name === 'Label').inEvery === true);
  ok('composition: a part one axis reveals is read from the variant that has it, named by its set', JSON.stringify(btn.parts.find((p) => p.name === 'Icon')) === JSON.stringify({ name: 'Icon', inEvery: false, variants: ['Icon=True'] }));
  ok('composition: an unknown id is reported, not fatal', missing.error === 'not found');
  ok('composition: each variant\'s size is returned only where Figma reports it', JSON.stringify(btn.sizes) === '{}');
  // The subject's own layers a boolean shows: a text, a frame; never an instance, nor a nested component's own layer.
  const refs = (o, b) => Object.assign(o, { componentPropertyReferences: { visible: b + '#0:1000' } });
  const deep = instanceOf('4:5', 'Icon', iconV);
  const nestedText = refs(node({ id: '4:6', type: 'TEXT', name: 'Inner' }), 'Has inner');
  const holder = node({ id: '4:7', type: 'INSTANCE', name: 'Label' }, [nestedText]); holder.getMainComponentAsync = async () => label;
  const own1 = node({ id: '4:2', type: 'COMPONENT', name: 'Size=1' }, [refs(node({ id: '4:3', type: 'TEXT', name: 'Hint' }), 'Has hint'), refs(deep, 'Has icon'), holder]);
  const own2 = node({ id: '4:8', type: 'COMPONENT', name: 'Size=2' }, [refs(node({ id: '4:9', type: 'TEXT', name: 'Hint' }), 'Has hint'), refs(node({ id: '4:4', type: 'FRAME', name: 'Hint row' }), 'Has hint')]);
  const [fieldOut] = await run(config(read('composition.js'), { ids: ['4:1'] }), fakeFigma([node({ id: '0:4', type: 'PAGE', name: 'Field' }, [node({ id: '4:1', type: 'COMPONENT_SET', name: 'Field' }, [own1, own2])])]));
  ok('composition: the subject\'s own layers a boolean shows are read, never a nested component\'s', JSON.stringify(fieldOut.shows) === '{"Has hint":["Hint","Hint row"]}');
  // Two instances of one component on different booleans, a broken one, a frame holding a part beside a text, and a frame holding a part alone.
  const iconOn = (id, name, b) => refs(instanceOf(id, name, iconV), b);
  const dead = refs(instanceOf('0:4020', 'Lost', null), 'Has lost');
  dead.getMainComponentAsync = async () => { throw new Error('The node with id "0:4020" does not exist'); };
  const mixed = refs(node({ id: '0:4021', type: 'FRAME', name: 'Help row' }, [instanceOf('0:4022', 'Label', label), node({ id: '0:4023', type: 'TEXT', name: 'Help' })]), 'Has help');
  const chip = node({ id: '0:4010', type: 'COMPONENT', name: 'Chip' }, [iconOn('0:4011', 'Leading icon', 'Has leading'), iconOn('0:4012', 'Trailing icon', 'Has trailing'), dead, mixed]);
  const badge2 = node({ id: '0:4030', type: 'COMPONENT', name: 'Tag' }, [refs(node({ id: '0:4031', type: 'FRAME', name: 'Icon wrap' }, [instanceOf('0:4032', 'Icon', iconV)]), 'Has icon')]);
  const [chipOut, tagOut] = await run(config(read('composition.js'), { ids: ['0:4010', '0:4030'] }), fakeFigma([node({ id: '0:5', type: 'PAGE', name: 'Chips' }, [chip, badge2])]));
  ok('composition: a boolean no part can name in full gives the layers it is on, two icons and a broken instance included', JSON.stringify(chipOut.shows) === '{"Has leading":["Leading icon"],"Has trailing":["Trailing icon"],"Has lost":["Lost"],"Has help":["Help"]}');
  ok('composition: (negative) a frame that holds nothing but a part the boolean already names is not named again', JSON.stringify(tagOut.shows) === '{}' && tagOut.parts[0].toggledBy.join() === 'Has icon');
  // D26: the existing description, as typed, where use_figma hands only an escaped plain field back
  set.descriptionMarkdown = ''; set.description = 'A &lt;button&gt; &amp; more.';
  ok('composition: the existing description is returned as typed, the plain field unescaped (D26)', (await run(src, figma))[0].description === 'A <button> & more.');
  set.descriptionMarkdown = 'A `Button`.';
  ok('composition: and the markdown field where it is set', (await run(src, figma))[0].description === 'A `Button`.');
  delete set.descriptionMarkdown; delete set.description;
  // A part is what the subject places: an icon inside a nested Button is the Button's, not the shell's (2026-11-10).
  const shellGlyph = node({ id: '9:7', type: 'COMPONENT', name: 'x' });
  const nestedBtn = node({ id: '5:3', type: 'INSTANCE', name: 'Button' }, [instanceOf('5:4', 'x', shellGlyph)]);
  nestedBtn.getMainComponentAsync = async () => label;
  const shellV = node({ id: '5:2', type: 'COMPONENT', name: 'Fixed height=True', width: 1440, height: 900, layoutSizingHorizontal: 'FIXED', layoutSizingVertical: 'FIXED' }, [node({ id: '5:5', type: 'FRAME', name: 'Main' }, [nestedBtn])]);
  const shellF = node({ id: '5:6', type: 'COMPONENT', name: 'Fixed height=False', width: 1440, height: 900, layoutSizingHorizontal: 'FIXED', layoutSizingVertical: 'HUG' });
  const shellSet = node({ id: '5:1', type: 'COMPONENT_SET', name: 'Screen' }, [shellV, shellF]);
  const fsh = fakeFigma([node({ id: '0:5', type: 'PAGE', name: 'Screen' }, [shellSet])]);
  const srcSh = config(read('composition.js'), { ids: ['5:1'] });
  const [sc] = await run(srcSh, fsh);
  ok('composition: an instance inside a nested instance is not a part; one inside a plain frame is', JSON.stringify(sc.parts.map((p) => p.name)) === '["Label"]');
  ok('composition: a fixed side is its number, a hugging side is hug', JSON.stringify(sc.sizes) === JSON.stringify({ 'Fixed height=True': { w: 1440, h: 900 }, 'Fixed height=False': { w: 1440, h: 'hug' } }));
  ok('composition: (planted) without the nested-instance guard the Button\'s icon is listed', (await run(plant(srcSh, '.filter((i) => !insideInstance(i, v))', ''), fsh))[0].parts.length === 2);
  const firstOnly = plant(src, "n.type === 'COMPONENT_SET' ? n.children : [n]", "n.type === 'COMPONENT_SET' ? [n.children[0]] : [n]");
  ok('composition: (planted) reading children[0] alone loses the Icon', !(await run(firstOnly, figma))[0].parts.some((p) => p.name === 'Icon'));

  // figma-component-pass A5: one instance name resolving to a different main under each variant
  // (a stepper's `Step item`) yields both mains; a dedupe keyed on the name alone keeps the first.
  const horiz = node({ id: '6:3', type: 'COMPONENT', name: 'Step item / Horizontal' });
  const vert = node({ id: '6:4', type: 'COMPONENT', name: 'Step item / Vertical' });
  const h = node({ id: '6:6', type: 'COMPONENT', name: 'Layout=Horizontal' }, [instanceOf('6:8', 'Step item', horiz)]);
  const vv = node({ id: '6:7', type: 'COMPONENT', name: 'Layout=Vertical' }, [instanceOf('6:9', 'Step item', vert)]);
  const stepper = node({ id: '6:5', type: 'COMPONENT_SET', name: 'Stepper' }, [h, vv]);
  const fs = fakeFigma([node({ id: '0:6', type: 'PAGE', name: 'Stepper' }, [stepper])]);
  const srcS = config(read('composition.js'), { ids: ['6:5'] });
  const [st] = await run(srcS, fs);
  ok('composition: an instance name that resolves to a different main per variant keeps every main (component-pass A5)', JSON.stringify(st.parts) === JSON.stringify([{ name: 'Step item / Horizontal', inEvery: false, variants: ['Layout=Horizontal'] }, { name: 'Step item / Vertical', inEvery: false, variants: ['Layout=Vertical'] }]));
  // D33: one layer name over two mains, and two mains of one name, are each told apart by the main's id.
  const plus = node({ id: '0:9011', type: 'COMPONENT', name: 'Plus' }), minus = node({ id: '0:9012', type: 'COMPONENT', name: 'Minus' });
  const gone = ['8:6', '8:7'].map((id) => instanceOf(id, 'Icon', null));
  const label2 = node({ id: '0:9013', type: 'COMPONENT', name: 'Label' });
  const shown = instanceOf('8:9', 'Text', label2);
  shown.componentPropertyReferences = { visible: 'Show text#0:1000' };
  const small = node({ id: '8:2', type: 'COMPONENT', name: 'Size=S' }, [instanceOf('8:4', 'Icon', plus), instanceOf('8:5', 'Icon', minus), ...gone, instanceOf('8:8', 'Text', label), shown]);
  const large = node({ id: '8:3', type: 'COMPONENT', name: 'Size=L' }, [instanceOf('0:8010', 'Text', label)]);
  const fst = fakeFigma([node({ id: '0:8', type: 'PAGE', name: 'Stepper' }, [node({ id: '8:1', type: 'COMPONENT_SET', name: 'Number stepper' }, [small, large])])]);
  const srcD = config(read('composition.js'), { ids: ['8:1'] });
  const [ns] = await run(srcD, fst);
  ok('composition: two instances of one name with different mains are two parts', ['Plus', 'Minus'].every((x) => ns.parts.some((p) => p.name === x)));
  ok('composition: every unreadable instance is a gap, also beside a readable one of its name', JSON.stringify(ns.unstated.gaps.map((g) => g.at)) === '["Size=S::Icon","Size=S::Icon"]');
  const labels = '[{"name":"Label","inEvery":true},{"name":"Label","inEvery":false,"variants":["Size=S"],"toggledBy":["Show text"]}]';
  const labelsOf = (r) => JSON.stringify(r.parts.filter((p) => p.name === 'Label'));
  ok('composition: two components of one name are two parts, each with its own variants and toggles', labelsOf(ns) === labels);
  ok('composition: (planted) parts merged by name lose the second', labelsOf((await run(srcD.replaceAll('own.id', 'own.name'), fst))[0]) === '[{"name":"Label","inEvery":true}]');

  // A broken nested instance throws "does not exist": reported per instance, the rest still read.
  const ghost = node({ id: '7:5', type: 'INSTANCE', name: 'Ghost' });
  ghost.getMainComponentAsync = async () => { throw new Error('The node with id "7:9" does not exist'); };
  const card = node({ id: '7:1', type: 'COMPONENT', name: 'Card' }, [instanceOf('7:4', 'Label', label), ghost]);
  const f2 = fakeFigma([node({ id: '0:2', type: 'PAGE', name: 'Card' }, [card])]);
  const src2 = config(read('composition.js'), { ids: ['7:1'] });
  const [c] = await run(src2, f2);
  ok('composition: a broken nested instance is a gap and the healthy parts still read',
    JSON.stringify(c.unstated.gaps) === JSON.stringify([{ at: 'Card::Ghost', kind: 'nested instance', why: 'main component does not exist' }]) && c.parts.some((p) => p.name === 'Label'));
  // A main that resolves to null is just as unreadable: listed, never dropped in silence.
  ghost.getMainComponentAsync = async () => null;
  const [cNull] = await run(src2, f2);
  ok('composition: a nested instance whose main resolves to null is a gap, with the reason',
    cNull.unstated.gaps.length === 1 && cNull.unstated.gaps[0].at === 'Card::Ghost' && /did not resolve/.test(cNull.unstated.gaps[0].why) && JSON.stringify(cNull.unstated.assisted) === '{}' && cNull.parts.some((p) => p.name === 'Label'));
  ghost.getMainComponentAsync = async () => { throw new Error('network down'); };
  await assert.rejects(run(src2, f2), /network down/);
  ok('composition: (negative) any other error still rejects', true);

  const unsaid = refused(node({ id: '7:6', type: 'COMPONENT', name: 'Refused' }));
  const [cRef] = await run(config(read('composition.js'), { ids: ['7:6'] }), fakeFigma([node({ id: '0:7', type: 'PAGE', name: 'Refused' }, [unsaid])]));
  ok('composition: a set whose definitions Figma refuses is a gap of its interface', cRef.properties === null && JSON.stringify(cRef.unstated.gaps.map((g) => [g.at, g.kind])) === '[["Refused","interface"]]');

  // What sections.mjs reads: the interface, and the props bound to each part.
  const glyph = node({ id: '9:5', type: 'COMPONENT', name: 'Glyph' });
  const inner = instanceOf('6:7', 'Glyph', glyph);
  inner.componentPropertyReferences = { visible: 'Glyph shown#0:40000' };   // the nested component's own prop
  const iconInst = instanceOf('6:6', 'Icon', iconV);
  iconInst.componentPropertyReferences = { mainComponent: 'Icon swap#0:2001' };
  iconInst.children = [inner]; inner.parent = iconInst;
  iconInst.findAll = () => [inner];
  const wrap = node({ id: '6:5', type: 'FRAME', name: 'Leading', componentPropertyReferences: { visible: 'Show icon#0:3000' } }, [iconInst]);
  const tagV = node({ id: '6:2', type: 'COMPONENT', name: 'Size=S' }, [wrap]);
  const tagV2 = node({ id: '6:3', type: 'COMPONENT', name: 'Size=L' }, [instanceOf('6:8', 'Label', label)]);
  const tag = node({ id: '6:1', type: 'COMPONENT_SET', name: 'Tag' }, [tagV, tagV2]);
  tag.componentPropertyDefinitions = { 'Size': { type: 'VARIANT', variantOptions: ['S', 'L'] }, 'Show icon#0:3000': { type: 'BOOLEAN' }, 'Icon swap#0:2001': { type: 'INSTANCE_SWAP' } };
  const [t] = await run(config(read('composition.js'), { ids: ['6:1'] }), fakeFigma([node({ id: '0:6', type: 'PAGE', name: 'Tag' }, [tag])]));
  ok('composition: the interface is returned with the #id suffix stripped, variant options kept',
    JSON.stringify(t.properties) === JSON.stringify([{ name: 'Size', type: 'VARIANT', options: ['S', 'L'] }, { name: 'Show icon', type: 'BOOLEAN' }, { name: 'Icon swap', type: 'INSTANCE_SWAP' }]));
  const icon = t.parts.find((p) => p.name === 'Icon');
  ok('composition: a part under a boolean-bound layer carries it as toggledBy, and its swap prop as swappedBy',
    JSON.stringify(icon.toggledBy) === JSON.stringify(['Show icon']) && JSON.stringify(icon.swappedBy) === JSON.stringify(['Icon swap']));
  ok('composition: a prop of a nested component is not read as the subject\'s',
    !JSON.stringify(t.parts).includes('Glyph shown') && JSON.stringify(t.variantNames) === JSON.stringify(['Size=S', 'Size=L']));
}

// ── apply.js ─────────────────────────────────────────────────────────────────
{
  const a = node({ id: '1:1', type: 'COMPONENT', name: 'A', description: 'old', descriptionMarkdown: 'old' });
  const b = node({ id: '1:2', type: 'COMPONENT', name: 'B', description: 'stale plain text', descriptionMarkdown: 'stale' });
  const figma = fakeFigma([node({ id: '0:1', type: 'PAGE', name: 'P' }, [a, b])]);
  const md = 'A does a thing.\n\n## Usage\n- Here';
  const out = await run(config(read('apply.js'), { docs: [['1:1', md], ['1:2', ''], ['1:9', md]] }), figma);
  ok('apply: writes descriptionMarkdown and reports its length', a.descriptionMarkdown === md && out[0].ok && out[0].len === md.length);
  ok('apply: an empty string clears both fields', b.descriptionMarkdown === '' && b.description === '' && out[1].ok);
  ok('apply: a missing id is reported and the batch goes on', out[2].ok === false && out[2].err === 'not found');
  // a node that stores markdown the way Figma did on 2026-11-10: trailing whitespace dropped, "* " made "- ", "\\" doubled
  const c = node({ id: '1:3', type: 'COMPONENT', name: 'C', description: '' });
  let held = '';
  Object.defineProperty(c, 'descriptionMarkdown', { get: () => held, set: (v) => { held = v.split('\n').map((l) => l.replace(/\s+$/, '').replace(/^\* /, '- ').replace(/\\/g, '\\\\')).join('\n').replace(/\n+$/, ''); } });
  const f2 = fakeFigma([node({ id: '0:2', type: 'PAGE', name: 'Q' }, [c])]);
  const [harmless] = await run(config(read('apply.js'), { docs: [['1:3', 'C does a thing.  \n\n## Usage\n* Here\n']] }), f2);
  ok('apply: Figma\'s harmless rewrites (trailing space, * bullets) still read back as ok', harmless.ok === true);
  const [escaped] = await run(config(read('apply.js'), { docs: [['1:3', 'A \\| pipe']] }), f2);
  ok('apply: a write Figma stores differently (a doubled backslash) is not ok, and says what was stored', escaped.ok === false && /differs/.test(escaped.err) && escaped.stored === 'A \\\\| pipe');
  // the forgiveness is only what was seen: a "* " Figma changed inside a code fence, or indented, is a real change
  const [fenced] = await run(config(read('apply.js'), { docs: [['1:3', 'Code:\n```\n* literal\n```']] }), f2);
  ok('apply: a "* " Figma rewrote inside a code fence is not forgiven', fenced.ok === false);
  // a plain description that will not clear is said
  const d = node({ id: '1:4', type: 'COMPONENT', name: 'D', descriptionMarkdown: 'old' });
  Object.defineProperty(d, 'description', { get: () => 'stuck', set: () => {} });
  const [stuck] = await run(config(read('apply.js'), { docs: [['1:4', '']] }), fakeFigma([node({ id: '0:3', type: 'PAGE', name: 'R' }, [d])]));
  ok('apply: a plain description left behind by a clear is not ok', stuck.ok === false && stuck.err === 'plain description not cleared');
}

// ── sync-header.js ───────────────────────────────────────────────────────────
{
  const mkHeader = (id, text) => node({ id, type: 'INSTANCE', name: 'Header' }, [node({ id: id + 'b', type: 'TEXT', name: 'Body', characters: text, fontName: { family: 'Inter', style: 'Regular' } })]);
  // A component holding a layer named like the header: it must never be written.
  const decoy = mkHeader('1:8', 'inner');
  const comp = node({ id: '1:1', type: 'COMPONENT', name: 'Button' }, [decoy]);
  const header = mkHeader('1:9', 'Buttons start actions');
  const p1 = node({ id: '0:1', type: 'PAGE', name: 'Button' }, [comp, node({ id: '1:7', type: 'FRAME', name: 'Docs' }, [header])]);
  const top = ['A', 'B'].map((s, i) => node({ id: '2:' + i, type: 'COMPONENT', name: 'Top bar / ' + s }));
  const topHeader = mkHeader('2:9', 'Something else entirely.');
  const p2 = node({ id: '0:2', type: 'PAGE', name: 'Top bar' }, [...top, topHeader]);
  const lone = node({ id: '3:1', type: 'COMPONENT', name: 'Lone' });
  const p3 = node({ id: '0:3', type: 'PAGE', name: 'Lone' }, [lone]);
  const mixedHeader = mkHeader('4:9', 'x');
  const mixedComp = node({ id: '4:1', type: 'COMPONENT', name: 'Mixed' });
  const p4 = node({ id: '0:4', type: 'PAGE', name: 'Mixed' }, [mixedComp, mixedHeader]);
  const figma = fakeFigma([p1, p2, p3, p4]);
  mixedHeader.children[0].fontName = figma.mixed;
  const shared = 'A top bar sits at the top of a screen. More.\n\n## Usage\n- Here';
  const src = config(read('sync-header.js'), { headerName: 'Header', headerBodyLayer: 'Body', docs: [
    ['1:1', 'Buttons start actions in a `Form`. They are pressed.\n\n## Usage\n- x'],
    ['2:0', shared], ['2:1', shared], ['3:1', 'Lone.'], ['4:1', 'Mixed.']] });
  const out = await run(src, figma);
  const row = (page) => out.find((r) => r.page === page);
  ok('sync-header: the first sentence, backticks stripped, goes into the header outside any component', header.children[0].characters === 'Buttons start actions in a Form.' && row('Button').status === 'written' && !row('Button').drift);
  ok('sync-header: a layer named like the header inside a component is never written', decoy.children[0].characters === 'inner');
  ok('sync-header: a virtual set writes its shared sentence once, and replaced text is reported as drift', out.filter((r) => r.page === 'Top bar').length === 1 && topHeader.children[0].characters === 'A top bar sits at the top of a screen.' && row('Top bar').drift === 'Something else entirely.');
  ok('sync-header: no header and mixed fonts are report lines, not writes', row('Lone').status === 'no header' && row('Mixed').status === 'mixed font' && mixedHeader.children[0].characters === 'x');
  ok('sync-header: the font is loaded before the first write, once a run', figma.fonts.length === 1);
  const decoy2 = node({ id: '5:1', type: 'COMPONENT', name: 'Two' });
  p1.children.push(decoy2); decoy2.parent = p1;
  const conflict = await run(config(read('sync-header.js'), { headerName: 'Header', headerBodyLayer: 'Body', docs: [['1:1', 'One.'], ['5:1', 'Two.']] }), fakeFigma([p1]));
  ok('sync-header: two components on one page with different sentences write nothing', conflict[0].status === 'not written' && header.children[0].characters === 'Buttons start actions in a Form.');
  decoy.children[0].characters = 'inner';
  const unguarded = plant(src, "if (n.type === 'COMPONENT' || n.type === 'COMPONENT_SET') return;", '');
  await run(unguarded, fakeFigma([p1]));
  ok('sync-header: (planted) without the component guard the component\'s own layer is written', decoy.children[0].characters !== 'inner');
}
{ // e031d072: a batch of docs on many pages never returned. Every wait on Figma is bounded, the deadline kept,
  // and the walk for the header never enters a component (a library page's mass is inside its sets).
  const within = (p) => Promise.race([p, new Promise((ok) => setTimeout(() => ok('hung'), 1500))]);
  const never = () => new Promise(() => {});
  const mk = (pid, cid, family) => {
    let reads = 0;
    const variant = node({ id: cid + 'v', type: 'COMPONENT', name: 'Size=S' }, [node({ id: cid + 'x', type: 'TEXT', name: 'Label' })]);
    const set = node({ id: cid, type: 'COMPONENT_SET', name: 'C' + cid }, [variant]);
    const kids = set.children;
    Object.defineProperty(set, 'children', { get: () => { reads++; return kids; } });
    const h = node({ id: cid + 'h', type: 'INSTANCE', name: 'Header' }, [node({ id: cid + 'b', type: 'TEXT', name: 'Body', characters: 'old', fontName: { family, style: 'Regular' } })]);
    const p = node({ id: pid, type: 'PAGE', name: 'P' + pid }, [set, node({ id: pid + 'f', type: 'FRAME', name: 'Docs' }, [h])]);
    return { p, h, reads: () => reads };
  };
  const pages = [mk('0:1', '1:1', 'Slow'), mk('0:2', '2:1', 'Inter'), mk('0:3', '3:1', 'Slow')];
  const docs = [['1:1', 'One.'], ['2:1', 'Two.'], ['3:1', 'Three.']];
  const src = 'const WAIT_MS = 30;\n' + config(read('sync-header.js'), { headerName: 'Header', headerBodyLayer: 'Body', docs });
  const quiet = fakeFigma(pages.map((x) => x.p));
  const asked = [];
  quiet.loadFontAsync = (f) => { asked.push(f.family); return f.family === 'Slow' ? never() : Promise.resolve(); };
  const readsBefore = pages.map((x) => x.reads());
  const out = await within(run(src, quiet));
  ok('sync-header: a font Figma never answers ends the run, its pages said, the rest written', Array.isArray(out) && out.filter((r) => r.status === 'font not loaded' && r.why === 'no answer').length === 2 && pages[1].h.children[0].characters === 'Two.' && pages[0].h.children[0].characters === 'old');
  ok('sync-header: …and that font is asked once, not per page', asked.filter((f) => f === 'Slow').length === 1);
  ok('sync-header: the walk for the header never enters a component set', pages.every((x, i) => x.reads() === readsBefore[i]));
  for (const x of pages) { x.h.children[0].characters = 'old'; x.h.children[0].fontName = { family: 'Inter', style: 'Regular' }; }
  const busy = fakeFigma(pages.map((x) => x.p));
  const byId = busy.getNodeByIdAsync;
  busy.getNodeByIdAsync = (id) => (id === '2:1' ? never() : byId(id));
  const busySrc = 'const WAIT_MS = 30;\n' + config(read('sync-header.js'), { headerName: 'Header', headerBodyLayer: 'Body', docs: [['9:9', 'Gone.'], ...docs] });
  const stalled = await within(run(busySrc, busy));
  ok('sync-header: a lookup Figma never answers ends the run with nothing written, every doc said, rows already made kept', Array.isArray(stalled) && JSON.stringify(stalled.map((r) => r.status)) === '["not found","no answer","not reached"]' && stalled[1].id === '2:1' && JSON.stringify(stalled[2].ids) === '["1:1","3:1"]' && pages.every((x) => x.h.children[0].characters === 'old'));
  const asking = fakeFigma(pages.map((x) => x.p));
  let lookups = 0;
  const look = asking.getNodeByIdAsync;
  asking.getNodeByIdAsync = (id) => { lookups++; return look(id); };
  globalThis.__toolkitDeadline = Date.now() - 1;
  let late; try { late = await within(run(src, asking)); } finally { delete globalThis.__toolkitDeadline; }
  ok('sync-header: past the service\'s deadline nothing more is asked, every doc said not reached', lookups === 0 && Array.isArray(late) && late.length === 2 && late[0].status === 'not reached' && late[0].id === '1:1' && JSON.stringify(late[1].ids) === '["2:1","3:1"]' && pages.every((x) => x.h.children[0].characters === 'old'));
  // a wait never outlasts the deadline: 10.05 s left of it, less the 10 s spare, cuts a 30 s font wait to 50 ms.
  // The deadline is set as the font is asked for, so a busy machine's slow lookups before it cannot use it up.
  const nearly = fakeFigma(pages.map((x) => x.p));
  nearly.loadFontAsync = () => { globalThis.__toolkitDeadline = Date.now() + 10050; return never(); };
  const slowSrc = 'const WAIT_MS = 30000;\n' + config(read('sync-header.js'), { headerName: 'Header', headerBodyLayer: 'Body', docs });
  let cut; try { cut = await within(run(slowSrc, nearly)); } finally { delete globalThis.__toolkitDeadline; }
  ok('sync-header: a wait is cut to the deadline\'s time left, its pages said not reached', Array.isArray(cut) && cut.length === 1 && cut[0].status === 'not reached' && cut[0].ids.length === 3);
  // (report de4e319e: a timer can fire a moment before the clock reaches the deadline; here the clock never moves at all)
  const early = fakeFigma(pages.map((x) => x.p)), clock = Date.now, frozen = clock();
  early.loadFontAsync = () => { globalThis.__toolkitDeadline = frozen + 10050; return never(); };
  Date.now = () => frozen;
  let soon; try { soon = await within(run(slowSrc, early)); } finally { Date.now = clock; delete globalThis.__toolkitDeadline; }
  ok('sync-header: …a wait cut to the deadline has reached it, whatever the clock says when its timer fires', Array.isArray(soon) && soon.length === 1 && soon[0].status === 'not reached' && soon[0].ids.length === 3, JSON.stringify(soon));
  // the header's own main component, named like it, is never written (writing it would change every instance)
  const main = node({ id: '7:1', type: 'COMPONENT', name: 'Header' }, [node({ id: '7:2', type: 'TEXT', name: 'Body', characters: 'main', fontName: { family: 'Inter', style: 'Regular' } })]);
  const mp = node({ id: '0:7', type: 'PAGE', name: 'Header' }, [main, node({ id: '7:3', type: 'COMPONENT', name: 'Other' })]);
  const mout = await run(config(read('sync-header.js'), { headerName: 'Header', headerBodyLayer: 'Body', docs: [['7:3', 'Other.']] }), fakeFigma([mp]));
  ok('sync-header: a component named like the header is not the header', mout[0].status === 'no header' && main.children[0].characters === 'main');
}

// ── sections.mjs: the Accessibility section, from the KB's kind ──────────────
{
  const SECTIONS = join(HERE, '../scripts/sections.mjs');
  const S = await import(SECTIONS);
  // a copy of sections.mjs with one guard planted out, in a temp folder (never the tree), its toolkit paths made absolute
  const plantDir = mkdtempSync(join(tmpdir(), 'sections-planted-'));
  const TOOLKIT_URL = new URL('../../../', import.meta.url).href;
  let planted = 0;
  const plantedSections = async (from, to) => {
    const f = join(plantDir, `sections-${planted++}.mjs`);
    writeFileSync(f, plant(readFileSync(SECTIONS, 'utf8'), from, to).replaceAll("'../../../", "'" + TOOLKIT_URL));
    return import(f);
  };
  const settings = { stateAxis: 'State', disabledAxis: 'Disabled', restState: 'Rest' };
  const said = (r) => r.unstated.gaps.map((g) => g.kind + ': ' + g.why);
  const subject = (id, name, properties) => ({ id, name, variantCount: 2, variantNames: [], parts: [], properties });
  const kindsDoc = [
    '# A project', '', '## Component kinds', '',
    '| Set | Kind | Name | States |', '|---|---|---|---|',
    '| `Toggle` | switch | Label | |',
    '| `Icon button` | button | | `Selected`=`True` → `aria-pressed` |',
    '| `Color picker` | color-picker | | |',
    '| `Checkbox` | switch | | |', '', '## Next', '| Set | Kind |', '|---|---|', '| `Ghost` | button |'].join('\n');
  const kinds = S.componentKinds(kindsDoc);
  ok('accessibility: the Component kinds table is read by its headings, backticks gone, and stops at its own section',
    kinds.Toggle.kind === 'switch' && kinds.Toggle.name === 'Label' && JSON.stringify(kinds['Icon button'].states) === JSON.stringify([{ prop: 'Selected', value: 'True', attr: 'aria-pressed' }]) && !kinds.Ghost);

  // a field whose visible label is a nested part in every variant (`_Label / Default`) is named by that part, not by
  // one of its own text properties; Component kinds may name a part too (report 5d6dd555)
  const fieldProps = [{ name: 'Value', type: 'TEXT' }, { name: 'Helper text', type: 'TEXT' }, { name: 'State', type: 'VARIANT', options: ['Rest', 'Focus'] }];
  const field = (parts, kindsRow) => S.sections({ ...subject('3:1', 'Text input', fieldProps), parts }, { ...settings, kinds: kindsRow ? { 'Text input': kindsRow } : null });
  const labelled = field([{ name: '_Label / Default', inEvery: true }]);
  ok('accessibility: a label drawn as a nested part in every variant gives the Name line, with no gap',
    labelled.accessibility.includes("Name: a `label` holding the `_Label / Default` part's text (source: HTML-AAM; WCAG 4.1.2)") && !said(labelled).some((g) => g.includes('which text property')));
  ok('accessibility: (negative) a label part in only some variants names nothing: the gap stays',
    said(field([{ name: '_Label / Default', inEvery: false, variants: ['State=Focus'] }])).some((g) => g.includes('which text property names it')));
  ok('accessibility: a Component kinds Name may name a nested part, by its base name',
    field([{ name: 'Caption / Default', inEvery: false, variants: ['State=Focus'] }], { kind: 'text-input', part: null, name: 'Caption', states: [] }).accessibility.includes("Name: a `label` holding the `Caption / Default` part's text (source: HTML-AAM; design system context; WCAG 4.1.2)"));
  ok('accessibility: (negative) a label part a boolean hides is not always there, so it names nothing',
    said(field([{ name: '_Label / Default', inEvery: true, toggledBy: ['Show label'] }])).some((g) => g.includes('which text property names it')));
  ok('accessibility: a part written without spaces round its slash, or with two private marks, is still found',
    ['_Label/Default', '__Label / Default'].every((n) => field([{ name: n, inEvery: true }]).accessibility.some((l) => l.startsWith('Name:'))));
  const btn = S.sections({ ...subject('3:2', 'Button', [{ name: 'Disabled', type: 'BOOLEAN' }]), parts: [{ name: '_Label / Default', inEvery: true }] }, { ...settings, kinds: { Button: { kind: 'button', part: null, name: 'Label', states: [] } } });
  ok('accessibility: a content-named kind (a button) named by a part says its content, never a `label`',
    btn.accessibility.includes("Name: its content, the `_Label / Default` part's text (source: WAI-ARIA APG Button; HTML-AAM; design system context; WCAG 4.1.2)"));
  const unlabelled = await plantedSections("if (own) lines.push('Name: ' + holdingPart(own) + src('name'));\n    else if", 'if');
  ok('accessibility: (planted) without the nested-label rule the field is unnamed again',
    !unlabelled.sections({ ...subject('3:1', 'Text input', fieldProps), parts: [{ name: '_Label / Default', inEvery: true }] }, settings).accessibility.some((l) => l.startsWith('Name:')));

  // a set the project records as no interactive kind (Kind `none`): no section and no gap, even where its name is a KB
  // page (a static Chip) or it has a State axis (a State layer) (report d75252a5)
  const none = { kind: 'none', part: null, name: null, states: [] };
  const chip = S.sections(subject('4:1', 'Chip', [{ name: 'Label', type: 'TEXT' }]), { ...settings, kinds: { Chip: none } });
  const layer = S.sections(subject('4:2', 'State layer', [{ name: 'State', type: 'VARIANT', options: ['Rest', 'Hover'] }]), { ...settings, kinds: { 'State layer': none } });
  ok('accessibility: Kind `none` gives no section and no Accessibility gap, on a KB-named set and on one with a State axis',
    !chip.accessibility.length && !layer.accessibility.length && ![...said(chip), ...said(layer)].some((g) => g.startsWith('accessibility')));
  // read through the table, as a project's context document writes it: a dash is `none`, never an empty Kind (review)
  const dashKinds = S.componentKinds(['## Component kinds', '', '| Set | Kind |', '|---|---|', '| `Chip` | - |', '| `Badge` | — |', '| `Tag` | None |'].join('\n'));
  ok('accessibility: `-`, `—` and `None` in a real Component kinds table read as `none`, and give no section',
    ['Chip', 'Badge', 'Tag'].every((n) => dashKinds[n].kind === 'none' && !S.sections(subject('4:1', n, [{ name: 'Label', type: 'TEXT' }]), { ...settings, kinds: dashKinds }).accessibility.length));
  ok('accessibility: an unrecorded State layer still asks for its kind',
    said(S.sections(subject('4:2', 'State layer', [{ name: 'State', type: 'VARIANT', options: ['Rest', 'Hover'] }]), settings)).some((g) => g.startsWith('accessibility: no KB kind')));
  const noNone = await plantedSections("  if (row && NO_KIND.test(row.kind || '')) return { kind: null, lines: [] };\n", '');
  ok('accessibility: (planted) without the none rule a static Chip gets filter-chip lines again',
    said(noNone.sections(subject('4:1', 'Chip', [{ name: 'Label', type: 'TEXT' }]), { ...settings, kinds: { Chip: none } })).some((g) => g.includes('KB gap, no page for kind `none`')));

  // a set whose root is only a box (Part `none`), read through the table: the section is of the layer its Layers name, a
  // state goes to the layer its entry names, one value may set a state on two, and nothing is said of the root
  const boxDoc = (part, layers, states, name = '') => S.componentKinds(['## Component kinds', '', '| Set | Kind | Part | Name | States | Layers |', '|---|---|---|---|---|---|', `| Hint \\| Help | tooltip | ${part} | ${name} | ${states} | ${layers} |`].join('\n'));
  const hint = (...row) => S.sections(subject('5:1', 'Hint | Help', [{ name: 'Open', type: 'BOOLEAN' }, { name: 'Text', type: 'TEXT' }]), { ...settings, kinds: boxDoc(...row) });
  const box = hint('none', 'Tip → tooltip; Trigger → trigger', '`Open=True` → `aria-expanded` on Trigger; `Open=True` → `aria-hidden=false` on Tip');
  ok('accessibility: Part `none` describes the layer the Layers name that takes a key, never the kind\'s own part, and says which',
    box.accessibility.some((l) => l.startsWith('Element: `button`, on the `Trigger` layer (source:')) && box.accessibility.some((l) => l.startsWith('Name: its content, `aria-labelledby` or `aria-label`, on the `Trigger` layer')) && !said(box).some((g) => g.startsWith('accessibility')));
  ok('accessibility: a state `on` a layer is said on it, and each of one value\'s two entries is said',
    box.accessibility.some((l) => l.includes('`Open`=`true` → `aria-expanded="true"` on the `Trigger` layer; `Open`=`true` → `aria-hidden="false"` on the `Tip` layer')));
  const inner = hint('tooltip', 'Trigger → trigger', '`Open=True` → `aria-expanded` on Trigger');
  ok('accessibility: a state on a layer is said where the set itself takes no focus, with no focus line of its own',
    inner.accessibility.some((l) => l.startsWith('States: `Open`=`true` → `aria-expanded="true"` on the `Trigger` layer')) && !inner.accessibility.some((l) => /^(Focus|Keyboard):/.test(l)));
  const bare = hint('none', '', ''), rooted = hint('none', 'Trigger → trigger; Tip → tip box', '`Open=True` → `aria-expanded`', 'Text');
  ok('accessibility: Part `none` with no Layers writes no line and asks for them', !bare.accessibility.length && said(bare).some((g) => g.includes('its Layers name no layer that is one')));
  ok('accessibility: a Name or a state left on a root that is no part, and a part the page has not, are gaps',
    ['nothing there takes a name', 'name the layer that takes it, `aria-expanded on <layer>`', 'the part `tip box`'].every((w) => said(rooted).some((g) => g.includes(w))) && !rooted.accessibility.some((l) => l.startsWith('States:')));

  // sources are named as a reader outside the toolkit knows them, never `KB` (the maintainer, 2026-12-08)
  const blk = (...u) => ({ sources: u.map((x) => 'https://' + x) });
  const AP = 'www.w3.org/WAI/ARIA/apg/patterns/', AAM = 'www.w3.org/TR/html-aam-1.0/';
  ok('accessibility: sources are the kind\'s own APG pattern (exact first), HTML-AAM, else WAI-ARIA 1.2, else MDN',
    JSON.stringify([S.sourcesOf(blk(AP + 'button/', AP + 'menu-button/', AAM), 'button'), S.sourcesOf(blk(AP + 'dialog-modal/', AAM), 'modal-dialog'), S.sourcesOf(blk(AP + 'button/', AAM), 'text-input'),
      S.sourcesOf(blk('www.w3.org/TR/wai-aria-1.2/#status'), 'spinner'), S.sourcesOf(blk('developer.mozilla.org/x'), 'card')])
    === JSON.stringify([['WAI-ARIA APG Button', 'HTML-AAM'], ['WAI-ARIA APG Dialog (Modal)', 'HTML-AAM'], ['HTML-AAM'], ['WAI-ARIA 1.2'], ['MDN']]));
  const realKB = (await import(new URL('../../../tools/shared/kb-facts.mjs', import.meta.url).href)).componentBlocks(fileURLToPath(new URL('../../../', import.meta.url)));
  ok('accessibility: on the real KB pages every kind cites at least one source, button its own pattern alone, the modal dialog by APG\'s title',
    Object.keys(realKB).every((k) => S.sourcesOf(realKB[k], k).length) && S.sourcesOf(realKB.button, 'button').join('; ') === 'WAI-ARIA APG Button; HTML-AAM' && S.sourcesOf(realKB['modal-dialog'], 'modal-dialog')[0] === 'WAI-ARIA APG Dialog (Modal)');
  ok('accessibility: an `aria-labelledby` Name says what it points at',
    S.sections(subject('5:3', 'Search input', [{ name: 'Value', type: 'TEXT' }]), { ...settings, kinds: { 'Search input': { kind: 'search-input', part: null, name: 'aria-labelledby', states: [] } } }).accessibility.some((l) => l.startsWith('Name: an `aria-labelledby` pointing at the visible label, set in code')));
  ok('accessibility: (negative) no line of a generated section says `KB`',
    !S.sections(subject('5:1', 'Checkbox', [{ name: 'Label', type: 'TEXT' }, { name: 'Checked', type: 'VARIANT', options: ['False', 'True'] }]), settings).accessibility.some((l) => /\bKB\b/.test(l)));
  const search = S.sections(subject('5:2', 'Search input', [{ name: 'Value', type: 'TEXT' }, { name: 'Placeholder', type: 'TEXT' }]), { ...settings, kinds: { 'Search input': { kind: 'search-input', part: null, name: 'aria-label', states: [] } } });
  ok('accessibility: a Component kinds Name `aria-label` says it is set in code, with no gap',
    search.accessibility.some((l) => l.startsWith('Name: an `aria-label` set in code (source: ') && l.includes('design system context')) && !said(search).some((g) => g.includes('which text property')));

  // a kind with a KB page, by the name's slug: each line cites the KB page, and WCAG at the target's level
  const cbProps = [{ name: 'Checked', type: 'VARIANT', options: ['False', 'True', 'Indeterminate'] }, { name: 'Disabled', type: 'BOOLEAN' }, { name: 'Label', type: 'TEXT' }];
  const checkbox = S.sections(subject('1:1', 'Checkbox', cbProps), settings);
  ok('accessibility: a set named as a KB kind gets Element, Name and States lines, each citing the KB page and WCAG 4.1.2; every non-rest value is a state (Indeterminate too)',
    JSON.stringify(checkbox.accessibility) === JSON.stringify([
      'Element: `input[type=checkbox]` (source: WAI-ARIA APG Checkbox; HTML-AAM)',
      'Name: a `label` holding the `Label` text property (source: WAI-ARIA APG Checkbox; HTML-AAM; WCAG 4.1.2)',
      'States: `Checked`=`True` → `checked`; `Checked`=`Indeterminate` → `indeterminate`; `Disabled`=`true` → `disabled` (source: WAI-ARIA APG Checkbox; HTML-AAM; WCAG 4.1.2)',
      'Focus: a visible focus indicator (source: WCAG 2.4.7)'])
    && checkbox.kind === 'checkbox' && /\n## Accessibility\n- Element: /.test('\n' + checkbox.markdown));
  const odd = S.sections(subject('1:1', 'Checkbox', [{ name: 'Checked', type: 'VARIANT', options: ['False', 'True', 'Mixed'] }]), settings);
  ok('accessibility: (negative) a non-rest value the kind takes no state for is a gap, never dropped',
    !odd.accessibility.some((l) => l.includes('Mixed')) && said(odd).some((g) => g.startsWith('accessibility: which state `Checked`=`Mixed` is')));
  ok('accessibility: the role is said only where the element does not have it (a switch on a checkbox input)',
    S.sections(subject('1:3', 'Switch', [{ name: 'Label', type: 'TEXT' }]), settings).accessibility[0] === 'Element: `input[type=checkbox]`, role `switch` (source: WAI-ARIA APG Switch; HTML-AAM)');
  ok('accessibility: Keyboard is left out where the native element answers its keys (Space on a checkbox), listed where it does not (a slider\'s arrows)',
    !checkbox.accessibility.some((l) => l.startsWith('Keyboard:'))
    && S.sections(subject('1:2', 'Slider', [{ name: 'Label', type: 'TEXT' }]), settings).accessibility.some((l) => /^Keyboard: `ArrowRight`, `ArrowUp`.* \(source: WAI-ARIA APG Slider; HTML-AAM; WCAG 2\.1\.1\)$/.test(l)));
  const aaa = S.sections(subject('1:1', 'Checkbox', [{ name: 'Label', type: 'TEXT' }]), { ...settings, a11yTarget: 'WCAG 2.2 AAA' });
  const levelA = S.sections(subject('1:1', 'Checkbox', [{ name: 'Label', type: 'TEXT' }]), { ...settings, a11yTarget: 'WCAG 2.2 A' });
  ok('accessibility: the target decides the criteria cited: AAA adds 2.4.13, A drops the AA focus line',
    aaa.accessibility.includes('Focus: a visible focus indicator (source: WCAG 2.4.7; WCAG 2.4.13)') && !levelA.accessibility.some((l) => l.startsWith('Focus:')));
  const noLevel = S.sections(subject('1:1', 'Checkbox', [{ name: 'Label', type: 'TEXT' }]), { ...settings, a11yTarget: 'the house policy' });
  ok('accessibility: a target with no WCAG level is an assisted value, named, and never a gap',
    JSON.stringify(noLevel.unstated.assisted) === '{"WCAG level":["the house policy"]}' && !noLevel.unstated.gaps.some((g) => /WCAG/.test(g.why)) && !('WCAG level' in aaa.unstated.assisted));
  const tabs = (part) => S.sections(subject('6:1', 'Tabs', [{ name: 'Label', type: 'TEXT' }]), { ...settings, kinds: { Tabs: { kind: 'tabs', part, name: null, states: [] } } }).unstated.assisted;
  ok('accessibility: a KB part taken by rule is assisted, named; a recorded one is not', JSON.stringify(tabs(null)) === '{"part":["tabs > tab"]}' && JSON.stringify(tabs('tab')) === '{}');
  ok('accessibility: settingsFrom reads a11yTarget and pointerStates from TOKENS, where projects.cjs settings prints them, and only there',
    S.settingsFrom({ K: { TOKENS: { stateAxis: 'State', a11yTarget: 'WCAG 2.2 AAA', pointerStates: ['Hover'] } } }).a11yTarget === 'WCAG 2.2 AAA'
    && JSON.stringify(S.settingsFrom({ K: { TOKENS: { pointerStates: ['Hover'] } } }).pointerStates) === '["Hover"]'
    && !('a11yTarget' in S.settingsFrom({ K: { TOKENS: {}, a11yTarget: 'WCAG 2.2 AAA' } })));

  // a part that takes no focus: no Keyboard, no Focus, no state gaps, though the set has a state axis
  for (const name of ['Badge', 'Spinner', 'Tooltip', 'Card']) {
    const r = S.sections(subject('4:1', name, [{ name: 'State', type: 'VARIANT', options: ['Rest', 'Selected'] }, { name: 'Disabled', type: 'BOOLEAN' }]), settings);
    ok('accessibility: (negative) ' + name + ', a part that takes no focus, gets no Keyboard, Focus or States line and no state gap',
      !r.accessibility.some((l) => /^(Keyboard|Focus|States):/.test(l)) && !said(r).some((g) => /which state/.test(g)));
  }

  // a set whose name is no KB page, mapped in the context document; a variant mapped to an aria state
  const iconProps = [{ name: 'Selected', type: 'VARIANT', options: ['False', 'True'] }, { name: 'State', type: 'VARIANT', options: ['Rest', 'Hover', 'Disabled'] }];
  const icon = S.sections(subject('2:1', 'Icon button', iconProps), { ...settings, kinds });
  ok('accessibility: a set mapped in Component kinds takes that kind; a variant the table maps is that aria state; no text names it by aria',
    JSON.stringify(icon.accessibility) === JSON.stringify([
      'Element: `button` (source: WAI-ARIA APG Button; HTML-AAM)',
      'Name: `aria-labelledby` or `aria-label`, as it shows no text (source: WAI-ARIA APG Button; HTML-AAM; WCAG 4.1.2)',
      'States: `Selected`=`True` → `aria-pressed="true"`; `State`=`Disabled` → `disabled` (source: WAI-ARIA APG Button; HTML-AAM; design system context; WCAG 4.1.2)',
      'Focus: a visible focus indicator (source: WCAG 2.4.7)']));
  ok('accessibility: the project\'s Component kinds row outranks the name: a set named Checkbox mapped to switch is a switch',
    S.sections(subject('1:1', 'Checkbox', [{ name: 'Label', type: 'TEXT' }]), { ...settings, kinds }).kind === 'switch');
  const both = S.sections(subject('2:3', 'Button', [{ name: 'Disabled', type: 'BOOLEAN' }, { name: 'State', type: 'VARIANT', options: ['Rest', 'Hover', 'Disabled'] }, { name: 'Label', type: 'TEXT' }]), settings);
  ok('accessibility: one entry per attribute: a Disabled boolean and State=Disabled both set `disabled`, said once',
    both.accessibility.includes('States: `Disabled`=`true` or `State`=`Disabled` → `disabled` (source: WAI-ARIA APG Button; HTML-AAM; WCAG 4.1.2)'));
  const pressed = (pointerStates) => S.sections(subject('2:4', 'Button', [{ name: 'State', type: 'VARIANT', options: ['Rest', 'Hover', 'Pressed'] }, { name: 'Label', type: 'TEXT' }]), { ...settings, pointerStates });
  ok('accessibility: a state-axis option code supplies (pointerStates) is no state; one not named there is a gap, never aria-pressed',
    !said(pressed(['Hover', 'Pressed'])).some((g) => /which state/.test(g)) && said(pressed(null)).some((g) => g.startsWith('accessibility: which state `State`=`Pressed` is'))
    && !pressed(null).accessibility.some((l) => l.includes('aria-pressed')));
  const offMap = (attr) => S.sections(subject('2:1', 'Icon button', iconProps.slice(0, 1)), { ...settings, kinds: { 'Icon button': { kind: 'button', part: null, name: null, states: [{ prop: 'Selected', value: 'True', attr: 'aria-pressed' }, { prop: 'Selected', value: 'False', attr }] } } });
  ok('accessibility: a bare attribute beside a false value is a gap asking for its value; given one, it is written',
    !offMap('aria-pressed').accessibility.some((l) => l.includes('`Selected`=`False`')) && said(offMap('aria-pressed')).some((g) => /bare `aria-pressed`/.test(g))
    && offMap('aria-pressed=false').accessibility.some((l) => l.includes('`Selected`=`False` → `aria-pressed="false"`')));
  const unmapped = S.sections(subject('2:1', 'Icon button', iconProps), { ...settings, kinds: { 'Icon button': { kind: 'button', part: null, name: null, states: [] } } });
  ok('accessibility: (negative) unmapped, a state name the KB\'s kind does not take is a gap naming what it takes, never a guess',
    !unmapped.accessibility.some((l) => l.includes('Selected')) && said(unmapped).some((g) => /which state `Selected`=`True` is: the KB's button takes .*`aria-pressed`/.test(g)));
  const noMap = await plantedSections('for (const entry of entries) {', 'for (const entry of []) {');
  ok('accessibility: (planted) without the table\'s mapping the Selected state is lost',
    !noMap.sections(subject('2:1', 'Icon button', iconProps), { ...settings, kinds }).accessibility.some((l) => l.includes('aria-pressed')));
  const toggle = S.sections(subject('2:2', 'Toggle', [{ name: 'Label', type: 'TEXT' }, { name: 'Hint', type: 'TEXT' }]), { ...settings, kinds });
  ok('accessibility: the table\'s Name picks the text property among several', toggle.accessibility.includes('Name: a `label` holding the `Label` text property (source: WAI-ARIA APG Switch; HTML-AAM; design system context; WCAG 4.1.2)'));

  // the KB pages: absent, no section and a gap; present and broken, thrown
  const root = mkdtempSync(join(tmpdir(), 'kb-root-'));
  const atRoot = await plantedSections("new URL('../../../', import.meta.url)", JSON.stringify('file://' + root + '/'));
  ok('accessibility: with no KB pages beside the script, no section and a gap naming them',
    said(atRoot.sections(subject('1:1', 'Checkbox', cbProps), settings)).some((g) => /component pages .* are not beside this script/.test(g)));
  const root2 = mkdtempSync(join(tmpdir(), 'kb-root-'));
  const comps = join(root2, 'knowledge/ui/components');
  spawnSync('mkdir', ['-p', comps]);
  writeFileSync(join(comps, 'button.md'), '# Button\n\n```kb-facts\n{ not json\n```\n');
  const broken = await plantedSections("new URL('../../../', import.meta.url)", JSON.stringify('file://' + root2 + '/'));
  assert.throws(() => broken.sections(subject('1:1', 'Button', []), settings), /JSON/);
  ok('accessibility: (negative) a KB page that does not parse is thrown, never read as no pages', true);
  rmSync(root, { recursive: true, force: true }); rmSync(root2, { recursive: true, force: true });

  // an unknown kind: a gap, never lines
  const stated = [{ name: 'State', type: 'VARIANT', options: ['Rest', 'Hover'] }];
  const tree = S.sections(subject('3:1', 'Color picker', stated), { ...settings, kinds });
  const loose = S.sections(subject('3:2', 'Rating', stated), settings);
  ok('accessibility: a kind the KB has no page for is a KB gap to research in primary sources and file, with no lines',
    tree.accessibility.length === 0 && tree.kind === null && said(tree).some((g) => /KB gap, no page for kind `color-picker`.*APG, HTML-AAM, WCAG 2\.2.*"no source".*draft kb-facts block/.test(g)));
  ok('accessibility: an interactive set with no kind at all asks for a Component kinds row; a static one says nothing',
    said(loose).some((g) => g.startsWith('accessibility: no KB kind for `Rating`')) && !said(S.sections(subject('3:3', 'Rating', []), settings)).some((g) => g.startsWith('accessibility')));
  const silent = await plantedSections("if (row && row.kind) gap(", "if (false) gap(");
  ok('accessibility: (planted) without the KB-gap line the unknown kind passes silently', !said(silent.sections(subject('3:1', 'Color picker', stated), { ...settings, kinds })).some((g) => g.includes('KB gap, no page')));

  // --check holds the Accessibility lines verbatim, on the CLI with --context
  const dir = mkdtempSync(join(tmpdir(), 'sections-a11y-'));
  writeFileSync(join(dir, 'c.json'), JSON.stringify([subject('2:1', 'Icon button', iconProps)]));
  writeFileSync(join(dir, 'context.md'), kindsDoc);
  const base = ['--composition', join(dir, 'c.json'), '--context', join(dir, 'context.md')];
  const [gen] = JSON.parse(spawnSync('node', [SECTIONS, ...base], { encoding: 'utf8' }).stdout);
  ok('accessibility: the CLI reads Component kinds from --context', JSON.stringify(gen.accessibility) === JSON.stringify(S.sections(subject('2:1', 'Icon button', iconProps), { kinds }).accessibility) && gen.accessibility.some((l) => l.includes('aria-pressed')));
  const md = 'An icon button.\n\n' + gen.markdown;
  writeFileSync(join(dir, 'good.json'), JSON.stringify({ '2:1': md }));
  writeFileSync(join(dir, 'bad.json'), JSON.stringify({ '2:1': md.replace('→ `aria-pressed="true"`', '→ `aria-selected="true"`') }));
  const good = spawnSync('node', [SECTIONS, ...base, '--check', join(dir, 'good.json')], { encoding: 'utf8' });
  const bad = spawnSync('node', [SECTIONS, ...base, '--check', join(dir, 'bad.json')], { encoding: 'utf8' });
  ok('accessibility: --check passes the lines as generated and names a reworded Accessibility line (exit 1)',
    good.status === 0 && bad.status === 1 && /missing or reworded: Icon button — Accessibility: States: `Selected`=`True` → `aria-pressed="true"`/.test(bad.stdout));
  const blind = await plantedSections("['Accessibility', generated.accessibility || []], ", '');
  ok('accessibility: (planted) a check that skips the section passes the reworded line', blind.check(md.replace('aria-pressed', 'aria-selected'), gen).length === 0);
  rmSync(dir, { recursive: true, force: true });
  rmSync(plantDir, { recursive: true, force: true });
}

console.log(`${n}/${n} passed`);
