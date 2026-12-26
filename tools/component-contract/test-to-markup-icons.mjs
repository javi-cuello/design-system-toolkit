#!/usr/bin/env node
// tools/component-contract/to-markup.mjs: how an icon is written. One of the project's own icon page, a drawing swapped in, and
// one the library does not hold inside a component it does. No browser. test-to-markup.mjs holds the rest.
import { isDeepStrictEqual } from 'node:util';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { toReact, toElement, toSnippet, toParity, DOM, insideOf, unsaidOf, unsaidIn } from './to-markup.mjs';
import { ICONS } from './to-markup-props.mjs';
import { ok, passed } from './fixtures/cases.mjs';

const CLASS = { kind: 'class', prefix: 'ds-', part: '__' }, ELEMENT = { kind: 'element', prefix: 'ds-' }, KIRBY = ELEMENT;

// report 3112f751: an icon of the project's own icon page is drawn through the project's icon component, called as its
// own markup says, by the file paths.icons holds for its set and Size; each fact taken away is a gap, never a guess
{
  const { projectIcons, ICONS, ownIconOf } = await import('./to-markup.mjs');
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'own-icons-')); let n = 0;
  process.on('exit', () => fs.rmSync(temp, { recursive: true, force: true }));
  const made = (o = {}) => {
    const root = path.join(temp, String(n++)), comps = path.join(root, 'components'), icons = path.join(comps, 'icon', 'icons');
    fs.mkdirSync(icons, { recursive: true });
    for (const f of o.files || ['building-2-16.svg', 'building-2-20.svg', 'map-pin-20.svg']) fs.writeFileSync(path.join(icons, f), '<svg/>');
    fs.writeFileSync(path.join(comps, 'icon', 'icon.php'), o.snippet ?? "<?php\n$size = (string)($size ?? '20');\n$name = (string)($name ?? '');\n$file = __DIR__ . '/icons/' . $name . '-' . preg_replace('/\\D/', '', $size) . '.svg';\n?>\n<ds-icon><?= is_file($file) ? file_get_contents($file) : '' ?></ds-icon>\n");
    const tokens = o.tokens || { _meta: { sources: { L: { file: 'UI library', owns: { icons: ['building-2', 'map-pin'], iconPage: '❖ Icon' } } } } };
    return { icons: o.noIcons ? null : icons, components: comps, tokens, naming: KIRBY, framework: 'kirby' };
  };
  const withIcons = (lib, facts) => { const I = projectIcons(facts); if (I) Object.defineProperty(lib, ICONS, { value: I }); return lib; };
  const avatar = { contract: 1, component: 'Avatar', props: { size: { type: 'enum', values: ['sm', 'md'], figmaValues: ['sm', 'md'], default: 'sm', figma: 'Size' } },
    anatomy: { root: { kind: 'container', width: 48, height: 48 }, icon: { kind: 'instance', parent: 'root', component: 'Icon/building-2', key: 'kb2', with: { Size: '16' }, width: 16, height: 16, order: 0 },
      'icon/icon': { kind: 'graphic', parent: 'icon', width: 14, height: 13, background: 'Icon/Neutral/soft', order: 0 },
      image: { kind: 'graphic', parent: 'root', width: 48, height: 48, shape: 'rectangle', constraints: { horizontal: 'scale', vertical: 'scale' }, absolute: { x: 0, y: 0 }, order: 1 } },
    variants: [{ when: { size: 'md' }, set: { 'icon.with': { Size: '20' } } }] };
  const card = { contract: 1, component: 'Card', props: { iconSwap: { type: 'instance', figma: 'Icon swap', swaps: ['icon'] } },
    anatomy: { root: { kind: 'container' }, icon: { kind: 'instance', parent: 'root', component: 'Icon/map-pin', key: 'kmp', with: { Size: '20' }, order: 0 } }, variants: [] };
  const draw = (c, folder, facts) => { const lib = withIcons({ [c.component]: c }, facts); return { k: toSnippet(c, folder, { naming: KIRBY, library: lib }), u: unsaidOf(c, lib), m: toParity(c, folder, { naming: KIRBY, library: lib, framework: 'kirby' }), lib }; };
  const all = draw(avatar, 'avatar', made());
  ok('the project\'s own icon is drawn through its icon component, called as its snippet says, at each variant\'s Size; its glyph boxes and the another-library note gone, its insides the icon component\'s in the mapping',
    all.k.includes("<?php snippet('ds/icon', ['name' => 'building-2', 'size' => ($size === 'md') ? '20' : '16']) ?>") && !/another library's/.test(all.k) && !/data-part="icon-icon"/.test(all.k)
    && /drawn by the project's icon component/.test(JSON.stringify(all.m.layers['Icon > Icon'])) && !all.u.some((x) => x.kind === 'own-icon' || x.kind === 'unread-library'), all.k);
  // (its box kept: from-code reads its size, place and radius back, and a part left out is a row on every leg, 3112f751)
  ok('a shape the design draws nothing in is drawn as its box, its mapping reads it, and what it holds is a line of the gap list, not unsaidOf\'s',
    /data-part="image"/.test(all.k) && /a shape the design draws nothing in[^\n]*drawn as its box/.test(all.k) && !all.u.some((x) => x.at === 'image')
    && typeof all.m.layers.Image === 'string' && /image/.test(all.m.layers.Image), JSON.stringify(all.m.layers.Image) + all.k);
  const none = draw(avatar, 'avatar', made({ noIcons: true }));
  ok('no paths.icons: no icon is taken for the project\'s, no call written, the icon drawn from its layers and said another library\'s',
    projectIcons(made({ noIcons: true })) === null && !/snippet\('ds\/icon'/.test(none.k) && /another library's/.test(none.k) && /data-part="icon-icon"/.test(none.k), none.k);
  const gone = draw(avatar, 'avatar', made({ files: ['building-2-16.svg', 'map-pin-20.svg'] }));
  ok('an icon file paths.icons does not hold: no call written, the gap names the file, as unsaidOf\'s',
    !/snippet\('ds\/icon'/.test(gone.k) && gone.u.some((x) => x.at === 'icon' && x.kind === 'own-icon' && /no building-2-20\.svg in paths\.icons/.test(x.why)) && /no building-2-20\.svg in paths\.icons/.test(gone.k) && !/another library's/.test(gone.k), gone.k);
  const mute = draw(avatar, 'avatar', made({ snippet: "<?php\n?>\n<ds-icon></ds-icon>\n" }));
  ok('an icon component whose markup says no call: none written, said as unsaidOf\'s gap, never a call guessed by its name',
    !/snippet\('ds\/icon'/.test(mute.k) && mute.u.some((x) => x.kind === 'own-icon' && /how it is called is not known/.test(x.why)) && ownIconOf(avatar, 'icon', mute.lib).why, mute.k);
  const cd = draw(card, 'card', made());
  ok('an icon a prop swaps, its default the project\'s own: the set\'s name its default, the caller\'s glyph drawn through the icon component, no unread-library gap',
    /\$iconSwap = \$iconSwap \?\? 'map-pin';/.test(cd.k) && cd.k.includes("<?php snippet('ds/icon', ['name' => $iconSwap, 'size' => '20']) ?>") && !cd.u.some((x) => x.kind === 'unread-library') && !/a library the project does not read/.test(cd.k), cd.k);
  const cdNone = draw(card, 'card', made({ noIcons: true }));
  ok('and with no paths.icons, that prop\'s icon stays a mark of the component\'s name, said',
    /\$iconSwap = \$iconSwap \?\? 'Icon\/map-pin';/.test(cdNone.k) && !/snippet\('ds\/icon'/.test(cdNone.k) && /a library the project does not read/.test(cdNone.k), cdNone.k);
  // (report 5a0f9224: a gap over an icon left undrawn names the setting that draws it, in each way one is left: its layers
  // drawn, a prop's mark, a mark with nothing inside; red while each said only that no library was declared)
  const lone = { contract: 1, component: 'Lone', props: {}, anatomy: { root: { kind: 'container' }, icon: { kind: 'instance', parent: 'root', component: 'Icon/map-pin', key: 'kmp', order: 0 } }, variants: [{ when: {}, set: { 'icon.component': 'Icon/pin', 'icon.key': 'kp' } }] };
  const loneNone = draw(lone, 'lone', made({ noIcons: true })), swapped = { ...lone, component: 'Swapped', props: { on: { type: 'boolean', default: false, figma: 'On' } }, variants: [{ when: { on: true }, set: { 'icon.component': 'Icon/pin', 'icon.key': 'kp' } }] }, swNone = draw(swapped, 'swapped', made({ noIcons: true }));
  ok('with no folder of the project\'s icons, each gap over a mark or an icon drawn from its layers names the setting, paths.icons; with one, none does',
    [none.k, cdNone.k, loneNone.k].every((k) => /snapshot\.config\.json paths\.icons/.test(k)) && swNone.u.filter((x) => x.kind === 'unread-library').length === 2 && swNone.u.filter((x) => x.kind === 'unread-library').every((x) => /snapshot\.config\.json paths\.icons/.test(x.why))
    && ![all.k, cd.k, draw(lone, 'lone', made({ files: ['building-2-16.svg'] })).k].some((k) => /snapshot\.config\.json/.test(k)), none.k + cdNone.k + loneNone.k + JSON.stringify(swNone.u));
  // two sets of one name (the store files each under a suffix of its key, owns.iconFiles): the instance's own set's
  // file, found by the key it records, never the namesake's, nor the gap a name held twice is by name alone
  const twin = { _meta: { sources: { L: { file: 'UI library', owns: { icons: ['building-2', 'building-2', 'map-pin'], iconPage: '❖ Icon',
    iconFiles: { kb2: { 16: 'building-2-kb2aaa-16.svg', 20: 'building-2-kb2aaa-20.svg' }, kzz: { 16: 'building-2-kzzbbb-16.svg', 20: 'building-2-kzzbbb-20.svg' } } } } } } };
  const twinFiles = ['building-2-kb2aaa-16.svg', 'building-2-kb2aaa-20.svg', 'building-2-kzzbbb-16.svg', 'building-2-kzzbbb-20.svg', 'map-pin-20.svg'];
  const tw = draw(avatar, 'avatar', made({ tokens: twin, files: twinFiles }));
  ok('two icon sets of one name: the placed one drawn from its own key\'s file, its stem the call\'s name, never its namesake\'s',
    tw.k.includes("<?php snippet('ds/icon', ['name' => 'building-2-kb2aaa', 'size' => ($size === 'md') ? '20' : '16']) ?>") && !/kzzbbb/.test(tw.k) && !tw.u.some((x) => x.kind === 'own-icon' || x.kind === 'unread-library'), tw.k + JSON.stringify(tw.u));
  const twNoKey = draw({ ...avatar, anatomy: { ...avatar.anatomy, icon: { ...avatar.anatomy.icon, key: 'kother' } } }, 'avatar', made({ tokens: twin, files: twinFiles }));
  ok('and an instance whose key the store files no icon under: by its name, held twice, none taken for the project\'s',
    !/snippet\('ds\/icon'/.test(twNoKey.k), twNoKey.k);
  ok('another framework\'s call is not known: the icon is the project\'s, said so, never drawn as another library\'s nor called',
    ((r) => !/another library's/.test(r) && !/ds\/icon/.test(r) && unsaidOf(avatar, withIcons({ Avatar: avatar }, { ...made(), framework: 'vue' })).some((x) => x.kind === 'own-icon' && /vue/.test(x.why)))(toElement(avatar, 'avatar', { naming: ELEMENT, library: withIcons({ Avatar: avatar }, { ...made(), framework: 'vue' }) })));

  // 2026-12-15 (the person's ruling): web components and React draw the stored SVG itself in place, one tree for both,
  // under the mark a reading takes back as the instance: data-icon, its key, its Size
  const { svgTree } = await import('./to-markup.mjs');
  const glyph = (n) => `<svg width="${n}" height="${n}" viewBox="0 0 ${n} ${n}" fill="none" xmlns="http://www.w3.org/2000/svg">\n<path fill-rule="evenodd" clip-rule="evenodd" d="M0 0H${n}" fill="currentColor"/>\n</svg>\n`;
  const real = (o = {}) => { const f = made({ ...o, files: [] }), files = o.files || ['building-2-16.svg', 'building-2-20.svg', 'map-pin-20.svg']; for (const x of files) fs.writeFileSync(path.join(f.icons, x), o.body || glyph(x.match(/-(\d+)\.svg$/)[1])); return { ...f, framework: o.framework || 'web-components' }; };
  const wcLib = withIcons({ Avatar: avatar }, real()), wc = toElement(avatar, 'avatar', { naming: ELEMENT, library: wcLib });
  ok('web components: the project\'s own icon is its stored SVG in place, each Size\'s file at its variant, under a mark naming it, its key and its Size; no own-icon or unread-library gap',
    /h\("span", \{ "data-part": "icon", "data-icon": "Icon\/building-2", "data-key": "kb2", "data-with": \(size === "md"\) \? "\{\\"Size\\":\\"20\\"\}" : "\{\\"Size\\":\\"16\\"\}" \}/.test(wc)
    && /=== "building-2-20\.svg"\) && h\("svg", \{ viewBox: "0 0 20 20", fill: "none", xmlns: "http:\/\/www\.w3\.org\/2000\/svg", width: "100%", height: "100%", display: "block", "aria-hidden": "true", "data-own-icon": true \}/.test(wc) && /h\("path", \{ "fill-rule": "evenodd", "clip-rule": "evenodd"/.test(wc) && !/data-part": "icon-icon"/.test(wc)
    && !unsaidOf(avatar, wcLib).some((x) => x.kind === 'own-icon' || x.kind === 'unread-library')
    && JSON.stringify(toParity(avatar, 'avatar', { naming: ELEMENT, library: wcLib, framework: 'web-components' }).layers['Icon > Icon']) === '{"skip":"drawn by the project\'s stored icon, in Icon"}', wc);
  ok('…and dom.js makes the svg and its paths in SVG\'s namespace', /\["svg","g","path"/.test(DOM) && /createElementNS\('http:\/\/www\.w3\.org\/2000\/svg', tag\)/.test(DOM));
  const rxLib = withIcons({ Avatar: avatar }, real({ framework: 'react' })), rx = toReact(avatar, 'avatar', { naming: CLASS, library: rxLib });
  ok('React: the same SVG in place, its attributes as JSX names them (clipRule), never set as HTML, under the same mark',
    /data-icon="Icon\/building-2" data-key="kb2" data-with=\{/.test(rx) && /<svg viewBox="0 0 16 16" fill="none" xmlns="http:\/\/www\.w3\.org\/2000\/svg" width="100%" height="100%" display="block" aria-hidden="true" data-own-icon>/.test(rx)
    && /<path fillRule="evenodd" clipRule="evenodd" d="M0 0H16" fill="currentColor"><\/path>/.test(rx) && !/dangerouslySetInnerHTML|clip-rule/.test(rx)
    && !unsaidOf(avatar, rxLib).some((x) => x.kind === 'own-icon' || x.kind === 'unread-library'), rx);
  // (report 5a0f9224: the default was said by its component's name (Icon/map-pin) and holders passed its set's (map-pin),
  // so every icon a holder placed, and any other a caller named, was an empty span)
  const two = ['building-2-16.svg', 'building-2-20.svg', 'map-pin-20.svg'], holder = { contract: 1, component: 'Holder', props: {}, anatomy: { root: { kind: 'container' }, card: { kind: 'instance', parent: 'root', component: 'Card', with: { 'Icon swap': 'building-2' }, order: 0 } }, variants: [] };
  const both = (framework) => withIcons({ Card: card, Holder: holder }, real({ files: two, framework }));
  const cdLib = both('web-components'), cdw = toElement(card, 'card', { naming: ELEMENT, library: cdLib });
  ok('an icon a prop swaps: whatever icon it names drawn by that name at the design\'s Size, its default the name holders pass, its key said where it is the design\'s own; nothing left to say',
    /iconSwap = "map-pin"/.test(cdw) && /h\("span", \{ "data-part": "icon", "data-icon": iconSwap, "data-key": iconSwap === "map-pin" \? "kmp" : undefined, "data-with": "\{\\"Size\\":\\"20\\"\}" \},\s*ownIcon\(iconSwap, "20"\)\)/.test(cdw)
    && cdw.includes("import { ownIcon } from '../own-icons.js';") && !/draw what its/.test(cdw), cdw);
  // (the page run: the holder's card drawn by the generated code itself, and the svg it holds)
  const { ownIconsFile } = await import('./to-markup.mjs');
  const code = (s) => s.replace(/^import .*$/gm, '').replace(/^export /gm, ''), svgs = (x) => (x && x.kids ? [...(x.tag === 'svg' ? [x] : []), ...x.kids.flat(Infinity).flatMap(svgs)] : []);
  const run = (icons, given) => new Function('h', 'dressed', `${code(icons)}\n${code(cdw)}\nreturn renderCard(${JSON.stringify(given)});`)((tag, attrs, ...kids) => ({ tag, attrs, kids }), (parts, x) => x);
  const passed = /iconSwap: "([^"]+)"/.exec(toElement(holder, 'holder', { naming: ELEMENT, library: cdLib })) || [], shared = ownIconsFile ? ownIconsFile(cdLib, 'web-components').body : '';
  ok('…an icon a placing component passes is drawn: its own stored SVG, filling the mark; a name the project has no icon of draws nothing',
    passed[1] === 'building-2' && svgs(run(shared, { iconSwap: passed[1] })).length === 1 && svgs(run(shared, {})).length === 1 && svgs(run(shared, { iconSwap: 'nope' })).length === 0, passed[0]);
  const rxl = both('react'), cdr = toReact(card, 'card', { naming: CLASS, library: rxl }), hr = toReact(holder, 'holder', { naming: CLASS, library: rxl }), rxi = ownIconsFile ? ownIconsFile(rxl, 'react') : {};
  ok('…and in React, where the names there are its type', cdr.includes("import { ownIcon, type OwnIconName } from '../own-icons';") && /iconSwap\?: OwnIconName<"20">;/.test(cdr) && /\{ownIcon\(iconSwap, "20"\)\}/.test(cdr) && /iconSwap="building-2"/.test(hr)
    && rxi.file === 'own-icons.tsx' && /"map-pin": \{\n {4}"20": <svg viewBox="0 0 20 20"/.test(rxi.body) && /export type OwnIconName<Size extends string> =/.test(rxi.body), cdr + hr + rxi.body);
  // (review: one answer to which stored drawing a name means, asked by a prop's default, what a holder passes, its gap, the
  // type and the drawing; each case below had two of them apart, an icon drawn empty with nothing said)
  const giving = (v, extra = {}) => ({ ...holder, anatomy: { ...holder.anatomy, card: { ...holder.anatomy.card, with: { 'Icon swap': v }, ...extra } } });
  const drawnIn = (h, files, framework, tree = {}) => { const library = withIcons({ Card: card, Holder: h, ...tree }, real({ files, framework })); return framework === 'react' ? toReact(h, 'holder', { naming: CLASS, library }) : toElement(h, 'holder', { naming: ELEMENT, library }); };
  const each = (h, files) => ['react', 'web-components'].map((x) => drawnIn(h, files, x));
  const outer = { ...giving('sparkle'), props: { icon: { type: 'instance', figma: 'Icon swap', swaps: ['card/icon'] } } };
  ok('a placed component\'s icon exposed, given a name no stored icon has: its default the placed one\'s own, the gap saying so true',
    each(outer, two).every((x) => /icon(Option)? = "map-pin"/.test(x) && !/"sparkle"/.test(x) && /given sparkle, [^\n]*not passed, so Card draws at its default there/.test(x)), each(outer, two).join('\n'));
  ok('a holder giving a name no stored icon has passes none, in both languages, and says so', each(giving('sparkle'), two).every((x) => !/iconSwap[=:]/.test(x) && /given sparkle, [^\n]*not passed/.test(x)), each(giving('sparkle'), two).join('\n'));
  const turned = { ...giving('building-2'), props: { on: { type: 'boolean', figma: 'On', default: false } }, variants: [{ when: { on: true }, set: { 'card.with': { 'Icon swap': 'sparkle' } } }] };
  ok('…and one a variant gives leaves the placed one\'s default there, never the icon given elsewhere', each(turned, two).every((x) => /on\s*\)?\s*\? undefined : "building-2"/.test(x)), each(turned, two).join('\n'));
  const at16 = ['building-2-16.svg', 'map-pin-20.svg'];
  ok('…and so does one giving an icon stored at another size than the placed one draws, the size named', each(giving('building-2'), at16).every((x) => !/iconSwap[=:]/.test(x) && /given building-2, [^\n]*at 20[^\n]*not passed/.test(x)), each(giving('building-2'), at16).join('\n'));
  // (two icons of one name, one file stored: the name was dropped and the placed one's default drawn in its place, another picture)
  const owns = { _meta: { sources: { L: { file: 'UI library', owns: { icons: ['building-2', 'map-pin', 'edit', 'edit'], iconPage: '❖ Icon', iconSizes: { 'building-2': [16, 20], 'map-pin': [20], edit: [20, 20] } } } } } };
  const doubled = (framework) => withIcons({ Card: card, Holder: giving('edit') }, real({ files: [...two, 'edit-20.svg'], framework, tokens: owns })), inTwo = [toReact(giving('edit'), 'holder', { naming: CLASS, library: doubled('react') }), toElement(giving('edit'), 'holder', { naming: ELEMENT, library: doubled('web-components') })];
  ok('…and one giving a name two of the project\'s icons share passes that name, never the placed one\'s default drawn for it, and says so', inTwo.every((x) => /iconSwap[=:] ?"edit"/.test(x) && /given edit, a name two of the project's icons share[^\n]*passed by its name, its mark left empty/.test(x)), inTwo.join('\n'));
  const twoIcons = ['react', 'web-components'].map((x) => ownIconsFile ? ownIconsFile(doubled(x), x).body : '');
  ok('…its type takes that name, and neither language draws one of the two for it', /\| SharedIconName;/.test(twoIcons[0]) && /type SharedIconName = "edit";/.test(twoIcons[0]) && twoIcons.every((x) => !/"edit": \{/.test(x)) && svgs(run(twoIcons[1], { iconSwap: 'edit' })).length === 0 && !/SharedIconName/.test(rxi.body), twoIcons[0]);
  // (said by the holder alone: a part inside a placed component, and the default of an icon the holder exposes, passed the name with no word of it)
  const outside = { contract: 1, component: 'Page', props: {}, anatomy: { root: { kind: 'container' }, holder: { kind: 'instance', parent: 'root', component: 'Holder', order: 0 }, 'holder/card': { kind: 'instance', parent: 'holder', component: 'Card', with: { 'Icon swap': 'edit' }, order: 0 } }, variants: [] };
  const shares = (c, holds = {}) => ['react', 'web-components', 'kirby'].map((framework) => { const facts = framework === 'kirby' ? made({ files: [...two, 'edit-20.svg'], tokens: owns }) : real({ files: [...two, 'edit-20.svg'], framework, tokens: owns }), library = withIcons({ Card: card, Holder: giving('building-2'), ...holds, [c.component]: c }, facts); return framework === 'react' ? toReact(c, 'x', { naming: CLASS, library }) : framework === 'kirby' ? toSnippet(c, 'x', { naming: KIRBY, library }) : toElement(c, 'x', { naming: ELEMENT, library }); });
  const spoken = (xs) => xs.every((x) => /['"]edit['"]/.test(x) && /given edit, a name two of the project's icons share[^\n]*passed by its name/.test(x));
  // (web components alone set a prop on a part inside another component: React and a snippet say they cannot)
  const inside = shares(outside)[1]; ok('…and says so of a part inside a placed component too', spoken([inside]) && /frontend-build: Card: iconSwap given edit/.test(inside) && !/Not stated by the contract/.test(inside), inside);
  const small = toSnippet(giving('edit'), 'x', { naming: KIRBY, library: withIcons({ Card: card, Holder: giving('edit') }, made({ files: [...two, 'edit-16.svg'], tokens: owns })) });
  ok('…and a snippet passes none its store holds no file of at the size drawn, where its icon component would draw nothing', !/'iconSwap' =>/.test(small) && /given edit, an icon the project stores no drawing of at 20: not passed/.test(small), small);
  for (const [what, xs] of [['the default of an icon it exposes', shares({ ...outer, anatomy: giving('edit').anatomy })], ['a placed component\'s own', shares(giving('edit'))]])
    ok(`…said wherever such a name is passed, in every language: ${what}`, spoken(xs) && /passed by its name, which draws the one stored/.test(xs[2]), xs.join('\n=====\n'));
  // (a snippet's holder passed any name on, and the icon component drew an empty icon by it, unsaid)
  const inKirby = (h, files) => toSnippet(h, 'holder', { naming: KIRBY, library: withIcons({ Card: card, Holder: h }, made({ files })) });
  const kirbys = [inKirby(giving('sparkle'), two), inKirby(giving('building-2'), at16), inKirby(giving('building-2'), two), inKirby(turned, two)];
  ok('…and a snippet asks the same: a name with no file at the size drawn is not passed and said, one with a file is passed',
    kirbys.slice(0, 2).every((x) => !/'iconSwap' =>/.test(x)) && /given sparkle, [^\n]*not passed, so Card draws at its default there/.test(kirbys[0]) && /given building-2, [^\n]*at 20[^\n]*not passed/.test(kirbys[1])
    && /'iconSwap' => 'building-2'/.test(kirbys[2]) && !/not passed/.test(kirbys[2]) && !/'sparkle'/.test(kirbys[3]) && /given sparkle, [^\n]*not passed/.test(kirbys[3]), kirbys.join('\n'));
  const outerK = toSnippet(outer, 'holder', { naming: KIRBY, library: withIcons({ Card: card, Holder: outer }, made({ files: two })) });
  ok('…the default of an icon it exposes too', /\?\? 'map-pin'/.test(outerK) && !/'sparkle'/.test(outerK), outerK);
  // (a graphic of the library's own a prop swaps: said to be of a library the project does not read)
  const ghost = (background) => ({ contract: 1, component: 'Graphic/ghost', folder: 'graphic-ghost', figma: { name: 'ghost', key: 'kg' }, props: {}, anatomy: { root: { kind: 'container', width: 320, height: 320, ...(background && { background }) } }, variants: [] });
  const empty = { contract: 1, component: 'Empty', folder: 'empty', props: { graphic: { type: 'instance', figma: 'Graphic', swaps: ['art'] } }, anatomy: { root: { kind: 'container' }, art: { kind: 'instance', parent: 'root', component: 'Graphic/ghost', key: 'kg', width: 120, height: 120, order: 0 } }, variants: [] };
  const said = (over) => { const library = { Empty: empty, ...over }; return [toReact(empty, 'empty', { naming: CLASS, library }), toSnippet(empty, 'empty', { naming: KIRBY, library })]; };
  const [er, ek] = said({ 'Graphic/ghost': ghost('IMAGE:FIT') }), none2 = said({});
  ok('a graphic of the library\'s own a prop swaps: its own component drawn where the caller names no other, never an empty mark; one no contract holds stays another library\'s',
    /import \{ GraphicGhost \} from '\.\.\/graphic-ghost\/graphic-ghost';/.test(er) && /graphic === "Graphic\/ghost"\) && \(\s*<GraphicGhost className="ds-empty__art"/.test(er) && /\$graphic === 'Graphic\/ghost'\)?\): \?>\s*<\?php snippet\('ds\/graphic-ghost'/.test(ek)
    && [er, ek].every((x) => !/does not read|--image/.test(x) && /draw what its graphic names where it is not Graphic\/ghost/.test(x)) && none2.every((x) => /a component of a library the project does not read/.test(x)), er + ek);
  const page = { contract: 1, component: 'Page', folder: 'page', props: {}, anatomy: { root: { kind: 'container' }, empty: { kind: 'instance', parent: 'root', component: 'Empty', with: { Graphic: 'ghost' }, withKeys: { Graphic: 'kg' }, order: 0 } }, variants: [] }, paged = { 'Graphic/ghost': ghost('IMAGE:FIT'), Empty: empty, Page: page };
  const pr = toReact(page, 'page', { naming: CLASS, library: paged }), pk = toSnippet(page, 'page', { naming: KIRBY, library: paged });
  ok('…a holder giving that graphic by the name Figma gives a swap\'s value passes the one name it has in code, told by its key', /graphic="Graphic\/ghost"/.test(pr) && /'graphic' => 'Graphic\/ghost'/.test(pk), pr + pk);
  const own = (m) => [toReact(m, 'graphic-ghost', { naming: CLASS, library: { 'Graphic/ghost': m } }), toSnippet(m, 'graphic-ghost', { naming: KIRBY, library: { 'Graphic/ghost': m } })];
  ok('…and the picture it is filled with, which no contract holds, is that component\'s own gap, said in its file; one filled with none says nothing',
    own(ghost('IMAGE:FIT')).every((x) => (x.match(/its picture: an image fill .* set as --image on it/g) || []).length === 1) && own(ghost()).every((x) => !/--image/.test(x)), own(ghost('IMAGE:FIT')).join('\n'));
  const gapOf = (m) => own(m).map((x) => (x.match(/picture: an image fill .* set as --image on it/g) || []).length), lone5 = ghost();
  ok('…said wherever the sheet holds a place for one, a paint kept as an object and a variant\'s too, and nowhere it writes none, a crop or a paint of no recorded mode',
    JSON.stringify([ghost({ type: 'IMAGE', scaleMode: 'FILL', blendMode: 'MULTIPLY' }), { ...lone5, props: { on: { type: 'boolean', figma: 'On', default: false } }, variants: [{ when: { on: true }, set: { 'root.background': 'IMAGE:FILL' } }] }, ghost('IMAGE:CROP'), ghost('IMAGE'), ghost({ type: 'IMAGE', scaleMode: 'CROP' })].map(gapOf)) === '[[1,1],[1,1],[0,0],[0,0],[0,0]]');
  const noFile = withIcons({ Avatar: avatar }, real({ files: ['building-2-16.svg'] }));
  ok('in place too, a file paths.icons does not hold is the own-icon gap, nothing drawn in place, never another size\'s',
    unsaidOf(avatar, noFile).some((x) => x.kind === 'own-icon' && /no building-2-20\.svg in paths\.icons/.test(x.why)) && !/h\("svg"/.test(toElement(avatar, 'avatar', { naming: ELEMENT, library: noFile })));
  const unsized = { ...avatar, anatomy: { ...avatar.anatomy, icon: { ...avatar.anatomy.icon, with: {} } }, variants: [] };
  ok('…and so is an icon given no Size', unsaidOf(unsized, withIcons({ Avatar: unsized }, real())).some((x) => x.kind === 'own-icon' && /no Size/.test(x.why)));
  // (an icon set with no Size property, one component of its name at one frame size, as a library's icon page holds
  // its glyphs: the store records that size (owns.iconSizes) and names its one file by it, so it is stated, never a
  // guess; two components of one name share one file, which holds one of them, and stay the gap)
  const sole = (iconSizes) => { const f = real({ files: ['building-2-24.svg'] }); f.tokens._meta.sources.L.owns.iconSizes = iconSizes; return withIcons({ Avatar: unsized }, f); };
  const soleLib = sole({ 'building-2': [24] }), soleWc = toElement(unsized, 'avatar', { naming: ELEMENT, library: soleLib });
  ok('an icon set with no Size, one component at one size the store records: its one file drawn in place, no Size mark, no gap',
    !unsaidOf(unsized, soleLib).some((x) => x.kind === 'own-icon') && /h\("svg", \{ viewBox: "0 0 24 24", fill: "none", xmlns: "http:\/\/www\.w3\.org\/2000\/svg", width: "100%", height: "100%", display: "block"/.test(soleWc) && /"data-icon": "Icon\/building-2", "data-key": "kb2" \}/.test(soleWc) && !/data-with/.test(soleWc), soleWc);
  // (2026-12-15: the file's own 24 drew past a 20 box, material3's icons at 18, 20, 32 and 40 rendered 24 x 24: the svg
  // fills the mark the sheet sizes from the placed layer's box, over the file's viewBox, or its width and height where it
  // states none; nothing inside it is resized)
  const at20 = { ...unsized, anatomy: { ...unsized.anatomy, icon: { ...unsized.anatomy.icon, width: 20, height: 20 } } };
  const noBox = (() => { const f = real({ files: ['building-2-24.svg'], body: '<svg width="24" height="24" xmlns="http://www.w3.org/2000/svg"><path width="3" d="M0 0"/></svg>' }); f.tokens._meta.sources.L.owns.iconSizes = { 'building-2': [24] }; return withIcons({ Avatar: at20 }, f); })();
  const at20Wc = toElement(at20, 'avatar', { naming: ELEMENT, library: soleLib }), noBoxWc = toElement(at20, 'avatar', { naming: ELEMENT, library: noBox });
  ok('the stored SVG takes the size the design places it at, never its file\'s: the whole mark the sheet sizes, its viewBox kept, or made from its width and height where it states none',
    /h\("svg", \{ viewBox: "0 0 24 24", fill: "none", xmlns: "http:\/\/www\.w3\.org\/2000\/svg", width: "100%", height: "100%", display: "block"/.test(at20Wc) && !/width: "24"|height: "24"/.test(at20Wc)
    && /h\("svg", \{ xmlns: "http:\/\/www\.w3\.org\/2000\/svg", viewBox: "0 0 24 24", width: "100%", height: "100%"/.test(noBoxWc) && /h\("path", \{ width: "3", d: "M0 0" \}/.test(noBoxWc), `${at20Wc}\n${noBoxWc}`);
  const twoLib = sole({ 'building-2': [24, 24] });
  ok('…two components of that name, one file holding one of them: the gap names both, nothing drawn in place',
    unsaidOf(unsized, twoLib).some((x) => x.kind === 'own-icon' && /2 components named building-2 on the icon page and one building-2-24\.svg/.test(x.why)) && !/h\("svg"/.test(toElement(unsized, 'avatar', { naming: ELEMENT, library: twoLib })));
  // (two sets of one name the store files by key, owns.iconFiles: in place, the instance's own set's file, and its one
  // size the key's own files', never the name's; the two components of the name are no gap there)
  const keyedFiles = { kb2: { 24: 'building-2-kb2aaa-24.svg' }, kzz: { 24: 'building-2-kzzbbb-24.svg' } };
  const keyedLib = (() => { const f = real({ files: ['building-2-kb2aaa-24.svg', 'building-2-kzzbbb-24.svg'], body: '<svg viewBox="0 0 24 24"><path d="M1 1"/></svg>' }); Object.assign(f.tokens._meta.sources.L.owns, { iconSizes: { 'building-2': [24, 24] }, iconFiles: keyedFiles }); f.tokens._meta.sources.L.owns.icons = ['building-2', 'building-2', 'map-pin']; return withIcons({ Avatar: unsized }, f); })();
  const keyedOwn = ownIconOf(unsized, 'icon', keyedLib);
  ok('two icon sets of one name, drawn in place: the instance\'s own key\'s file at its one size, never the namesake\'s, no gap',
    !!keyedOwn.at && keyedOwn.at[0].file === 'building-2-kb2aaa-24.svg' && keyedOwn.at[0].stated === true && !unsaidOf(unsized, keyedLib).some((x) => x.kind === 'own-icon') && /h\("svg"/.test(toElement(unsized, 'avatar', { naming: ELEMENT, library: keyedLib })), JSON.stringify(keyedOwn));
  ok('…and two sizes with no Size given stay the no-Size gap', unsaidOf(unsized, sole({ 'building-2': [16, 24] })).some((x) => x.kind === 'own-icon' && /no Size it is given/.test(x.why)));
  const styled = withIcons({ Avatar: avatar }, real({ body: '<svg viewBox="0 0 1 1"><path style="fill:red" d="M0 0"/></svg>' }));
  ok('a stored file holding more than SVG elements the markup draws as they are (a style attribute) is the gap, never drawn in part',
    unsaidOf(avatar, styled).some((x) => x.kind === 'own-icon' && /holds more than SVG elements/.test(x.why)) && !/h\("svg"/.test(toElement(avatar, 'avatar', { naming: ELEMENT, library: styled })));
  ok('svgTree: an exported icon\'s elements and attributes, entities read; text, a foreign element, an unclosed tag or two roots refused',
    JSON.stringify(svgTree('<?xml version="1.0"?><!-- x --><svg a="1 &amp; 2"><g><path d="M0"/></g></svg>')) === '{"tag":"svg","attrs":[["a",{"lit":"1 & 2"}]],"children":[{"tag":"g","attrs":[],"children":[{"tag":"path","attrs":[["d",{"lit":"M0"}]],"children":[]}]}]}'
    && [svgTree('<svg>hi</svg>'), svgTree('<svg><text/></svg>'), svgTree('<svg><g></svg>'), svgTree('<svg/><svg/>'), svgTree('<svg><path onload="x()"/></svg>')].every((x) => x === null));
  // (review 2026-12-15: a stored file is never trusted)
  ok('…and a link outside the file, an attribute no markup takes or named twice, or a mismatched close refused; a fragment link kept',
    [svgTree('<svg><use href="javascript:alert(1)"/></svg>'), svgTree('<svg><use xlink:href="https://x.test/a.svg#i"/></svg>'), svgTree('<svg><path fill="url(https://x.test/p)"/></svg>'), svgTree('<svg><path 1="x"/></svg>'), svgTree('<svg><path d="M0" d="M1"/></svg>'), svgTree('<svg><g></path></svg>')].every((x) => x === null)
    && !!svgTree('<svg><defs><linearGradient id="g"/></defs><path fill="url(#g)"/><use href="#g"/></svg>'));
  const hidden = withIcons({ Avatar: avatar }, real({ framework: 'react', body: '<svg viewBox="0 0 1 1" aria-hidden="true"><path d="M0 0"/></svg>' })), hx = toReact(avatar, 'avatar', { naming: CLASS, library: hidden });
  ok('…a root with its own aria-hidden carries it once', (hx.match(/<svg [^>]*>/)[0].match(/aria-hidden/g) || []).length === 1, hx);
  const twice = real({ files: ['building-2-24.svg'] }); twice.tokens._meta.sources.L.owns.iconSizes = { 'building-2': [24] }; twice.tokens._meta.sources.M = { owns: { iconSizes: { 'building-2': [24] } } };
  ok('…and two sources recording one name at one size are one record, still drawn in place', !unsaidOf(unsized, withIcons({ Avatar: unsized }, twice)).some((x) => x.kind === 'own-icon'));
}

{ // a swapped-in drawing the library holds is drawn as a mark by name (swapOf), so what the design sets on the glyph
  // inside it is the mark's colour, the one thing a mark takes (swappedLook), never a part the mark does not draw
  const warn = { component: 'Warn', props: {}, anatomy: { root: { kind: 'container' }, box: { kind: 'container', parent: 'root', order: 0 }, 'box/glyph': { kind: 'graphic', parent: 'box', order: 0, background: 'C/icon' } }, variants: [] };
  const pic = { component: 'Pic', props: { glyph: { type: 'instance', figma: 'Glyph', swaps: ['mark'] } }, anatomy: { root: { kind: 'container' }, mark: { kind: 'instance', parent: 'root', component: 'Warn', order: 0 } }, variants: [] };
  const mainOf = (nm) => ({ Warn: warn, Pic: pic })[nm] || null;
  const mk = (bg, twin) => ({ root: { kind: 'container' }, pic: { kind: 'instance', parent: 'root', component: 'Pic', with: { Glyph: 'Warn' } }, 'pic/mark': { kind: 'instance', parent: 'pic', component: 'Warn', order: 0 }, 'pic/mark/box': { kind: 'container', parent: 'pic/mark', order: 0 }, 'pic/mark/box/glyph': { kind: 'graphic', parent: 'pic/mark/box', order: 0, background: bg },
    ...(twin && { 'pic/mark/box/other': { kind: 'graphic', parent: 'pic/mark/box', order: 1, background: bg } }) });
  const seen = new Set(), got = insideOf(mk('C/inverse'), 'pic', mainOf, { seen, library: { Warn: warn, Pic: pic } });
  ok('a glyph colour set inside a swapped-in drawing is the mark\'s colour, said once on it, and the layer is carried',
    /color: var\(--c-inverse\)/.test(((got.mark || {}).attrs || {}).style) && !(got.mark || {}).parts && seen.has('pic/mark/box/glyph'), JSON.stringify(got));
  ok('…and one the drawing already has is no override', !(insideOf(mk('C/icon'), 'pic', mainOf, { library: { Warn: warn, Pic: pic } }).mark || {}).attrs);
  // (2026-12-18: a drawing swapped into a 12 slot, its layers drawn at 12/16 and its glyph recoloured, given modes: the
  // sizes are the mark's box, the fill its colour, currentColor too, the modes its attributes; any other size a gap)
  const sized = { ...warn, anatomy: { root: { kind: 'container', width: 16, height: 16 }, box: { kind: 'container', parent: 'root', order: 0, width: 14, height: 14 }, 'box/glyph': { kind: 'graphic', parent: 'box', order: 0, width: 14, height: 14, background: 'C/icon' } } };
  const slot = { ...pic, anatomy: { root: { kind: 'container' }, mark: { kind: 'instance', parent: 'root', component: 'Warn', order: 0, width: 12, height: 12 } } };
  const lib2 = { Warn: sized, Pic: slot }, main2 = (nm) => lib2[nm] || null;
  const at12 = (side, bg, modes) => ({ root: { kind: 'container' }, pic: { kind: 'instance', parent: 'root', component: 'Pic', with: { Glyph: 'Warn' } }, 'pic/mark': { kind: 'instance', parent: 'pic', component: 'Warn', order: 0, width: 12, height: 12 }, 'pic/mark/box': { kind: 'container', parent: 'pic/mark', order: 0, width: side, height: side }, 'pic/mark/box/glyph': { kind: 'graphic', parent: 'pic/mark/box', order: 0, width: side, height: side, background: bg, ...(modes && { modes }) } });
  const scaledGot = insideOf(at12(10.5, 'C/inverse', { tone: 'danger' }), 'pic', main2, { library: lib2 });
  ok('a drawing drawn at its slot\'s box with its glyph recoloured and given modes: the colour and the modes on the mark, the sizes its box, no parts',
    ((scaledGot.mark || {}).attrs || {}).style === 'color: var(--c-inverse)' && scaledGot.mark.attrs['data-tone'] === 'danger' && !scaledGot.mark.parts, JSON.stringify(scaledGot));
  // (2026-12-20: a mode set on the glyph inside, said on the mark, lost its layer: from-code read it as the mark's own)
  ok('…and each mode said with the layer the design sets it on, its path in the drawing (data-modes-in)', new URLSearchParams(scaledGot.mark.attrs['data-modes-in'] || '').get('tone') === 'box/glyph', JSON.stringify(scaledGot));
  const keyword = insideOf(at12(10.5, 'currentColor'), 'pic', main2, { library: lib2 });
  ok('…a glyph filled with currentColor is the mark\'s color: currentColor, the colour around it', ((keyword.mark || {}).attrs || {}).style === 'color: currentColor', JSON.stringify(keyword));
  const resized = insideOf(at12(11, 'C/inverse'), 'pic', main2, { library: lib2 });
  ok('…and a size that is not the drawing\'s own at that box is no mark\'s to say: left as parts, a gap', !!(resized.mark || {}).parts && !/color:/.test(JSON.stringify((resized.mark || {}).attrs || {})), JSON.stringify(resized));
  // (review of 2026-12-18: a part sized one way alone, the other left the drawing's own, is not what the mark draws; a
  // box filling a slot padded by a token is not known, so no size there is the mark's)
  const oneWay = at12(10.5, 'C/inverse'); oneWay['pic/mark/box'].height = 14; oneWay['pic/mark/box/glyph'].height = 14;
  const oneGot = insideOf(oneWay, 'pic', main2, { library: lib2 });
  const padded = { ...slot, anatomy: { root: { kind: 'container', width: 12, height: 12, layout: { direction: 'row', padding: { start: 'Spacing/1', end: 'Spacing/1', top: 'Spacing/1', bottom: 'Spacing/1' } } }, mark: { kind: 'instance', parent: 'root', component: 'Warn', order: 0, width: 'fill', height: 'fill' } } };
  const lib3 = { Warn: sized, Pic: padded }, padAt = at12(3, 'C/inverse'); padAt['pic/mark'].width = 'fill'; padAt['pic/mark'].height = 'fill';
  const padGot = insideOf(padAt, 'pic', (nm) => lib3[nm] || null, { library: lib3 });
  ok('…nor a size stated one way alone, nor one at a box a token padding leaves unknown', !!(oneGot.mark || {}).parts && !!(padGot.mark || {}).parts, JSON.stringify([oneGot, padGot]));
  // (2026-12-19: those parts on a mark set nothing, a mark having no parts: the drawing itself drawn in the mark's place,
  // so what the design sets inside it is on the parts it draws)
  ok('…and where the mark cannot say it, the drawing is drawn in its place, its parts set on it', [resized, oneGot, padGot].every((x) => (x.mark || {}).render === sized), JSON.stringify([resized, oneGot, padGot]));
  ok('…never where the mark says it all', !scaledGot.mark.render && !keyword.mark.render);
}

{ // (2026-12-23: inside a component the library holds, an icon it does not hold was drawn as a mark with nothing said, and
  // one given other props there than its main's lost them: each said as unsaidOf says this component's own, or on the mark)
  const kept = { component: 'Kept', folder: 'kept', props: {}, anatomy: { root: { kind: 'container' } }, variants: [] };
  const cell = { component: 'Cell', folder: 'cell', props: {}, anatomy: { root: { kind: 'container' }, own: { kind: 'instance', parent: 'root', order: 0, component: 'Kept' }, far: { kind: 'instance', parent: 'root', order: 1, component: 'Moon', key: 'k-moon' }, same: { kind: 'instance', parent: 'root', order: 2, component: 'Glyph', key: 'k-glyph', with: { Size: '16', Tone: 'Soft' } } }, variants: [] };
  const host = (o = {}) => ({ component: 'Host', folder: 'host', props: {}, variants: [], anatomy: { root: { kind: 'container' }, cell: { kind: 'instance', parent: 'root', component: 'Cell' },
    'cell/own': { kind: 'instance', parent: 'cell', order: 0, component: 'Kept' }, 'cell/far': { kind: 'instance', parent: 'cell', order: 1, component: 'Moon', key: 'k-moon' }, 'cell/same': { kind: 'instance', parent: 'cell', order: 2, component: 'Glyph', key: 'k-glyph', with: { Size: '16', Tone: 'Soft' } }, ...o } });
  const of = (o) => { const h = host(o), library = { Kept: kept, Cell: cell, Host: h }; return { un: unsaidIn(h, { library }).filter((u) => u.kind === 'unread-library'), el: toElement(h, 'host', { naming: ELEMENT, library }) }; };
  const star = { kind: 'instance', component: 'Star', key: 'k-star' };
  for (const [what, o, at] of [['in place of a component it does', { 'cell/own': { ...star, parent: 'cell', order: 0 } }, 'cell/own'], ['in place of another it does not', { 'cell/far': { ...star, parent: 'cell', order: 1 } }, 'cell/far'], ['added there', { 'cell/more': { ...star, parent: 'cell', order: 3 } }, 'cell/more']]) {
    const { un, el } = of(o);
    ok(`an icon the library does not hold, inside a component it holds, ${what}: its mark is said unread-library, once, in the file too`,
      un.length === 1 && un[0].at === at && /Star, a component no library the project reads holds/.test(un[0].why) && el.includes(un[0].why) && /"data-icon": "Star"/.test(el), JSON.stringify([un, el]));
  }
  { const h = host({ 'cell/own': { ...star, parent: 'cell', order: 0 } }), un = unsaidIn(h, { library: { Kept: kept, Cell: cell, Host: h, [ICONS]: { names: new Map([['Star', 'star']]), named: new Map(), keyed: new Map(), sizes: new Map(), files: new Set() } } }).filter((u) => u.at === 'cell/own');
    ok('…one the project\'s own icon page holds is said own-icon there, never another library\'s', un.length === 1 && un[0].kind === 'own-icon' && /the project's own icon/.test(un[0].why), JSON.stringify(un)); }
  ok('…and one the held component draws itself is its own file\'s to say, never this one\'s', !of().un.length, JSON.stringify(of().un));
  const given = (w, m = cell) => insideOf(host({ 'cell/same': { kind: 'instance', parent: 'cell', order: 2, component: 'Glyph', key: 'k-glyph', ...(w && { with: w }) } }).anatomy, 'cell', (n) => ({ Kept: kept, Cell: m })[n] || null).same;
  ok('an icon given other props there than its main\'s says them on its mark (data-with), whole, as the mark of a part says its own',
    isDeepStrictEqual(given({ Size: '24', Tone: 'Soft' }), { attrs: { 'data-with': '{"Size":"24","Tone":"Soft"}' } }) && of({ 'cell/same': { kind: 'instance', parent: 'cell', order: 2, component: 'Glyph', key: 'k-glyph', with: { Size: '24', Tone: 'Soft' } } }).el.includes(JSON.stringify('{"Size":"24","Tone":"Soft"}')), JSON.stringify(given({ Size: '24', Tone: 'Soft' })));
  ok('…the same props in another order are no override; none given takes the mark\'s away', given({ Tone: 'Soft', Size: '16' }) === undefined && isDeepStrictEqual(given(null), { attrs: { 'data-with': null } }), JSON.stringify([given({ Tone: 'Soft', Size: '16' }), given(null)]));
  // (a wrapper's glyph, named by a prop of its own: a slot holding the wrapper keeps it a mark, its data-icon the glyph
  // and its data-with the rest; drawn open, its data-with says every prop, as a frame drawn open does)
  const wrap = { ...cell, anatomy: { ...cell.anatomy, same: { ...cell.anatomy.same, with: { Size: '16', Icon: 'Sun' } }, 'same/sun': { kind: 'instance', parent: 'same', component: 'Sun' } } }, shut = { ...wrap, props: { pick: { type: 'slot', figma: 'Pick', slots: ['same'] } } };
  const both = { Size: '24', Icon: 'Rain' }, one = { Size: '16', Icon: 'Rain' };
  ok('…a wrapper given another glyph and another size says the glyph as its icon and the size as its prop; the glyph alone, the icon alone; one drawn open, every prop',
    isDeepStrictEqual(given(both, shut), { attrs: { 'data-icon': 'Rain', 'data-with': '{"Size":"24"}' } }) && isDeepStrictEqual(given(one, shut), { attrs: { 'data-icon': 'Rain' } }) && given(both, wrap).attrs['data-with'] === JSON.stringify(both), JSON.stringify([given(both, shut), given(one, shut), given(both, wrap)]));
}
passed();
