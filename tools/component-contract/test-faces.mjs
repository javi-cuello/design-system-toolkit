#!/usr/bin/env node
// tools/component-contract/site.mjs projectFaces and facesMissing, with cdp.mjs's pool pinning the locale and time zone:
// a reading's text is set in faces served from the project, never in one the machine has, and any text they do not draw
// (a family, a weight, a character) is named rather than measured. On a real Chrome page, with faces made here
// (face.mjs) under made-up names.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { projectFaces, facesMissing, serveSite } from './site.mjs';
import { face, SENTINELS } from './face.mjs';
import { findChrome, launch, pool, navigate, call, waitFor } from '../shared/cdp.mjs';

let n = 0;
const ok = (name, cond, why = '') => { n++; assert.ok(cond, `${name}${why ? `\n${why}` : ''}`); console.log('ok', name); };
const throws = (fn) => { try { fn(); return ''; } catch (e) { return e.message; } };
const base = fs.mkdtempSync(path.join(os.tmpdir(), 'faces-')), dir = path.join(base, 'project');
fs.mkdirSync(path.join(dir, 'type'), { recursive: true }); fs.mkdirSync(path.join(dir, 'public', 'f'), { recursive: true });
const sheet = (name, css) => { const f = path.join(dir, name); fs.writeFileSync(f, css); return f; };
fs.writeFileSync(path.join(dir, 'type', 'wide.ttf'), face('Synthetic Wide', { advance: 1000 }));
fs.writeFileSync(path.join(dir, 'type', 'subset.ttf'), face('Synthetic Subset', { advance: 1000, cover: [[0x61, 0x7a]] }));
fs.writeFileSync(path.join(dir, 'type', 'euro.ttf'), face('Synthetic Euro', { advance: 700, cover: [[0x20ac, 0x20ac]] }));
fs.writeFileSync(path.join(dir, 'type', 'all.ttf'), face('Synthetic All', { advance: 800, cover: [[0x20, 0xffff]] }));
fs.writeFileSync(path.join(dir, 'type', 'broken.woff2'), 'not a font');
fs.writeFileSync(path.join(dir, 'public', 'f', 'wide.ttf'), face('Synthetic Wide', { advance: 1000 }));
fs.writeFileSync(path.join(base, 'outside.ttf'), face('Synthetic Wide'));
const at = { root: dir };

// the project's @font-face rules, their files served under fonts/ by content; nothing else of a sheet is taken, and a
// Sass line comment is no rule
const good = sheet('fonts.scss', '// @font-face { font-family: X; src: local(x) }\n/* @font-face { src: local(x) } */ $w: 1; @font-face { font-family: "Synthetic Wide"; src: url("type/wide.ttf") format("truetype"); } .x { background: url(//cdn/x.png) }');
const F = projectFaces([good], at);
const [served] = Object.keys(F.files);
ok('each @font-face is served from beside its sheet, under fonts/ by its content, and nothing else of the sheet is taken (a Sass line comment neither)',
  Object.keys(F.files).length === 1 && /^fonts\/[0-9a-f]{16}\.ttf$/.test(served) && F.css.includes(`url("${served}")`) && !/background|local/.test(F.css) && F.files[served].equals(fs.readFileSync(path.join(dir, 'type', 'wide.ttf'))), F.css);
