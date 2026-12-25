#!/usr/bin/env node
// tools/system-mcp/validate.mjs: generated code held to the tokens and a contract.
import assert from 'node:assert/strict';
import { coloursUnread, validate, unwaived, pageNamed, contractFor } from './validate.mjs';

let n = 0;
const ok = (name, cond) => { n++; assert.ok(cond, name); console.log('ok', name); };
// (a name's contract as both callers take it: the page is found first, and its answer says which set)
const heldBy = (data, name) => { const components = data.components.map((c) => ({ path: c.folder, ...c })); return contractFor({ ...data, components }, pageNamed([{ ...data, sets: components }], name)); };
const tokens = { collections: { Semantic: { modes: ['Light'], values: { Light: { 'Color/Text/Feedback/Danger/primary': '#5e0007', 'Color/Background/Neutral/secondary': '#eeeeee' } } } } };
const chip = { props: { feedback: { type: 'enum', values: ['neutral', 'danger'] } } };
const code = `<Chip feedback="success" />
.chip { color: #5e0007; background: #123456; border-color: var(--color-background-neutral-tertiary); padding: var(--mui-spacing); }
const t = 'Color/Text/Feedback/Danger/primary', u = 'Color/Text/Nope';`;
const f = validate(code, tokens, chip);
ok('a raw colour a token holds names that token; one no token holds is said', f.some((x) => x.found === '#5e0007' && x.use === 'Color/Text/Feedback/Danger/primary') && f.some((x) => x.found === '#123456' && !x.use));
ok("a token or a variable named from one that the library lacks is a finding; a framework's own variable is not ours", f.some((x) => x.found === 'Color/Text/Nope') && f.some((x) => x.found === 'var(--color-background-neutral-tertiary)') && !f.some((x) => /mui-spacing/.test(x.found)) && !f.some((x) => x.found === 'Color/Text/Feedback/Danger/primary'));
ok("a contract prop given a value the contract does not have, with the values it does", f.some((x) => x.kind === 'value not in the contract' && x.found === 'feedback="success"' && x.use === 'neutral | danger'));
ok('clean code is clean', !validate('<Chip feedback="danger" />\nconst c = "Color/Text/Feedback/Danger/primary";', tokens, chip).length);
{
  const lib = ['Button', 'Checkbox', 'Text input'];
  const g = validate(`<button onClick={go}>Save</button>\n<input type="checkbox" />\n<input value={v} />\n<select />\n<Button>Ok</Button>`, tokens, null, lib);
  ok('a raw element the library has a component for names it; one it has none for, and its own components, are left alone',
    g.some((x) => x.found === '<button>' && x.use === 'Button') && g.some((x) => x.found === '<input type="checkbox">' && x.use === 'Checkbox')
    && g.some((x) => x.found === '<input>' && x.use === 'Text input') && !g.some((x) => /select/.test(x.found)) && g.length === 3);
}
ok('a comment line and a fully transparent colour are not findings', !validate(' * Forwarded to the underlying `<button>`.\n// #5e0007\nconst s = { boxShadow: "0 2px 4px 0 rgba(0,0,0,0)" };', tokens, null, ['Button']).length);
{
  // another library's families, in its own words: held to its tokens, and the first library's words are not its
  const own = { collections: { Theme: { modes: ['m'], values: { m: { 'Colour/Surface/raised': '#ffffff', 'Gap/xs': 4 } } } } };
  const h = validate('const a = "Colour/Surface/sunken";\nconst b = "var(--colour-surface-raised) var(--gap-xl) var(--color-text-x)";', own);
  ok("a library's own families are what is held, whatever it calls them", h.some((x) => x.found === 'Colour/Surface/sunken') && h.some((x) => x.found === 'var(--gap-xl)')
    && !h.some((x) => /colour-surface-raised|color-text-x/.test(x.found)) && h.length === 2);
}
{
  // a raw colour is held to what each token is at rest, every collection in its own default
  const t = { collections: { Hues: { id: 'C:Hues', modes: ['Dark', 'Light'], defaultMode: 'Dark', values: { Dark: { ink: '#101010' }, Light: { ink: '#fefefe' } }, alias: {}, aliasTo: {} },
      Part: { id: 'C:Part', modes: ['Light', 'Dark'], defaultMode: 'Light', values: { Light: { 'Part/x': '#fefefe' }, Dark: { 'Part/x': '#101010' } }, alias: { Light: { 'Part/x': 'ink' }, Dark: { 'Part/x': 'ink' } }, aliasTo: Object.fromEntries(['Light', 'Dark'].map((m) => [m, { 'Part/x': { id: 'v', collection: 'Hues', collectionId: 'C:Hues', modeId: '1:0', modes: 2, further: [] } }])) } } };
  delete t.collections.Hues.values.Light.ink;
  t.collections = { Part: t.collections.Part, Hues: t.collections.Hues }; // (the first token of a colour is the one named)
  const uses = (hex) => validate(`const a = "${hex}";`, t).map((f) => f.use || '').join();
  ok('a raw colour is held to a token\'s value at rest, never to the one in the mode its own default is named after', /Part\/x/.test(uses('#101010')) && coloursUnread(t) === null, JSON.stringify([uses('#101010'), coloursUnread(t)]));
}
{
  // a token only a later mode holds is the library's too
  const late = { collections: { Theme: { modes: ['a', 'b'], values: { a: { 'Ink/x': '#111111' }, b: { 'Ink/x': '#111111', 'Ink/late': '#222222' } } } } };
  ok('a token a later mode alone holds is known', !validate('const a = "Ink/late"; const b = "var(--ink-late)";', late).length && validate('const a = "Ink/none";', late).length === 1);
}
{
  // a copy and a lookalike import: the next library release reaches neither
  const lib = ['Button', 'Text input', 'Dialog'];
  const code = `import { Button, TextInput as Field } from './local/ui';\nimport Dialog from '@/design-system/dialog/dialog';\nimport { Icon } from './icons';\nfunction Button() {}\nconst TextInput = () => null;\nconst Card = () => null;`;
  const g = validate(code, tokens, null, lib, { from: ['@/design-system/'] });
  ok("a library component imported from outside the system is said, with where it comes from; the system's own, and a component the library lacks, are not",
    g.some((x) => x.kind === 'component not from the system' && x.found === "Button from './local/ui'") && g.some((x) => x.found === "TextInput from './local/ui'")
    && !g.some((x) => /Dialog|Icon/.test(x.found)) && g.filter((x) => x.kind === 'component not from the system').length === 2);
  ok('a library component defined in the code is a copy, said with or without `from`; a component the library lacks is not',
    validate(code, tokens, null, lib).filter((x) => x.kind === 'component copied').map((x) => x.found).join() === 'Button,TextInput'
    && !validate(code, tokens, null, lib).some((x) => x.kind === 'component not from the system'));
}
{
  const lib = ['Button', 'Text input', 'Link'];
  const code = `import {\n  Card,\n  Button,\n} from './local';\nimport { Local as TextInput } from '../x';\nexport { Link } from './y';\nimport { Button as B } from '@/design-system';\nimport type { Button as T } from './types';\nimport { type Link as L } from './types';`;
  const g = validate(code, tokens, null, lib, { from: ['@/design-system/'] }).map((x) => `${x.found}@${x.line}`);
  ok("an import wrapped over lines, either side of an alias and a re-export are read; the system's barrel and type-only imports are not findings",
    g.join() === "Button from './local'@1,TextInput from '../x'@5,Link from './y'@6");
}
ok('a hidden input is no field: it is not a raw element', !validate('<input type="hidden" name="id" value={id} />', tokens, null, ['Text input']).length);
{
  // the command, as project-check's gate runs it: a built site's api folder, several files, findings as data
  const { spawnSync } = await import('node:child_process');
  const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'validate-')), a = path.join(dir, 'a.css'), b = path.join(dir, 'b.css');
  fs.writeFileSync(a, '.x { color: #123456; }'); fs.writeFileSync(b, '.y { color: transparent; }');
  const here = path.dirname(new URL(import.meta.url).pathname);
  const r = spawnSync(process.execPath, [path.join(here, 'validate.mjs'), a, b, '--api', path.join(here, 'fixtures/site/api'), '--json'], { encoding: 'utf8' });
  fs.writeFileSync(a, Array.from({ length: 1500 }, (_, i) => `.x { color: #${(0x123456 + i).toString(16)}; }`).join('\n'));
  const long = spawnSync(process.execPath, [path.join(here, 'validate.mjs'), a, '--api', path.join(here, 'fixtures/site/api'), '--json'], { encoding: 'utf8', maxBuffer: 1 << 26 });
  let all = []; try { all = JSON.parse(long.stdout); } catch { /* said below */ }
  ok('findings past what a pipe takes at once reach their reader whole', long.stdout.length > 65536 && all.length === 1500);
  fs.rmSync(dir, { recursive: true, force: true });
  const out = JSON.parse(r.stdout);
  ok('--api and --json: each finding carries its file, and the exit says there was one', r.status === 1 && out.length === 1 && out[0].file === a && out[0].found === '#123456');
}
{
  const found = [{ file: 'src/a.css', found: '#fff' }, { file: 'src/b.css', found: '#fff' }, { file: 'src/a.css', found: '#ffffff' }];
  const left = unwaived(found, [{ scope: '`validate`', key: 'src/a.css keeps #fff for the print sheet.' }, { scope: 'tokens', key: 'src/b.css #fff' }], (f) => f.file);
  ok('a §6 ruling scoped validate waives only the finding it names whole: its file and what was found; another scope waives nothing',
    left.length === 2 && left.every((f) => !(f.file === 'src/a.css' && f.found === '#fff')));
}
{
  const sets = (folders) => Object.entries(folders).map(([name, folder]) => ({ name, folder })), page = { title: 'Dialog', components: sets({ 'Dialog': 'dialog', '_Dialog - Item': 'dialog-item', 'Dialog foot': 'dialog-foot' }), contracts: { 'dialog-item': { a: 1 }, dialog: { b: 1 } } };
  const of = (name) => heldBy(page, name);
  ok('a set is held to its own contract, its page\'s name to the page\'s, and one without says so', of('_dialog - item').key === 'dialog-item' && of('Dialog').key === 'dialog' && of('dial').key === 'dialog'
    && of('Dialog foot').contract === null && /Dialog foot has no contract of its own; its page has dialog-item, dialog/.test(of('Dialog foot').why) && /Dialog has no contract/.test(heldBy({ ...page, contracts: undefined }, 'Dialog').why));
  // (a folder is not its set's name: a second set of the same words gets one of its own, a phone's carries its platform)
  const twins = { title: 'Button', components: sets({ '.Button': 'button', 'Button': 'button-ff00aa' }), contracts: { button: {}, 'button-ff00aa': {} } };
  const phone = { title: 'Button', components: sets({ 'Button': 'ios-button', 'Button group': 'ios-button-group' }), contracts: { 'ios-button': {}, 'ios-button-group': {} } };
  const held = [[twins, 'Button'], [twins, 'button'], [twins, '.Button'], [phone, 'Button'], [phone, 'button group']].map(([p, name]) => heldBy(p, name).key);
  ok('a set is found by its folder, its exact name first', held.join() === 'button-ff00aa,button-ff00aa,button,ios-button,ios-button-group', held.join());
  // (two sets of a page can share a path, named apart by the groups before it)
  const bars = [['Flat/Search bar', 'search-bar'], ['On-scroll/Search bar', 'search-bar-ff']].map(([name, folder]) => ({ name, folder, path: 'bars/search-bar' }));
  ok('two sets of one path are told apart by their names', contractFor({ title: 'Bars', components: bars, contracts: { 'search-bar': {}, 'search-bar-ff': {} } }, pageNamed([{ slug: 'bars', title: 'Bars', sets: bars }], 'on-scroll/search bar')).key === 'search-bar-ff');
  const unsure = heldBy({ ...twins, components: sets({ '.Button': 'button', '_Button': 'button-ff00aa' }) }, 'button');
  ok('a name two sets share is said, never the first of them', !unsure.contract && /names \.Button \(folder:button\) and _Button \(folder:button-ff00aa\)/.test(unsure.why), JSON.stringify(unsure));
}
{
  const raw = validate('a { color: hsl(210 40% 50%); background: oklch(0.7 0.1 200); fill: hsl(var(--brand)); stroke: hsl(0 0% 0% / 0); outline-color: rgba(var(--blue-5), .5) } const c = color("x1") + lab(5, 2);', { collections: {} });
  ok('a colour written in any CSS function is raw, one made of a variable or fully clear is not', raw.map((x) => x.found).join() === 'hsl(210 40% 50%),oklch(0.7 0.1 200)', JSON.stringify(raw));
}
{
  const said = (css) => validate(css, { collections: { C: { modes: ['m'], values: { m: { 'Color/red': '#c4050d' } } } } }).map((x) => x.found + (x.use ? `=${x.use}` : '')).join('|');
  ok('percentages, none, capitals and a black in commas are raw colours; a call CSS cannot read, and one of parts, are not',
    said('a{b:rgb(77% 5% 13%);c:hsl(none 0% 50%);d:RGB(196 5 13);e:hsl(0, 0%, 0%);f:hsla(0, 0%, 0%, 0%)}') === 'rgb(77% 5% 13%)|hsl(none 0% 50%)|RGB(196 5 13)=Color/red|hsl(0, 0%, 0%)'
    && said('hsl(210, 0.5, 0.5); rgb(from red r g b); rgba($brand, .5); rgb(${r}, 1, 2); hsl(0 0% 0% / none)') === '' && said('rgba(#c4050d, .5)') === '#c4050d=Color/red', said('hsl(210, 0.5, 0.5); rgb(from red r g b); rgba(#c4050d, .5)'));
  ok('a link to an id of five or seven hex letters is no colour', said('<a href="#added">#12345</a> #abcdef0') === '');
  { const p = { slug: 'dialog', title: 'Dialog', components: [{ name: 'Dialog', folder: 'dialog' }, { name: 'Dialog foot', folder: 'dialog-foot' }], contracts: { dialog: {}, 'dialog-foot': {} } };
    ok('part of a set name finds that set, never its page main one', ['foot', 'dial', 'dialog'].map((n) => heldBy(p, n).key).join() === 'dialog-foot,dialog,dialog');
    ok('a page asked for by its slug in any case gives its main set, never one holding the word', heldBy({ slug: 'modal', title: 'Overlay', components: [{ name: 'Overlay', folder: 'overlay' }, { name: 'Modal foot', folder: 'modal-foot' }], contracts: { overlay: {}, 'modal-foot': {} } }, ' Modal').key === 'overlay');
    // (one comparison of a name, pageNamed's: a second one found another set by the words the name shares with it)
    const held = (title, sets, name) => heldBy({ slug: title.toLowerCase(), title, components: sets.map(([n, folder]) => ({ name: n, folder })), contracts: Object.fromEntries(sets.map(([, folder]) => [folder, {}])) }, name).key;
    ok('a set is the one its page was found by: its marks count, and a page named gives its main set', [held('List', [['Item', 'item'], ['_Dialog - Item', 'dialog-item']], '- Item'), heldBy({ slug: 'modal', title: 'Overlay', components: [{ name: 'Overlay', folder: 'overlay' }, { name: '.Modal', folder: 'modal' }], contracts: { overlay: {}, modal: {} } }, 'modal').key,
      held('Actions', [['Button', 'button'], ['.Button', 'button-ff']], ' Button')].join() === 'dialog-item,overlay,button'); }
  { const at = Date.now(); validate(`export default /*${'x'.repeat(4000)}*/ Foo`, { collections: {} }, null, ['Button'], { from: ['@/ds/'] });
    ok('a long comment inside an export is read in step with its length', Date.now() - at < 1000, `${Date.now() - at} ms`); }
  const pages = [['menu', 'Menu', 'Item', 'menu-item'], ['list', 'List', 'Item', 'list-item'], ['toast', 'Toast', 'item', 'toast-item']].map(([slug, title, name, folder]) => ({ slug, title, sets: [{ name: title, folder: slug }, { name, folder }] }));
  const at = (name) => pageNamed(pages, name).page?.slug, why = (name) => pageNamed(pages, name).why || '';
  ok('a set name two pages hold is said with the folders that tell them apart, never the first page', !at('Item') && /2 pages: Menu \(folder:menu-item\), List \(folder:list-item\)/.test(why('Item')) && /3 pages/.test(why('ITEM')) && /on 3 pages/.test(why('t')), why('Item') + why('ITEM') + why('t'));
  ok('a folder, an exact spelling, a title and a lone part of a name each find their page', at('folder:list-item') === 'list' && at('item') === 'toast' && at('Menu') === 'menu' && at('oas') === 'toast' && /No component matches "nope"/.test(why('nope')));
  { const lib = [['text-input', 'Text input', []], ['tabs', 'Tabs', ['Tab item', 'Tab item label']], ['navigation', 'Navigation', ['Nav item', 'Tab bar']], ['toolbar', 'Toolbar', ['Tabbar']]].map(([slug, title, sets]) => ({ slug, title, sets: sets.map((name) => ({ name, folder: `${slug}-${name.toLowerCase().replace(/ /g, '-')}` })) }));
    const by = (name) => { const r = pageNamed(lib, name); return r.page ? [r.page.slug, ...(r.sets || []).map((s) => s.name)].join(':') : r.why; };
    ok('a name as code writes it finds its page or its set, and one two pages answer to is said', [by('TextInput'), by('textInput'), by('text_input'), by('TabItem')].join() === 'text-input,text-input,text-input,tabs:Tab item' && by('Tabbar') === 'toolbar:Tabbar' && /on 2 pages: Navigation \(folder:navigation-tab-bar\), Toolbar \(folder:toolbar-tabbar\)/.test(by('Tab_Bar')), by('TabItem') + by('Tab_Bar'));
    lib.push({ slug: 'menu', title: 'Menu', sets: [{ name: 'Menu text_input helper', folder: 'menu-helper' }, { name: '.Glyph', folder: 'menu-glyph', private: true }, { name: 'MenuRow', folder: 'menu-row', private: true }] }, { slug: 'icon', title: 'Icon', sets: [{ name: 'Glyph set', folder: 'icon-glyph' }, { name: 'MenuRow set', folder: 'icon-row' }] }, { slug: 'cafe', title: 'Cafe\u0301 list', sets: [] }, { slug: 'input', title: 'हिन्दी इनपुट', sets: [{ name: 'Text-Input', folder: 'input-text' }] });
    ok('a code name goes before a part of a name and a page before a set, and a capital inside a word hides no second page', by('text_input') === 'text-input' && by('TextInput') === 'text-input' && /on 2 pages/.test(by('TabBar')) && /on 2 pages/.test(by('Glyph')) && by('menuRow') === 'menu:MenuRow', [by('text_input'), by('TabBar'), by('Glyph')].join());
    ok('a code name in any script, composed or not, finds its page, and marks alone find nothing', [by('Caf\u00e9List'), by('हिन्दीइनपुट')].join() === 'cafe,input' && /No component matches/.test(by('--')), [by('Caf\u00e9List'), by('हिन्दीइनपुट'), by('--')].join()); }
  { const kinds = (code, lib) => validate(code, { collections: {} }, null, lib, { from: ['@/ds/'] }).map((f) => `${f.kind}:${f.found.split(' ')[0]}`).join();
    const lib = ['QR code', 'URL input', 'Búsqueda rápida', 'Button', 'QR', 'TAB', 'Tab'];
    ok('a copy or a wrong import is found however code capitalises the name, and a constant is none', kinds("function QrCode() {}\nconst BúsquedaRápida = 1;\nconst BUTTON = 1;\nconst QR = 1;\nconst TAB = 1;\nconst Tab = 1;\nimport { UrlInput, button } from './x';\nimport BúsquedaRápida from './y';", lib) === 'component copied:QrCode,component copied:BúsquedaRápida,component copied:QR,component copied:TAB,component copied:Tab,component not from the system:UrlInput,component not from the system:BúsquedaRápida', kinds("function QrCode() {}\nconst BUTTON = 1;", lib));
    const uses = (code, lib) => validate(code, { collections: {} }, null, lib).map((f) => f.use).join();
    ok('of two library names of one key the one spelled so is said, else both', uses('const TAB = 1;\nconst Tab = 1;', ['Tab', 'TAB']) === 'TAB,Tab' && uses('<button>', ['Button', 'BUTTON']) === 'Button' && uses('const TextInput = 1;', ['Text input', 'Text-Input']) === 'Text input or Text-Input', uses('const TAB = 1;\nconst Tab = 1;\n<button>', ['Tab', 'TAB', 'Button', 'BUTTON'])); }
  const twins = { title: 'Search bar', components: ['search-bar', 'search-bar-ff'].map((folder) => ({ name: 'Search bar', path: 'bars/search-bar', folder })), contracts: { 'search-bar': {}, 'search-bar-ff': {} } };
  ok('two sets of one name and path are told apart by their folders', heldBy(twins, 'folder:search-bar-ff').key === 'search-bar-ff' && heldBy(twins, 'folder:search-bar').key === 'search-bar');
  ok('a folder finds its own contract on the page', heldBy({ title: 'List', components: [{ name: 'Item', folder: 'list-item' }, { name: 'Item', folder: 'list-item-ff' }], contracts: { 'list-item': {}, 'list-item-ff': {} } }, 'folder:list-item-ff').key === 'list-item-ff');
}
ok('a commented-out import is not read; a live one after a block comment keeps its line',
  validate("// import { Button } from './old-button';\n/*\nimport { Button } from './old';\n*/\nimport { Button } from '@/design-system/button';", { collections: {} }, null, ['Button'], { from: ['@/design-system/'] }).length === 0
  && validate("/* a\nb */\nimport { Button } from './old';", { collections: {} }, null, ['Button'], { from: ['@/design-system/'] })[0].line === 3);
{
  const V = (code) => validate(code, { collections: {} }, null, ['Button'], { from: ['@/design-system/'] });
  ok('a /* inside a string or a line comment opens no comment, and a blank line before a comment keeps the line count',
    V("const g = 'src/*.css';\nimport { Button } from './old';\n/** doc */").length === 1
    && V("// files like a/*.ts\nimport { Button } from './old';\n/** doc */").length === 1
    && V("\n\n// x\nimport { Button } from './old';")[0].line === 4
    && V("const u = 'https://x.dev/a';\nimport { Button } from './old';").length === 1
    && V("const r = /`/g;\n// import { Button } from './old';\nconst y = `z`;").length === 0);
}
// a token that points into a collection of several modes is read there, never as the one value stored beside it (report ccaf5c15)
{ // (2026-12-24, a review: a raw colour was held to a collection's first mode, whatever its default)
  const at = (more) => ({ collections: { Theme: { modes: ['Dark', 'Light'], values: { Dark: { 'Ink/a': '#000000' }, Light: { 'Ink/b': '#ffffff', 'Ink/a': '#ffffff' } }, ...more } } }), use = (t, code) => validate(code, t).map((x) => x.use || null);
  ok('a raw colour is held to the default mode, wherever it stands in the list', use(at({ defaultMode: 'Light' }), 'a { color: #ffffff; }')[0] !== null && use(at({ defaultMode: 'Light' }), 'a { color: #000000; }')[0] === null);
  ok('…and to the first where a snapshot states none', use(at({}), 'a { color: #000000; }')[0] === 'Ink/a');
  const away = { modes: ['Dark', 'Light'], values: { Dark: { x: '#000000' }, Light: { x: '#ffffff' } }, alias: { Light: { x: 'y' } }, aliasTo: { Light: { x: { id: 'v', collection: 'Gone', modes: 2 } } } };
  ok('a colour not known in the default mode is counted, one not known in another is not', /^1 of 1 colour/.test(coloursUnread({ collections: { A: { ...away, defaultMode: 'Light' } } }) || '') && coloursUnread({ collections: { A: { ...away, defaultMode: 'Dark' } } }) === null);
}
{ const t = { collections: { Part: { id: 'C:Part', modes: ['Light'], defaultMode: 'Light', values: { Light: { 'Part/x': '#efefef' } }, alias: { Light: { 'Part/x': 'Theme/x' } }, aliasTo: { Light: { 'Part/x': { id: 'v', collection: 'Theme', collectionId: 'C:Theme', modeId: '1:0', modes: 2 } } } }, Theme: { id: 'C:Theme', modes: ['Dark', 'Light'], defaultMode: 'Dark', values: { Dark: { 'Theme/x': '#101010' }, Light: { 'Theme/x': '#efefef' } }, alias: {}, aliasTo: {} } } }, use = (hex) => validate(`a { color: ${hex}; }`, t).find((f) => f.kind === 'raw colour');
  ok('a raw colour is named by a pointed token at its value, never the stored one of another mode', JSON.stringify([use('#101010').use, 'use' in use('#efefef')]) === '["Part/x",false]'); }
console.log(`${n}/${n} passed`);