ok('comments are taken out in one pass that steps over a string and a quoted url()', /font-family: "Synthetic \/\* x \*\/ Name";\s+src: url\("fonts\//.test(projectFaces([sheet('quoted.scss', '@font-face { font-family: "Synthetic /* x */ Name"; /* gone */ src: url("type//wide.ttf"); }')], at).css));
ok('a Sass line comment is stripped only outside a string and a url()', /font-family: "Synthetic \/\/Name"; src: url\("fonts\//.test(projectFaces([sheet('slashes.scss', '@font-face { font-family: "Synthetic //Name"; src: url(type//wide.ttf); } // @font-face { src: local(x) }')], at).css));
const refused = (css, name = 'r.css', opts = at) => throws(() => projectFaces([sheet(name, css)], opts));
ok('a local() source is refused: it is a face of this machine\'s', /local\(\) source/.test(refused('@font-face { font-family: A; src: local("A"), url(type/wide.ttf); }')));
ok('a rule with no url() source is refused', /no url\(\) source/.test(refused('@font-face { font-family: A; font-weight: 400; }')));
ok('a remote source is refused, protocol-relative too', /not the project's to serve/.test(refused('@font-face { font-family: A; src: url(https://example.com/a.woff2); }')) && /not the project's to serve/.test(refused('@font-face { font-family: A; src: url(//example.com/a.woff2); }')));
ok('Sass inside a rule is refused', /written with Sass/.test(refused('@font-face { font-family: $f; src: url(type/wide.ttf); }', 's.scss')));
ok('a file the rule names that is not there is refused, by where it was looked for', /not at .*gone\.woff2/.test(refused('@font-face { font-family: A; src: url(gone.woff2); }')));
ok('a file outside the project is refused', /outside the project/.test(refused('@font-face { font-family: A; src: url(../outside.ttf); }')));
ok('an absolute path is refused where the project states no public folder, and read from it where it does',
  /no paths\.public/.test(refused('@font-face { font-family: A; src: url(/f/wide.ttf); }', 'abs.css'))
  && Object.keys(projectFaces([path.join(dir, 'abs.css')], { root: dir, publicDir: path.join(dir, 'public') }).files).length === 1);
ok('a sheet with no rule of its own that imports another is refused: the import is not followed', /imports another sheet/.test(refused('@use "faces";\n.x { color: red }', 'i.scss')));

if (!fs.existsSync(findChrome())) console.log('skip: no Chrome for the rendered half');
else {
  const more = projectFaces([sheet('more.css', [
    '@font-face { font-family: "Synthetic Broken"; src: url(type/broken.woff2) format("woff2"); }',
    '@font-face { font-family: "Synthetic Subset"; src: url(type/subset.ttf); }',
    '@font-face { font-family: "Synthetic Euro"; src: url(type/euro.ttf); }',
    '@font-face { font-family: "Synthetic Slant"; font-style: oblique 0deg 20deg; src: url(type/wide.ttf); }',
    '@font-face { font-family: "Synthetic Wide Range"; font-stretch: 50% 200%; src: url(type/wide.ttf); }',
    '@font-face { font-family: "Synthetic All"; src: url(type/all.ttf); }',
    '@font-face { font-family: "monospace"; src: url(type/wide.ttf); }'].join('\n'))], at);
  const files = { ...F.files, ...more.files, 'all.css': F.css + more.css, 'index.html': '<!doctype html><html><head><meta charset="utf-8"><link rel="stylesheet" href="all.css"></head><body><main id="stage"></main><script>window.ready = true</script></body></html>' };
  const site = await serveSite(files), browser = await launch({});
  try {
    const tab = await pool(browser.endpoint, { locale: 'en-US', timezone: 'UTC' }).acquire();
    await navigate(tab, `${site.url}index.html`);
    await waitFor(tab, '!!window.ready');
    const draw = async (html) => { await call(tab, async (h) => { document.getElementById('stage').innerHTML = h; await document.fonts.ready; }, html); return call(tab, facesMissing, '#stage', SENTINELS); };
    const width = () => call(tab, () => document.querySelector('#stage span').getBoundingClientRect().width);
    const said = (list, ...res) => list.length === res.length && res.every((re, i) => re.test(list[i]));
    ok('the page runs in the locale and time zone the reader pins, whatever the machine\'s', await call(tab, () => navigator.language === 'en-US' && Intl.DateTimeFormat().resolvedOptions().timeZone === 'UTC' && new Date(0).getHours() === 0));
    let m = await draw('<span style="font: 10px \'Synthetic Wide\', sans-serif">abcd</span><input style="font: 10px \'Synthetic Wide\'" placeholder="x">');
    ok('text in a served face is measured in it (four characters a full em each: 40px at 10px), and nothing is missing', (await width()) === 40 && m.length === 0, JSON.stringify(m));
    m = await draw('<span style="font: 700 10px \'Synthetic Wide\'">abcd</span><i style="font: italic 10px \'Synthetic Wide\'">ab</i>');
    ok('a weight or a style the project serves no face for is missing: the browser would make the bold and the italic up',
      said(m, /^"Synthetic Wide" 700 normal 100%: drawn from a 400 face/, /^"Synthetic Wide" 400 italic 100%: drawn from a normal face/), JSON.stringify(m));
    m = await draw('<span style="font: 10px \'Synthetic Absent\', sans-serif">abcd</span><b style="font-family: \'Synthetic Wide\'"> </b><i style="display:none;font-family:\'Synthetic Hidden\'">x</i>');
    ok('a family no face is served for is named with its weight, style and stretch; blank and undrawn text ask nothing', said(m, /^"Synthetic Absent" 400 normal 100%: no face the project serves$/), JSON.stringify(m));
    m = await draw('<span style="font-family: monospace">abcd</span><input placeholder="Hint" style="font-family: \'Synthetic Broken\'"><em style="font-style:normal;font-family: \'monospace\'">ab</em>');
    ok('a generic family unquoted is the machine\'s and named; a face whose file does not load is named; a family served under a generic\'s name, quoted, is the project\'s',
      said(m, /^monospace 400 normal 100%: a generic family/, /^"Synthetic Broken" 400 normal 100%: its face did not load$/), JSON.stringify(m));
    m = await draw('<span style="font-family: \'Synthetic Subset\', sans-serif">abc€é</span><u style="text-transform: uppercase; font-family: \'Synthetic Subset\'">ab</u>');
    ok('a character the family\'s faces lack is named, as the text shows it (text-transform): it would fall through to the next face',
      said(m, /^"Synthetic Subset" 400 normal 100%: U\+20AC "€", U\+00E9 "é" not in its faces, drawn by the next one$/, /^"Synthetic Subset" 400 normal 100%: U\+0041 "A", U\+0042 "B" not in its faces/), JSON.stringify(m));
    m = await draw('<span style="font-family: \'Synthetic Subset\'">ae\u0301</span>');
    ok('a character and its combining mark are one cluster, measured whole: Chrome picks one face for the cluster', said(m, /U\+0065 U\+0301 "e\u0301" not in its faces/), JSON.stringify(m));
    m = await draw('<span style="font-family: \'Synthetic Wide\'">a\u2764\ufe0f</span>');
    ok('an emoji presentation, which the system\'s emoji font draws past every face named, the sentinels too, is named', said(m, /U\+2764 U\+FE0F "\u2764\ufe0f" drawn by the system's own face for it/), JSON.stringify(m));
    m = await draw('<span style="font-family: \'Synthetic Subset\', \'Synthetic Euro\', sans-serif">ab€</span><b style="font-weight:400;font-family: \'Synthetic Subset\', \'Synthetic Gone\'">ab</b>');
    ok('the stack is walked to its first generic: a character a later project face draws is the project\'s; a later family no face is served for is named', said(m, /^"Synthetic Subset" 400 normal 100%: "Synthetic Gone": no face the project serves$/), JSON.stringify(m));
    m = await draw('<span style="font-family: \'Synthetic Slant\'; font-style: oblique 10deg">ab</span><i style="font-family: \'Synthetic Wide Range\'; font-style: normal; font-stretch: 80%">ab</i>');
    ok('an oblique style and a stretch with no canvas keyword are refused, not measured as another (a canvas reads oblique as italic, an angle not at all)',
      said(m, /^"Synthetic Slant" 400 oblique 10deg 100%: an oblique style, which a canvas reads as italic or drops$/, /^"Synthetic Wide Range" 400 normal 80%: a stretch canvas cannot measure$/), JSON.stringify(m));
    m = await draw('<span style="font-family:\'Synthetic Wide\'"><b style="display:contents;font-family:\'Synthetic Contents\'">x</b></span><input type="checkbox" value="on" style="font-family:\'Synthetic Box\'">');
    ok('text under display: contents is checked; a checkbox\'s value is no text', said(m, /^"Synthetic Contents" 700 normal 100%: no face/), JSON.stringify(m));
    m = await draw('<input type="submit" style="font-family:\'Synthetic Button\'"><input type="password" value="ab" style="font-family:\'Synthetic Subset\'"><ol style="font-family:\'Synthetic All\'"><li style="font-family:\'Synthetic All\'"><span>x</span></li></ol><ul><li style="list-style-type: cjk-ideographic;font-family:\'Synthetic All\'">y</li></ul><span style="font-family:\'Synthetic All\';text-transform: full-width">z</span>');
    // (full-width only where this Chrome applies it: one that does not draws the text as written)
    const wide = await call(tab, () => CSS.supports('text-transform', 'full-width'));
    ok(`a submit input's own label, a password's mask, a list marker's digits are checked; an unknown marker style is refused, and a full-width transform${wide ? '' : ' (not applied by this Chrome, so not asked)'}`,
      said(m, /^"Synthetic All" 400 normal 100%: a cjk-ideographic list marker/, ...(wide ? [/^"Synthetic All" 400 normal 100%: text-transform full-width/] : []), /^"Synthetic Button" 400 normal 100%: no face/, /^"Synthetic Subset" 400 normal 100%: U\+2022 "•" not in its faces/), JSON.stringify(m));
    m = await draw('<span style="font-family:\'synthetic wide\'">a\u00adb\u200bc\u2060d</span><b style="font-weight:400;font-family:\'Synthetic Slant\'">ab</b>');
    ok('a soft hyphen, a zero-width space and a word joiner draw nothing and ask nothing; a family named in another case is the same; an oblique face whose angles take in 0deg draws upright text', m.length === 0, JSON.stringify(m));
    m = await draw('<ol style="list-style-type: upper-roman; font-family:\'Synthetic Subset\'"><li><b style="font-weight:400;font-family:\'Synthetic All\'">x</b></li></ol><ul style="list-style-type: \'\u2192 \'; font-family:\'Synthetic Subset\'"><li><b style="font-weight:400;font-family:\'Synthetic All\'">y</b></li></ul>');
    ok('a roman marker\'s letters and a marker given as a string are checked', said(m, /^"Synthetic Subset" 400 normal 100%: U\+0049 "I", U\+0056 "V", U\+0058 "X", U\+004C "L", U\+0043 "C" and 5 more not in its faces/), JSON.stringify(m));
    m = await draw('<style>#c::before { content: counter(n) "."; font-family: "Synthetic All" }</style><span id="c" data-x="q" style="font-family:\'Synthetic All\'">k</span><span lang="tr" style="text-transform: uppercase; font-family:\'Synthetic Wide\'">i</span>');
    ok('generated content that says a counter is refused, not resolved (an attr() Chrome resolves to its string); an uppercase transform is the text\'s language\'s (a Turkish dotted capital I)',
      said(m, /^"Synthetic All" 400 normal 100%: generated content counter\(n\)/, /^"Synthetic Wide" 400 normal 100%: U\+0130 "\u0130" not in its faces/), JSON.stringify(m));
    m = await draw('<style>#fl::first-letter { font-family: "Synthetic Letter" }</style><p id="fl" style="font-family:\'Synthetic Wide\'">ab</p><span style="-webkit-text-security: square; font-family:\'Synthetic Subset\'">ab</span><input type="date" style="font-family:\'Synthetic All\'">');
    ok('a ::first-letter in its own font, text masked by -webkit-text-security and a date input (refused: the browser writes its text) are each checked',
      said(m, /^"Synthetic All" 400 normal 100%: a date input/, /^"Synthetic Subset" 400 normal 100%: U\+25A0 "■" not in its faces/, /^"Synthetic Letter" 400 normal 100%: no face/), JSON.stringify(m));
    if (await call(tab, () => CSS.supports('font-variant-emoji', 'emoji'))) { m = await draw('<span style="font-variant-emoji: emoji; font-family:\'Synthetic All\'">a</span>'); ok('font-variant-emoji emoji is refused', said(m, /font-variant-emoji emoji/), JSON.stringify(m)); }
    else console.log('skip: this Chrome does not apply font-variant-emoji, so it is not asked');
    m = await draw('<style>#ph::placeholder { font-family: "Synthetic Hint" } #q::before { content: "Q"; font-family: "Synthetic Before" }</style><input id="ph" placeholder="x" style="font-family:\'Synthetic Wide\'"><span id="q" style="font-family:\'Synthetic Wide\'"></span><select style="font-family:\'Synthetic Pick\'"><option>Pick</option></select>');
    ok('a placeholder in its own ::placeholder font, a ::before string and a closed select\'s chosen option are each checked',
      said(m, /^"Synthetic Hint" 400 normal 100%: no face/, /^"Synthetic Before" 400 normal 100%: no face/, /^"Synthetic Pick" 400 normal 100%: no face/), JSON.stringify(m));
  } finally { await browser.close(); await site.close(); }
}
fs.rmSync(base, { recursive: true, force: true });
console.log(`${n} passed`);
